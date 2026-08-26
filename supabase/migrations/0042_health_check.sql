-- Migration 0042 — Operational canary without exposing protected tables

BEGIN;

CREATE OR REPLACE FUNCTION public.health_check()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = pg_catalog
AS $$
  SELECT true;
$$;

COMMENT ON FUNCTION public.health_check() IS
  'Minimal SQL canary for operational health checks; reads no application data.';

REVOKE ALL ON FUNCTION public.health_check() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.health_check() TO anon, authenticated, service_role;

COMMIT;
