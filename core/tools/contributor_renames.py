"""Recognises a renamed contributor: one that disappears from the index while
another appears in the same update, so the statistics history can follow it
to its new name instead of showing one source leaving and another arriving.

Shared by import_to_db.py (renames going forward) and
backfill_stats_history.py (renames in the data repo's history). No
dependencies, as the backfill runs with ged-tools' Python.
"""

import unicodedata

SPECIAL_SUFFIXES = ("-matricula", "-geneanet", "-military")


def fold_name(name):
    """Case- and accent-insensitive form: "Šterman" and "Sterman" agree."""
    decomposed = unicodedata.normalize("NFKD", name or "")
    return "".join(c for c in decomposed if not unicodedata.combining(c)).casefold()


def source_kind(name):
    """'tree' or the special suffix ("-matricula", ...)."""
    for suffix in SPECIAL_SUFFIXES:
        if name.endswith(suffix):
            return suffix
    return "tree"


def _same(gone, new):
    """Whether `new` looks like `gone` under another name. Each is a dict
    with last_modified / persons / families."""
    if gone["last_modified"] and gone["last_modified"] == new["last_modified"]:
        return True  # the same data file
    if fold_name(gone["name"]) == fold_name(new["name"]):
        return True  # only diacritics or case changed
    # The same tree, re-saved under another name.
    return bool(gone["persons"] or gone["families"]) and (
        gone["persons"], gone["families"]) == (new["persons"], new["families"])


def detect_renames(gone, new):
    """{old_name: new_name} for the contributors in `gone` (left the index)
    that reappear in `new` (joined in the same update). Both are lists of
    dicts with name / last_modified / persons / families. A pair counts only
    when it is unambiguous both ways and of the same kind (a tree, a
    -matricula index, ...): Matricula indexes, for one, often share a
    last_modified, and a guess would merge two genealogists' histories."""
    candidates = {
        g["name"]: [n["name"] for n in new if source_kind(n["name"]) == source_kind(g["name"]) and _same(g, n)]
        for g in gone
    }
    claimed = {}
    for old, names in candidates.items():
        for n in names:
            claimed.setdefault(n, []).append(old)
    return {
        old: names[0]
        for old, names in candidates.items()
        if len(names) == 1 and len(claimed[names[0]]) == 1
    }
