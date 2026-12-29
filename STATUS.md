# STATUS — genealogical-index
_Updated 2026-12-29_

Monorepo for indeks.rodoslovje.si (SRD) and indeks.rodoslovlje.hr. Rules: `CLAUDE.md`.
Last work: matches split into sections (trees / Matricula by parish / cemeteries
by place / military), counting the tree only (15. 10.); `source_unit` on every
special-source record, now written by ged-tools'
converters instead of an import-time SQL pass (24. 10.); public MCP server at
`/mcp` (README §8), SQLAlchemy 2.1 + psycopg 3, Vite 8.3; GEDCOM date qualifiers
shown short (~ < > x–y) with tap tooltips, row icons tappable (31. 10.);
search ranked best hit first + `X-Total-Count`, `skip`, `exclude_contributor`
on the advanced searches, `same_as=true` on person search (also MCP, with `total`, `url`, new `get_person`), for GED Merge's
index hints (17. 11.); `include_undated` on the advanced searches (18. 11.).
cro upgraded to current main 19. 11. (migrations 002–008 + 015–017, API
rebuild, web) — both sites now run the same code.
Code review (CODE_REVIEW.md, untracked) worked off in PRs #5–#8 (28.–29. 12.):
dual-dated full dates, import safety (no delete before files are checked,
pairs queued with the import), API bounds, search races, pedigree collapse,
duplicate indexes (migration 018), keyboard access. `core/tests/` holds
dependency-free source checks (schema sync, date helpers).

**Next**
- [ ] Deploy PRs #5–#8 (merged, not on production) to slo and cro, with
      the user's go-ahead: `pg_dump`, `git pull`, migration 018 (online),
      API restart, web build + rsync; then the duplicate-index query
      (migrations/README.md) must return 0 rows (frees ~1.4 GiB on slo).
      `MATCH_COLUMN_SCHEMA_VERSION` 2 → the next match run is a full
      recompute; afterwards `audit_matches.py`
- [ ] Statistics page (`?t=stats`) + year in review + search-type switcher
      deployed to slo and cro 27. 12. (cro: history starts with the
      27. 12. baseline snapshot; backup cgi-pre-stats-2026-12-27.sql.gz).
      Overview counts the current year; on 1. 1. 2027 it restarts as 2027
      and review 2026 goes public by itself (API `review_years`);
      preview via `?t=stats&y=2026&preview=1`. Check its numbers once more
      on 1. 1. ("Tudi v drugem viru" fills from the first match run)
- [ ] SIstory WW1 + WW2 victims (`SIstory-WW1-military` 33 501 persons,
      `SIstory-WW2-military` 101 611, no families) converted 22.–23. 11.: sync +
      `import_to_db --mode update` on slo, `trigger_matches`, then
      `audit_matches` (first sources in `DATED_MILITARY`)
- [ ] Watch ranked-search speed: fuzzy `surname=Novak` on slo 3.5 s cold,
      0.5 s warm (17. 11.); EXPLAIN ANALYZE if it grows
- [ ] MCP is deployed on both sites: decide on an announcement
- [ ] MCP tools for trees / compare / match detail, once they check the JWT
- [ ] MCP ideas not done: Matricula / cemetery catalogue tool, batch search
- [ ] Re-convert slo Matricula + Geneanet with ged-tools `--mode full` so every
      JSON carries `source_unit` (no re-import needed; cro has no special sources)
- [ ] Usability backlog from the 27. 9. review of the live site: `IDEAS.md`
      (first up: silent 999-row search cap, search panel closing after every search)

**Decided**
- Schema changes touch models.py, both import setups and a migration together;
  `core/tests/test_schema_sync.py` enforces it (CLAUDE.md § Schema changes)
- Statistics history: one full snapshot of all contributors per changed day;
  backfill counts each (contributor, last_modified) once, with the newest
  commit's counts, so ged-tools filtering changes don't read as growth. slo
  history starts 5. 4. 2026 (data repo's first commit), cro starts at deploy.
  Only trees: an index's last_modified is not its content's date, so
  indexes keep each commit's counts
- Year in review is computed live from the snapshots (no frozen JSON): past
  days' snapshots never change. Shown only once the year is over, decided
  by the API's date; `preview=1` is an unlisted look-ahead
- Navbar: Search / Sources / Statistics; General / Person / Family is a
  switcher at the top of the search panel (`?t=` URLs unchanged)
- Renamed contributors carry their history to the new name (auto-detected
  when unambiguous: same last_modified / folded name / counts; else
  `stats_snapshot.py --rename`)
- SIstory WW1 / WW2 victims are `-military` sources for display, but gated as
  a GEDCOM (`DATED_MILITARY`): their dates are recorded, not age-derived
- MCP is public and exposes only what logged-out visitors see; no premium data
- DB driver psycopg 3 with `ClientCursor` (client-side binding, as psycopg2)
- Matches are for trees: only tree contributors get a Matches section, and it
  counts the tree's own matches only (not those of the genealogist's indexes);
  exception (23. 11.): a stand-alone military source lists its matching trees
- Matricula / cemetery matches: one row per parish / place across all transcribers
- Geneanet groups by cemetery *place* (postcode dropped), not cemetery
- `source_unit` is set in the record JSON by ged-tools, never derived at import
- Dates: short form for display only; sort, search, exports keep the raw GEDCOM
- `srd-tokens.css` / `srd.css` shared verbatim with genetic-atlas
- Person search may show *which* records are matched (`same_as`: contributor
  + ext_id) publicly; confidence and field detail stay behind the login
- Search results are ordered by relevance (exact field, trigram similarity,
  year distance, id), not left to the planner
- CORS: per-site allow-list (site + gedmerge.com) plus dev origins
  (localhost / LAN / Tailscale); unset = any origin
- Per-site config under `sites/<slo|cro|test>/`
- cro server: `root@indeks.rodoslovlje.hr`, repo `/var/cgi/genealogical-index`,
  web root `/var/caddy/sites/cgi/` (README's `/var/www/sites/cgi` is wrong for
  it), DB backups in `/var/cgi/backups/`
