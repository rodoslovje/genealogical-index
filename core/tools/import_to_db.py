import argparse
import os
import sys
import json
import re
import time
import unicodedata
from psycopg import ClientCursor
from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker
from dotenv import load_dotenv

DATA_DIR = "data/output"

# --- Database Setup ---
try:
    load_dotenv("../.env")
except Exception:
    pass

if os.getenv("POSTGRES_USER") and os.getenv("POSTGRES_DB"):
    import urllib.parse

    _db_host = os.getenv(
        "POSTGRES_HOST", "db" if os.path.exists("/.dockerenv") else "localhost"
    )
    DATABASE_URL = f"postgresql+psycopg://{os.getenv('POSTGRES_USER')}:{urllib.parse.quote(os.getenv('POSTGRES_PASSWORD', ''), safe='')}@{_db_host}:{os.getenv('POSTGRES_PORT', '5432')}/{os.getenv('POSTGRES_DB')}"
else:
    DATABASE_URL = os.getenv("DATABASE_URL")

if DATABASE_URL:
    os.environ["DATABASE_URL"] = DATABASE_URL

# ClientCursor: see core/backend/src/database.py.
engine = create_engine(DATABASE_URL, connect_args={"cursor_factory": ClientCursor})
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

# Helper functions used by generated fold columns (matching) and by
# compute_matches.py's approximate-date tolerance. unaccent() is STABLE
# (dictionary-dependent), so it's wrapped in an IMMUTABLE function — required
# for use in generated columns / indexes.
_FOLD_HELPERS_SQL = """
    CREATE EXTENSION IF NOT EXISTS unaccent;

    CREATE OR REPLACE FUNCTION fold_text(t text) RETURNS text
        LANGUAGE sql IMMUTABLE PARALLEL SAFE AS
    $$ SELECT lower(unaccent('unaccent', COALESCE(t, ''))) $$;

    -- True when a GEDCOM date string carries an approximation qualifier
    -- (ABT/EST/CAL/BEF/AFT/BET/FROM/CIRCA/~). Such years are often back-derived
    -- from a relative's birth/death or represent a range and can be off by a
    -- decade or more.
    CREATE OR REPLACE FUNCTION is_approx_date(d text) RETURNS boolean
        LANGUAGE sql IMMUTABLE PARALLEL SAFE AS
    $$ SELECT COALESCE(d, '') ~* '\\y(ABT|ABOUT|EST|ESTIMATED|CAL|CALC|CALCULATED|BEF|BEFORE|AFT|AFTER|BET|BETWEEN|FROM|CIRCA|CA)\\y|~' $$;

    -- True when a GEDCOM date string carries an unqualified day+month+year
    -- precision (e.g. "20 NOV 1892", dual-dated "19 JAN 1751/52"), as opposed to a bare year ("1892"),
    -- month+year ("NOV 1892"), qualified date ("ABT 20 NOV 1892"), or range
    -- ("BET 1935 AND 1942"). compute_matches uses this to spot a full-date
    -- match as stronger corroboration than a year-only coincidence.
    CREATE OR REPLACE FUNCTION has_day_precision(d text) RETURNS boolean
        LANGUAGE sql IMMUTABLE PARALLEL SAFE AS
    $$ SELECT COALESCE(d, '') ~* '^\\s*(0?[1-9]|[12][0-9]|3[01])\\s+(JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|SEPT|OCT|NOV|DEC|JANUARY|FEBRUARY|MARCH|APRIL|JUNE|JULY|AUGUST|SEPTEMBER|OCTOBER|NOVEMBER|DECEMBER)\\s+\\d{4}(/\\d{1,2})?\\s*$' $$;
"""


def setup_full(db):
    """Drop and recreate all tables (full mode)."""
    print("Setting up database tables and extensions (full rebuild)...")
    db.execute(text("CREATE EXTENSION IF NOT EXISTS pg_trgm;"))
    db.execute(text(_FOLD_HELPERS_SQL))
    db.execute(text("""
        -- stats_snapshots is deliberately not dropped: it is the index's
        -- history (stats_snapshot.py) and can't be rebuilt from the data.
        DROP TABLE IF EXISTS persons, births, families, deaths, contributors, match_jobs, matches, contributor_surnames, matricula_books, geneanet_cemeteries CASCADE;

        CREATE TABLE contributors (
            id SERIAL PRIMARY KEY,
            name VARCHAR(255) UNIQUE NOT NULL,
            last_modified VARCHAR(255),
            persons_count INTEGER DEFAULT 0,
            families_count INTEGER DEFAULT 0,
            links_count INTEGER DEFAULT 0,
            intro TEXT,
            full_name TEXT,
            deceased TEXT,
            memorial_url TEXT
        );
        CREATE TABLE persons (
            id SERIAL PRIMARY KEY, ext_id TEXT,
            name TEXT, surname TEXT, alt_surname TEXT, sex TEXT,
            date_of_birth TEXT, birth_year SMALLINT, place_of_birth TEXT,
            date_of_baptism TEXT, place_of_baptism TEXT,
            date_of_death TEXT, death_year SMALLINT, place_of_death TEXT,
            date_of_burial TEXT, burial_year SMALLINT, place_of_burial TEXT,
            parents_list JSONB, partners_list JSONB,
            notes TEXT, contributor TEXT, links JSONB,
            -- Parish (-matricula) or cemetery place (-geneanet) of the
            -- record, as written by ged-tools' converters; NULL for other sources.
            source_unit TEXT,
            -- Folded (lower-cased, accent-stripped) name columns: let
            -- compute_matches treat e.g. "Žagar"/"Zagar"/"ZAGAR" as the same
            -- surname for trigram blocking and similarity.
            surname_fold     TEXT GENERATED ALWAYS AS (fold_text(surname))     STORED,
            alt_surname_fold TEXT GENERATED ALWAYS AS (fold_text(alt_surname)) STORED,
            name_fold        TEXT GENERATED ALWAYS AS (fold_text(name))        STORED
        );
        CREATE TABLE families (
            id SERIAL PRIMARY KEY,
            husband_ext_id TEXT, husband_name TEXT, husband_surname TEXT,
            husband_alt_surname TEXT, husband_birth TEXT, husband_birth_year SMALLINT,
            wife_ext_id TEXT, wife_name TEXT, wife_surname TEXT,
            wife_alt_surname TEXT, wife_birth TEXT, wife_birth_year SMALLINT,
            date_of_marriage TEXT, marriage_year SMALLINT, place_of_marriage TEXT,
            children_list JSONB, husband_parents JSONB, wife_parents JSONB,
            notes TEXT, contributor TEXT, links JSONB,
            source_unit TEXT,
            husband_surname_fold     TEXT GENERATED ALWAYS AS (fold_text(husband_surname))     STORED,
            husband_alt_surname_fold TEXT GENERATED ALWAYS AS (fold_text(husband_alt_surname)) STORED,
            husband_name_fold        TEXT GENERATED ALWAYS AS (fold_text(husband_name))        STORED,
            wife_surname_fold        TEXT GENERATED ALWAYS AS (fold_text(wife_surname))        STORED,
            wife_alt_surname_fold    TEXT GENERATED ALWAYS AS (fold_text(wife_alt_surname))    STORED,
            wife_name_fold           TEXT GENERATED ALWAYS AS (fold_text(wife_name))           STORED
        );

        -- GIN trigram indexes serve ILIKE / `%>` searches on the
        -- name/surname/alt_surname columns. We use GIN (not GIST): for our
        -- ~1.9M-row tables GIN is 5–20x faster to search, at the cost of
        -- slower writes — fine since persons/families are only written
        -- during import. No partial WHERE: GIN already skips NULLs and
        -- empty strings produce no trigrams, so sparse columns stay tiny.
        CREATE INDEX idx_person_name_trgm_gin        ON persons  USING gin (name gin_trgm_ops);
        CREATE INDEX idx_person_surname_trgm_gin     ON persons  USING gin (surname gin_trgm_ops);
        CREATE INDEX idx_person_alt_surname_trgm_gin ON persons  USING gin (alt_surname gin_trgm_ops);
        CREATE INDEX idx_family_h_surname_trgm_gin     ON families USING gin (husband_surname gin_trgm_ops);
        CREATE INDEX idx_family_w_surname_trgm_gin     ON families USING gin (wife_surname gin_trgm_ops);
        CREATE INDEX idx_family_h_alt_surname_trgm_gin ON families USING gin (husband_alt_surname gin_trgm_ops);
        CREATE INDEX idx_family_w_alt_surname_trgm_gin ON families USING gin (wife_alt_surname gin_trgm_ops);
        -- Place columns used by search_all / search_advanced_*.
        CREATE INDEX idx_person_place_of_birth_trgm_gin    ON persons  USING gin (place_of_birth gin_trgm_ops);
        CREATE INDEX idx_person_place_of_death_trgm_gin    ON persons  USING gin (place_of_death gin_trgm_ops);
        CREATE INDEX idx_person_place_of_burial_trgm   ON persons  USING gin (place_of_burial gin_trgm_ops);
        CREATE INDEX idx_family_place_of_marriage_trgm_gin ON families USING gin (place_of_marriage gin_trgm_ops);
        -- Contributor and family-name columns: also filtered via ILIKE / `%>`
        -- by _text_filter, so they need GIN trgm for fuzzy/substring search.
        CREATE INDEX idx_person_contributor_trgm_gin ON persons  USING gin (contributor gin_trgm_ops);
        CREATE INDEX idx_family_contributor_trgm_gin ON families USING gin (contributor gin_trgm_ops);
        CREATE INDEX idx_family_h_name_trgm_gin      ON families USING gin (husband_name gin_trgm_ops);
        CREATE INDEX idx_family_w_name_trgm_gin      ON families USING gin (wife_name gin_trgm_ops);
        -- Expression index on the JSONB column's text serialization so the
        -- existing ILIKE / trigram `%>` search filter stays index-fast.
        CREATE INDEX idx_family_children_list_trgm_gin
            ON families USING gin ((children_list::text) gin_trgm_ops);

        -- Composite indexes allow instantaneous Index-Only Scans for DISTINCT surnames
        -- and fast equality joins during the match compute phase.
        CREATE INDEX idx_person_contrib_sur  ON persons(contributor, surname);
        CREATE INDEX idx_family_contrib_surs ON families(contributor, husband_surname, wife_surname);

        -- Partial indexes on alt_surname columns: the column is sparsely populated,
        -- so a partial index keeps it tiny while still supporting the OR-join in
        -- compute_matches (surname = X OR alt_surname = X).
        CREATE INDEX idx_person_contrib_alt_sur
            ON persons(contributor, alt_surname) WHERE alt_surname <> '';
        CREATE INDEX idx_family_contrib_h_alt_sur
            ON families(contributor, husband_alt_surname) WHERE husband_alt_surname <> '';
        CREATE INDEX idx_family_contrib_w_alt_sur
            ON families(contributor, wife_alt_surname) WHERE wife_alt_surname <> '';

        -- Folded-surname equivalents of the above, used by compute_matches to
        -- build its a_sur/b_sur candidate-surname pools diacritic-insensitively.
        CREATE INDEX idx_person_contrib_sur_fold  ON persons(contributor, surname_fold);
        CREATE INDEX idx_family_contrib_surs_fold ON families(contributor, husband_surname_fold, wife_surname_fold);
        CREATE INDEX idx_person_contrib_alt_sur_fold
            ON persons(contributor, alt_surname_fold) WHERE alt_surname_fold <> '';
        CREATE INDEX idx_family_contrib_h_alt_sur_fold
            ON families(contributor, husband_alt_surname_fold) WHERE husband_alt_surname_fold <> '';
        CREATE INDEX idx_family_contrib_w_alt_sur_fold
            ON families(contributor, wife_alt_surname_fold) WHERE wife_alt_surname_fold <> '';

        -- GEDCOM xref id lookup: ext_id is unique within a contributor's file,
        -- so this serves as the primary key for find_parent_record() when the
        -- JSON entry includes an id. Partial because pre-id imports left the
        -- column empty.
        CREATE INDEX idx_person_contrib_ext
            ON persons(contributor, ext_id) WHERE ext_id IS NOT NULL AND ext_id <> '';
        -- Spouse ext_id lookups (descendant trees) — the same as migration 006.
        CREATE INDEX idx_family_contrib_husband_ext
            ON families(contributor, husband_ext_id)
            WHERE husband_ext_id IS NOT NULL AND husband_ext_id <> '';
        CREATE INDEX idx_family_contrib_wife_ext
            ON families(contributor, wife_ext_id)
            WHERE wife_ext_id IS NOT NULL AND wife_ext_id <> '';

        -- B-tree indexes on year columns — used to pre-filter candidates by year range
        -- before the trigram similarity join, significantly reducing the candidate set.
        CREATE INDEX idx_person_birth_year ON persons(birth_year);
        CREATE INDEX idx_person_ancestor_search ON persons(contributor, surname, name, birth_year);
        CREATE INDEX idx_person_death_year ON persons(death_year);
        CREATE INDEX idx_person_burial_year ON persons(burial_year);
        CREATE INDEX idx_family_year       ON families(marriage_year);
        -- Spouse birth years let family date search match on birth as well as
        -- marriage (search_all ORs marriage/husband_birth/wife_birth).
        CREATE INDEX idx_family_h_birth_year ON families(husband_birth_year);
        CREATE INDEX idx_family_w_birth_year ON families(wife_birth_year);

        -- Indexes for finding families for descendants tree
        CREATE INDEX idx_family_descendant_h_search ON families(contributor, husband_surname, husband_name);
        CREATE INDEX idx_family_descendant_w_search ON families(contributor, wife_surname, wife_name);

        CREATE TABLE match_jobs (
            contributor_a TEXT NOT NULL,
            contributor_b TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'pending',
            queued_at TIMESTAMPTZ DEFAULT NOW(),
            completed_at TIMESTAMPTZ,
            PRIMARY KEY (contributor_a, contributor_b)
        );
        CREATE INDEX idx_match_jobs_status ON match_jobs(status, queued_at);
        CREATE TABLE matches (
            id SERIAL PRIMARY KEY,
            contributor_a TEXT NOT NULL,
            contributor_b TEXT NOT NULL,
            record_type TEXT NOT NULL,
            record_a_id INTEGER NOT NULL,
            record_b_id INTEGER NOT NULL,
            confidence REAL NOT NULL,
            match_fields TEXT,
            -- Folded surnames the pair carries, from both sides. Written by
            -- compute_matches so the surname-in-matches filter can group over
            -- this table alone. See migration 015.
            surnames TEXT[],
            computed_at TIMESTAMPTZ DEFAULT NOW()
        );
        CREATE INDEX idx_matches_b  ON matches(contributor_b);
        CREATE INDEX idx_matches_ab ON matches(contributor_a, contributor_b);
        CREATE INDEX idx_matches_surnames ON matches USING gin (surnames);
        CREATE INDEX idx_matches_person_a ON matches(record_a_id) WHERE record_type = 'person';
        -- Match-detail / compare lookups — the same as migration 008.
        CREATE INDEX idx_matches_pair_lookup
            ON matches(contributor_a, contributor_b, record_type, record_a_id);

        -- Per-contributor set of distinct folded surnames (own + alt, from
        -- both persons and families), refreshed on import. compute_matches
        -- joins this table against itself to find similar surnames between
        -- two contributors, instead of rebuilding a_sur/b_sur from scratch
        -- (a full UNION/DISTINCT scan + GIST index build) on every pair.
        CREATE TABLE contributor_surnames (
            contributor TEXT NOT NULL,
            sur TEXT NOT NULL,
            PRIMARY KEY (contributor, sur)
        );
        CREATE INDEX idx_contributor_surnames_trgm ON contributor_surnames USING gin (sur gin_trgm_ops);

        CREATE TABLE matricula_books (
            id SERIAL PRIMARY KEY,
            contributor TEXT NOT NULL,
            name TEXT,
            parish TEXT,
            type TEXT,
            date TEXT,
            count INTEGER DEFAULT 0,
            url TEXT,
            last_modified TEXT
        );
        CREATE INDEX idx_matricula_books_contributor ON matricula_books(contributor);

        CREATE TABLE geneanet_cemeteries (
            id SERIAL PRIMARY KEY,
            contributor TEXT,
            username TEXT,
            name TEXT,
            place TEXT,
            type TEXT,
            lat DOUBLE PRECISION,
            lon DOUBLE PRECISION,
            persons_count INTEGER DEFAULT 0,
            families_count INTEGER DEFAULT 0,
            graves_count INTEGER DEFAULT 0,
            url TEXT
        );
        CREATE INDEX idx_geneanet_cemeteries_contributor ON geneanet_cemeteries(contributor);

        -- Strips the GEDCOM xref `id` field from every element of a JSONB
        -- array of person-info objects. compute_matches uses this to compare
        -- parents_list / partners_list / children_list across contributors —
        -- their ids are unique per file so leaving them in would always
        -- break equality and dilute the trigram similarity score.
        CREATE OR REPLACE FUNCTION list_for_match(arr jsonb) RETURNS jsonb AS $$
          SELECT CASE
            WHEN arr IS NULL THEN NULL
            WHEN jsonb_typeof(arr) = 'array' THEN COALESCE(
              (SELECT jsonb_agg(
                CASE WHEN jsonb_typeof(elem) = 'object' THEN elem - 'id'
                     ELSE elem END
                ORDER BY ord)
               FROM jsonb_array_elements(arr) WITH ORDINALITY AS t(elem, ord)),
              '[]'::jsonb
            )
            ELSE arr
          END;
        $$ LANGUAGE sql IMMUTABLE STRICT;
    """))
    db.commit()


def _col_exists(db, table, column):
    return (
        db.execute(
            text(
                "SELECT 1 FROM information_schema.columns "
                "WHERE table_name=:t AND column_name=:c"
            ),
            {"t": table, "c": column},
        ).fetchone()
        is not None
    )


def _table_exists(db, table):
    return (
        db.execute(
            text("SELECT 1 FROM information_schema.tables WHERE table_name=:t"),
            {"t": table},
        ).fetchone()
        is not None
    )


def setup_update(db):
    """Migrate from old (births/deaths) schema to new persons schema, or create from scratch."""
    print("Setting up database tables and extensions (update mode)...")

    db.execute(text("CREATE EXTENSION IF NOT EXISTS pg_trgm;"))
    db.execute(text(_FOLD_HELPERS_SQL))
    db.commit()

    # Detect legacy schema and drop it — the data shape change is fundamental,
    # so we discard births/deaths/old matches and re-import everything.
    if _table_exists(db, "births") or _table_exists(db, "deaths"):
        print(
            "  Legacy schema detected — dropping old births/deaths tables and matches."
        )
        db.execute(text("""
            DROP TABLE IF EXISTS births CASCADE;
            DROP TABLE IF EXISTS deaths CASCADE;
            TRUNCATE matches;
            DELETE FROM match_jobs;
        """))
        db.commit()

    db.execute(text("""
        CREATE TABLE IF NOT EXISTS contributors (
            id SERIAL PRIMARY KEY,
            name VARCHAR(255) UNIQUE NOT NULL,
            last_modified VARCHAR(255)
        );
        CREATE TABLE IF NOT EXISTS persons (
            id SERIAL PRIMARY KEY, ext_id TEXT,
            name TEXT, surname TEXT, alt_surname TEXT, sex TEXT,
            date_of_birth TEXT, birth_year SMALLINT, place_of_birth TEXT,
            date_of_baptism TEXT, place_of_baptism TEXT,
            date_of_death TEXT, death_year SMALLINT, place_of_death TEXT,
            date_of_burial TEXT, burial_year SMALLINT, place_of_burial TEXT,
            parents_list JSONB, partners_list JSONB,
            notes TEXT, contributor TEXT, links JSONB
        );
        CREATE TABLE IF NOT EXISTS families (
            id SERIAL PRIMARY KEY,
            husband_ext_id TEXT, husband_name TEXT, husband_surname TEXT,
            husband_alt_surname TEXT, husband_birth TEXT, husband_birth_year SMALLINT,
            wife_ext_id TEXT, wife_name TEXT, wife_surname TEXT,
            wife_alt_surname TEXT, wife_birth TEXT, wife_birth_year SMALLINT,
            date_of_marriage TEXT, marriage_year SMALLINT, place_of_marriage TEXT,
            children_list JSONB, husband_parents JSONB, wife_parents JSONB,
            notes TEXT, contributor TEXT, links JSONB
        );
        CREATE TABLE IF NOT EXISTS matches (
            id SERIAL PRIMARY KEY,
            contributor_a TEXT NOT NULL,
            contributor_b TEXT NOT NULL,
            record_type TEXT NOT NULL,
            record_a_id INTEGER NOT NULL,
            record_b_id INTEGER NOT NULL,
            confidence REAL NOT NULL,
            match_fields TEXT,
            surnames TEXT[],
            computed_at TIMESTAMPTZ DEFAULT NOW()
        );
        -- Pre-existing installs get the column via migration 015; this keeps
        -- the additive path self-sufficient for one created before it.
        ALTER TABLE matches ADD COLUMN IF NOT EXISTS surnames TEXT[];
        CREATE TABLE IF NOT EXISTS match_jobs (
            contributor_a TEXT NOT NULL,
            contributor_b TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'pending',
            queued_at TIMESTAMPTZ DEFAULT NOW(),
            completed_at TIMESTAMPTZ,
            PRIMARY KEY (contributor_a, contributor_b)
        );
        -- Per-contributor set of distinct folded surnames, refreshed on
        -- import. See setup_full for details.
        CREATE TABLE IF NOT EXISTS contributor_surnames (
            contributor TEXT NOT NULL,
            sur TEXT NOT NULL,
            PRIMARY KEY (contributor, sur)
        );
        CREATE TABLE IF NOT EXISTS matricula_books (
            id SERIAL PRIMARY KEY,
            contributor TEXT NOT NULL,
            name TEXT,
            parish TEXT,
            type TEXT,
            date TEXT,
            count INTEGER DEFAULT 0,
            url TEXT,
            last_modified TEXT
        );
        ALTER TABLE matricula_books ADD COLUMN IF NOT EXISTS parish        TEXT;
        ALTER TABLE matricula_books ADD COLUMN IF NOT EXISTS date          TEXT;
        ALTER TABLE matricula_books ADD COLUMN IF NOT EXISTS last_modified TEXT;
        CREATE INDEX IF NOT EXISTS idx_matricula_books_contributor ON matricula_books(contributor);

        CREATE TABLE IF NOT EXISTS geneanet_cemeteries (
            id SERIAL PRIMARY KEY,
            contributor TEXT,
            username TEXT,
            name TEXT,
            place TEXT,
            type TEXT,
            lat DOUBLE PRECISION,
            lon DOUBLE PRECISION,
            persons_count INTEGER DEFAULT 0,
            families_count INTEGER DEFAULT 0,
            graves_count INTEGER DEFAULT 0,
            url TEXT
        );
        -- geneanet-index.json became per-contributor (keyed by base name, like
        -- matricula-index.json); older installs predate these two columns.
        ALTER TABLE geneanet_cemeteries ADD COLUMN IF NOT EXISTS contributor TEXT;
        ALTER TABLE geneanet_cemeteries ADD COLUMN IF NOT EXISTS username    TEXT;
        CREATE INDEX IF NOT EXISTS idx_geneanet_cemeteries_contributor ON geneanet_cemeteries(contributor);
    """))
    db.commit()

    # contributors column migration: drop births_count/deaths_count, add persons_count
    db.execute(text("""
        ALTER TABLE contributors ADD COLUMN IF NOT EXISTS persons_count  INTEGER DEFAULT 0;
        ALTER TABLE contributors ADD COLUMN IF NOT EXISTS families_count INTEGER DEFAULT 0;
        ALTER TABLE contributors ADD COLUMN IF NOT EXISTS links_count    INTEGER DEFAULT 0;
        ALTER TABLE contributors ADD COLUMN IF NOT EXISTS intro          TEXT;
        ALTER TABLE contributors ADD COLUMN IF NOT EXISTS full_name      TEXT;
        ALTER TABLE contributors ADD COLUMN IF NOT EXISTS deceased       TEXT;
        ALTER TABLE contributors ADD COLUMN IF NOT EXISTS memorial_url   TEXT;
        ALTER TABLE contributors DROP COLUMN IF EXISTS births_count;
        ALTER TABLE contributors DROP COLUMN IF EXISTS deaths_count;

        ALTER TABLE families ADD COLUMN IF NOT EXISTS husband_birth      TEXT;
        ALTER TABLE families ADD COLUMN IF NOT EXISTS husband_birth_year SMALLINT;
        ALTER TABLE families ADD COLUMN IF NOT EXISTS wife_birth         TEXT;
        ALTER TABLE families ADD COLUMN IF NOT EXISTS wife_birth_year    SMALLINT;
        ALTER TABLE families DROP COLUMN IF EXISTS husband_year;
        ALTER TABLE families DROP COLUMN IF EXISTS wife_year;

        -- New optional fields imported from richer JSON exports.
        ALTER TABLE persons  ADD COLUMN IF NOT EXISTS ext_id           TEXT;
        ALTER TABLE persons  ADD COLUMN IF NOT EXISTS alt_surname      TEXT;
        ALTER TABLE persons  ADD COLUMN IF NOT EXISTS date_of_baptism  TEXT;
        ALTER TABLE persons  ADD COLUMN IF NOT EXISTS place_of_baptism TEXT;
        ALTER TABLE persons  ADD COLUMN IF NOT EXISTS date_of_burial   TEXT;
        ALTER TABLE persons  ADD COLUMN IF NOT EXISTS burial_year      SMALLINT;
        ALTER TABLE persons  ADD COLUMN IF NOT EXISTS place_of_burial  TEXT;
        ALTER TABLE persons  ADD COLUMN IF NOT EXISTS notes            TEXT;
        ALTER TABLE families ADD COLUMN IF NOT EXISTS husband_ext_id      TEXT;
        ALTER TABLE families ADD COLUMN IF NOT EXISTS husband_alt_surname TEXT;
        ALTER TABLE families ADD COLUMN IF NOT EXISTS wife_ext_id         TEXT;
        ALTER TABLE families ADD COLUMN IF NOT EXISTS wife_alt_surname    TEXT;
        ALTER TABLE families ADD COLUMN IF NOT EXISTS notes               TEXT;
        ALTER TABLE persons  ADD COLUMN IF NOT EXISTS source_unit         TEXT;
        ALTER TABLE families ADD COLUMN IF NOT EXISTS source_unit         TEXT;

        -- Folded (lower-cased, accent-stripped) name columns used by
        -- compute_matches for diacritic-insensitive surname/given-name
        -- matching. NOTE: adding GENERATED ... STORED columns to a populated
        -- table rewrites it (AccessExclusiveLock) — same cost as migration 001.
        -- Each table's columns are added in one ALTER TABLE so the rewrite
        -- happens once per table, not once per column.
        ALTER TABLE persons
            ADD COLUMN IF NOT EXISTS surname_fold     TEXT GENERATED ALWAYS AS (fold_text(surname))     STORED,
            ADD COLUMN IF NOT EXISTS alt_surname_fold TEXT GENERATED ALWAYS AS (fold_text(alt_surname)) STORED,
            ADD COLUMN IF NOT EXISTS name_fold        TEXT GENERATED ALWAYS AS (fold_text(name))        STORED;
        ALTER TABLE families
            ADD COLUMN IF NOT EXISTS husband_surname_fold     TEXT GENERATED ALWAYS AS (fold_text(husband_surname))     STORED,
            ADD COLUMN IF NOT EXISTS husband_alt_surname_fold TEXT GENERATED ALWAYS AS (fold_text(husband_alt_surname)) STORED,
            ADD COLUMN IF NOT EXISTS husband_name_fold        TEXT GENERATED ALWAYS AS (fold_text(husband_name))        STORED,
            ADD COLUMN IF NOT EXISTS wife_surname_fold        TEXT GENERATED ALWAYS AS (fold_text(wife_surname))        STORED,
            ADD COLUMN IF NOT EXISTS wife_alt_surname_fold    TEXT GENERATED ALWAYS AS (fold_text(wife_alt_surname))    STORED,
            ADD COLUMN IF NOT EXISTS wife_name_fold           TEXT GENERATED ALWAYS AS (fold_text(wife_name))           STORED;
    """))
    db.commit()

    db.execute(text("""
        -- GIN trigram indexes (see migration 003 — GIST was ~20x slower
        -- for our search workload). No partial: GIN already skips NULLs
        -- and empty-string rows produce no trigrams.
        CREATE INDEX IF NOT EXISTS idx_person_name_trgm_gin            ON persons  USING gin (name gin_trgm_ops);
        CREATE INDEX IF NOT EXISTS idx_person_surname_trgm_gin         ON persons  USING gin (surname gin_trgm_ops);
        CREATE INDEX IF NOT EXISTS idx_person_alt_surname_trgm_gin     ON persons  USING gin (alt_surname gin_trgm_ops);
        CREATE INDEX IF NOT EXISTS idx_family_h_surname_trgm_gin       ON families USING gin (husband_surname gin_trgm_ops);
        CREATE INDEX IF NOT EXISTS idx_family_w_surname_trgm_gin       ON families USING gin (wife_surname gin_trgm_ops);
        CREATE INDEX IF NOT EXISTS idx_family_h_alt_surname_trgm_gin   ON families USING gin (husband_alt_surname gin_trgm_ops);
        CREATE INDEX IF NOT EXISTS idx_family_w_alt_surname_trgm_gin   ON families USING gin (wife_alt_surname gin_trgm_ops);
        -- Place columns used by search_all / search_advanced_* (see migration 004).
        CREATE INDEX IF NOT EXISTS idx_person_place_of_birth_trgm_gin    ON persons  USING gin (place_of_birth gin_trgm_ops);
        CREATE INDEX IF NOT EXISTS idx_person_place_of_death_trgm_gin    ON persons  USING gin (place_of_death gin_trgm_ops);
        CREATE INDEX IF NOT EXISTS idx_person_place_of_burial_trgm   ON persons  USING gin (place_of_burial gin_trgm_ops);
        CREATE INDEX IF NOT EXISTS idx_family_place_of_marriage_trgm_gin ON families USING gin (place_of_marriage gin_trgm_ops);
        -- Contributor + family-name columns also filtered via _text_filter (see migration 005).
        CREATE INDEX IF NOT EXISTS idx_person_contributor_trgm_gin ON persons  USING gin (contributor gin_trgm_ops);
        CREATE INDEX IF NOT EXISTS idx_family_contributor_trgm_gin ON families USING gin (contributor gin_trgm_ops);
        CREATE INDEX IF NOT EXISTS idx_family_h_name_trgm_gin      ON families USING gin (husband_name gin_trgm_ops);
        CREATE INDEX IF NOT EXISTS idx_family_w_name_trgm_gin      ON families USING gin (wife_name gin_trgm_ops);
        -- Expression index on the JSONB column's text serialization (matches
        -- the cast(children_list, Text) form used by search_advanced_families).
        CREATE INDEX IF NOT EXISTS idx_family_children_list_trgm_gin
            ON families USING gin ((children_list::text) gin_trgm_ops);

        CREATE INDEX IF NOT EXISTS idx_person_contrib_sur      ON persons(contributor, surname);
        CREATE INDEX IF NOT EXISTS idx_family_contrib_surs     ON families(contributor, husband_surname, wife_surname);

        -- Partial indexes for alt_surname matches (sparse column → tiny index).
        CREATE INDEX IF NOT EXISTS idx_person_contrib_alt_sur
            ON persons(contributor, alt_surname) WHERE alt_surname <> '';
        CREATE INDEX IF NOT EXISTS idx_family_contrib_h_alt_sur
            ON families(contributor, husband_alt_surname) WHERE husband_alt_surname <> '';
        CREATE INDEX IF NOT EXISTS idx_family_contrib_w_alt_sur
            ON families(contributor, wife_alt_surname) WHERE wife_alt_surname <> '';

        -- Folded-surname equivalents, used by compute_matches for
        -- diacritic-insensitive candidate-surname pools.
        CREATE INDEX IF NOT EXISTS idx_person_contrib_sur_fold  ON persons(contributor, surname_fold);
        CREATE INDEX IF NOT EXISTS idx_family_contrib_surs_fold ON families(contributor, husband_surname_fold, wife_surname_fold);
        CREATE INDEX IF NOT EXISTS idx_person_contrib_alt_sur_fold
            ON persons(contributor, alt_surname_fold) WHERE alt_surname_fold <> '';
        CREATE INDEX IF NOT EXISTS idx_family_contrib_h_alt_sur_fold
            ON families(contributor, husband_alt_surname_fold) WHERE husband_alt_surname_fold <> '';
        CREATE INDEX IF NOT EXISTS idx_family_contrib_w_alt_sur_fold
            ON families(contributor, wife_alt_surname_fold) WHERE wife_alt_surname_fold <> '';

        -- ext_id lookup for ancestor/descendant resolution (partial: sparse column).
        CREATE INDEX IF NOT EXISTS idx_person_contrib_ext
            ON persons(contributor, ext_id) WHERE ext_id IS NOT NULL AND ext_id <> '';
        CREATE INDEX IF NOT EXISTS idx_family_contrib_husband_ext
            ON families(contributor, husband_ext_id)
            WHERE husband_ext_id IS NOT NULL AND husband_ext_id <> '';
        CREATE INDEX IF NOT EXISTS idx_family_contrib_wife_ext
            ON families(contributor, wife_ext_id)
            WHERE wife_ext_id IS NOT NULL AND wife_ext_id <> '';

        CREATE INDEX IF NOT EXISTS idx_person_ancestor_search  ON persons(contributor, surname, name, birth_year);
        CREATE INDEX IF NOT EXISTS idx_person_birth_year       ON persons(birth_year);
        CREATE INDEX IF NOT EXISTS idx_person_death_year       ON persons(death_year);
        CREATE INDEX IF NOT EXISTS idx_person_burial_year      ON persons(burial_year);
        CREATE INDEX IF NOT EXISTS idx_family_year             ON families(marriage_year);
        CREATE INDEX IF NOT EXISTS idx_family_h_birth_year     ON families(husband_birth_year);
        CREATE INDEX IF NOT EXISTS idx_family_w_birth_year     ON families(wife_birth_year);

        -- Indexes for finding families for descendants tree
        CREATE INDEX IF NOT EXISTS idx_family_descendant_h_search ON families(contributor, husband_surname, husband_name);
        CREATE INDEX IF NOT EXISTS idx_family_descendant_w_search ON families(contributor, wife_surname, wife_name);

        CREATE INDEX IF NOT EXISTS idx_matches_b  ON matches(contributor_b);
        CREATE INDEX IF NOT EXISTS idx_matches_ab ON matches(contributor_a, contributor_b);
        CREATE INDEX IF NOT EXISTS idx_matches_surnames ON matches USING gin (surnames);
        CREATE INDEX IF NOT EXISTS idx_matches_person_a ON matches(record_a_id) WHERE record_type = 'person';
        CREATE INDEX IF NOT EXISTS idx_matches_pair_lookup
            ON matches(contributor_a, contributor_b, record_type, record_a_id);
        CREATE INDEX IF NOT EXISTS idx_match_jobs_status ON match_jobs(status, queued_at);
        CREATE INDEX IF NOT EXISTS idx_contributor_surnames_trgm ON contributor_surnames USING gin (sur gin_trgm_ops);

        -- Helper used by compute_matches: strips the per-file GEDCOM xref
        -- `id` from each element of a JSONB array so cross-contributor
        -- comparisons (parents_list, children_list, …) aren't poisoned by
        -- ids that are guaranteed unique per source file.
        CREATE OR REPLACE FUNCTION list_for_match(arr jsonb) RETURNS jsonb AS $$
          SELECT CASE
            WHEN arr IS NULL THEN NULL
            WHEN jsonb_typeof(arr) = 'array' THEN COALESCE(
              (SELECT jsonb_agg(
                CASE WHEN jsonb_typeof(elem) = 'object' THEN elem - 'id'
                     ELSE elem END
                ORDER BY ord)
               FROM jsonb_array_elements(arr) WITH ORDINALITY AS t(elem, ord)),
              '[]'::jsonb
            )
            ELSE arr
          END;
        $$ LANGUAGE sql IMMUTABLE STRICT;
    """))
    db.commit()


def get_db_state(db, contributor_name):
    """Returns pre-calculated stats stored in DB, or (None, 0, 0, 0)."""
    row = db.execute(
        text(
            "SELECT last_modified, persons_count, families_count, links_count FROM contributors WHERE name = :name"
        ),
        {"name": contributor_name},
    ).fetchone()
    if not row:
        return None, 0, 0, 0
    return row[0], row[1], row[2], row[3]


def _normalize_deceased(value):
    """Normalizes a `deceased` marker to a string or None, matching
    crud._normalize_deceased on the API side: metadata.json may carry a
    boolean (no years known), a year, or a "1948-2024" span."""
    if value is None or value is False or value == "":
        return None
    if value is True:
        return "true"
    return str(value).strip() or None


def sync_contributor_metadata(db, metadata):
    """Copies the hand-curated contributor fields — full name and the memorial
    markers — from metadata.json into the contributors table.

    Runs over every metadata entry rather than only the re-imported ones, so
    editing contributors.json upstream and re-running the import is enough to
    pick the changes up; nothing about a genealogist dying changes their
    GEDCOM, so they would otherwise never be revisited. Rows are only written
    when a value actually differs, which keeps the "nothing changed" run quiet
    and leaves the returned list usable as a cache-invalidation signal.
    """
    updated = []
    for meta in metadata:
        params = {
            "name": meta["contributor"],
            "full_name": meta.get("full_name") or None,
            "deceased": _normalize_deceased(meta.get("deceased")),
            "memorial_url": meta.get("memorial_url") or None,
        }
        row = db.execute(
            text(
                "UPDATE contributors SET full_name = :full_name, "
                "deceased = :deceased, memorial_url = :memorial_url "
                "WHERE name = :name AND ("
                "  full_name    IS DISTINCT FROM :full_name"
                "  OR deceased  IS DISTINCT FROM :deceased"
                "  OR memorial_url IS DISTINCT FROM :memorial_url) "
                "RETURNING name"
            ),
            params,
        ).fetchone()
        if row:
            updated.append(params["name"])
    db.commit()
    return updated


def find_data_file(directory, filename):
    """
    Find a file in the directory, falling back to case-insensitive,
    Unicode-insensitive matching, and an aggressive alphanumeric fallback.
    """
    exact_path = os.path.join(directory, filename)
    if os.path.exists(exact_path):
        return exact_path

    if os.path.isdir(directory):
        # 1. Normalize and casefold for robust cross-platform Unicode comparison
        target = unicodedata.normalize("NFD", filename).casefold()
        for f in os.listdir(directory):
            if unicodedata.normalize("NFD", f).casefold() == target:
                return os.path.join(directory, f)

        # 2. Aggressive fallback: strip everything except alphanumeric
        target_clean = "".join(c for c in target if c.isalnum())
        for f in os.listdir(directory):
            f_clean = "".join(
                c for c in unicodedata.normalize("NFD", f).casefold() if c.isalnum()
            )
            if f_clean == target_clean:
                return os.path.join(directory, f)

    return exact_path


_YEAR_RE = re.compile(r"\d{4}")


def _extract_year(date_str):
    m = _YEAR_RE.search(str(date_str)) if date_str else None
    return int(m.group()) if m else None


_nul_stripped_count = 0


def _strip_nul(v):
    """Recursively strip NUL bytes (PostgreSQL TEXT can't store them) and normalize strings.
    Counts strips into _nul_stripped_count for end-of-contributor reporting.
    """
    global _nul_stripped_count
    if v is None:
        return None
    if isinstance(v, str):
        if "\x00" in v:
            _nul_stripped_count += 1
            v = v.replace("\x00", "")
        return unicodedata.normalize("NFC", v)
    if isinstance(v, list):
        return [_strip_nul(x) for x in v]
    if isinstance(v, dict):
        return {k: _strip_nul(x) for k, x in v.items()}
    return v


def _to_json_or_none(v):
    if v is None:
        return None
    cleaned = _strip_nul(v)
    return json.dumps(cleaned, ensure_ascii=False)


def _s(v):
    """Coerce to string, strip NULs, and normalize to NFC."""
    if v is None:
        return ""
    s = str(v)
    if "\x00" in s:
        global _nul_stripped_count
        _nul_stripped_count += 1
        return s.replace("\x00", "")
    return unicodedata.normalize("NFC", s)


def _print_done(count, start):
    """Print elapsed time and throughput for an insert that began at `start`
    (a time.perf_counter() reading)."""
    elapsed = time.perf_counter() - start
    rate = count / elapsed if elapsed > 0 else 0
    print(f"  -> DONE in {elapsed:.1f} sec ({rate:,.0f} records/sec)")


INSERT_CHUNK_SIZE = 20_000


class JSONFileError(Exception):
    """A data file that can't be parsed. The message names the file and the
    position, so main() prints it instead of a bare traceback."""


def _json_error(path, err, line=None, col=None):
    """Build a JSONFileError for `err` (a json.JSONDecodeError) in `path`.
    `line`/`col` override err's own when the document err saw is only part
    of the file (the streaming reader). Shows the offending lines of err.doc
    with a caret under the error."""
    line = err.lineno if line is None else line
    col = err.colno if col is None else col
    doc, pos = err.doc, err.pos
    start = doc.rfind("\n", 0, pos) + 1
    end = doc.find("\n", pos)
    end = len(doc) if end == -1 else end
    context = ""
    if start:
        prev_start = doc.rfind("\n", 0, start - 1) + 1
        context += f"  {line - 1:>6} | {doc[prev_start:start - 1][:120]}\n"
    # Long (compact, single-line) records: show a window around the error.
    lo = max(start, pos - 60)
    hi = min(end, pos + 60)
    prefix = "…" if lo > start else ""
    suffix = "…" if hi < end else ""
    context += f"  {line:>6} | {prefix}{doc[lo:hi]}{suffix}\n"
    context += f"  {'':>6} | {' ' * (len(prefix) + pos - lo)}^\n"
    hint = ""
    if not doc[pos:].strip():
        hint = "  (the file ends here: truncated or incompletely copied?)\n"
    return JSONFileError(
        f"Invalid JSON in {path}\n"
        f"  line {line}, column {col}: {err.msg}\n{context}{hint}"
    )


def _load_json(path):
    """json.load that names the file and shows the bad line on a parse error."""
    with open(path, "r", encoding="utf-8") as f:
        try:
            return json.load(f)
        except json.JSONDecodeError as e:
            raise _json_error(path, e) from None


def _iter_json_array(path, read_size=1 << 20):
    """Incrementally yield the elements of a JSON file whose top level is an
    array, without materializing the whole document in memory. json.load of
    the 467 MB Pokopališča-geneanet persons file was OOM-killed inside the
    Docker container; this keeps only ~read_size of text buffered at a time.
    """
    decoder = json.JSONDecoder()
    # Where `buf` starts in the file, so errors report file positions, not
    # buffer ones: lines before it, and characters since the last newline.
    base_line = 1
    base_col = 0

    def advance(consumed):
        nonlocal base_line, base_col
        newlines = consumed.count("\n")
        if newlines:
            base_line += newlines
            base_col = len(consumed) - consumed.rfind("\n") - 1
        else:
            base_col += len(consumed)

    def error(e):
        line = base_line + e.lineno - 1
        col = e.colno + (base_col if e.lineno == 1 else 0)
        return _json_error(path, e, line, col)

    with open(path, "r", encoding="utf-8") as f:
        buf = ""
        pos = 0
        started = False
        while True:
            while pos < len(buf) and buf[pos] in " \t\r\n,":
                pos += 1
            if pos >= len(buf):
                advance(buf)
                buf = f.read(read_size)
                pos = 0
                if not buf:
                    if started:
                        raise JSONFileError(
                            f"Invalid JSON in {path}\n  unterminated array "
                            f"(missing ']' at the end; file truncated?)"
                        )
                    return
                continue
            if not started:
                if buf[pos] != "[":
                    raise JSONFileError(
                        f"Invalid JSON in {path}\n  expected a top-level array "
                        f"('['), found {buf[pos]!r}"
                    )
                started = True
                pos += 1
                continue
            if buf[pos] == "]":
                return
            try:
                # Elements are objects, so raw_decode only succeeds once the
                # closing brace is in the buffer — safe across read boundaries.
                obj, pos = decoder.raw_decode(buf, pos)
            except json.JSONDecodeError as e:
                # Input cut off by the buffer end fails at (or, inside a
                # \uXXXX escape, a few characters before) the end, or as an
                # unterminated string. Anything earlier is a real error: stop
                # here instead of reading the rest of the file looking for it.
                truncated = e.pos >= len(buf) - 6 or e.msg.startswith(
                    "Unterminated string"
                )
                more = f.read(read_size) if truncated else ""
                if not more:
                    raise error(e) from None
                advance(buf[:pos])
                buf = buf[pos:] + more
                pos = 0
                continue
            yield obj


def _insert_in_chunks(db, sql, items, flatten, contributor_id, total=None):
    """Flatten and insert records from the `items` iterable in chunks so peak
    memory stays flat: only one chunk of flattened rows exists at a time.
    Runs within the caller's transaction, so atomicity is unchanged.
    Returns the number of records inserted; `total` (from metadata) is only
    used to label progress output."""
    inserted = 0
    rows = []
    for item in items:
        rows.append(flatten(item, contributor_id))
        if len(rows) >= INSERT_CHUNK_SIZE:
            db.execute(sql, rows)
            inserted += len(rows)
            rows = []
            suffix = f"/{total:,}" if total else ""
            print(f"  -> {inserted:,}{suffix} inserted", flush=True)
    if rows:
        db.execute(sql, rows)
        inserted += len(rows)
    return inserted


def _flatten_person(p, contributor_id):
    birth = p.get("birth") or {}
    baptism = p.get("baptism") or {}
    death = p.get("death") or {}
    burial = p.get("burial") or {}
    return {
        "ext_id": _s(p.get("id")),
        "name": _s(p.get("name")),
        "surname": _s(p.get("surname")),
        "alt_surname": _s(p.get("alt_surname")),
        "sex": _s(p.get("sex")),
        "date_of_birth": _s(birth.get("date")),
        "birth_year": _extract_year(birth.get("date")),
        "place_of_birth": _s(birth.get("place")),
        "date_of_baptism": _s(baptism.get("date")),
        "place_of_baptism": _s(baptism.get("place")),
        "date_of_death": _s(death.get("date")),
        "death_year": _extract_year(death.get("date")),
        "place_of_death": _s(death.get("place")),
        "date_of_burial": _s(burial.get("date")),
        "burial_year": _extract_year(burial.get("date")),
        "place_of_burial": _s(burial.get("place")),
        "parents_list": _to_json_or_none(p.get("parents_list")),
        "partners_list": _to_json_or_none(p.get("partners_list")),
        "notes": _s(p.get("notes")),
        "links": _to_json_or_none(p.get("links")),
        "source_unit": _s(p.get("source_unit")) or None,
        "contributor": contributor_id,
    }


def _flatten_family(f, contributor_id):
    husband = f.get("husband") or {}
    wife = f.get("wife") or {}
    marriage = f.get("marriage") or {}
    return {
        "husband_ext_id": _s(husband.get("id")),
        "husband_name": _s(husband.get("name")),
        "husband_surname": _s(husband.get("surname")),
        "husband_alt_surname": _s(husband.get("alt_surname")),
        "husband_birth": _s(husband.get("date_of_birth")),
        "husband_birth_year": _extract_year(husband.get("date_of_birth")),
        "wife_ext_id": _s(wife.get("id")),
        "wife_name": _s(wife.get("name")),
        "wife_surname": _s(wife.get("surname")),
        "wife_alt_surname": _s(wife.get("alt_surname")),
        "wife_birth": _s(wife.get("date_of_birth")),
        "wife_birth_year": _extract_year(wife.get("date_of_birth")),
        "date_of_marriage": _s(marriage.get("date")),
        "marriage_year": _extract_year(marriage.get("date")),
        "place_of_marriage": _s(marriage.get("place")),
        "children_list": _to_json_or_none(f.get("children_list")),
        "husband_parents": _to_json_or_none(f.get("husband_parents")),
        "wife_parents": _to_json_or_none(f.get("wife_parents")),
        "notes": _s(marriage.get("notes") or f.get("notes")),
        "links": _to_json_or_none(f.get("links")),
        "source_unit": _s(f.get("source_unit")) or None,
        "contributor": contributor_id,
    }


_REFRESH_CONTRIBUTOR_SURNAMES_SQL = """
    DELETE FROM contributor_surnames WHERE contributor = :name;
    INSERT INTO contributor_surnames (contributor, sur)
    SELECT :name, sur FROM (
        SELECT surname_fold AS sur FROM persons WHERE contributor = :name AND surname_fold <> ''
        UNION SELECT alt_surname_fold FROM persons WHERE contributor = :name AND alt_surname_fold <> ''
        UNION SELECT husband_surname_fold FROM families WHERE contributor = :name AND husband_surname_fold <> ''
        UNION SELECT husband_alt_surname_fold FROM families WHERE contributor = :name AND husband_alt_surname_fold <> ''
        UNION SELECT wife_surname_fold FROM families WHERE contributor = :name AND wife_surname_fold <> ''
        UNION SELECT wife_alt_surname_fold FROM families WHERE contributor = :name AND wife_alt_surname_fold <> ''
    ) s;
"""


def _refresh_contributor_surnames(db, contributor_id):
    """Recompute the contributor_surnames rows for one contributor.

    Called after (re)importing its persons and/or families, since both
    feed into the surname set that compute_matches blocks on.
    """
    db.execute(text(_REFRESH_CONTRIBUTOR_SURNAMES_SQL), {"name": contributor_id})


def import_contributor(
    db,
    contributor_id,
    last_modified,
    persons_count,
    families_count,
    links_count,
    imp_persons=True,
    imp_families=True,
):
    """Delete existing records for contributor and reinsert from JSON files,
    and queue the contributor's match pairs in the same transaction.

    Returns False, having changed nothing, when a file the metadata says has
    records is missing: deleting first would leave the contributor empty, and
    with its new last_modified committed every later run would call it up to
    date. Left untouched, the next run tries again."""
    global _nul_stripped_count
    _nul_stripped_count = 0
    persons_file = find_data_file(DATA_DIR, f"{contributor_id}-persons.json")
    families_file = find_data_file(DATA_DIR, f"{contributor_id}-families.json")
    missing = []
    if imp_persons and persons_count > 0 and not os.path.exists(persons_file):
        missing.append(persons_file)
    if imp_families and families_count > 0 and not os.path.exists(families_file):
        missing.append(families_file)
    if missing:
        visible = [
            f for f in os.listdir(DATA_DIR) if contributor_id.casefold() in f.casefold()
        ]
        print(
            f"  -> ERROR: missing {', '.join(missing)}; {contributor_id} left as it was.\n"
            f"     (Docker sync issue? Container only sees: {visible})"
        )
        return False

    db.execute(
        text(
            "INSERT INTO contributors (name, last_modified, persons_count, families_count, links_count) "
            "VALUES (:name, :last_modified, :persons_count, :families_count, :links_count) "
            "ON CONFLICT (name) DO UPDATE SET "
            "last_modified = :last_modified, persons_count = :persons_count, "
            "families_count = :families_count, links_count = :links_count;"
        ),
        {
            "name": contributor_id,
            "last_modified": last_modified,
            "persons_count": persons_count,
            "families_count": families_count,
            "links_count": links_count,
        },
    )

    db.execute(
        text("DELETE FROM matches WHERE contributor_a = :name OR contributor_b = :name"),
        {"name": contributor_id},
    )

    if imp_persons:
        db.execute(
            text("DELETE FROM persons WHERE contributor = :name"),
            {"name": contributor_id},
        )
        if os.path.exists(persons_file):
            print(f"  -> Inserting person records (expecting {persons_count})...")
            start = time.perf_counter()
            count = _insert_in_chunks(
                db,
                text("""
                        INSERT INTO persons (ext_id, name, surname, alt_surname, sex,
                            date_of_birth, birth_year, place_of_birth,
                            date_of_baptism, place_of_baptism,
                            date_of_death, death_year, place_of_death,
                            date_of_burial, burial_year, place_of_burial,
                            parents_list, partners_list, notes, contributor, links,
                            source_unit)
                        VALUES (:ext_id, :name, :surname, :alt_surname, :sex,
                            :date_of_birth, :birth_year, :place_of_birth,
                            :date_of_baptism, :place_of_baptism,
                            :date_of_death, :death_year, :place_of_death,
                            :date_of_burial, :burial_year, :place_of_burial,
                            CAST(:parents_list AS jsonb), CAST(:partners_list AS jsonb),
                            :notes, :contributor, CAST(:links AS jsonb),
                            :source_unit)
                    """),
                _iter_json_array(persons_file),
                _flatten_person,
                contributor_id,
                total=persons_count,
            )
            if count:
                _print_done(count, start)

    if imp_families:
        db.execute(
            text("DELETE FROM families WHERE contributor = :name"),
            {"name": contributor_id},
        )
        if os.path.exists(families_file):
            print(f"  -> Inserting family records (expecting {families_count})...")
            start = time.perf_counter()
            count = _insert_in_chunks(
                db,
                text("""
                        INSERT INTO families (
                            husband_ext_id, husband_name, husband_surname,
                            husband_alt_surname, husband_birth, husband_birth_year,
                            wife_ext_id, wife_name, wife_surname,
                            wife_alt_surname, wife_birth, wife_birth_year,
                            date_of_marriage, marriage_year, place_of_marriage,
                            children_list, husband_parents, wife_parents,
                            notes, contributor, links, source_unit)
                        VALUES (
                            :husband_ext_id, :husband_name, :husband_surname,
                            :husband_alt_surname, :husband_birth, :husband_birth_year,
                            :wife_ext_id, :wife_name, :wife_surname,
                            :wife_alt_surname, :wife_birth, :wife_birth_year,
                            :date_of_marriage, :marriage_year, :place_of_marriage,
                            CAST(:children_list AS jsonb),
                            CAST(:husband_parents AS jsonb),
                            CAST(:wife_parents AS jsonb),
                            :notes, :contributor, CAST(:links AS jsonb),
                            :source_unit)
                    """),
                _iter_json_array(families_file),
                _flatten_family,
                contributor_id,
                total=families_count,
            )
            if count:
                _print_done(count, start)

    if imp_persons or imp_families:
        _refresh_contributor_surnames(db, contributor_id)

    # Its matches were deleted above, so its pairs go into the queue with the
    # same commit: a run that dies at a later contributor can no longer leave
    # this one, already "up to date", without matches.
    n_pairs = _queue_contributor_pairs(db, contributor_id)
    db.commit()
    print(f"  -> Queued {n_pairs} pair(s) for matching.")
    if _nul_stripped_count:
        print(
            f"  -> WARNING: stripped NUL byte from {_nul_stripped_count} "
            f"string value(s) for {contributor_id}"
        )
    return True


def _queue_contributor_pairs(db, contributor_id):
    """Queue (without committing) a match job for every pair of this
    contributor with another one already in the DB. Returns the pair count.
    On --drop-tables the others are those imported so far; each later one
    queues its pair with this one in turn."""
    import trigger_matches

    others = [
        r.name
        for r in db.execute(
            text("SELECT name FROM contributors WHERE name <> :n"),
            {"n": contributor_id},
        ).fetchall()
    ]
    pairs = sorted(
        (contributor_id, o) if contributor_id < o else (o, contributor_id)
        for o in others
    )
    trigger_matches.queue_pairs(db, pairs, commit=False)
    return len(pairs)


def import_matricula_index(db):
    """Replace the matricula_books table with the contents of
    data/output/matricula-index.json. The file is a compact map of
    contributor -> [{name, type, count, url}, ...] so wholesale re-import
    is simpler than diff'ing and stays fast.
    """
    path = os.path.join(DATA_DIR, "matricula-index.json")
    if not os.path.exists(path):
        print(f"\nSkipping matricula-index: '{path}' not found.")
        return

    data = _load_json(path)

    rows = []
    for contributor, books in data.items():
        contrib_nfc = unicodedata.normalize("NFC", contributor)
        for b in books or []:
            rows.append(
                {
                    "contributor": contrib_nfc,
                    "name": _s(b.get("name")),
                    "parish": _s(b.get("parish")),
                    "type": _s(b.get("type")),
                    "date": _s(b.get("date")),
                    "count": int(b.get("count") or 0),
                    "url": _s(b.get("url")),
                    "last_modified": _s(b.get("last_modified")),
                }
            )

    db.execute(text("TRUNCATE matricula_books;"))
    if rows:
        db.execute(
            text("""
                INSERT INTO matricula_books (contributor, name, parish, type, date, count, url, last_modified)
                VALUES (:contributor, :name, :parish, :type, :date, :count, :url, :last_modified)
            """),
            rows,
        )
    db.commit()
    print(
        f"\nImported {len(rows)} matricula book entries "
        f"for {len(data)} contributor(s)."
    )


def import_geneanet_index(db):
    """Replace the geneanet_cemeteries table with the contents of
    data/output/geneanet-index.json. Like matricula-index.json, the file is a
    map of base contributor name -> [{name, place, type, lat, lon, counts,
    url, contributor, username}, ...] (one Geneanet source per genealogist,
    whose person/family data lives under ``<name>-geneanet``). Each cemetery
    carries geo coordinates and per-cemetery record counts, so it powers the
    standalone Geneanet Cemeteries index page (`?t=geneanet`). Wholesale
    re-import keeps it simple and fast.

    The pre-2026-09 format — a flat array of cemeteries without a contributor
    — is still accepted so an old file doesn't break the import; those rows
    fall back to the entry's own ``contributor`` field, if any.
    """
    path = os.path.join(DATA_DIR, "geneanet-index.json")
    if not os.path.exists(path):
        print(f"\nSkipping geneanet-index: '{path}' not found.")
        return

    data = _load_json(path)

    def _to_float(v):
        try:
            return float(v)
        except (TypeError, ValueError):
            return None

    if isinstance(data, dict):
        groups = data.items()
    else:
        # Legacy flat list: no grouping key, contributor comes from the entry.
        groups = [(None, data or [])]

    rows = []
    contributors = set()
    for contributor, cemeteries in groups:
        for c in cemeteries or []:
            contrib = unicodedata.normalize(
                "NFC", contributor or _s(c.get("contributor"))
            )
            if contrib:
                contributors.add(contrib)
            rows.append(
                {
                    "contributor": contrib or None,
                    "username": _s(c.get("username")) or None,
                    "name": _s(c.get("name")),
                    "place": _s(c.get("place")),
                    "type": _s(c.get("type")),
                    "lat": _to_float(c.get("lat")),
                    "lon": _to_float(c.get("lon")),
                    "persons_count": int(c.get("persons_count") or 0),
                    "families_count": int(c.get("families_count") or 0),
                    "graves_count": int(c.get("graves_count") or 0),
                    "url": _s(c.get("url")),
                }
            )

    db.execute(text("TRUNCATE geneanet_cemeteries;"))
    if rows:
        db.execute(
            text("""
                INSERT INTO geneanet_cemeteries
                    (contributor, username, name, place, type, lat, lon,
                     persons_count, families_count, graves_count, url)
                VALUES
                    (:contributor, :username, :name, :place, :type, :lat, :lon,
                     :persons_count, :families_count, :graves_count, :url)
            """),
            rows,
        )
    db.commit()
    print(
        f"\nImported {len(rows)} Geneanet cemetery entries "
        f"for {len(contributors)} contributor(s)."
    )


def main():
    parser = argparse.ArgumentParser(description="Import JSON data into the database.")
    parser.add_argument(
        "--mode",
        choices=["update", "full"],
        default="update",
        help="update (default): only reimport contributors whose data has changed; "
        "full: re-import all contributors regardless of modification time.",
    )
    parser.add_argument(
        "--drop-tables",
        action="store_true",
        help="Drop and recreate all tables from scratch before importing.",
    )
    parser.add_argument(
        "--force-persons",
        action="store_true",
        help="Force re-import of person records for all contributors.",
    )
    parser.add_argument(
        "--force-families",
        action="store_true",
        help="Force re-import of family records for all contributors.",
    )
    parser.add_argument(
        "--force-contributor",
        action="append",
        default=[],
        metavar="NAME",
        help="Force full re-import (persons + families) for the named contributor. "
        "Repeat to force several.",
    )
    parser.add_argument(
        "--workers",
        type=int,
        default=4,
        help="Number of parallel workers for automatic match computation (default: 4)",
    )
    parser.add_argument(
        "--skip-matches",
        action="store_true",
        help="Skip automatic match computation after import.",
    )
    parser.add_argument(
        "-d",
        "--detach",
        action="store_true",
        help="Run automatic match computation in the background and exit immediately.",
    )
    args = parser.parse_args()

    full_mode = args.mode == "full" or args.drop_tables

    # Check the input before touching the DB: --drop-tables commits the
    # drop, so a wrong working directory would otherwise leave it empty.
    if not os.path.isdir(DATA_DIR):
        print(f"Error: Data directory '{DATA_DIR}' not found.", file=sys.stderr)
        sys.exit(1)

    metadata_file = os.path.join(DATA_DIR, "metadata.json")
    if not os.path.exists(metadata_file):
        print(
            f"Error: Metadata file '{metadata_file}' not found. Run extract script first.",
            file=sys.stderr,
        )
        sys.exit(1)

    metadata = _load_json(metadata_file)
    if not metadata:
        print(f"Error: Metadata file '{metadata_file}' lists no contributors.", file=sys.stderr)
        sys.exit(1)

    db = SessionLocal()
    print(
        f"Connecting to the database (mode: {args.mode}, drop_tables: {args.drop_tables})..."
    )

    if args.drop_tables:
        setup_full(db)
    else:
        setup_update(db)

    removed_contributors = []
    if not args.drop_tables:
        known = {m["contributor"] for m in metadata}
        stale = db.execute(text("SELECT name FROM contributors")).fetchall()
        for (name,) in stale:
            if name not in known:
                removed_contributors.append(name)
                print(f"\nRemoving stale contributor: {name}")
                db.execute(
                    text("DELETE FROM persons WHERE contributor = :name"),
                    {"name": name},
                )
                db.execute(
                    text("DELETE FROM families WHERE contributor = :name"),
                    {"name": name},
                )
                db.execute(
                    text(
                        "DELETE FROM matches "
                        "WHERE contributor_a = :name OR contributor_b = :name"
                    ),
                    {"name": name},
                )
                db.execute(
                    text(
                        "DELETE FROM match_jobs "
                        "WHERE contributor_a = :name OR contributor_b = :name"
                    ),
                    {"name": name},
                )
                db.execute(
                    text("DELETE FROM contributor_surnames WHERE contributor = :name"),
                    {"name": name},
                )
                db.execute(
                    text("DELETE FROM contributors WHERE name = :name"), {"name": name}
                )
        db.commit()

    # NFC-normalize so users can paste/type names that arrive in NFD form
    # (common on macOS), and still match metadata which is stored as NFC.
    forced_contributors = {
        unicodedata.normalize("NFC", n) for n in args.force_contributor
    }
    unknown_forced = forced_contributors - {
        unicodedata.normalize("NFC", m["contributor"]) for m in metadata
    }
    if unknown_forced:
        print(
            f"Warning: --force-contributor names not in metadata: {sorted(unknown_forced)}"
        )

    total_contributors = len(metadata)
    updated_contributors = []
    failed_contributors = []
    for index, meta in enumerate(metadata, start=1):
        contributor_id = meta["contributor"]
        last_modified = meta.get("last_modified", "")
        meta_persons_count = meta.get("persons_count", 0)
        meta_families_count = meta.get("families_count", 0)
        meta_links_count = meta.get("links_count", 0)

        do_import = False
        imp_persons = imp_families = False

        if full_mode:
            do_import = True
            imp_persons = imp_families = True
            print(
                f"\nProcessing contributor {index}/{total_contributors}: {contributor_id}"
            )
        elif unicodedata.normalize("NFC", contributor_id) in forced_contributors:
            do_import = True
            imp_persons = imp_families = True
            print(
                f"\nProcessing contributor {index}/{total_contributors}: {contributor_id} (forced)"
            )
        else:
            (
                db_last_modified,
                db_persons_count,
                db_families_count,
                db_links_count,
            ) = get_db_state(db, contributor_id)

            is_up_to_date = (
                db_last_modified == last_modified
                and db_persons_count == meta_persons_count
                and db_families_count == meta_families_count
                and db_links_count == meta_links_count
            )

            if is_up_to_date:
                if args.force_persons or args.force_families:
                    do_import = True
                    if args.force_persons:
                        imp_persons = True
                    if args.force_families:
                        imp_families = True
                    print(
                        f"\nProcessing contributor {index}/{total_contributors}: {contributor_id} (forced update)"
                    )
                else:
                    print(
                        f"\nSkipping contributor {index}/{total_contributors}: {contributor_id} (up to date)"
                    )
            else:
                do_import = True
                print(
                    f"\nProcessing contributor {index}/{total_contributors}: {contributor_id} (mismatch detected)"
                )

                if (
                    db_last_modified != last_modified
                    or db_links_count != meta_links_count
                ):
                    imp_persons = imp_families = True
                    if db_last_modified != last_modified:
                        print(
                            f"  -> Mismatch in last_modified: DB='{db_last_modified}' vs Meta='{last_modified}'"
                        )
                    if db_links_count != meta_links_count:
                        print(
                            f"  -> Mismatch in links_count: DB={db_links_count} vs Meta={meta_links_count}"
                        )
                    print("  -> Doing full re-import for this contributor.")
                else:
                    if db_persons_count != meta_persons_count or args.force_persons:
                        imp_persons = True
                        if db_persons_count != meta_persons_count:
                            print(
                                f"  -> Mismatch in persons_count: DB={db_persons_count} vs Meta={meta_persons_count}"
                            )
                        else:
                            print("  -> Forcing persons update")
                    if db_families_count != meta_families_count or args.force_families:
                        imp_families = True
                        if db_families_count != meta_families_count:
                            print(
                                f"  -> Mismatch in families_count: DB={db_families_count} vs Meta={meta_families_count}"
                            )
                        else:
                            print("  -> Forcing families update")

        if do_import:
            if import_contributor(
                db,
                contributor_id,
                last_modified,
                meta_persons_count,
                meta_families_count,
                meta_links_count,
                imp_persons,
                imp_families,
            ):
                updated_contributors.append(contributor_id)
            else:
                failed_contributors.append(contributor_id)

    import_matricula_index(db)
    import_geneanet_index(db)

    synced_metadata = sync_contributor_metadata(db, metadata)
    if synced_metadata:
        print(
            f"\nSynced full name / memorial fields for {len(synced_metadata)} "
            f"contributor(s): {', '.join(sorted(synced_metadata))}"
        )

    print(
        "\nData import finished"
        + (" with errors (see the end of the output)." if failed_contributors else " successfully.")
    )

    # History for the growth statistics: a snapshot whenever the index
    # changed, plus a first one on a site that has none yet. The updated
    # contributors' pairs are already queued, so it carries their previous
    # match counts forward; compute_matches replaces it with one carrying the
    # fresh counts when its run finishes.
    import stats_snapshot

    if (
        updated_contributors
        or removed_contributors
        or synced_metadata
        or not stats_snapshot.has_snapshots(db)
    ):
        stats_snapshot.snapshot_quietly(db)

    # A metadata-only change (someone marked deceased, a full name filled in)
    # (or a removed contributor) never lands in updated_contributors, but it
    # does need the API's
    # contributor cache dropped — without it the change is invisible for up to
    # an hour. It never needs matches recomputed, though.
    if updated_contributors or removed_contributors or synced_metadata:
        import compute_matches

        # Drop the API caches so the imported data is visible immediately.
        # compute_matches clears them again when the match run finishes.
        print()
        compute_matches.clear_api_cache()

        if updated_contributors and not args.skip_matches:
            print(
                f"Updated {len(updated_contributors)} contributor(s). "
                "Automatically triggering match computation..."
            )
            # The pairs were queued with each contributor's import.
            pending = db.execute(
                text("SELECT 1 FROM match_jobs WHERE status = 'pending' LIMIT 1")
            ).first()

            db.close()
            db = None

            if pending:
                if args.detach:
                    import subprocess

                    script_path = "/app/tools/compute_matches.py"
                    log_file = "/app/data/output/compute_matches.log"
                    print(
                        f"Starting match computation in the background. Log: {log_file}"
                    )
                    with open(log_file, "a") as f:
                        subprocess.Popen(
                            ["python", script_path, f"--workers={args.workers}"],
                            stdout=f,
                            stderr=f,
                            start_new_session=True,
                        )
                else:
                    compute_matches.main(workers=args.workers)
        elif updated_contributors:
            print(
                f"Updated {len(updated_contributors)} contributor(s); their pairs "
                "are queued. Run matches: python tools/trigger_matches.py --resume"
            )

    if db is not None:
        db.close()

    if failed_contributors:
        print(
            f"\nERROR: {len(failed_contributors)} contributor(s) not imported "
            f"(missing data files): {', '.join(failed_contributors)}",
            file=sys.stderr,
        )
        sys.exit(1)


if __name__ == "__main__":
    try:
        main()
    except JSONFileError as e:
        # The open transaction is rolled back when the connection drops, so
        # nothing from the contributor being imported is half-written.
        print(f"\nERROR: {e}", file=sys.stderr)
        sys.exit(1)
