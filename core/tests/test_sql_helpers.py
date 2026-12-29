"""Checks for the SQL date helpers that the import and the match run create.

has_day_precision() decides which dates count as full dates for the match
gates, and it is defined in three places (import_to_db.py, compute_matches.py
and migration 013). These tests read the regex straight from the sources, so
they need no database and no packages:

    python3 core/tests/test_sql_helpers.py      # or: pytest core/tests

Python's `re` stands in for PostgreSQL's regex engine here; the patterns use
only syntax the two share (\\s, \\d, alternation, anchors).
"""

import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parents[2]


def _sql_regex(path, func):
    """The `~*` pattern of `func` in a source file, as Postgres receives it."""
    src = (ROOT / path).read_text(encoding="utf-8")
    m = re.search(rf"FUNCTION {func}\(d text\).*?~\* '((?:[^']|'')*)'", src, re.S)
    assert m, f"{func} not found in {path}"
    pattern = m.group(1)
    if path.endswith("import_to_db.py"):
        # A plain (non-raw) Python string there: "\\s" is \s by the time it
        # reaches the database.
        pattern = pattern.encode().decode("unicode_escape")
    return pattern


DAY_PRECISION_SOURCES = [
    "core/tools/import_to_db.py",
    "core/tools/compute_matches.py",
    "core/backend/migrations/013_has_day_precision.sql",
]


def test_has_day_precision_is_defined_alike_everywhere():
    patterns = {p: _sql_regex(p, "has_day_precision") for p in DAY_PRECISION_SOURCES}
    assert len(set(patterns.values())) == 1, patterns


def test_has_day_precision_cases():
    rx = re.compile(_sql_regex("core/tools/compute_matches.py", "has_day_precision"), re.I)
    full = ["20 NOV 1892", "8 sep 1877", "08 SEP 1877", "19 JAN 1751/52", " 1 JUNE 1900 ", "31 DEC 1999"]
    not_full = [
        "1892", "NOV 1892", "ABT 6 FEB 1922", "BET 1935 AND 1942",
        "BET 22 NOV 1809 AND 5 FEB 1822", "FROM 26 AUG 1831 TO 7 SEP 1831",
        "0 MAY 1945", "32 JAN 1900", "15 FOO 1900", "",
    ]
    for d in full:
        assert rx.search(d), f"should be a full date: {d!r}"
    for d in not_full:
        assert not rx.search(d), f"should not be a full date: {d!r}"


def test_date_qualifier_ranges_are_approximate():
    rx = re.compile(
        _sql_regex("core/tools/compute_matches.py", "date_qualifier").replace(r"\y", r"\b"), re.I
    )
    # The first pattern in date_qualifier is BEF; check the approx one instead.
    src = (ROOT / "core/tools/compute_matches.py").read_text(encoding="utf-8")
    approx = re.search(r"WHEN COALESCE\(d, ''\) ~\* '([^']*)' THEN 1", src).group(1)
    approx_rx = re.compile(approx.replace(r"\y", r"\b"), re.I)
    for d in ["ABT 1850", "BET 1935 AND 1942", "FROM 1900 TO 1910", "CA 1800", "~1850"]:
        assert approx_rx.search(d), d
    for d in ["1850", "15 MAR 1875", "CATHERINE"]:
        assert not approx_rx.search(d), d
    assert rx.search("BEF 1900") and not rx.search("1900")


if __name__ == "__main__":
    tests = [(n, f) for n, f in sorted(globals().items()) if n.startswith("test_")]
    for name, fn in tests:
        fn()
        print(f"ok  {name}")
    print(f"{len(tests)} passed")
