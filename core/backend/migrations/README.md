# DB migrations

Schema changes that aren't safe via `import_to_db.py`'s usual additive
`CREATE TABLE IF NOT EXISTS` / `ADD COLUMN IF NOT EXISTS` path live here.

Each file is a standalone `psql` script that's idempotent — running it
twice should be a no-op.

## Adding a migration

The schema is defined in three places, and they must agree: `models.py`,
`core/tools/import_to_db.py` (`setup_full` **and** `setup_update`) and this
directory. A migration that adds, renames or drops an index or column also
changes both setups to produce its end state, in the same commit, and a
rename drops the old name here. `setup_update` runs on every import, so an
index it still creates under a name a migration removed comes back on every
update (that is how migration 018 became necessary).

`python3 core/tests/test_schema_sync.py` checks this from the sources: it
fails when the import creates an index or column a migration drops, or when
an index the migrations leave in place is missing from either setup.

Then, in a throw-away stack: a `--drop-tables` import, an update import, and
the new migration run twice. The duplicate check below must return 0.

Write migrations to run online and more than once (`IF [NOT] EXISTS`,
`CONCURRENTLY` outside a transaction), and add a runbook section below.

## Checking for duplicate indexes

Run this on a site after each migration or deploy. It must return no rows:

```sql
SELECT tablename, array_agg(indexname) AS same_definition,
       pg_size_pretty(sum(pg_relation_size(format('%I', indexname)::regclass))) AS size
FROM pg_indexes WHERE schemaname = 'public'
GROUP BY tablename, regexp_replace(indexdef, '^.* USING ', '')
HAVING count(*) > 1;
```

## Runbook

### 001 — `text_to_jsonb`

Converts the seven JSON-bearing list/object columns from `TEXT` to
`JSONB`. Pairs with the matching code changes that landed alongside this
file (`models.py`, `crud.py`, `import_to_db.py`, `compute_matches.py`).

- Holds `AccessExclusiveLock` on `persons` and `families` for the
  duration of each ALTER. Reads and writes are blocked.
- For ~4M rows on a typical SSD: 5–15 min total. Take a recent
  `pg_dump` first.
- Run during a maintenance window with the API stopped (so it can't
  see a half-migrated state).

```bash
# 0. Back up
docker compose exec db pg_dump -U $POSTGRES_USER $POSTGRES_DB \
  > backup-pre-jsonb-$(date +%F).sql

# 1. Stop the API so it can't try to talk to half-migrated tables
docker compose stop api

# 2. Run the migration
docker compose exec -T db psql -U $POSTGRES_USER -d $POSTGRES_DB \
  < core/backend/migrations/001_text_to_jsonb.sql

# 3. Deploy the new API image (which expects JSONB) and start it
docker compose up -d --build api
docker compose logs api --tail 50
```

Re-running the script after success prints `Skipping … (already jsonb)`
for every column and exits clean.

### 002 — `alt_surname_trgm`

Adds partial GIST trigram indexes on `persons.alt_surname`,
`families.husband_alt_surname`, and `families.wife_alt_surname`. Without
them, surname search (`surname OR alt_surname`) seq-scans the table.

- Uses `CREATE INDEX CONCURRENTLY` — no table lock, safe to run online.
- The script must run **outside** a transaction block; pipe it through
  psql directly (no `-c` wrapping that opens a tx).
- Re-runnable (`IF NOT EXISTS`).

```bash
docker compose exec -T db psql -U $POSTGRES_USER -d $POSTGRES_DB \
  < core/backend/migrations/002_alt_surname_trgm.sql
```

### 003 — `trgm_gist_to_gin`

Replaces all `gist_trgm_ops` indexes with `gin_trgm_ops` and drops the
partial WHERE on the alt_surname variants. On a ~1.9M-row `persons` table
the production GIST index scan for a surname search was taking ~8 s by
itself; GIN brings that into the tens-of-ms range for the same query.

- Uses `CREATE INDEX CONCURRENTLY` / `DROP INDEX CONCURRENTLY` — no
  table lock. Builds new GIN indexes alongside the existing GIST ones,
  then drops the GIST ones, so there's never a window without a trgm
  index.
- Must run **outside** a transaction block (psql `-f` or piped stdin
  works; `-c` wrapping a tx does not).
- Re-runnable: every step is `IF NOT EXISTS` / `IF EXISTS`.
- Disk impact: GIN trgm ≈ 1.5–2× the GIST size while both coexist
  during the build; the GIST indexes get reclaimed when dropped.

```bash
docker compose exec -T db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"' \
  < core/backend/migrations/003_trgm_gist_to_gin.sql
```

### 004 — `place_trgm_gin`

Adds GIN trigram indexes for the three place columns that the search
endpoints actually filter on:

- `persons.place_of_birth`
- `persons.place_of_death`
- `families.place_of_marriage`

Without these, every place search seq-scanned the table.
`place_of_baptism` is intentionally not indexed (no endpoint filters
on it).

- `CREATE INDEX CONCURRENTLY` — no table lock; safe online.
- Must run **outside** a transaction block.
- Re-runnable.

```bash
docker compose exec -T db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"' \
  < core/backend/migrations/004_place_trgm_gin.sql
```

### 005 — `misc_trgm_gin`

Adds GIN trigram indexes for the last batch of columns that `_text_filter`
operates on but that had only btree indexes (or none):

- `persons.contributor`
- `families.contributor`
- `families.husband_name`
- `families.wife_name`

Audited from crud.py — these complete the trgm coverage for every column
the search endpoints filter via ILIKE / `%>`.

- `CREATE INDEX CONCURRENTLY` — online.
- Must run outside a transaction block.
- Re-runnable.

```bash
docker compose exec -T db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"' \
  < core/backend/migrations/005_misc_trgm_gin.sql
```

### 006 — `ext_id_btree`

Adds partial composite btree indexes on `(contributor, ext_id)` for the
three columns the ancestors / descendants endpoints probe by ext_id:

- `persons (contributor, ext_id)`
- `families (contributor, husband_ext_id)`
- `families (contributor, wife_ext_id)`

After the ext_id pivot in commit `8fed381`, every tree-traversal hop ran
`WHERE contributor=? AND ext_id=?`, but only the single-column
`(contributor)` btree existed. The planner therefore fetched all rows for
the contributor and filtered ext_id in memory — for the largest
contributors that was tens of thousands of rows per probe. The new
indexes turn each probe into a direct B-tree lookup.

Indexes are partial (`WHERE ext_id IS NOT NULL AND ext_id <> ''`) so
legacy / matricula rows with empty ext_id don't bloat them; those rows
still resolve via the name/year fallback path in `_batch_resolve_persons`.

- `CREATE INDEX CONCURRENTLY` — online; no table lock.
- Must run **outside** a transaction block.
- Re-runnable (`IF NOT EXISTS`).

```bash
docker compose exec -T db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"' \
  < core/backend/migrations/006_ext_id_btree.sql
```

### 008 — `matches_pair_lookup`

Adds a composite btree index on
`matches (contributor_a, contributor_b, record_type, record_a_id)` for the
tree-comparison endpoint (`/api/compare/ancestors`), which loads the
precomputed person matches between two genealogists to annotate aligned
ancestor pairs with their confidence. The single-column contributor btrees
already serve the query; this composite index lets the planner satisfy the
whole predicate from the index as the matches table grows.

- `CREATE INDEX CONCURRENTLY` — online; no table lock.
- Must run **outside** a transaction block.
- Re-runnable (`IF NOT EXISTS`).

```bash
docker compose exec -T db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"' \
  < core/backend/migrations/008_matches_pair_lookup.sql
```

### 009 — `burial_and_geneanet`

Supports the Geneanet cemeteries data source.

- Adds `date_of_burial`, `burial_year`, `place_of_burial` to `persons`
  (parity with birth/death; populated from each record's `burial {date, place}`
  block) plus a GIN trgm index on `place_of_burial` and a btree on
  `burial_year` so burial search is index-fast.
- Creates the `geneanet_cemeteries` table that backs the standalone
  `?t=geneanet` index page (flat cemetery list with lat/lon for the map).

`ADD COLUMN` (nullable) is a fast metadata-only change; `CREATE INDEX
CONCURRENTLY` runs online. Both `import_to_db.py` paths (`setup_full` /
`setup_update`) already create these for fresh DBs — this file is only for
upgrading an existing production DB in place.

- Must run **outside** a transaction block.
- Re-runnable (`IF NOT EXISTS`).

```bash
docker compose exec -T db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"' \
  < core/backend/migrations/009_burial_and_geneanet.sql
```

### 010 — `family_spouse_birth_year`

Lets general search match a family on either spouse's birth date, not just the
marriage date.

- Adds `husband_birth_year` / `wife_birth_year` SMALLINT to `families` (parity
  with the persons birth/death/burial year columns), back-fills them from the
  existing `husband_birth` / `wife_birth` TEXT columns, and adds a btree on each
  so `search_all`'s OR'd birth conditions stay index-backed instead of
  seq-scanning.

`ADD COLUMN` (nullable) is a fast metadata-only change; the back-fill `UPDATE`
runs once over the table; `CREATE INDEX CONCURRENTLY` runs online. Both
`import_to_db.py` paths (`setup_full` / `setup_update`) already create these for
fresh DBs and populate them on re-import — this file is only for upgrading an
existing production DB in place (and back-filling rows for contributors that
aren't being re-imported).

- Must run **outside** a transaction block.
- Re-runnable (`IF NOT EXISTS`; the back-fill is gated on `IS NULL`).

```bash
docker compose exec -T db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"' \
  < core/backend/migrations/010_family_spouse_birth_year.sql
```

### 011 — `name_fold_and_match_helpers`

Adds two SQL helper functions and a set of generated "folded" name columns
used by `compute_matches.py`:

- `fold_text(text)`: lower-cased, accent-stripped form (via `unaccent`), so
  e.g. "Žagar" / "Zagar" / "ZAGAR" are treated as the same surname for
  trigram blocking and similarity.
- `is_approx_date(text)`: true when a GEDCOM date string carries an
  approximation qualifier (`ABT`/`EST`/`CAL`/`BEF`/`AFT`/`CIRCA`/`~`).
  compute_matches widens its year tolerance for such dates (often
  back-derived from a relative's birth/death, and can be off by a decade
  or more).
- `persons.surname_fold` / `alt_surname_fold` / `name_fold`, and the
  husband/wife equivalents on `families`, plus folded-surname composite
  btree indexes mirroring the existing `idx_*_contrib_*_sur` ones.

- `ADD COLUMN ... GENERATED ALWAYS AS (...) STORED` rewrites the whole
  table (`AccessExclusiveLock`), same cost profile as migration 001 (5-15
  min for ~4M rows). Run during a maintenance window with the API stopped.
- `CREATE INDEX CONCURRENTLY` for the new composite indexes — online, no
  table lock.
- Must run **outside** a transaction block (the column rewrites and the
  concurrent index builds each need their own implicit transaction).
- Re-runnable (`IF NOT EXISTS` everywhere).

Both `import_to_db.py` paths (`setup_full` / `setup_update`) already create
these for fresh DBs — this file is only for upgrading an existing production
DB in place.

```bash
docker compose stop api
docker compose exec -T db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"' \
  < core/backend/migrations/011_name_fold_and_match_helpers.sql
docker compose up -d api
```

### 012 — `contributor_surnames`

Adds `contributor_surnames(contributor, sur)`, a per-contributor table of
distinct folded surnames (own + alt, from both `persons` and `families`),
with a GIN trigram index on `sur`.

`compute_matches.py` blocks candidate person/family pairs by finding similar
surnames between two contributors. Previously each pair job rebuilt this set
from scratch for *both* sides — a `UNION`/`DISTINCT` scan over `persons` +
`families` plus a fresh GIST trigram index — even though a contributor's
surname set is identical across every pair it appears in (N-1 times for N
contributors). This table is computed once per contributor at import time
(`_refresh_contributor_surnames` in `import_to_db.py`) and reused by every
pair job via its persistent index, cutting the fixed per-job overhead that
dominated total runtime for installations with many contributors.

- Only creates a new table + index and backfills it — no lock on
  `persons`/`families`. Safe to run online with the API up.
- Re-runnable (`IF NOT EXISTS` / `ON CONFLICT DO NOTHING`).
- `import_to_db.py` (`setup_full` / `setup_update`) already creates this
  table for fresh/updated DBs and populates it on every contributor
  (re)import — this file is only for upgrading an existing production DB
  in place (backfilling rows for contributors not otherwise being
  re-imported).

```bash
docker compose exec -T db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"' \
  < core/backend/migrations/012_contributor_surnames.sql
```

### 013 — `has_day_precision`

Adds `has_day_precision(text)`, a SQL helper used by `compute_matches.py` to
detect a full `DD MON YYYY`-style date, as opposed to a bare year (`1892`) or
month+year (`NOV 1892`). Qualified dates (`ABT 20 NOV 1892`) and ranges
(`BET 1935 AND 1942`) don't count; a dual-dated year (`19 JAN 1751/52`) does. Used to give an exact full-date match (both sides
record e.g. "20 NOV 1892") a higher confidence floor
(`IDENTITY_KEY_CONFIDENCE_FULL = 0.99`) than a year-only coincidence
(`IDENTITY_KEY_CONFIDENCE = 0.97`), for both persons (birth/death date) and
families (marriage date).

- Plain `CREATE OR REPLACE FUNCTION` — no locks, instant, safe to run online
  with the API up.
- Re-runnable.
- `import_to_db.py` (`setup_full` / `setup_update`) already creates this
  function for fresh/updated DBs — this file is only for upgrading an
  existing production DB in place.

```bash
docker compose exec -T db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"' \
  < core/backend/migrations/013_has_day_precision.sql
```

### 014 — `contributor_intro`

Adds `intro TEXT` (nullable) to `contributors`. Stores a short HTML
introduction for each contributor, displayed on their detail page before
the "More info" link.

- `ADD COLUMN IF NOT EXISTS` — fast metadata-only change; no table lock.
- Re-runnable.
- If you already added the column manually, this is a no-op.

```bash
docker compose exec -T db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"' \
  < core/backend/migrations/014_contributor_intro.sql
```

### 015 — `match_surnames`

Adds `matches.surnames TEXT[]` — the folded surnames each match pair carries,
from both sides — plus a GIN index, and backfills it from `persons`/`families`.

Powers the "surname in matches" scope on a genealogist's page ("which of my
100 matched genealogists overlap with me on *Pezdirc*?"). Denormalized rather
than joined at query time: answering it from `matches` alone turns a join over
the whole match set into an indexed containment scan. `compute_matches.py`
fills the column for every match it writes from here on.

- `ADD COLUMN IF NOT EXISTS` is metadata-only, but the two backfill `UPDATE`s
  rewrite every match row: budget real time on a large `matches` table, and
  expect its on-disk size to roughly double until the next `VACUUM`.
- `CREATE INDEX CONCURRENTLY` + plain `UPDATE`s — readers are never blocked,
  so the API can stay up. Rows not yet backfilled read as `NULL`, which the
  surname filter treats as "no surname recorded" and excludes; the scope is
  therefore incomplete, not wrong, while the migration runs.
- Must run **outside** a transaction block (piped stdin works).
- Re-runnable: `IF NOT EXISTS` throughout, and the backfill only touches rows
  where `surnames IS NULL`.
- Match rows written before this migration and never recomputed keep `NULL`
  surnames. `trigger_matches.py --all` refills them properly; the backfill
  here already covers rows whose underlying records still exist.

```bash
docker compose exec -T db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"' \
  < core/backend/migrations/015_match_surnames.sql
```

### 016 — `source_unit`

Adds `source_unit TEXT` to `persons` and `families` — the parish of a
Matricula record, the cemetery's place for a Geneanet record, NULL
otherwise. Groundwork for grouping matches against
those sources per parish / place instead of per transcriber.

- `ADD COLUMN` (nullable, no default) is metadata-only; safe online.
- Run it **before** deploying the API code: the ORM models include the
  column, so search would fail against a DB without it.
- Values come from the data: ged-tools' `matricula_to_json.py` /
  `geneanet_to_json.py` write `source_unit` into the record JSON and the
  import copies it. Rows imported before that keep whatever the import
  last gave them, and get the new value when their contributor is next
  re-imported (`--force-contributor NAME` to do it now).
- Re-runnable.

```bash
docker compose exec -T db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"' \
  < core/backend/migrations/016_source_unit.sql
```

### 017 — `matches_by_person`

Partial btree `matches(record_a_id) WHERE record_type = 'person'`, for the
`same_as` lookup on person search (which other contributors' records are
matched to each hit on a page).

- `CREATE INDEX CONCURRENTLY` — no lock, safe online; pipe through psql
  (no transaction).
- Run before (or right after) deploying the API code. Without it `same_as`
  still works, just slowly.
- New installs get it from `import_to_db.py`. Re-runnable.

```bash
docker compose exec -T db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"' \
  < core/backend/migrations/017_matches_by_person.sql
```

### 018 — drop duplicate indexes

Migrations 003–006 renamed the trigram GIN indexes to `*_trgm_gin` and the
persons ext_id btree to `idx_person_contrib_ext`, but `import_to_db.py` kept
creating the old names, so every update import recreated them next to the
new ones: 15 GIN indexes and one btree stored twice (about 1.4 GiB on slo,
0.1 GiB on cro, Dec 2026), all of them maintained on every import.
`import_to_db.py` now uses the migration names (and also creates the three
indexes from 006 / 008 a `--drop-tables` rebuild used to miss); this file
drops the old copies, and the `ix_*` copies on `matricula_books` /
`geneanet_cemeteries` that `create_all()` added from `index=True` in
`models.py` (dropped there too).

- First `CREATE INDEX CONCURRENTLY IF NOT EXISTS` for each kept index, so a
  DB that never ran 003–006 keeps one copy; on one that did these are no-ops.
- Then `DROP INDEX CONCURRENTLY IF EXISTS` for each old name. Online, no
  table locks. Must run **outside** a transaction block. Re-runnable.

```bash
docker compose exec -T db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"' \
  < core/backend/migrations/018_drop_duplicate_indexes.sql
```

### Rollback

If the migration fails partway, the `BEGIN/COMMIT` block aborts the
whole thing — the table is untouched. If it commits but the API turns
out to misbehave, rolling back means restoring from the `pg_dump`
above and re-deploying the previous API image. There is no easy
in-place JSONB → TEXT downgrade because the new code wouldn't run
against a TEXT schema.
