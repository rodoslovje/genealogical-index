#!/usr/bin/env python3
"""Daily snapshots of every contributor's size, the history behind the
index's growth statistics (year in review, growth charts).

The contributors table only ever holds the current state: an import
overwrites the counts and a recompute rewrites the matches. So the state is
copied into `stats_snapshots`, one row per contributor per day, whenever it
changes:

- `import_to_db.py` takes one after an import that changed something (and
  on its first run, so a site starts with a baseline);
- `compute_matches.py` takes one when a match run finishes, which also
  records the match columns.

A snapshot is the whole index as of that day — every contributor, changed or
not — so the state on any date is simply the latest snapshot on or before it,
and a contributor missing from it had been removed. A second snapshot on the
same day replaces the first.

Match columns (`matched_persons`, `match_partners`) are only meaningful when
no match job is pending: an import deletes an updated contributor's matches
and the run that restores them may finish the next day. While jobs are
queued, running, or left 'stopped' / 'error' by an unfinished run, each
contributor's match columns are carried forward from
their latest earlier snapshot instead (NULL if there is none).

A renamed contributor keeps its history: when a snapshot finds a
contributor gone since the previous one and another new, and
contributor_renames.py recognises them as the same source, the old name's
rows move to the new name. `--rename OLD NEW` does it by hand for a rename
the detection misses.

`stats_snapshots` is history that cannot be rebuilt from the data, so
`import_to_db.py --drop-tables` leaves it alone.

Usage:
    # Take a snapshot now
    docker compose exec api python tools/stats_snapshot.py

    # Load a history written by backfill_stats_history.py (replaces the
    # snapshots of every date the file contains)
    docker compose exec api python tools/stats_snapshot.py --load data/stats-history.csv

    # List the snapshots
    docker compose exec api python tools/stats_snapshot.py --list

    # Move a renamed contributor's history to its new name
    docker compose exec api python tools/stats_snapshot.py --rename Novak Novak-J
"""

import argparse
import csv
import os
import sys
import unicodedata

from sqlalchemy import text

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from contributor_renames import detect_renames  # noqa: E402

SNAPSHOT_DDL = """
    CREATE TABLE IF NOT EXISTS stats_snapshots (
        snapshot_date   DATE    NOT NULL,
        contributor     TEXT    NOT NULL,
        persons_count   INTEGER NOT NULL DEFAULT 0,
        families_count  INTEGER NOT NULL DEFAULT 0,
        links_count     INTEGER NOT NULL DEFAULT 0,
        last_modified   TEXT,
        -- Distinct own person records with at least one match, and the
        -- contributors they match (raw names, suffixes not folded). NULL
        -- when unknown: backfilled history, or no earlier value to carry.
        matched_persons INTEGER,
        match_partners  TEXT[],
        PRIMARY KEY (snapshot_date, contributor)
    );
    -- A genealogist's history (/api/contributors/{name}/history).
    CREATE INDEX IF NOT EXISTS idx_stats_snapshots_contributor
        ON stats_snapshots (contributor, snapshot_date);
"""

# Matches are stored in both directions, so grouping on contributor_a sees
# every contributor's own matches.
_INSERT_WITH_MATCHES = """
    WITH m AS (
        SELECT contributor_a AS contributor,
               COUNT(DISTINCT record_a_id) FILTER (WHERE record_type = 'person')
                   AS matched_persons,
               ARRAY_AGG(DISTINCT contributor_b ORDER BY contributor_b)
                   AS match_partners
        FROM matches
        GROUP BY contributor_a
    )
    INSERT INTO stats_snapshots
        (snapshot_date, contributor, persons_count, families_count,
         links_count, last_modified, matched_persons, match_partners)
    SELECT :day, c.name, COALESCE(c.persons_count, 0),
           COALESCE(c.families_count, 0), COALESCE(c.links_count, 0),
           c.last_modified,
           COALESCE(m.matched_persons, 0),
           COALESCE(m.match_partners, ARRAY[]::text[])
    FROM contributors c
    LEFT JOIN m ON m.contributor = c.name
"""

_INSERT_CARRY_MATCHES = """
    INSERT INTO stats_snapshots
        (snapshot_date, contributor, persons_count, families_count,
         links_count, last_modified, matched_persons, match_partners)
    SELECT :day, c.name, COALESCE(c.persons_count, 0),
           COALESCE(c.families_count, 0), COALESCE(c.links_count, 0),
           c.last_modified, prev.matched_persons, prev.match_partners
    FROM contributors c
    LEFT JOIN LATERAL (
        SELECT s.matched_persons, s.match_partners
        FROM stats_snapshots s
        WHERE s.contributor = c.name AND s.snapshot_date < :day
        ORDER BY s.snapshot_date DESC
        LIMIT 1
    ) prev ON TRUE
"""


def ensure_table(conn):
    conn.execute(text(SNAPSHOT_DDL))


def has_snapshots(conn):
    ensure_table(conn)
    return conn.execute(text("SELECT EXISTS (SELECT 1 FROM stats_snapshots)")).scalar()


def rename_history(conn, old, new):
    """Moves `old`'s snapshots to `new`. On a day both names have a row
    (should not happen for a true rename), the new name's row wins.
    Returns the number of rows moved. Does not commit."""
    ensure_table(conn)
    params = {"old": old, "new": new}
    conn.execute(
        text(
            "DELETE FROM stats_snapshots o WHERE o.contributor = :old AND EXISTS ("
            "  SELECT 1 FROM stats_snapshots n "
            "  WHERE n.contributor = :new AND n.snapshot_date = o.snapshot_date)"
        ),
        params,
    )
    return conn.execute(
        text("UPDATE stats_snapshots SET contributor = :new WHERE contributor = :old"),
        params,
    ).rowcount


def _follow_renames(conn, day):
    """Detects contributors renamed since the latest snapshot before `day`
    and moves their history to the new name. Returns {old: new}."""
    prev_day = conn.execute(
        text("SELECT MAX(snapshot_date) FROM stats_snapshots WHERE snapshot_date < :day"),
        {"day": day},
    ).scalar()
    if prev_day is None:
        return {}
    prev = {
        r[0]: {"name": r[0], "last_modified": r[1], "persons": r[2], "families": r[3]}
        for r in conn.execute(
            text(
                "SELECT contributor, last_modified, persons_count, families_count "
                "FROM stats_snapshots WHERE snapshot_date = :d"
            ),
            {"d": prev_day},
        )
    }
    cur = {
        r[0]: {"name": r[0], "last_modified": r[1], "persons": r[2] or 0, "families": r[3] or 0}
        for r in conn.execute(
            text("SELECT name, last_modified, persons_count, families_count FROM contributors")
        )
    }
    gone = [v for k, v in prev.items() if k not in cur]
    new = [v for k, v in cur.items() if k not in prev]
    renames = detect_renames(gone, new) if gone and new else {}
    for old, new_name in renames.items():
        rename_history(conn, old, new_name)
    return renames


def take_snapshot(conn):
    """Writes today's snapshot of every contributor (replacing one taken
    earlier today), after moving the history of contributors renamed since
    the previous snapshot. Does not commit. Returns (contributors,
    with_matches, renames)."""
    ensure_table(conn)
    day = conn.execute(text("SELECT CURRENT_DATE")).scalar()
    jobs_open = conn.execute(
        text(
            "SELECT EXISTS (SELECT 1 FROM match_jobs "
            "WHERE status IN ('pending', 'running', 'stopped', 'error'))"
        )
    ).scalar()
    conn.execute(
        text("DELETE FROM stats_snapshots WHERE snapshot_date = :day"), {"day": day}
    )
    # After the delete, so an earlier snapshot today is not the reference.
    renames = _follow_renames(conn, day)
    sql = _INSERT_CARRY_MATCHES if jobs_open else _INSERT_WITH_MATCHES
    n = conn.execute(text(sql), {"day": day}).rowcount
    return n, not jobs_open, renames


def _report(n, with_matches, renames):
    lines = [
        f"Statistics snapshot: {n} contributor(s)"
        + ("" if with_matches else " (match jobs unfinished — matches carried forward)")
    ]
    lines += [f"  history follows rename: {old} -> {new}" for old, new in sorted(renames.items())]
    return lines


def snapshot_quietly(conn, say=print):
    """take_snapshot + commit, for the import and the match run: a failure
    is reported, never raised, so it can't fail the run it follows."""
    try:
        result = take_snapshot(conn)
        conn.commit()
        for line in _report(*result):
            say(line)
    except Exception as e:  # noqa: BLE001 — reporting is the point
        conn.rollback()
        say(f"WARNING: statistics snapshot failed: {e}")


def _int(v):
    return int(v) if v not in (None, "") else 0


def load_csv(conn, path):
    """Loads a history CSV (columns snapshot_date, contributor,
    persons_count, families_count, links_count, last_modified). Every date
    in the file replaces that date's snapshot; other dates are untouched.
    Match columns are left NULL: there is no match history to backfill."""
    ensure_table(conn)
    with open(path, newline="", encoding="utf-8") as f:
        rows = [
            {
                "day": r["snapshot_date"],
                "contributor": r["contributor"],
                "persons": _int(r["persons_count"]),
                "families": _int(r["families_count"]),
                "links": _int(r["links_count"]),
                "lm": r.get("last_modified") or None,
            }
            for r in csv.DictReader(f)
        ]
    days = sorted({r["day"] for r in rows})
    conn.execute(
        text("DELETE FROM stats_snapshots WHERE snapshot_date = ANY(CAST(:days AS date[]))"),
        {"days": days},
    )
    if rows:
        conn.execute(
            text(
                "INSERT INTO stats_snapshots (snapshot_date, contributor, "
                "persons_count, families_count, links_count, last_modified) "
                "VALUES (:day, :contributor, :persons, :families, :links, :lm)"
            ),
            rows,
        )
    return len(days), len(rows)


def list_snapshots(conn):
    ensure_table(conn)
    return conn.execute(
        text(
            "SELECT snapshot_date, COUNT(*), SUM(persons_count), "
            "SUM(families_count), COUNT(matched_persons) "
            "FROM stats_snapshots GROUP BY snapshot_date ORDER BY snapshot_date"
        )
    ).fetchall()


def main():
    parser = argparse.ArgumentParser(
        description="Take, load or list statistics snapshots."
    )
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--load", metavar="CSV", help="Load a backfilled history.")
    group.add_argument("--list", action="store_true", help="List the snapshots.")
    group.add_argument(
        "--rename", nargs=2, metavar=("OLD", "NEW"),
        help="Move a renamed contributor's history to its new name.",
    )
    args = parser.parse_args()

    from trigger_matches import engine

    with engine.connect() as conn:
        if args.list:
            for day, n, persons, families, with_matches in list_snapshots(conn):
                print(
                    f"{day}  {n:>4} contributors  {persons:>9,} persons  "
                    f"{families:>8,} families"
                    + ("" if with_matches else "  (no match data)")
                )
        elif args.load:
            days, rows = load_csv(conn, args.load)
            conn.commit()
            print(f"Loaded {rows} row(s) over {days} day(s) from {args.load}.")
        elif args.rename:
            old, new = (unicodedata.normalize("NFC", n) for n in args.rename)
            moved = rename_history(conn, old, new)
            conn.commit()
            print(f"Moved {moved} snapshot row(s) from {old} to {new}.")
        else:
            result = take_snapshot(conn)
            conn.commit()
            print("\n".join(_report(*result)))


if __name__ == "__main__":
    main()
