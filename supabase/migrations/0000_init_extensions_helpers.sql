-- =============================================================================
-- Migration 0000 — Extensions & shared helpers
-- Project: RHub v2.0 (plataforma interna de gestão estratégica — RH Cursos)
-- Author:  @data-engineer (Dara)  Date: 2026-06-24
-- Source:  docs/architecture/architecture.md §12.1 (handoff @architect Aria)
-- =============================================================================
-- NFR4 GATE STATUS: NOT GATED.
--   Foundational infra (extensions, generic helpers). Safe to apply.
-- =============================================================================
-- Idempotent: safe to run multiple times.
-- =============================================================================

BEGIN;

-- pgcrypto provides gen_random_uuid() (used as PK default everywhere).
-- On Supabase this lives in the `extensions` schema by convention.
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

-- -----------------------------------------------------------------------------
-- Helper: touch_updated_at()
-- Generic BEFORE UPDATE trigger fn to keep an `updated_at` column current.
-- Attached selectively (only tables that carry updated_at).
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

COMMENT ON FUNCTION public.touch_updated_at() IS
  'Generic BEFORE UPDATE trigger: sets updated_at = now(). RHub v2.0.';

COMMIT;
