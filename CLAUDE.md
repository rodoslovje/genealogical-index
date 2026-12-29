# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Genealogical Index is a monorepo for a searchable web application for genealogical data. It supports multiple country installations (Slovenia `slo`, Croatia `cro`, test `test`) that share the same core code but have per-site branding, translations, and configuration.

**Stack:** PostgreSQL 16 (pg_trgm) → FastAPI/Python → Vanilla JS/Vite frontend → Caddy reverse proxy, all containerized with Docker Compose.

## Development Commands

### Frontend

```bash
# Install dependencies (run once from repo root)
npm install

# Dev server with hot reload (port 1995, accessible on local network)
npm run dev:slo        # Slovenia
npm run dev:cro        # Croatia
npm run dev:test       # Test site

# Production build
npm run build:slo      # Output: sites/slo/dist/
npm run build:cro
npm run build:test

# Preview production build locally
npm run build:slo && npm run preview:slo
```

### Backend (Docker)

```bash
# From a site directory (e.g. sites/slo/)
cd sites/slo
docker compose up -d --build    # Start/rebuild all containers
docker compose up -d --build api  # Rebuild only the API container
docker compose ps               # Check status

# Import data
docker compose exec api python tools/import_to_db.py --mode update
docker compose exec api python tools/import_to_db.py --mode full --drop-tables

# Compute cross-contributor matches
docker compose exec api python tools/trigger_matches.py          # Show progress
docker compose exec api python tools/trigger_matches.py --all    # Full recompute
docker compose exec api python tools/trigger_matches.py --resume # Resume stopped run
docker compose exec api python tools/trigger_matches.py --stop   # Stop running computation
```

# Audit stored matches (read-only): per-rule removal counts + labelling sample
docker compose exec api python tools/audit_matches.py
docker compose exec api python tools/audit_matches.py --score data/output/match_audit_sample.csv

# Statistics history (stats_snapshots): taken automatically by import + match runs
docker compose exec api python tools/stats_snapshot.py --list
docker compose exec api python tools/stats_snapshot.py --load data/stats-history.csv  # backfill (README §2.6)
```

## Architecture

### Repository Layout

```
core/
  backend/         # FastAPI application
    src/           # api.py, crud.py, models.py, schemas.py, database.py
    Dockerfile
    requirements.txt
    migrations/    # Numbered psql migrations + runbook (README.md)
  web/             # Shared vanilla JS frontend (Vite root)
    main.js        # App entry point — boots i18n, auth, router, search forms
    router.js      # SPA tab routing + URL parameter management
    search.js      # Search form rendering and API calls
    table.js        # Results table rendering
    i18n.js        # Locale detection, lazy-loading, t() helper
    i18n/          # Translation modules (en.js bundled, others lazy-loaded)
    contributors/  # Contributors tab, match views, special source stats
    tree/          # Ancestor/descendant tree views, compare, GEDCOM export
    lib/           # Shared utilities (url, dates, utils, view-cache, etc.)
    style/         # CSS files
  tools/           # Data import and match-computation scripts
    import_to_db.py
    compute_matches.py
    trigger_matches.py
  tests/           # Dependency-free source checks (schema sync, SQL date helpers)
  vite.config.shared.js  # Shared Vite config factory used by all sites
sites/
  slo/             # Slovenia installation
  cro/             # Croatia installation
  test/            # Test installation
    web/
      site.config.js   # Per-site: apiHost, languages, defaultLang, authUrl, i18n overrides
      public/          # Site-specific logo and favicons
    vite.config.js     # Thin wrapper: calls createSiteConfig() from core
    package.json
    docker-compose.yml
    .env.example
data/              # Gitignored — raw GEDCOM files and extracted JSON
```

### How Multi-Site Sharing Works

Each site's `vite.config.js` calls `createSiteConfig()` from `core/vite.config.shared.js`. This sets the Vite root to `core/web/` and resolves the `@site-config` alias to `sites/<name>/web/site.config.js`. All frontend code imports site-specific values through that alias—never hardcoded. The site's `public/` directory overrides core's, enabling per-site assets.

### Backend Structure

- `models.py` — SQLAlchemy ORM: `Person`, `Family`, `Contributor`, `Match`, `MatchJob`, `MatriculaBook`, `GeneanetCemetery`
- `database.py` — SQLAlchemy engine + `SessionLocal`
- `api.py` — FastAPI routes, CORS, optional JWT auth middleware
- `crud.py` — All DB query logic; in-memory caches with TTL for expensive queries (contributor lists, match counts, timelines)
- `schemas.py` — Pydantic response models
- `mcp_server.py` — MCP endpoint at `/mcp` (Model Context Protocol, for AI assistants): read-only tools over the same `crud.py` functions, added to the FastAPI router in `api.py`. Public, with no JWT check, so it must expose only what logged-out visitors see: no tool for the `require_user` endpoints (trees, compare, match detail) until it checks the same token. Details in README §8.

`stats_snapshots` is the index's size history (one row per contributor per day, written by `core/tools/stats_snapshot.py` from the import and the match run), the base for growth / year-in-review statistics. It can't be rebuilt from the data, so `--drop-tables` never drops it. A renamed contributor's history follows it to the new name (`contributor_renames.py`, detected when a snapshot is taken; `stats_snapshot.py --rename OLD NEW` by hand). slo's history from 5. 4. 2026 was backfilled from the srd-indeks git history (`backfill_stats_history.py`); cro collects from its first import after this table existed.

The DB driver is psycopg 3 (`postgresql+psycopg://`) with `ClientCursor`, i.e. client-side parameter binding as psycopg2 had — server-side binding rejects the parameterised multi-statement `text()` SQL in the tools. Every engine (API and each tool) sets it.

The Docker volume mounts `core/backend/src` directly into the container, so backend code changes take effect without rebuilding the image.

### Schema changes (indexes, columns, tables)

The schema lives in three places that must agree: `models.py`, `core/tools/import_to_db.py` (`setup_full` **and** `setup_update`) and `core/backend/migrations/`. A change to one is a change to all three, in the same commit:

- A migration that adds, renames or drops an index or column also changes both setups to produce its end state, and a rename drops the old name in the migration. `setup_update` runs on every import, so anything it still creates under a name a migration removed comes back on every update (how slo ended up with 1.4 GiB of duplicate indexes, fixed by migration 018). Grep for every old name: it may remain only in a migration's DROP.
- Don't let `models.py` create indexes the import already makes (`index=True` on a column the import indexes itself): `create_all()` in `api.py` runs first on a fresh DB and leaves an `ix_*` copy.
- Run `python3 core/tests/test_schema_sync.py` (and `core/tests/test_sql_helpers.py` when touching the SQL date helpers), both dependency-free. Then in a throw-away Docker stack: a `--drop-tables` import, an update import, the new migration twice, and the duplicate-index query from `migrations/README.md`, which must return no rows.
- Migrations are idempotent and online (`IF [NOT] EXISTS`, `CONCURRENTLY` outside a transaction) and get a runbook section in `migrations/README.md`.
- Deploying: run every migration the site hasn't had yet, then the same duplicate-index query on that site's DB. Production changes only with the user's explicit go-ahead.

### Contributor Naming Conventions

Genealogists who have passed away are marked with a `deceased` value (`"1948-2024"`, `"2024"`, or `true`), an optional `memorial_url`, and their `full_name`. These come from `metadata.json` and are copied into the `contributors` table by `sync_contributor_metadata()` on every import (DB wins at read time, same as `intro`). `full_name` is deliberately returned by the API **only** for contributors marked deceased, so living genealogists' real names stay out of public responses. The UI shows a 🕯 next to the name wherever it appears and an "In memoriam" panel on their contributor page; their data stays fully available.

Contributors with `-matricula`, `-geneanet`, or `-military` suffixes are "special" non-tree sources. They are folded into their base name for display and excluded from the `tree` source filter. This logic lives in `crud.py` (`SPECIAL_SUFFIXES`). Only a genealogist with a tree gets a Matches section on their page; the special sources appear there only as partners of trees. The exception is a military source with no tree behind it (Borci-Maister, SIstory): its military panel lists the trees its people appear in (`source-panels.js`, `sources: ['tree']`).

Each `-matricula` record carries its parish and each `-geneanet` record its cemetery's place in `source_unit` (persons and families). The value is written into the record JSON by ged-tools' converters — `matricula_to_json.py` takes the parish of the book the row belongs to (the same parish `matricula-index.json` lists), `geneanet_to_json.py` the grave row's cemetery place (postcode dropped), for the person and the family alike — and `import_to_db.py` just copies it, so a changed label arrives like any other data change. It exists so matches against those sources can be grouped per parish / cemetery place; matching itself ignores it.

### Authentication (Optional)

Protected API endpoints (`/api/ancestors`, `/api/descendants`, `/api/contributors/{name}/matches/{other}`) are gated by JWT when `JWT_SECRET` env var is set. The token comes from a WordPress site running the JWT Authentication for WP REST API plugin. When `JWT_SECRET` is unset, these endpoints are public. Frontend reads `authUrl` from `site.config.js`—when set, a login button appears in the navbar.

### Data Pipeline

GEDCOM files are processed externally by the [ged-tools](https://github.com/rodoslovje/ged-tools) repo, which produces JSON files in `data/output/`. The `metadata.json` file (also written by ged-tools) provides contributor URLs loaded by the backend at runtime.

Import flow: `data/input/*.ged` → ged-tools cleanup → `data/filtered/*.ged` → ged-tools extraction → `data/output/*.json + metadata.json` → `import_to_db.py` → PostgreSQL → `trigger_matches.py` (cross-contributor matching via pg_trgm).

### Match Computation

Cross-contributor matching uses PostgreSQL trigram similarity (`pg_trgm`). Confidence scoring weights: surname 35%, name 30%, year 20%, place 15%. Configurable thresholds in `compute_matches.py`: `CONFIDENCE_MIN=0.80`, `TRGM_THRESHOLD=0.72`, `YEAR_TOLERANCE=5`.

Person pairs that clear the confidence threshold then pass a set of **precision gates** (the `flagged`/`gated`/`ranked` CTEs in `_PERSON_INSERT`, constants in the "precision gates" block): year contradictions, differing full dates, sex, parents, placeholder names, generation slips, child-death-vs-married, source-aware cemetery/register rules, an "evidence must agree" gate, and one-to-one pruning. The gates are source-aware: `source_type()` classifies a contributor from its suffix (`-geneanet` cemetery, `-matricula` parish register, `-military`, else GEDCOM). A `-military` source whose dates are recorded rather than derived from an age (`DATED_MILITARY`, e.g. the SIstory WW1 and WW2 victims) is shown as military but gated as a GEDCOM; the list is duplicated in `audit_matches.py`. Family pairs get no gates. Every gate was validated on hand-labelled samples with `tools/audit_matches.py`, which re-evaluates them against the stored table and is the regression check after a recompute.

### Frontend SPA Routing

The app is a single-page application. Tabs map to `?t=` URL parameters (general, person, family, contributors, stats, tree). The navbar has one **Search** entry (`data-target="tab-search"`, reopens the last search type); general / person / family are switched by the `.search-type-tabs` strip at the top of the sidebar. `?t=stats` (`core/web/stats/index.js`) shows the totals, the records charts, the top-surnames cloud and the index's growth from `/api/stats/overview`; `?t=stats&y=YEAR` is the year in review (`/api/stats/year/{year}`), which the API serves only once the year is over (`review_years`) unless `preview=1`. `router.js` handles tab switching, history management, and three "side routes" that bypass the tab system: `?t=matricula`, `?t=geneanet`, and `?t=compare`. Premium views (tree, compare) require a valid JWT when auth is configured. Legacy `?t=ancestors` / `?t=descendants` links are rewritten to `?t=tree&dir=anc|desc` by `normalizeLegacyURL()`.

### Tree page

`?t=tree` (`core/web/tree/`) is one page for every direction and chart, driven by URL params: `dir=both|anc|desc` (default `both`, the bowtie: ancestors left / descendants right in the tree, top / bottom halves in the fan), `chart=fan|tree|circle` (default `fan`; `circle` is not offered for a bowtie) and `gens=N` (generation limit, 0 = all; per-chart defaults in `toolbar.js` — the fan starts at 6, the tree unlimited). The generations select offers "All" plus 3 up to the depth the fetched data actually has (`treeDepth()` in `data.js`), so it is rebuilt once the trees land; a limit deeper than the data prunes nothing and shows as "All". `index.js` fetches each side from the existing `/api/ancestors` and `/api/descendants` endpoints, caches the data in module state so toolbar switches and language changes re-render without a refetch, and builds exports from what's shown. `data.js` builds the d3 hierarchies (Ahnentafel slots for ancestors, generation pruning); `layout-tree.js` and `layout-fan.js` each turn `{anc, desc}` hierarchies into a view (nodes, bounds, anchor, `draw()`), writing screen coordinates into `d.x` (vertical) / `d.y` (horizontal) so the zoom, minimap and SVG export in `svg.js` are layout-agnostic. `ancestors.js` / `descendants.js` hold the direction-specific CSV/GEDCOM walkers and marriage/family decorations.

`toolbar.js` owns the `dir` / `chart` / `gens` URL parsing and renders the toolbar; it is shared with the compare page, which is why a page passes in its own `hrefFor` / `navigate`.

### Compare page

`?t=compare` (`core/web/tree/compare.js`) superimposes two genealogists' trees, rooted at a matched person pair identified by two stable `(contributor, ext_id)` pairs (`ca`/`a`, `cb`/`b`), and colours every node by its comparison status. It takes the same `dir` / `chart` / `gens` params as the tree page and the same defaults — `dir` additionally accepts the long forms `ancestors` / `descendants` that the page originally shipped with. Each side is a separate `/api/compare/{ancestors,descendants}` call, cached per person pair in module state, so toolbar switches never refetch.

Layout and geometry come from the tree page's layouts: `fan`/`circle` pass a `decor` (fill / name colour / no hrefs) into `layoutFan`, while `chart=tree` uses `layoutTree`'s positions but draws its own status-coloured nodes. Clicking any node opens the side-by-side field detail instead of navigating away. The legend counts what is actually drawn (recomputed client side after generation pruning, with the focus person counted once in a bowtie), and the CSV/GEDCOM/SVG exports follow the same pruned trees, with a bowtie numbering ancestors negatively.

### i18n

English strings are bundled at build time; other locales are lazy-loaded on first selection. Site-specific strings (title, society name, intros) in `site.config.js` override the shared locale strings. Language preference is persisted in `localStorage`.

Strings with counts go through `tf(key, ...args)` in `i18n.js`, which fills `{N}` placeholders and resolves plural blocks of the form `{N|form one|form two|…}` (with `#` standing for the number inside a form). Forms are listed in the locale's CLDR category order: `one|two|few|other` for Slovenian (singular/dual/paucal/plural), `one|few|other` for Croatian, `one|other` for the rest. Pass a number, or `{ n, html }` when the number must be wrapped in markup.

### User Guide and Changelog

Both are standalone pages that open in a new tab — `/guide` and `/changelog` (`guide.html` / `changelog.html`, linked from the footer and, for the guide, the navbar `?` button). Each is rendered at build time in the site's `defaultLang` so it is crawlable and works without JS, then switched to the reader's own language client-side by `page-lang.js`; in-app links pass `?lang=` so a reader lands in the language they were already reading. The HTML-producing helpers (`lib/guide-content.js`, `lib/changelog-content.js`) are pure and shared by the Vite plugins and `page-lang.js`, so build-time and runtime output cannot drift.

The guide lives in the locale files as `help_manual` (plus the `help_*` fragments that `renderGuideManual()` splices in for auth and gated features). The changelog lives in `core/web/changelog/<lang>.js`, one array of `{ date, items: [{ title, text }] }`, newest first; English is the source of record and `mergeChangelog()` falls back to it per entry, so a release shows up before it has been translated.

**Keep both current as part of the change that needs them — not afterwards.** When a change alters what a user sees or can do:

1. **Update the user guide** in `core/web/i18n/en.js` first, then the other six locales (`sl`, `hr`, `de`, `it`, `fr`, `hu`). Wrong instructions are worse than missing ones, so check the claim against the code rather than the previous wording.
2. **Add a changelog entry** under today's date in `core/web/changelog/en.js`, then translate it. Write it for a genealogist, not a developer: what they can now do and why it helps, in one to three sentences.
3. **List features and functionality changes only.** Bug fixes, refactors, performance work with no visible effect, and infrastructure changes do not get an entry. A fix only earns one when it restores something users had noticed was broken.
4. **Write for a reader of one site, not for whoever runs them.** Per-site configuration — gated features, branding, deployment, anything in `site.config.js` or `docker-compose.yml` — is invisible to an end user: on their site the feature either exists or never did. It gets no changelog entry. The guide already handles this the other way round, by gating the text itself (`renderGuideManual()`), so a site never documents UI it hides.

Purely internal work (backend refactors, tooling, match-algorithm changes with no user-visible effect) needs neither. When in doubt about whether a change is user-visible, ask rather than guessing.
