#!/usr/bin/env python3
"""Rebuilds the index's size history from the git history of its data repo,
as a CSV for `stats_snapshot.py --load`.

The data repo (srd-indeks for slo) commits `output/metadata.json` with every
data update, so each commit is the index's state on that day. This writes one
snapshot per day that has a commit — the last commit of the day — with every
contributor's persons / families / links counts. Match counts cannot be
backfilled; those columns stay empty.

A tree's counts change only when its GEDCOM does. Each version of a tree
(its `last_modified`, the GEDCOM's date) gets the counts of the newest
commit that carries it: ged-tools' filtering changed over the year, and the
same unchanged GEDCOM was counted differently after each re-conversion,
which would otherwise show as growth or shrinkage nobody caused. Not so for
the -matricula / -geneanet / -military indexes: their last_modified is not
the date of their content (cemeteries were moved between transcribers under
an unchanged one), so they keep each commit's own counts.

A tree's history is also capped from above by its later counts: no day
shows more persons (families, links) than any later day. During 2026 the
privacy filtering became stricter, and versions converted before that
counted living persons the later ones leave out, so a tree seemed to grow
and then shrink. The lower, later number is the comparable one.

Older commits (before 2026-05-10 on slo) used a previous metadata format
whose births_count / deaths_count are not comparable with today's
persons_count. A version that only exists in that format is converted again
with the current ged-tools (`gedcom_cleaner --preset index_cleanup_sgi`, then
`gedcom_to_json`) from the input GEDCOM committed alongside it.

A renamed contributor (one that leaves while another arrives in the same
commit, recognised by contributor_renames.py) keeps its whole history under
its latest name; `--rename OLD=NEW` adds one the detection misses.

Runs locally, not in the container: it needs the data repo's git history and
a ged-tools checkout (run it with ged-tools' Python, which has its
dependencies). Writes nothing in either repo.

Usage:
    ~/Work/rod/ged-tools/.venv/bin/python core/tools/backfill_stats_history.py \\
        --data-repo ~/Work/srd/srd-indeks --ged-tools ~/Work/rod/ged-tools \\
        --until 2026-12-27 --out stats-history.csv
"""

import argparse
import csv
import json
import os
import subprocess
import sys
import tempfile
import unicodedata

from contributor_renames import detect_renames, source_kind

METADATA = "output/metadata.json"


def git(repo, *args, binary=False):
    out = subprocess.run(
        ["git", "-c", "core.quotePath=false", "-C", repo, *args], capture_output=True, check=True
    ).stdout
    return out if binary else out.decode("utf-8")


def daily_commits(repo, since, until):
    """[(date, commit)] — the last commit touching metadata.json on each
    day (author date, in its own time zone), oldest first."""
    lines = git(
        repo, "log", "--reverse", "--format=%h %ad", "--date=format:%Y-%m-%d",
        "--", METADATA,
    ).split()
    per_day = {}
    for commit, day in zip(lines[::2], lines[1::2]):
        if (not since or day >= since) and (not until or day <= until):
            per_day[day] = commit
    return sorted(per_day.items())


def load_metadata(repo, commit):
    return json.loads(git(repo, "show", f"{commit}:{METADATA}", binary=True))


def is_new_format(entries):
    return bool(entries) and "persons_count" in entries[0]


def history_renames(all_commits, metas):
    """{old: new} for every contributor renamed between two consecutive
    commits (see contributor_renames.detect_renames). Counts of the old
    metadata format are not comparable, so there only last_modified and the
    folded name can tell."""
    def summary(entries):
        new_format = is_new_format(entries)
        return {
            e["contributor"]: {
                "name": e["contributor"],
                "last_modified": e.get("last_modified"),
                "persons": e.get("persons_count") if new_format else None,
                "families": e.get("families_count") if new_format else None,
            }
            for e in entries
        }

    renames = {}
    ordered = list(reversed(all_commits))  # oldest first
    for before, after in zip(ordered, ordered[1:]):
        a, b = summary(metas[before]), summary(metas[after])
        gone = [v for k, v in a.items() if k not in b]
        new = [v for k, v in b.items() if k not in a]
        if gone and new:
            renames.update(detect_renames(gone, new))
    return renames


def final_name(name, renames):
    """Follows a chain of renames (A -> B -> C) to the latest name."""
    seen = {name}
    while name in renames and renames[name] not in seen:
        name = renames[name]
        seen.add(name)
    return name


def cap_tree_counts(rows):
    """Lowers each tree's counts on a day to the lowest count it has on
    any later day (see the module docstring). `rows` are
    [day, name, persons, families, links, last_modified], in day order;
    changed in place."""
    by_name = {}
    for row in rows:
        if source_kind(row[1]) == "tree":
            by_name.setdefault(row[1], []).append(row)
    capped = 0
    for series in by_name.values():
        lowest = [None, None, None]
        for row in reversed(series):
            for i in range(3):
                v = row[2 + i]
                if lowest[i] is not None and v > lowest[i]:
                    row[2 + i] = lowest[i]
                    capped += 1
                else:
                    lowest[i] = v
    if capped:
        print(f"Capped {capped} tree count(s) to a later, lower value.", file=sys.stderr)


def contributor_id(stem):
    # gedcom_to_json's naming for a tree file ("novak-kos" -> "Novak-Kos").
    return unicodedata.normalize(
        "NFC", "-".join(p.lower().capitalize() for p in stem.split("-"))
    )


class Reconverter:
    """Converts a contributor's input GEDCOM, as committed, with the current
    ged-tools — the counts the new metadata format would have recorded."""

    def __init__(self, data_repo, ged_tools):
        self.repo = data_repo
        self.ged_tools = os.path.abspath(ged_tools)
        sys.path.insert(0, os.path.join(self.ged_tools, "tools"))
        import gedcom_to_json

        # Link classification may fetch the linked page; the counts don't
        # depend on it, so keep the backfill offline.
        gedcom_to_json._cached_link_type = lambda base_url: None
        gedcom_to_json._fetch_link_type = lambda url, base_url, context: None
        self.g2j = gedcom_to_json

    def input_path(self, commit, name):
        for path in git(self.repo, "ls-tree", "--name-only", commit, "input/").splitlines():
            stem, ext = os.path.splitext(os.path.basename(path))
            if ext.lower() == ".ged" and contributor_id(stem) == name:
                return path
        return None

    def counts(self, commit, name):
        path = self.input_path(commit, name)
        if not path:
            return None
        with tempfile.TemporaryDirectory() as tmp:
            raw = os.path.join(tmp, "raw.ged")
            fname = os.path.basename(path)
            filtered_dir = os.path.join(tmp, "filtered")
            out_dir = os.path.join(tmp, "output")
            os.makedirs(filtered_dir)
            os.makedirs(out_dir)
            with open(raw, "wb") as f:
                f.write(git(self.repo, "show", f"{commit}:{path}", binary=True))
            subprocess.run(
                [sys.executable, "tools/gedcom_cleaner.py", raw,
                 os.path.join(filtered_dir, fname), "--preset", "index_cleanup_sgi"],
                cwd=self.ged_tools, check=True, capture_output=True,
            )
            meta, _log = self.g2j._process_one_file(fname, True, {}, filtered_dir, out_dir)
        return meta["persons_count"], meta["families_count"], meta["links_count"]


def main():
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("--data-repo", required=True, help="Git checkout of the data repo.")
    parser.add_argument("--ged-tools", required=True, help="ged-tools checkout.")
    parser.add_argument("--since", help="First day to include (YYYY-MM-DD).")
    parser.add_argument("--until", help="Last day to include (YYYY-MM-DD).")
    parser.add_argument("--out", required=True, help="CSV to write.")
    parser.add_argument(
        "--cache",
        help="JSON file keeping re-converted versions' counts between runs "
        "(re-converting a large GEDCOM takes minutes). Default: OUT.cache.json",
    )
    parser.add_argument(
        "--rename",
        action="append",
        default=[],
        metavar="OLD=NEW",
        help="A rename the automatic detection misses (repeatable).",
    )
    args = parser.parse_args()

    days = daily_commits(args.data_repo, args.since, args.until)
    if not days:
        sys.exit("No commits of output/metadata.json in that range.")

    # Every commit, not only the daily ones: a version may have been
    # committed and replaced on the same day.
    all_commits = git(args.data_repo, "log", "--format=%h", "--", METADATA).split()
    metas = {c: load_metadata(args.data_repo, c) for c in all_commits}

    # A renamed contributor's whole history goes under its latest name.
    renames = history_renames(all_commits, metas)
    for pair in args.rename:
        old, sep, new = pair.partition("=")
        if not sep or not old or not new:
            sys.exit(f"--rename wants OLD=NEW, got {pair!r}")
        renames[unicodedata.normalize("NFC", old)] = unicodedata.normalize("NFC", new)
    for old in sorted(renames):
        new = final_name(old, renames)
        note = " (Unicode normalisation)" if unicodedata.normalize("NFC", old) == new else ""
        print(f"Rename: {old} -> {new}{note}", file=sys.stderr)
    # (contributor, last_modified) -> (persons, families, links). A tree
    # takes the newest commit carrying that version (all_commits is newest
    # first); an index only falls back on this for an old-format entry, and
    # then takes the oldest new-format commit, the nearest in time.
    known = {}
    for entries in metas.values():
        if is_new_format(entries):
            for e in entries:
                key = (final_name(e["contributor"], renames), e.get("last_modified"))
                counts = (e["persons_count"], e["families_count"], e.get("links_count", 0))
                if source_kind(key[0]) == "tree":
                    known.setdefault(key, counts)
                else:
                    known[key] = counts

    cache_path = args.cache or args.out + ".cache.json"
    cache = {}
    if os.path.exists(cache_path):
        with open(cache_path, encoding="utf-8") as f:
            cache = {tuple(k.split("\t", 1)): tuple(v) for k, v in json.load(f).items()}

    reconverter = None
    rows = []
    for day, commit in days:
        entries = metas[commit]
        for e in entries:
            # `orig` names the files of that commit, `name` the history.
            orig, lm = e["contributor"], e.get("last_modified")
            name = final_name(orig, renames)
            if source_kind(name) != "tree" and is_new_format(entries):
                counts = (e["persons_count"], e["families_count"], e.get("links_count", 0))
            elif (name, lm) in known:
                counts = known[(name, lm)]
            elif (orig, lm or "") in cache:
                counts = known[(name, lm)] = cache[(orig, lm or "")]
            else:
                # The commit that introduced this version carries its GEDCOM.
                first = next(
                    c for c in reversed(all_commits)
                    if any(x["contributor"] == orig and x.get("last_modified") == lm
                           for x in metas[c])
                )
                reconverter = reconverter or Reconverter(args.data_repo, args.ged_tools)
                print(f"Converting {orig} @ {lm} (commit {first})...", file=sys.stderr)
                counts = reconverter.counts(first, orig)
                if counts is None:
                    sys.exit(f"No input GEDCOM for {orig} in commit {first}.")
                known[(name, lm)] = counts
                cache[(orig, lm or "")] = counts
                with open(cache_path, "w", encoding="utf-8") as f:
                    json.dump({"\t".join(k): v for k, v in cache.items()}, f,
                              ensure_ascii=False, indent=1)
            rows.append([day, name, *counts, lm or ""])

    cap_tree_counts(rows)

    with open(args.out, "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["snapshot_date", "contributor", "persons_count",
                    "families_count", "links_count", "last_modified"])
        w.writerows(rows)

    print(f"Wrote {len(rows)} rows over {len(days)} days to {args.out}.", file=sys.stderr)
    for day, commit in days:
        day_rows = [r for r in rows if r[0] == day]
        print(f"  {day} {commit}: {len(day_rows):>4} contributors, "
              f"{sum(r[2] for r in day_rows):>9,} persons", file=sys.stderr)


if __name__ == "__main__":
    main()
