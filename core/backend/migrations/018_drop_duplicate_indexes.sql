-- 018_drop_duplicate_indexes.sql
--
-- Migrations 003-006 renamed the trigram GIN indexes to *_trgm_gin and the
-- persons ext_id btree to idx_person_contrib_ext, but import_to_db.py kept
-- creating them under the old names, so every update import put the old
-- ones back next to the new: 15 GIN indexes and one btree stored twice
-- (about 1.4 GiB on slo in Dec 2026), each one slowing every import.
-- import_to_db.py now uses the migration names; this drops the old copies.
--
-- The CREATE ... IF NOT EXISTS first makes sure each kept index exists, so
-- a DB that never ran 003-006 doesn't lose its only copy. On a DB that did,
-- they are no-ops.
--
-- CREATE / DROP INDEX CONCURRENTLY can't run inside a transaction block and
-- don't block reads or writes. Re-runnable via IF [NOT] EXISTS.
--
-- Usage:
--   docker compose exec -T db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"' \
--     < core/backend/migrations/018_drop_duplicate_indexes.sql

\set ON_ERROR_STOP on
\timing on

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_person_name_trgm_gin           ON persons  USING gin (name gin_trgm_ops);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_person_surname_trgm_gin        ON persons  USING gin (surname gin_trgm_ops);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_person_alt_surname_trgm_gin    ON persons  USING gin (alt_surname gin_trgm_ops);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_person_place_of_birth_trgm_gin ON persons  USING gin (place_of_birth gin_trgm_ops);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_person_place_of_death_trgm_gin ON persons  USING gin (place_of_death gin_trgm_ops);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_person_contributor_trgm_gin    ON persons  USING gin (contributor gin_trgm_ops);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_family_h_surname_trgm_gin      ON families USING gin (husband_surname gin_trgm_ops);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_family_w_surname_trgm_gin      ON families USING gin (wife_surname gin_trgm_ops);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_family_h_alt_surname_trgm_gin  ON families USING gin (husband_alt_surname gin_trgm_ops);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_family_w_alt_surname_trgm_gin  ON families USING gin (wife_alt_surname gin_trgm_ops);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_family_h_name_trgm_gin         ON families USING gin (husband_name gin_trgm_ops);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_family_w_name_trgm_gin         ON families USING gin (wife_name gin_trgm_ops);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_family_place_of_marriage_trgm_gin ON families USING gin (place_of_marriage gin_trgm_ops);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_family_contributor_trgm_gin    ON families USING gin (contributor gin_trgm_ops);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_family_children_list_trgm_gin
    ON families USING gin ((children_list::text) gin_trgm_ops);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_person_contrib_ext
    ON persons (contributor, ext_id) WHERE ext_id IS NOT NULL AND ext_id <> '';

DROP INDEX CONCURRENTLY IF EXISTS idx_person_name_trgm;
DROP INDEX CONCURRENTLY IF EXISTS idx_person_surname_trgm;
DROP INDEX CONCURRENTLY IF EXISTS idx_person_alt_surname_trgm;
DROP INDEX CONCURRENTLY IF EXISTS idx_person_place_of_birth_trgm;
DROP INDEX CONCURRENTLY IF EXISTS idx_person_place_of_death_trgm;
DROP INDEX CONCURRENTLY IF EXISTS idx_person_contributor_trgm;
DROP INDEX CONCURRENTLY IF EXISTS idx_family_h_surname_trgm;
DROP INDEX CONCURRENTLY IF EXISTS idx_family_w_surname_trgm;
DROP INDEX CONCURRENTLY IF EXISTS idx_family_h_alt_surname_trgm;
DROP INDEX CONCURRENTLY IF EXISTS idx_family_w_alt_surname_trgm;
DROP INDEX CONCURRENTLY IF EXISTS idx_family_h_name_trgm;
DROP INDEX CONCURRENTLY IF EXISTS idx_family_w_name_trgm;
DROP INDEX CONCURRENTLY IF EXISTS idx_family_place_of_marriage_trgm;
DROP INDEX CONCURRENTLY IF EXISTS idx_family_contributor_trgm;
DROP INDEX CONCURRENTLY IF EXISTS idx_family_children_list_trgm;
DROP INDEX CONCURRENTLY IF EXISTS idx_person_contrib_ext_id;
