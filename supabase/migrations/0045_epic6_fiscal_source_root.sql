-- Add the explicitly authorized fiscal backup as a separate provenance root.
-- Personal and visual backup roots remain outside the ingestion contract.
ALTER TABLE private_ingestion.source_file
  DROP CONSTRAINT IF EXISTS source_file_root_key_check;

ALTER TABLE private_ingestion.source_file
  ADD CONSTRAINT source_file_root_key_check
  CHECK (root_key IN ('01_RH-CURSOS_ATUAL', '02_RH-CURSOS_HISTORICO', '05_FISCAL_NFE'));
