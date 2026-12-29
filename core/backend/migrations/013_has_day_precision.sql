-- 013_has_day_precision.sql
--
-- Adds has_day_precision(text), a SQL helper used by compute_matches.py to
-- detect a full "DD MON YYYY"-style date (as opposed to a bare year or
-- month+year, a qualified date like "ABT 20 NOV 1892" or a range like
-- "BET 1935 AND 1942"; a dual-dated year "19 JAN 1751/52" counts). Used to give an exact full-date match (e.g. both sides record
-- "20 NOV 1892") a stronger confidence bonus than a year-only coincidence
-- (both sides only know "1892").
--
-- Plain CREATE OR REPLACE FUNCTION — no locks, instant, safe to run online
-- with the API up. Re-runnable.

CREATE OR REPLACE FUNCTION has_day_precision(d text) RETURNS boolean
    LANGUAGE sql IMMUTABLE PARALLEL SAFE AS
$$ SELECT COALESCE(d, '') ~* '^\s*(0?[1-9]|[12][0-9]|3[01])\s+(JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|SEPT|OCT|NOV|DEC|JANUARY|FEBRUARY|MARCH|APRIL|JUNE|JULY|AUGUST|SEPTEMBER|OCTOBER|NOVEMBER|DECEMBER)\s+\d{4}(/\d{1,2})?\s*$' $$;
