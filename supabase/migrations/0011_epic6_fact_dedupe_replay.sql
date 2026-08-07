-- Migration 0011 — deterministic fact dedupe across extractor replays

BEGIN;

ALTER TABLE warehouse.fact_record
  DROP CONSTRAINT IF EXISTS fact_record_dedupe_key_extraction_attempt_id_key;
ALTER TABLE warehouse.fact_record
  ADD CONSTRAINT fact_record_dedupe_key_key UNIQUE (dedupe_key);

COMMIT;
