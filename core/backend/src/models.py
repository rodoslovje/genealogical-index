from sqlalchemy import Column, Integer, Text, Float, DateTime, SmallInteger
from sqlalchemy.dialects.postgresql import JSONB, ARRAY
import datetime
from .database import Base


class Person(Base):
    __tablename__ = "persons"

    id = Column(Integer, primary_key=True, index=True)
    ext_id = Column(Text)
    name = Column(Text, index=True)
    surname = Column(Text, index=True)
    alt_surname = Column(Text)
    sex = Column(Text)
    date_of_birth = Column(Text)
    birth_year = Column(SmallInteger)
    place_of_birth = Column(Text)
    date_of_baptism = Column(Text)
    place_of_baptism = Column(Text)
    date_of_death = Column(Text)
    death_year = Column(SmallInteger)
    place_of_death = Column(Text)
    date_of_burial = Column(Text)
    burial_year = Column(SmallInteger)
    place_of_burial = Column(Text)
    parents_list = Column(JSONB, nullable=True)
    partners_list = Column(JSONB, nullable=True)
    notes = Column(Text)
    contributor = Column(Text, index=True)
    links = Column(JSONB)
    # Parish (-matricula) or cemetery place (-geneanet) of the record, from
    # the record JSON written by ged-tools; NULL for every other source.
    source_unit = Column(Text, nullable=True)


class Family(Base):
    __tablename__ = "families"

    id = Column(Integer, primary_key=True, index=True)
    husband_ext_id = Column(Text)
    husband_name = Column(Text, index=True)
    husband_surname = Column(Text, index=True)
    husband_alt_surname = Column(Text)
    husband_birth = Column(Text)
    husband_birth_year = Column(SmallInteger)
    wife_ext_id = Column(Text)
    wife_name = Column(Text, index=True)
    wife_surname = Column(Text, index=True)
    wife_alt_surname = Column(Text)
    wife_birth = Column(Text)
    wife_birth_year = Column(SmallInteger)
    date_of_marriage = Column(Text)
    marriage_year = Column(SmallInteger)
    place_of_marriage = Column(Text)
    children_list = Column(JSONB)
    husband_parents = Column(JSONB)
    wife_parents = Column(JSONB)
    notes = Column(Text)
    contributor = Column(Text, index=True)
    links = Column(JSONB)
    source_unit = Column(Text, nullable=True)


class Contributor(Base):
    __tablename__ = "contributors"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(Text, unique=True, index=True)
    last_modified = Column(Text)
    persons_count = Column(Integer, default=0)
    families_count = Column(Integer, default=0)
    links_count = Column(Integer, default=0)
    intro = Column(Text, nullable=True)
    # Real name behind the contributor key ("Golli" -> "Bojan Golli"). Only
    # ever surfaced by the API for genealogists marked deceased — see
    # crud._compute_contributors.
    full_name = Column(Text, nullable=True)
    # Set for genealogists who have passed away. Free-form so partial dates
    # work: "1948-2024", "2024", or just "true" when no years are known.
    deceased = Column(Text, nullable=True)
    memorial_url = Column(Text, nullable=True)


class MatchJob(Base):
    """One contributor pair to (re)compute; the same shape as the table
    import_to_db.py creates, so create_all() on a fresh DB doesn't leave a
    one-column match_jobs that queuing pairs then fails on."""

    __tablename__ = "match_jobs"

    contributor_a = Column(Text, primary_key=True)
    contributor_b = Column(Text, primary_key=True)
    status = Column(Text, nullable=False, default="pending")
    queued_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.datetime.now(datetime.timezone.utc),
    )
    completed_at = Column(DateTime(timezone=True), nullable=True)


class Match(Base):
    __tablename__ = "matches"

    id = Column(Integer, primary_key=True, index=True)
    contributor_a = Column(Text, index=True)
    contributor_b = Column(Text, index=True)
    record_type = Column(Text)
    record_a_id = Column(Integer)
    record_b_id = Column(Integer)
    confidence = Column(Float)
    match_fields = Column(Text)
    # Folded surnames carried by the pair, from *both* sides. Denormalized by
    # compute_matches.py so the "which genealogists match me on this surname"
    # filter can group over `matches` alone, without joining back to
    # persons/families. Nullable: rows predating migration 015 have no value
    # until the next full recompute.
    surnames = Column(ARRAY(Text), nullable=True)
    computed_at = Column(
        DateTime, default=lambda: datetime.datetime.now(datetime.timezone.utc)
    )


class MatriculaBook(Base):
    __tablename__ = "matricula_books"

    id = Column(Integer, primary_key=True)
    contributor = Column(Text)  # indexed by import_to_db.py (idx_*_contributor)
    name = Column(Text)
    parish = Column(Text)
    type = Column(Text)
    date = Column(Text)
    count = Column(Integer, default=0)
    url = Column(Text)
    last_modified = Column(Text)


class GeneanetCemetery(Base):
    __tablename__ = "geneanet_cemeteries"

    id = Column(Integer, primary_key=True)
    # Base contributor name (no -geneanet suffix), like MatriculaBook.
    contributor = Column(Text)  # indexed by import_to_db.py (idx_*_contributor)
    # Geneanet account that uploaded the cemetery. Kept for admin use only —
    # never returned by the API.
    username = Column(Text)
    name = Column(Text)
    place = Column(Text)
    type = Column(Text)
    lat = Column(Float)
    lon = Column(Float)
    persons_count = Column(Integer, default=0)
    families_count = Column(Integer, default=0)
    graves_count = Column(Integer, default=0)
    url = Column(Text)
