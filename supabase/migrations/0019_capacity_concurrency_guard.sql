-- =============================================================================
-- Migration 0019 — Serialize daily capacity unavailability validation
-- Project: RHub v2.0    Author: @data-engineer (Dara)   Date: 2026-08-11
-- Source: CodeRabbit finding on Story 5.2 / migration 0016
-- =============================================================================

BEGIN;

CREATE OR REPLACE FUNCTION public.validar_indisponibilidade_capacidade()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_limite_diario numeric;
  v_total_dia numeric;
BEGIN
  -- Serialize inserts/updates for the same collaborator before calculating the
  -- daily total. Without this row lock, concurrent transactions could both
  -- observe the previous total and together exceed the daily allowance.
  SELECT jornada_semanal_horas / 5.0
  INTO v_limite_diario
  FROM public.colaborador_capacidade
  WHERE id = NEW.colaborador_id
    AND NEW.data >= vigencia_inicio
    AND (vigencia_fim IS NULL OR NEW.data <= vigencia_fim)
  FOR NO KEY UPDATE;

  SELECT COALESCE(sum(horas), 0)
  INTO v_total_dia
  FROM public.indisponibilidade_capacidade
  WHERE colaborador_id = NEW.colaborador_id
    AND data = NEW.data
    AND id IS DISTINCT FROM NEW.id;

  IF v_limite_diario IS NULL OR v_total_dia + NEW.horas > v_limite_diario THEN
    RAISE EXCEPTION 'indisponibilidade_excede_jornada_diaria_media'
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$;

COMMENT ON FUNCTION public.validar_indisponibilidade_capacidade() IS
  'Validates the daily unavailable-hours ceiling while serializing concurrent writes per collaborator.';

COMMIT;

-- =============================================================================
-- ROLLBACK (manual, forward-only repository)
-- Reapply the function body from migration 0016 without FOR NO KEY UPDATE.
-- =============================================================================
