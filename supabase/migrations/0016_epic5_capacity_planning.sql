-- =============================================================================
-- Migration 0016 — Epic 5.2: carga e capacidade por área
-- Source: docs/stories/5.2.capacidade-contratacao.story.md
--         docs/decisions/5.2-metrica-carga-area.md
-- =============================================================================

BEGIN;

DO $$
BEGIN
  IF to_regtype('public.area_capacidade') IS NULL THEN
    CREATE TYPE public.area_capacidade AS ENUM
      ('comercial', 'marketing', 'operacional', 'financeira');
  END IF;

  IF to_regtype('public.motivo_indisponibilidade') IS NULL THEN
    CREATE TYPE public.motivo_indisponibilidade AS ENUM
      ('feriado', 'ferias', 'ausencia', 'bloqueio');
  END IF;
END;
$$;

CREATE TABLE IF NOT EXISTS public.colaborador_capacidade (
  id                       uuid PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
  nome                     text NOT NULL CHECK (length(btrim(nome)) BETWEEN 1 AND 160),
  area                     public.area_capacidade NOT NULL,
  jornada_semanal_horas    numeric(6,2) NOT NULL
    CHECK (jornada_semanal_horas > 0 AND jornada_semanal_horas <= 168),
  vigencia_inicio          date NOT NULL DEFAULT current_date,
  vigencia_fim             date,
  ativo                    boolean NOT NULL DEFAULT true,
  created_at               timestamptz NOT NULL DEFAULT now(),
  updated_at               timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT colaborador_capacidade_vigencia_check
    CHECK (vigencia_fim IS NULL OR vigencia_fim >= vigencia_inicio)
);

CREATE TABLE IF NOT EXISTS public.indisponibilidade_capacidade (
  id                uuid PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
  colaborador_id    uuid NOT NULL
    REFERENCES public.colaborador_capacidade (id) ON DELETE CASCADE,
  data              date NOT NULL,
  motivo            public.motivo_indisponibilidade NOT NULL,
  horas             numeric(5,2) NOT NULL CHECK (horas > 0 AND horas <= 24),
  observacao        text CHECK (observacao IS NULL OR length(btrim(observacao)) <= 500),
  created_at        timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT indisponibilidade_capacidade_dia_util_check
    CHECK (extract(isodow FROM data) BETWEEN 1 AND 5),
  UNIQUE (colaborador_id, data, motivo)
);

CREATE TABLE IF NOT EXISTS public.tipo_atividade_capacidade (
  id                     uuid PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
  area                   public.area_capacidade NOT NULL,
  nome                   text NOT NULL CHECK (length(btrim(nome)) BETWEEN 1 AND 160),
  esforco_padrao_horas   numeric(8,2) NOT NULL
    CHECK (esforco_padrao_horas > 0 AND esforco_padrao_horas <= 10000),
  ativo                  boolean NOT NULL DEFAULT true,
  created_at             timestamptz NOT NULL DEFAULT now(),
  updated_at             timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.item_carga_capacidade (
  id                   uuid PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
  tipo_atividade_id    uuid NOT NULL
    REFERENCES public.tipo_atividade_capacidade (id) ON DELETE RESTRICT,
  data                 date NOT NULL,
  descricao            text CHECK (descricao IS NULL OR length(btrim(descricao)) <= 500),
  quantidade           numeric(12,2) NOT NULL CHECK (quantidade > 0),
  esforco_padrao_horas_snapshot numeric(8,2) NOT NULL
    CHECK (esforco_padrao_horas_snapshot > 0 AND esforco_padrao_horas_snapshot <= 10000),
  horas_reais          numeric(12,2) CHECK (horas_reais IS NULL OR horas_reais >= 0),
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now()
);

-- ADD COLUMN keeps local environments safe when this still-unreleased migration
-- was previously applied during development with an earlier draft.
ALTER TABLE public.colaborador_capacidade
  ADD COLUMN IF NOT EXISTS vigencia_inicio date NOT NULL DEFAULT current_date,
  ADD COLUMN IF NOT EXISTS vigencia_fim date;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'colaborador_capacidade_vigencia_check'
      AND conrelid = 'public.colaborador_capacidade'::regclass
  ) THEN
    ALTER TABLE public.colaborador_capacidade
      ADD CONSTRAINT colaborador_capacidade_vigencia_check
      CHECK (vigencia_fim IS NULL OR vigencia_fim >= vigencia_inicio);
  END IF;
END;
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'indisponibilidade_capacidade_dia_util_check'
      AND conrelid = 'public.indisponibilidade_capacidade'::regclass
  ) THEN
    ALTER TABLE public.indisponibilidade_capacidade
      ADD CONSTRAINT indisponibilidade_capacidade_dia_util_check
      CHECK (extract(isodow FROM data) BETWEEN 1 AND 5);
  END IF;
END;
$$;

ALTER TABLE public.item_carga_capacidade
  ADD COLUMN IF NOT EXISTS esforco_padrao_horas_snapshot numeric(8,2);

UPDATE public.item_carga_capacidade i
SET esforco_padrao_horas_snapshot = t.esforco_padrao_horas
FROM public.tipo_atividade_capacidade t
WHERE t.id = i.tipo_atividade_id
  AND i.esforco_padrao_horas_snapshot IS NULL;

ALTER TABLE public.item_carga_capacidade
  ALTER COLUMN esforco_padrao_horas_snapshot SET NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'item_carga_capacidade_snapshot_check'
      AND conrelid = 'public.item_carga_capacidade'::regclass
  ) THEN
    ALTER TABLE public.item_carga_capacidade
      ADD CONSTRAINT item_carga_capacidade_snapshot_check
      CHECK (
        esforco_padrao_horas_snapshot > 0
        AND esforco_padrao_horas_snapshot <= 10000
      );
  END IF;
END;
$$;

COMMENT ON TABLE public.colaborador_capacidade IS
  'Capacidade contratada por colaborador e área. Não é controle de ponto.';
COMMENT ON TABLE public.indisponibilidade_capacidade IS
  'Horas indisponíveis por colaborador/data, usadas no cálculo derivado de capacidade.';
COMMENT ON TABLE public.tipo_atividade_capacidade IS
  'Tipos configuráveis de trabalho e seu esforço-padrão em horas equivalentes.';
COMMENT ON TABLE public.item_carga_capacidade IS
  'Demanda planejada por data; carga = quantidade x snapshot do esforço-padrão.';
COMMENT ON COLUMN public.item_carga_capacidade.esforco_padrao_horas_snapshot IS
  'Snapshot imutável do esforço-padrão na criação do item; protege relatórios históricos.';

CREATE OR REPLACE FUNCTION public.normalizar_colaborador_capacidade()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  NEW.nome := btrim(NEW.nome);
  IF NOT NEW.ativo AND NEW.vigencia_fim IS NULL THEN
    NEW.vigencia_fim := current_date;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.validar_indisponibilidade_capacidade()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_limite_diario numeric;
  v_total_dia numeric;
BEGIN
  SELECT jornada_semanal_horas / 5.0
  INTO v_limite_diario
  FROM public.colaborador_capacidade
  WHERE id = NEW.colaborador_id
    AND NEW.data >= vigencia_inicio
    AND (vigencia_fim IS NULL OR NEW.data <= vigencia_fim);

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

CREATE OR REPLACE FUNCTION public.snapshot_esforco_item_carga_capacidade()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_esforco numeric;
BEGIN
  IF TG_OP = 'INSERT' OR NEW.tipo_atividade_id IS DISTINCT FROM OLD.tipo_atividade_id THEN
    SELECT esforco_padrao_horas
    INTO v_esforco
    FROM public.tipo_atividade_capacidade
    WHERE id = NEW.tipo_atividade_id AND ativo;

    IF v_esforco IS NULL THEN
      RAISE EXCEPTION 'tipo_atividade_capacidade_inativo_ou_inexistente'
        USING ERRCODE = '23503';
    END IF;
    NEW.esforco_padrao_horas_snapshot := v_esforco;
  ELSE
    NEW.esforco_padrao_horas_snapshot := OLD.esforco_padrao_horas_snapshot;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_normalizar_colaborador_capacidade
  ON public.colaborador_capacidade;
CREATE TRIGGER trg_normalizar_colaborador_capacidade
  BEFORE INSERT OR UPDATE ON public.colaborador_capacidade
  FOR EACH ROW EXECUTE FUNCTION public.normalizar_colaborador_capacidade();

DROP TRIGGER IF EXISTS trg_validar_indisponibilidade_capacidade
  ON public.indisponibilidade_capacidade;
CREATE TRIGGER trg_validar_indisponibilidade_capacidade
  BEFORE INSERT OR UPDATE ON public.indisponibilidade_capacidade
  FOR EACH ROW EXECUTE FUNCTION public.validar_indisponibilidade_capacidade();

DROP TRIGGER IF EXISTS trg_snapshot_esforco_item_carga_capacidade
  ON public.item_carga_capacidade;
CREATE TRIGGER trg_snapshot_esforco_item_carga_capacidade
  BEFORE INSERT OR UPDATE ON public.item_carga_capacidade
  FOR EACH ROW EXECUTE FUNCTION public.snapshot_esforco_item_carga_capacidade();

DROP TRIGGER IF EXISTS trg_colaborador_capacidade_updated_at
  ON public.colaborador_capacidade;
CREATE TRIGGER trg_colaborador_capacidade_updated_at
  BEFORE UPDATE ON public.colaborador_capacidade
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

DROP TRIGGER IF EXISTS trg_tipo_atividade_capacidade_updated_at
  ON public.tipo_atividade_capacidade;
CREATE TRIGGER trg_tipo_atividade_capacidade_updated_at
  BEFORE UPDATE ON public.tipo_atividade_capacidade
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

DROP TRIGGER IF EXISTS trg_item_carga_capacidade_updated_at
  ON public.item_carga_capacidade;
CREATE TRIGGER trg_item_carga_capacidade_updated_at
  BEFORE UPDATE ON public.item_carga_capacidade
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE INDEX IF NOT EXISTS idx_colaborador_capacidade_area_ativo
  ON public.colaborador_capacidade (area, ativo);
CREATE INDEX IF NOT EXISTS idx_indisponibilidade_capacidade_colaborador_data
  ON public.indisponibilidade_capacidade (colaborador_id, data);
CREATE UNIQUE INDEX IF NOT EXISTS uq_tipo_atividade_capacidade_area_nome
  ON public.tipo_atividade_capacidade (area, lower(btrim(nome)));
CREATE INDEX IF NOT EXISTS idx_item_carga_capacidade_tipo_data
  ON public.item_carga_capacidade (tipo_atividade_id, data);

ALTER TABLE public.colaborador_capacidade ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.colaborador_capacidade FORCE ROW LEVEL SECURITY;
ALTER TABLE public.indisponibilidade_capacidade ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.indisponibilidade_capacidade FORCE ROW LEVEL SECURITY;
ALTER TABLE public.tipo_atividade_capacidade ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tipo_atividade_capacidade FORCE ROW LEVEL SECURITY;
ALTER TABLE public.item_carga_capacidade ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.item_carga_capacidade FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS colaborador_capacidade_gestor ON public.colaborador_capacidade;
CREATE POLICY colaborador_capacidade_gestor ON public.colaborador_capacidade
  FOR ALL TO authenticated
  USING (public.is_gestor_interno())
  WITH CHECK (public.is_gestor_interno());

DROP POLICY IF EXISTS indisponibilidade_capacidade_gestor
  ON public.indisponibilidade_capacidade;
CREATE POLICY indisponibilidade_capacidade_gestor
  ON public.indisponibilidade_capacidade
  FOR ALL TO authenticated
  USING (public.is_gestor_interno())
  WITH CHECK (public.is_gestor_interno());

DROP POLICY IF EXISTS tipo_atividade_capacidade_gestor
  ON public.tipo_atividade_capacidade;
CREATE POLICY tipo_atividade_capacidade_gestor
  ON public.tipo_atividade_capacidade
  FOR ALL TO authenticated
  USING (public.is_gestor_interno())
  WITH CHECK (public.is_gestor_interno());

DROP POLICY IF EXISTS item_carga_capacidade_gestor
  ON public.item_carga_capacidade;
CREATE POLICY item_carga_capacidade_gestor
  ON public.item_carga_capacidade
  FOR ALL TO authenticated
  USING (public.is_gestor_interno())
  WITH CHECK (public.is_gestor_interno());

-- Base reusable by the public report and its three-month history. All metrics
-- are derived at query time (ADR-6); no percentage or recommendation is stored.
CREATE OR REPLACE FUNCTION public.relatorio_capacidade_base(
  p_inicio date,
  p_fim date
)
RETURNS TABLE (
  area public.area_capacidade,
  colaboradores_ativos bigint,
  capacidade_disponivel numeric,
  carga_prevista numeric,
  horas_reais numeric,
  capacidade_produtiva_alvo numeric,
  ocupacao_percentual numeric,
  lacuna_horas numeric,
  equivalente_pessoa numeric,
  faixa text
)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = public, extensions, pg_temp
AS $$
BEGIN
  IF p_inicio IS NULL OR p_fim IS NULL OR p_inicio > p_fim THEN
    RAISE EXCEPTION 'periodo_capacidade_invalido'
      USING ERRCODE = '22007';
  END IF;

  IF p_fim - p_inicio > 366 THEN
    RAISE EXCEPTION 'periodo_capacidade_excede_366_dias'
      USING ERRCODE = '22023';
  END IF;

  RETURN QUERY
  WITH areas AS (
    SELECT unnest(enum_range(NULL::public.area_capacidade)) AS area
  ), capacidade_bruta AS (
    SELECT
      a.area,
      count(c.id)::bigint AS colaboradores_ativos,
      COALESCE(
        sum((c.jornada_semanal_horas / 5.0) * COALESCE(d.quantidade, 0)),
        0
      )::numeric AS horas
    FROM areas a
    LEFT JOIN public.colaborador_capacidade c
      ON c.area = a.area
      AND c.vigencia_inicio <= p_fim
      AND (c.vigencia_fim IS NULL OR c.vigencia_fim >= p_inicio)
    LEFT JOIN LATERAL (
      SELECT count(*)::numeric AS quantidade
      FROM generate_series(
        greatest(p_inicio, c.vigencia_inicio),
        least(p_fim, COALESCE(c.vigencia_fim, p_fim)),
        interval '1 day'
      ) AS dia
      WHERE extract(isodow FROM dia) BETWEEN 1 AND 5
    ) d ON c.id IS NOT NULL
    GROUP BY a.area
  ), indisponibilidade AS (
    SELECT
      c.area,
      COALESCE(sum(i.horas), 0)::numeric AS horas
    FROM public.indisponibilidade_capacidade i
    JOIN public.colaborador_capacidade c ON c.id = i.colaborador_id
    WHERE i.data BETWEEN p_inicio AND p_fim
      AND i.data >= c.vigencia_inicio
      AND (c.vigencia_fim IS NULL OR i.data <= c.vigencia_fim)
      AND extract(isodow FROM i.data) BETWEEN 1 AND 5
    GROUP BY c.area
  ), carga AS (
    SELECT
      t.area,
      COALESCE(sum(i.quantidade * i.esforco_padrao_horas_snapshot), 0)::numeric AS prevista,
      COALESCE(sum(i.horas_reais), 0)::numeric AS reais
    FROM public.item_carga_capacidade i
    JOIN public.tipo_atividade_capacidade t ON t.id = i.tipo_atividade_id
    WHERE i.data BETWEEN p_inicio AND p_fim
    GROUP BY t.area
  ), base AS (
    SELECT
      a.area,
      cb.colaboradores_ativos,
      greatest(0, cb.horas - COALESCE(ind.horas, 0))::numeric AS capacidade,
      COALESCE(c.prevista, 0)::numeric AS carga,
      COALESCE(c.reais, 0)::numeric AS reais
    FROM areas a
    JOIN capacidade_bruta cb ON cb.area = a.area
    LEFT JOIN indisponibilidade ind ON ind.area = a.area
    LEFT JOIN carga c ON c.area = a.area
  ), metricas AS (
    SELECT
      b.*,
      (b.capacidade * 0.80)::numeric AS alvo,
      CASE
        WHEN b.capacidade > 0 THEN (b.carga / b.capacidade) * 100
        ELSE NULL
      END::numeric AS ocupacao,
      greatest(0, b.carga - (b.capacidade * 0.80))::numeric AS lacuna
    FROM base b
  )
  SELECT
    m.area,
    m.colaboradores_ativos,
    round(m.capacidade, 2),
    round(m.carga, 2),
    round(m.reais, 2),
    round(m.alvo, 2),
    round(m.ocupacao, 2),
    round(m.lacuna, 2),
    CASE
      WHEN m.colaboradores_ativos > 0 AND m.capacidade > 0 THEN
        round(m.lacuna / (m.capacidade / m.colaboradores_ativos), 2)
      ELSE NULL
    END,
    CASE
      WHEN m.capacidade <= 0 THEN 'indisponivel'
      WHEN m.ocupacao <= 80 THEN 'dentro_meta'
      WHEN m.ocupacao <= 90 THEN 'atencao'
      ELSE 'sobrecarga'
    END
  FROM metricas m
  ORDER BY m.area;
END;
$$;

CREATE OR REPLACE FUNCTION public.relatorio_capacidade(
  p_inicio date,
  p_fim date
)
RETURNS TABLE (
  area public.area_capacidade,
  colaboradores_ativos bigint,
  capacidade_disponivel numeric,
  carga_prevista numeric,
  horas_reais numeric,
  capacidade_produtiva_alvo numeric,
  ocupacao_percentual numeric,
  lacuna_horas numeric,
  equivalente_pessoa numeric,
  faixa text,
  meses_sobrecarga_consecutivos integer,
  avaliar_contratacao boolean
)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = public, extensions, pg_temp
AS $$
BEGIN
  IF p_inicio IS NULL OR p_fim IS NULL OR p_inicio > p_fim THEN
    RAISE EXCEPTION 'periodo_capacidade_invalido'
      USING ERRCODE = '22007';
  END IF;

  RETURN QUERY
  WITH atual AS (
    SELECT * FROM public.relatorio_capacidade_base(p_inicio, p_fim)
  ), meses AS (
    SELECT
      inicio::date,
      (inicio + interval '1 month - 1 day')::date AS fim
    FROM generate_series(
      date_trunc('month', p_fim)::date - interval '2 months',
      date_trunc('month', p_fim)::date,
      interval '1 month'
    ) AS inicio
  ), historico_bruto AS (
    SELECT
      r.area,
      array_agg(
        (r.ocupacao_percentual > 90 AND r.lacuna_horas > 0)
        ORDER BY m.inicio DESC
      ) AS meses
    FROM meses m
    CROSS JOIN LATERAL public.relatorio_capacidade_base(m.inicio, m.fim) r
    GROUP BY r.area
  ), historico AS (
    SELECT
      hb.area,
      CASE
        WHEN NOT COALESCE(hb.meses[1], false) THEN 0
        WHEN NOT COALESCE(hb.meses[2], false) THEN 1
        WHEN NOT COALESCE(hb.meses[3], false) THEN 2
        ELSE 3
      END::integer AS meses_sobrecarga
    FROM historico_bruto hb
  )
  SELECT
    a.area,
    a.colaboradores_ativos,
    a.capacidade_disponivel,
    a.carga_prevista,
    a.horas_reais,
    a.capacidade_produtiva_alvo,
    a.ocupacao_percentual,
    a.lacuna_horas,
    a.equivalente_pessoa,
    a.faixa,
    COALESCE(h.meses_sobrecarga, 0),
    COALESCE(h.meses_sobrecarga, 0) = 3
  FROM atual a
  LEFT JOIN historico h ON h.area = a.area
  ORDER BY a.area;
END;
$$;

REVOKE ALL ON public.colaborador_capacidade FROM anon;
REVOKE ALL ON public.indisponibilidade_capacidade FROM anon;
REVOKE ALL ON public.tipo_atividade_capacidade FROM anon;
REVOKE ALL ON public.item_carga_capacidade FROM anon;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.colaborador_capacidade TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.indisponibilidade_capacidade TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.tipo_atividade_capacidade TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.item_carga_capacidade TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.relatorio_capacidade_base(date, date) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.relatorio_capacidade(date, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.relatorio_capacidade_base(date, date) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.relatorio_capacidade(date, date) TO authenticated, service_role;

COMMIT;
