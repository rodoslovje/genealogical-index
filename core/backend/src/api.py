import hmac
import ipaddress
import logging
import os
from contextlib import asynccontextmanager
from typing import List, Literal, Optional
from fastapi import Depends, FastAPI, Header, HTTPException, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import ORJSONResponse
from sqlalchemy.orm import Session

import jwt
from sqlalchemy import text

from . import crud, mcp_server, models, schemas
from .database import SessionLocal, engine

# Optional JWT auth. When JWT_SECRET is unset (test/cro deployments) the
# `require_user` dependency is a no-op so the API stays open. On the Slovenia
# deployment we set JWT_SECRET to the WordPress `JWT_AUTH_SECRET_KEY` so tokens
# issued by the JWT Authentication for WP REST API plugin can be verified here.
JWT_SECRET = os.getenv("JWT_SECRET")
JWT_ALGORITHM = "HS256"
logger = logging.getLogger(__name__)

# A search's `source` filter; a typo used to mean "all" without a word.
Source = Literal["all", "tree", "matricula", "geneanet", "military"]

# Optional shared secret for POST /api/cache/clear. When unset, only direct
# loopback callers (tools running inside the api container) are allowed.
CACHE_CLEAR_TOKEN = os.getenv("CACHE_CLEAR_TOKEN")

# Create database tables
models.Base.metadata.create_all(bind=engine)

# pg_trgm is required for the trigram operators used in search. Doing this
# once at startup avoids a per-request roundtrip from inside _set_trgm.
with engine.connect() as _conn:
    _conn.execute(text("CREATE EXTENSION IF NOT EXISTS pg_trgm;"))
    # The memorial columns are curated by hand, so they are also added here and
    # not only by import_to_db.py's migration: the API image picks up new code
    # on restart, while migrations only run on the next import, and querying a
    # column that doesn't exist yet would 500 the whole contributors endpoint.
    _conn.execute(text(
        "ALTER TABLE IF EXISTS contributors "
        "ADD COLUMN IF NOT EXISTS full_name TEXT, "
        "ADD COLUMN IF NOT EXISTS deceased TEXT, "
        "ADD COLUMN IF NOT EXISTS memorial_url TEXT;"
    ))
    _conn.commit()

# The MCP endpoint's session manager has to run for the app's lifetime.
mcp_app = mcp_server.http_app()


@asynccontextmanager
async def lifespan(_app):
    async with mcp_server.mcp.session_manager.run():
        yield


# Initialize the FastAPI app
app = FastAPI(lifespan=lifespan)

# Configure CORS so the frontend can make requests to this API
# CORS_ORIGINS (comma-separated) names the web pages whose JS may call the
# API: the site itself and apps built on it such as GED Merge. Unset means any
# origin (test / local runs). When set, development origins are allowed too —
# localhost, private-network and Tailscale addresses over http(s) — because the
# Vite dev servers of this site and of GED Merge call the production API from
# there; CORS_ORIGIN_REGEX replaces that pattern, and an empty value turns it
# off. CORS only keeps other websites' scripts out: the data stays public to
# curl and server-side clients (MCP connectors), and logins travel in the
# Authorization header, not cookies, hence no allow_credentials.
_DEV_ORIGINS = (
    r"https?://(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+"
    r"|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+|100\.\d+\.\d+\.\d+"
    r"|[a-z0-9-]+\.[a-z0-9-]+\.ts\.net)(:\d+)?"
)
_cors_origins = [o.strip().rstrip("/") for o in os.getenv("CORS_ORIGINS", "").split(",") if o.strip()]
_cors_regex = os.getenv("CORS_ORIGIN_REGEX", _DEV_ORIGINS) if _cors_origins else None

app.add_middleware(
    CORSMiddleware,
    allow_origins=_cors_origins or ["*"],
    allow_origin_regex=_cors_regex or None,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
    # Total hit count of the advanced searches (a page is capped by `limit`).
    expose_headers=["X-Total-Count"],
)

# Build the contributors-page caches before anyone asks for them. In a single
# daemon thread, so a multi-second scan doesn't delay the API accepting requests
# — the first visitor after a restart would otherwise pay for it.
crud.schedule_warm_caches(name="api-warm-up")

# Tools for AI assistants (Model Context Protocol); see mcp_server.py. Its
# route is added as is rather than mounted: a Mount answers /mcp with a
# redirect to /mcp/, which clients POSTing to the documented URL don't follow.
app.router.routes.extend(mcp_app.routes)


# Dependency to get DB session
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def require_user(authorization: Optional[str] = Header(None)):
    if not JWT_SECRET:
        return None
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=401, detail="Missing bearer token")
    token = authorization.split(" ", 1)[1].strip()
    try:
        return jwt.decode(
            token,
            JWT_SECRET,
            algorithms=[JWT_ALGORITHM],
            options={"verify_aud": False},
        )
    except jwt.PyJWTError:
        raise HTTPException(status_code=401, detail="Invalid token")


@app.get("/api/health")
def health():
    """Liveness plus DB reachability, cheap enough to poll.

    Returns 503 (never hangs) when the DB is unreachable or the connection pool
    is exhausted, so an external check can tell "API up but DB unreachable"
    apart from "API down" — the two look identical from a heavy endpoint.
    """
    pool = engine.pool
    status = {
        "api": "ok",
        "pool": {
            "size": pool.size(),
            "checked_out": pool.checkedout(),
            "overflow": pool.overflow(),
        },
    }
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
    except Exception:
        # Details (host, user, driver message) go to the log, not to whoever
        # asks: /api/health is public.
        logger.exception("Health check: database unreachable")
        status["db"] = "error"
        raise HTTPException(status_code=503, detail=status)
    status["db"] = "ok"
    return status


def _is_direct_loopback(request: Request) -> bool:
    """True only when the TCP peer is loopback and the request did not arrive
    through a reverse proxy (which sets Forwarded / X-Forwarded-For)."""
    if request.headers.get("x-forwarded-for") or request.headers.get("forwarded"):
        return False
    host = request.client.host if request.client else ""
    if host == "localhost":
        return True
    try:
        return ipaddress.ip_address(host).is_loopback
    except ValueError:
        return False


@app.post("/api/cache/clear")
def clear_cache(
    request: Request,
    x_cache_clear_token: Optional[str] = Header(None),
    authorization: Optional[str] = Header(None),
):
    """
    Manually clear the server's in-memory caches for timeline, top surnames,
    and match counts. Useful after a data import. Restricted to direct loopback
    callers (tools inside the container) or requests bearing CACHE_CLEAR_TOKEN.
    """
    if CACHE_CLEAR_TOKEN:
        provided = x_cache_clear_token
        if not provided and authorization and authorization.lower().startswith("bearer "):
            provided = authorization.split(" ", 1)[1].strip()
        if not provided or not hmac.compare_digest(provided, CACHE_CLEAR_TOKEN):
            raise HTTPException(status_code=403, detail="Forbidden")
    elif not _is_direct_loopback(request):
        raise HTTPException(status_code=403, detail="Forbidden")
    return crud.clear_all_caches()


@app.get("/api/contributors/", response_model=List[schemas.Contributor])
def read_contributors(db: Session = Depends(get_db)):
    return crud.get_contributors(db)


@app.get("/api/matches/counts", response_model=List[schemas.MatchCount])
def get_match_counts(db: Session = Depends(get_db)):
    return crud.get_match_counts(db)


@app.get("/api/contributors/{name}/matches", response_model=List[schemas.MatchPartner])
def get_contributor_matches(
    name: str,
    surname: Optional[str] = None,
    db: Session = Depends(get_db),
):
    """Partners this contributor has matches with, and how many.

    `surname` (comma-separated) scopes the counts to pairs carrying one of
    those surnames and drops partners that have none — powering the
    "genealogists who match me on Pezdirc" filter on the matches page.
    """
    surnames = None
    if surname:
        surnames = [s.strip() for s in surname.split(",") if s.strip()]
    return crud.get_contributor_matches(db, name, surnames=surnames or None)


@app.get(
    "/api/contributors/{name}/matricula",
    response_model=List[schemas.MatriculaBook],
)
def get_contributor_matricula(name: str, db: Session = Depends(get_db)):
    return crud.get_matricula_books(db, name)


@app.get(
    "/api/contributors/{name}/geneanet",
    response_model=List[schemas.GeneanetCemetery],
)
def get_contributor_geneanet(name: str, db: Session = Depends(get_db)):
    return crud.get_geneanet_cemeteries(db, name)


@app.get("/api/contributors/{name}/history")
def get_contributor_history(name: str, db: Session = Depends(get_db)):
    return crud.get_contributor_history(db, name)


@app.get("/api/stats/overview")
def get_stats_overview(db: Session = Depends(get_db)):
    return crud.get_stats_overview(db)


@app.get("/api/stats/year/{year}")
def get_stats_year(year: int, preview: bool = False, db: Session = Depends(get_db)):
    data = crud.get_stats_year(db, year, preview)
    if data is None:
        raise HTTPException(status_code=404, detail="No statistics for that year")
    return data


@app.get("/api/matricula/stats")
def get_matricula_stats(db: Session = Depends(get_db)):
    return crud.get_matricula_stats(db)


@app.get("/api/geneanet/stats")
def get_geneanet_stats(db: Session = Depends(get_db)):
    return crud.get_geneanet_stats(db)


@app.get("/api/contributors/{name}/matches/{other}")
def get_contributor_match_detail(
    name: str,
    other: str,
    limit: int = 2000,
    unit: Optional[str] = None,
    db: Session = Depends(get_db),
    user: Optional[dict] = Depends(require_user),
):
    """Top matches by confidence between two contributors.

    `unit` (with a -matricula / -geneanet `other`) narrows the other side to
    one parish / cemetery place across all transcribers of that source; an
    empty value selects records without one.

    `limit` caps persons and families independently; 0 means no cap. Returned
    as a direct ORJSONResponse: the payload is plain str/int/float/list/dict
    rows, so skipping FastAPI's jsonable_encoder pass (which walks the whole
    multi-MB structure) cuts most of the serialization time on large pairs.
    """
    payload = crud.get_contributor_match_detail(
        db, name, other, limit=limit if limit > 0 else None, unit=unit
    )
    return ORJSONResponse(payload)


@app.get("/api/stats/timeline", response_model=List[schemas.TimelineStat])
def read_timeline(db: Session = Depends(get_db)):
    return crud.get_timeline_distribution(db)


# Upper bound for a page of search hits. The web app asks for the default 999,
# ged-merge for 50; anything bigger is clamped rather than refused, so an
# over-eager client still gets an answer, just not millions of ORM rows.
MAX_PAGE = 1000


def _page_limit(limit: int) -> int:
    return max(1, min(limit, MAX_PAGE))


def _page_skip(skip: int) -> int:
    return max(0, skip)


@app.get("/api/stats/top_surnames", response_model=List[schemas.SurnameStat])
def read_top_surnames(
    contributor: Optional[str] = None,
    contributors: Optional[str] = None,
    limit: int = 100,
    db: Session = Depends(get_db),
):
    contributor_list = None
    if contributors:
        contributor_list = [c.strip() for c in contributors.split(",") if c.strip()]
    elif contributor:
        contributor_list = [contributor]
    return crud.get_top_surnames(
        db, contributors=contributor_list, limit=_page_limit(limit)
    )


@app.get("/api/search/general", response_model=schemas.GeneralSearchResponse)
def search_general(
    name: Optional[str] = None,
    surname: Optional[str] = None,
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
    place: Optional[str] = None,
    contributor: Optional[str] = None,
    source: Source = "all",
    has_link: bool = False,
    id: Optional[str] = None,
    limit: int = 999,
    exact: bool = False,
    type: Optional[Literal["persons", "families"]] = None,
    db: Session = Depends(get_db),
):
    if not any([name, surname, date_from, date_to, place, contributor, has_link, id]):
        return {"persons": [], "families": []}
    return crud.search_all(
        db,
        name=name,
        surname=surname,
        date_from=date_from,
        date_to=date_to,
        place=place,
        contributor=contributor,
        source=source,
        has_link=has_link,
        ext_id=id,
        limit=_page_limit(limit),
        exact=exact,
        record_type=type,
    )


@app.get("/api/search/advanced/persons", response_model=List[schemas.Person])
def search_advanced_persons(
    name: Optional[str] = None,
    surname: Optional[str] = None,
    date_of_birth: Optional[str] = None,
    date_of_birth_to: Optional[str] = None,
    place_of_birth: Optional[str] = None,
    date_of_death: Optional[str] = None,
    date_of_death_to: Optional[str] = None,
    place_of_death: Optional[str] = None,
    date_of_burial: Optional[str] = None,
    date_of_burial_to: Optional[str] = None,
    place_of_burial: Optional[str] = None,
    contributor: Optional[str] = None,
    source: Source = "all",
    has_link: bool = False,
    id: Optional[str] = None,
    limit: int = 999,
    skip: int = 0,
    exact: bool = False,
    exclude_contributor: Optional[str] = None,
    include_undated: bool = False,
    same_as: bool = False,
    response: Response = None,
    db: Session = Depends(get_db),
):
    """Best hit first; the number of all hits is in `X-Total-Count`.
    `exclude_contributor` (comma-separated exact names) drops those
    contributors' records, e.g. a client's own tree. `include_undated=true`
    keeps, for each date filter, records with no year in that field too
    (ranked after the dated ones). `same_as=true` adds to
    each hit the (contributor, ext_id) of the records matched to it."""
    # Like the web form: at least one criterion, never "every person".
    if not any([
        name, surname, date_of_birth, date_of_birth_to, place_of_birth,
        date_of_death, date_of_death_to, place_of_death, date_of_burial,
        date_of_burial_to, place_of_burial, contributor, has_link, id,
    ]):
        response.headers["X-Total-Count"] = "0"
        return []
    rows, total = crud.search_advanced_persons(
        db,
        name=name,
        surname=surname,
        date_of_birth=date_of_birth,
        date_of_birth_to=date_of_birth_to,
        place_of_birth=place_of_birth,
        date_of_death=date_of_death,
        date_of_death_to=date_of_death_to,
        place_of_death=place_of_death,
        date_of_burial=date_of_burial,
        date_of_burial_to=date_of_burial_to,
        place_of_burial=place_of_burial,
        contributor=contributor,
        source=source,
        has_link=has_link,
        ext_id=id,
        limit=_page_limit(limit),
        skip=_page_skip(skip),
        exact=exact,
        exclude_contributor=exclude_contributor,
        include_undated=include_undated,
        with_total=True,
    )
    response.headers["X-Total-Count"] = str(total)
    if same_as:
        crud.attach_same_as(db, rows)
    return rows


@app.get("/api/persons/{person_id}/ancestors")
def get_person_ancestors(
    person_id: int,
    max_generations: int = 5,
    db: Session = Depends(get_db),
    user: Optional[dict] = Depends(require_user),
):
    return crud.get_ancestors_tree(db, person_id, max_generations)


@app.get("/api/persons/{person_id}/descendants")
def get_person_descendants(
    person_id: int,
    max_generations: int = 5,
    db: Session = Depends(get_db),
    user: Optional[dict] = Depends(require_user),
):
    return crud.get_descendants_tree(db, person_id, max_generations)


# Each side of a comparison is identified by its stable (contributor, GEDCOM
# ext_id) pair — `ca`/`a` for side A, `cb`/`b` for side B — rather than the
# internal row id, which can change on re-import.
@app.get("/api/compare/ancestors")
def compare_ancestors(
    ca: str,
    a: str,
    cb: str,
    b: str,
    max_generations: int = 0,  # 0 = all generations
    db: Session = Depends(get_db),
    user: Optional[dict] = Depends(require_user),
):
    """Compare the ancestor trees of two matched persons (one per genealogist)."""
    return crud.compare_trees(
        db, ca, a, cb, b, direction="ancestors", max_generations=max_generations
    )


@app.get("/api/compare/descendants")
def compare_descendants(
    ca: str,
    a: str,
    cb: str,
    b: str,
    max_generations: int = 0,  # 0 = all generations
    db: Session = Depends(get_db),
    user: Optional[dict] = Depends(require_user),
):
    """Compare the descendant trees of two matched persons (one per genealogist)."""
    return crud.compare_trees(
        db, ca, a, cb, b, direction="descendants", max_generations=max_generations
    )


@app.get("/api/descendants")
def get_descendants_by_params(
    n: Optional[str] = None,
    sn: Optional[str] = None,
    dob: Optional[str] = None,
    c: Optional[str] = None,
    id: Optional[str] = None,
    max_generations: int = 0,  # 0 = all generations (the web tree pages)
    db: Session = Depends(get_db),
    user: Optional[dict] = Depends(require_user),
):
    if not c:
        return None

    parent_info = {"name": n, "surname": sn}
    if id:
        parent_info["id"] = id
    if dob:
        if len(dob.strip()) == 4 and dob.strip().isdigit():
            parent_info["year"] = dob
        else:
            parent_info["date_of_birth"] = dob

    person = crud.find_parent_record(db, parent_info, c)

    if not person:
        return None

    return crud.get_descendants_tree(db, person.id, max_generations)


@app.get("/api/search/advanced/families", response_model=List[schemas.Family])
def search_advanced_families(
    husband_name: Optional[str] = None,
    husband_surname: Optional[str] = None,
    husband_birth: Optional[str] = None,
    husband_birth_to: Optional[str] = None,
    wife_name: Optional[str] = None,
    wife_surname: Optional[str] = None,
    wife_birth: Optional[str] = None,
    wife_birth_to: Optional[str] = None,
    children: Optional[str] = None,
    date_of_marriage: Optional[str] = None,
    date_of_marriage_to: Optional[str] = None,
    place_of_marriage: Optional[str] = None,
    contributor: Optional[str] = None,
    source: Source = "all",
    has_link: bool = False,
    limit: int = 999,
    skip: int = 0,
    exact: bool = False,
    exclude_contributor: Optional[str] = None,
    include_undated: bool = False,
    response: Response = None,
    db: Session = Depends(get_db),
):
    """Best hit first; the number of all hits is in `X-Total-Count`.
    `exclude_contributor` (comma-separated exact names) drops those
    contributors' records, e.g. a client's own tree. `include_undated=true`
    keeps, for each date filter, records with no year in that field too
    (ranked after the dated ones)."""
    # Like the web form: at least one criterion, never "every family".
    if not any([
        husband_name, husband_surname, husband_birth, husband_birth_to,
        wife_name, wife_surname, wife_birth, wife_birth_to, children,
        date_of_marriage, date_of_marriage_to, place_of_marriage, contributor,
        has_link,
    ]):
        response.headers["X-Total-Count"] = "0"
        return []
    rows, total = crud.search_advanced_families(
        db,
        husband_name=husband_name,
        husband_surname=husband_surname,
        husband_birth=husband_birth,
        husband_birth_to=husband_birth_to,
        wife_name=wife_name,
        wife_surname=wife_surname,
        wife_birth=wife_birth,
        wife_birth_to=wife_birth_to,
        children=children,
        date_of_marriage=date_of_marriage,
        date_of_marriage_to=date_of_marriage_to,
        place_of_marriage=place_of_marriage,
        contributor=contributor,
        source=source,
        has_link=has_link,
        limit=_page_limit(limit),
        skip=_page_skip(skip),
        exact=exact,
        exclude_contributor=exclude_contributor,
        include_undated=include_undated,
        with_total=True,
    )
    response.headers["X-Total-Count"] = str(total)
    return rows


@app.get("/api/ancestors")
def get_ancestors_by_params(
    n: Optional[str] = None,
    sn: Optional[str] = None,
    dob: Optional[str] = None,
    c: Optional[str] = None,
    id: Optional[str] = None,
    max_generations: int = 0,  # 0 = all generations (the web tree pages)
    db: Session = Depends(get_db),
    user: Optional[dict] = Depends(require_user),
):
    if not c:
        return None

    parent_info = {"name": n, "surname": sn}
    if id:
        parent_info["id"] = id
    if dob:
        if len(dob.strip()) == 4 and dob.strip().isdigit():
            parent_info["year"] = dob
        else:
            parent_info["date_of_birth"] = dob

    person = crud.find_parent_record(db, parent_info, c)

    if not person:
        return None

    return crud.get_ancestors_tree(db, person.id, max_generations)
