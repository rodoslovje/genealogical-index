"""The schema lives in three places — models.py, import_to_db.py (setup_full and
setup_update) and core/backend/migrations/ — and they have drifted before:
migrations 003-006 renamed the trigram indexes while setup_update kept
creating the old names, so every update import put a second copy back
(about 1.4 GiB on slo, fixed by migration 018).

These checks read the sources only (no database, no packages):

    python3 core/tests/test_schema_sync.py      # or: pytest core/tests

- nothing import_to_db.py creates is dropped by a migration,
- every index the migrations leave in place is created by setup_full and by
  setup_update (an index only a migration makes is missing after
  --drop-tables),
- no column a migration drops is added back by the import.
"""

import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parents[2]
MIGRATIONS = sorted((ROOT / "core/backend/migrations").glob("[0-9][0-9][0-9]_*.sql"))
IMPORT = (ROOT / "core/tools/import_to_db.py").read_text(encoding="utf-8")

NAME = r"([a-z_][a-z_0-9]*)"
CREATE_INDEX = re.compile(rf"CREATE\s+(?:UNIQUE\s+)?INDEX\s+(?:CONCURRENTLY\s+)?(?:IF\s+NOT\s+EXISTS\s+)?{NAME}", re.I)
DROP_INDEX = re.compile(rf"DROP\s+INDEX\s+(?:CONCURRENTLY\s+)?(?:IF\s+EXISTS\s+)?(?:public\.)?{NAME}", re.I)
ADD_COLUMN = re.compile(rf"ALTER\s+TABLE\s+(?:IF\s+EXISTS\s+)?{NAME}\s+ADD\s+COLUMN\s+(?:IF\s+NOT\s+EXISTS\s+)?{NAME}", re.I)
DROP_COLUMN = re.compile(rf"ALTER\s+TABLE\s+(?:IF\s+EXISTS\s+)?{NAME}\s+DROP\s+COLUMN\s+(?:IF\s+EXISTS\s+)?{NAME}", re.I)


def _strip_sql_comments(sql):
    return re.sub(r"--[^\n]*", "", sql)


def _function_body(src, name):
    start = src.index(f"\ndef {name}(")
    nxt = re.search(r"\ndef ", src[start + 1:])
    return src[start: start + 1 + nxt.start()] if nxt else src[start:]


def _migration_state():
    """Index names alive / dropped after applying every migration in order,
    and the (table, column) pairs a migration drops for good."""
    alive, dropped = set(), set()
    cols_added, cols_dropped = set(), set()
    for path in MIGRATIONS:
        sql = _strip_sql_comments(path.read_text(encoding="utf-8"))
        events = [(m.start(), "c", m.group(1).lower()) for m in CREATE_INDEX.finditer(sql)]
        events += [(m.start(), "d", m.group(1).lower()) for m in DROP_INDEX.finditer(sql)]
        for _, kind, name in sorted(events):
            if kind == "c":
                alive.add(name)
                dropped.discard(name)
            else:
                alive.discard(name)
                dropped.add(name)
        col_events = [(m.start(), "a", (m.group(1).lower(), m.group(2).lower())) for m in ADD_COLUMN.finditer(sql)]
        col_events += [(m.start(), "d", (m.group(1).lower(), m.group(2).lower())) for m in DROP_COLUMN.finditer(sql)]
        for _, kind, col in sorted(col_events):
            if kind == "a":
                cols_added.add(col)
                cols_dropped.discard(col)
            else:
                cols_added.discard(col)
                cols_dropped.add(col)
    return alive, dropped, cols_dropped


def _import_indexes(func=None):
    src = _function_body(IMPORT, func) if func else IMPORT
    return {m.group(1).lower() for m in CREATE_INDEX.finditer(src)}


def test_import_creates_no_index_a_migration_drops():
    _, dropped, _ = _migration_state()
    revived = sorted(_import_indexes() & dropped)
    assert not revived, (
        f"import_to_db.py creates indexes a migration drops: {revived} — use the "
        "migration's new name in setup_full and setup_update"
    )


def test_every_migration_index_is_created_by_both_setups():
    alive, _, _ = _migration_state()
    for func in ("setup_full", "setup_update"):
        missing = sorted(alive - _import_indexes(func))
        assert not missing, f"{func} does not create {missing}, which the migrations leave in place"


def test_import_adds_no_column_a_migration_drops():
    _, _, cols_dropped = _migration_state()
    added = {(m.group(1).lower(), m.group(2).lower()) for m in ADD_COLUMN.finditer(IMPORT)}
    revived = sorted(added & cols_dropped)
    assert not revived, f"import_to_db.py adds columns a migration drops: {revived}"


if __name__ == "__main__":
    tests = [(n, f) for n, f in sorted(globals().items()) if n.startswith("test_")]
    for name, fn in tests:
        fn()
        print(f"ok  {name}")
    print(f"{len(tests)} passed")
