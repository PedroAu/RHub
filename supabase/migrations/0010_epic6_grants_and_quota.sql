-- Migration 0010 — Epic 6 API schema grants and least-privilege pipeline access

BEGIN;

GRANT USAGE ON SCHEMA private_ingestion, knowledge, warehouse TO authenticated, service_role;
GRANT SELECT ON ALL TABLES IN SCHEMA private_ingestion, knowledge, warehouse TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA private_ingestion, knowledge, warehouse TO service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA private_ingestion, knowledge, warehouse TO service_role;

ALTER DEFAULT PRIVILEGES IN SCHEMA private_ingestion, knowledge, warehouse
  GRANT SELECT ON TABLES TO authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA private_ingestion, knowledge, warehouse
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO service_role;

COMMIT;
