-- Migration 0043 — Decision Intelligence bounded context
-- Historical indicators remain separate from the operational domain.

BEGIN;

CREATE SCHEMA IF NOT EXISTS analytics;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typnamespace = 'analytics'::regnamespace AND typname = 'indicator_state') THEN
    CREATE TYPE analytics.indicator_state AS ENUM ('draft', 'approved', 'deprecated');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typnamespace = 'analytics'::regnamespace AND typname = 'aggregation_kind') THEN
    CREATE TYPE analytics.aggregation_kind AS ENUM ('sum', 'average');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typnamespace = 'analytics'::regnamespace AND typname = 'analysis_run_status') THEN
    CREATE TYPE analytics.analysis_run_status AS ENUM ('running', 'completed', 'completed_with_errors', 'failed');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typnamespace = 'analytics'::regnamespace AND typname = 'snapshot_status') THEN
    CREATE TYPE analytics.snapshot_status AS ENUM ('ready', 'insufficient_data');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typnamespace = 'analytics'::regnamespace AND typname = 'insight_severity') THEN
    CREATE TYPE analytics.insight_severity AS ENUM ('low', 'medium', 'high');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typnamespace = 'analytics'::regnamespace AND typname = 'insight_status') THEN
    CREATE TYPE analytics.insight_status AS ENUM ('open', 'acknowledged', 'dismissed', 'resolved');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typnamespace = 'analytics'::regnamespace AND typname = 'decision_outcome_status') THEN
    CREATE TYPE analytics.decision_outcome_status AS ENUM ('planned', 'in_progress', 'completed', 'cancelled', 'evaluated');
  END IF;
END;
$$;

CREATE TABLE IF NOT EXISTS analytics.indicator_definition (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL CHECK (code = lower(code) AND code <> ''),
  version integer NOT NULL CHECK (version > 0),
  label text NOT NULL,
  question text NOT NULL,
  description text NOT NULL,
  formula_key text NOT NULL,
  fact_code text NOT NULL,
  category_code text NOT NULL,
  unit text,
  currency char(3),
  aggregation analytics.aggregation_kind NOT NULL,
  dimensions text[] NOT NULL DEFAULT ARRAY['period']::text[],
  minimum_coverage numeric(5,4) NOT NULL DEFAULT 0.75 CHECK (minimum_coverage >= 0 AND minimum_coverage <= 1),
  min_confidence numeric(5,4) NOT NULL DEFAULT 0.75 CHECK (min_confidence >= 0 AND min_confidence <= 1),
  minimum_sample_size integer NOT NULL DEFAULT 1 CHECK (minimum_sample_size > 0),
  trend_threshold numeric(5,4) NOT NULL DEFAULT 0.2 CHECK (trend_threshold >= 0 AND trend_threshold <= 1),
  state analytics.indicator_state NOT NULL DEFAULT 'draft',
  active boolean NOT NULL DEFAULT true,
  author_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  change_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (code, version)
);

CREATE TABLE IF NOT EXISTS analytics.analysis_run (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  status analytics.analysis_run_status NOT NULL DEFAULT 'running',
  pipeline_version text NOT NULL,
  catalog_digest char(64) CHECK (catalog_digest IS NULL OR catalog_digest ~ '^[0-9a-f]{64}$'),
  source_digest char(64) NOT NULL CHECK (source_digest ~ '^[0-9a-f]{64}$'),
  period_start date,
  period_end date,
  fact_count integer NOT NULL DEFAULT 0 CHECK (fact_count >= 0),
  validated_fact_count integer NOT NULL DEFAULT 0 CHECK (validated_fact_count >= 0),
  requested_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  started_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  parent_run_id uuid REFERENCES analytics.analysis_run(id) ON DELETE SET NULL,
  UNIQUE (source_digest, pipeline_version, catalog_digest)
);

CREATE TABLE IF NOT EXISTS analytics.indicator_snapshot (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id uuid NOT NULL REFERENCES analytics.analysis_run(id) ON DELETE RESTRICT,
  indicator_definition_id uuid NOT NULL REFERENCES analytics.indicator_definition(id) ON DELETE RESTRICT,
  period_start date NOT NULL,
  period_end date NOT NULL,
  dimension_key text NOT NULL DEFAULT 'all',
  dimension_label text,
  value numeric,
  unit text,
  currency char(3),
  numerator numeric,
  denominator numeric,
  sample_count integer NOT NULL CHECK (sample_count >= 0),
  eligible_count integer NOT NULL CHECK (eligible_count >= 0),
  coverage numeric(5,4) NOT NULL CHECK (coverage >= 0 AND coverage <= 1),
  confidence numeric(5,4) NOT NULL CHECK (confidence >= 0 AND confidence <= 1),
  status analytics.snapshot_status NOT NULL,
  evidence jsonb NOT NULL DEFAULT '[]'::jsonb,
  output_digest char(64) CHECK (output_digest IS NULL OR output_digest ~ '^[0-9a-f]{64}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (run_id, indicator_definition_id, period_start, dimension_key)
);

CREATE TABLE IF NOT EXISTS analytics.insight (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id uuid NOT NULL REFERENCES analytics.analysis_run(id) ON DELETE RESTRICT,
  indicator_code text NOT NULL,
  code text NOT NULL,
  severity analytics.insight_severity NOT NULL,
  status analytics.insight_status NOT NULL DEFAULT 'open',
  title text NOT NULL,
  summary text NOT NULL,
  recommendation text NOT NULL,
  confidence numeric(5,4) NOT NULL CHECK (confidence >= 0 AND confidence <= 1),
  impact_score numeric(5,4) NOT NULL CHECK (impact_score >= 0 AND impact_score <= 1),
  urgency_score numeric(5,4) NOT NULL CHECK (urgency_score >= 0 AND urgency_score <= 1),
  priority_score numeric(5,4) NOT NULL CHECK (priority_score >= 0 AND priority_score <= 1),
  assumptions jsonb NOT NULL DEFAULT '[]'::jsonb,
  gaps jsonb NOT NULL DEFAULT '[]'::jsonb,
  evidence jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (run_id, code)
);

CREATE TABLE IF NOT EXISTS analytics.alert (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id uuid NOT NULL REFERENCES analytics.analysis_run(id) ON DELETE RESTRICT,
  indicator_code text NOT NULL,
  code text NOT NULL,
  status text NOT NULL CHECK (status IN ('open', 'closed', 'insufficient_data')),
  severity analytics.insight_severity,
  direction text NOT NULL CHECK (direction IN ('increase', 'decrease', 'stable', 'insufficient_data')),
  threshold numeric(5,4) NOT NULL CHECK (threshold >= 0 AND threshold <= 1),
  percent_change numeric,
  confidence numeric(5,4) NOT NULL CHECK (confidence >= 0 AND confidence <= 1),
  evidence jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (run_id, code)
);

CREATE TABLE IF NOT EXISTS analytics.decision_record (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  insight_id uuid REFERENCES analytics.insight(id) ON DELETE SET NULL,
  decision text NOT NULL CHECK (length(trim(decision)) > 0),
  expected_outcome text,
  actual_outcome text,
  owner_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  due_date date,
  outcome_status analytics.decision_outcome_status NOT NULL DEFAULT 'planned',
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS analytics.scenario (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  baseline_run_id uuid REFERENCES analytics.analysis_run(id) ON DELETE SET NULL,
  name text NOT NULL CHECK (length(trim(name)) > 0),
  indicator_code text NOT NULL,
  assumptions jsonb NOT NULL DEFAULT '{}'::jsonb,
  baseline_value numeric,
  projected_value numeric,
  delta numeric,
  confidence numeric(5,4) NOT NULL CHECK (confidence >= 0 AND confidence <= 1),
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION analytics.append_only_indicator_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = analytics, pg_temp
AS $$
BEGIN
  RAISE EXCEPTION 'decision_indicator_immutable' USING ERRCODE = '55000';
END;
$$;

DROP TRIGGER IF EXISTS trg_indicator_definition_immutable ON analytics.indicator_definition;
CREATE TRIGGER trg_indicator_definition_immutable
  BEFORE UPDATE OR DELETE ON analytics.indicator_definition
  FOR EACH ROW EXECUTE FUNCTION analytics.append_only_indicator_guard();

DROP TRIGGER IF EXISTS trg_indicator_snapshot_immutable ON analytics.indicator_snapshot;
CREATE TRIGGER trg_indicator_snapshot_immutable
  BEFORE UPDATE OR DELETE ON analytics.indicator_snapshot
  FOR EACH ROW EXECUTE FUNCTION analytics.append_only_indicator_guard();

DROP TRIGGER IF EXISTS trg_decision_intelligence_updated_at ON analytics.insight;
CREATE TRIGGER trg_decision_intelligence_updated_at BEFORE UPDATE ON analytics.insight
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
DROP TRIGGER IF EXISTS trg_decision_intelligence_decision_updated_at ON analytics.decision_record;
CREATE TRIGGER trg_decision_intelligence_decision_updated_at BEFORE UPDATE ON analytics.decision_record
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE INDEX IF NOT EXISTS analysis_run_completed_idx ON analytics.analysis_run(status, completed_at DESC);
CREATE INDEX IF NOT EXISTS indicator_snapshot_period_idx ON analytics.indicator_snapshot(indicator_definition_id, period_start DESC);
CREATE INDEX IF NOT EXISTS insight_priority_idx ON analytics.insight(run_id, priority_score DESC);
CREATE INDEX IF NOT EXISTS alert_status_idx ON analytics.alert(run_id, status, severity);
CREATE INDEX IF NOT EXISTS decision_record_status_idx ON analytics.decision_record(outcome_status, due_date);
CREATE INDEX IF NOT EXISTS scenario_created_idx ON analytics.scenario(created_at DESC);

INSERT INTO analytics.indicator_definition(code, version, label, question, description, formula_key, fact_code, category_code, unit, currency, aggregation, minimum_coverage, min_confidence, minimum_sample_size, trend_threshold, state, active, change_reason)
VALUES
 ('historical_invoice_revenue', 1, 'Receita faturada histórica', 'Quanto foi faturado por mês?', 'Soma dos valores líquidos de NFe validadas por mês de emissão.', 'sum_numeric_fact', 'net_amount', 'nfe_xml', 'BRL', 'BRL', 'sum', 0.75, 0.75, 1, 0.2, 'approved', true, 'Catálogo inicial derivado do Epic 6.'),
 ('historical_reported_revenue', 1, 'Receita reportada histórica', 'Qual receita foi reportada por mês?', 'Soma da receita registrada em relatórios financeiros validados.', 'sum_numeric_fact', 'revenue', 'relatorios_financeiros', 'BRL', 'BRL', 'sum', 0.75, 0.75, 1, 0.2, 'approved', true, 'Catálogo inicial derivado do Epic 6.'),
 ('historical_committed_amount', 1, 'Valor empenhado histórico', 'Quanto foi empenhado por mês?', 'Soma dos valores de empenhos validados por mês de observação.', 'sum_numeric_fact', 'committed_amount', 'nota_empenho', 'BRL', 'BRL', 'sum', 0.75, 0.75, 1, 0.2, 'approved', true, 'Catálogo inicial derivado do Epic 6.'),
 ('historical_proposed_amount', 1, 'Valor proposto histórico', 'Qual valor foi proposto por mês?', 'Soma dos valores de propostas validadas por mês da proposta.', 'sum_numeric_fact', 'proposed_amount', 'propostas_pdf', 'BRL', 'BRL', 'sum', 0.75, 0.75, 1, 0.2, 'approved', true, 'Catálogo inicial derivado do Epic 6.'),
 ('historical_attendance_rate', 1, 'Taxa de presença histórica', 'Qual foi a presença média por mês?', 'Média das taxas de presença extraídas de listas validadas.', 'average_numeric_fact', 'attendance_rate', 'lista_presenca', 'percent', NULL, 'average', 0.75, 0.75, 1, 0.2, 'approved', true, 'Catálogo inicial derivado do Epic 6.'),
 ('historical_evaluation_score', 1, 'Nota de avaliação histórica', 'Qual foi a nota média por mês?', 'Média das notas de avaliação validadas.', 'average_numeric_fact', 'score', 'avaliacoes', 'score', NULL, 'average', 0.75, 0.75, 1, 0.2, 'approved', true, 'Catálogo inicial derivado do Epic 6.')
ON CONFLICT (code, version) DO NOTHING;

ALTER TABLE analytics.indicator_definition ENABLE ROW LEVEL SECURITY;
ALTER TABLE analytics.indicator_definition FORCE ROW LEVEL SECURITY;
ALTER TABLE analytics.analysis_run ENABLE ROW LEVEL SECURITY;
ALTER TABLE analytics.analysis_run FORCE ROW LEVEL SECURITY;
ALTER TABLE analytics.indicator_snapshot ENABLE ROW LEVEL SECURITY;
ALTER TABLE analytics.indicator_snapshot FORCE ROW LEVEL SECURITY;
ALTER TABLE analytics.insight ENABLE ROW LEVEL SECURITY;
ALTER TABLE analytics.insight FORCE ROW LEVEL SECURITY;
ALTER TABLE analytics.alert ENABLE ROW LEVEL SECURITY;
ALTER TABLE analytics.alert FORCE ROW LEVEL SECURITY;
ALTER TABLE analytics.decision_record ENABLE ROW LEVEL SECURITY;
ALTER TABLE analytics.decision_record FORCE ROW LEVEL SECURITY;
ALTER TABLE analytics.scenario ENABLE ROW LEVEL SECURITY;
ALTER TABLE analytics.scenario FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS analytics_select_gestor ON analytics.indicator_definition;
CREATE POLICY analytics_select_gestor ON analytics.indicator_definition FOR SELECT TO authenticated USING (public.is_gestor_interno());
DROP POLICY IF EXISTS analytics_run_select_gestor ON analytics.analysis_run;
CREATE POLICY analytics_run_select_gestor ON analytics.analysis_run FOR SELECT TO authenticated USING (public.is_gestor_interno());
DROP POLICY IF EXISTS analytics_snapshot_select_gestor ON analytics.indicator_snapshot;
CREATE POLICY analytics_snapshot_select_gestor ON analytics.indicator_snapshot FOR SELECT TO authenticated USING (public.is_gestor_interno());
DROP POLICY IF EXISTS analytics_insight_select_gestor ON analytics.insight;
CREATE POLICY analytics_insight_select_gestor ON analytics.insight FOR SELECT TO authenticated USING (public.is_gestor_interno());
DROP POLICY IF EXISTS analytics_insight_update_gestor ON analytics.insight;
CREATE POLICY analytics_insight_update_gestor ON analytics.insight FOR UPDATE TO authenticated USING (public.is_gestor_interno()) WITH CHECK (public.is_gestor_interno());
DROP POLICY IF EXISTS analytics_alert_select_gestor ON analytics.alert;
CREATE POLICY analytics_alert_select_gestor ON analytics.alert FOR SELECT TO authenticated USING (public.is_gestor_interno());
DROP POLICY IF EXISTS analytics_decision_select_gestor ON analytics.decision_record;
CREATE POLICY analytics_decision_select_gestor ON analytics.decision_record FOR SELECT TO authenticated USING (public.is_gestor_interno());
DROP POLICY IF EXISTS analytics_decision_insert_gestor ON analytics.decision_record;
CREATE POLICY analytics_decision_insert_gestor ON analytics.decision_record FOR INSERT TO authenticated WITH CHECK (public.is_gestor_interno());
DROP POLICY IF EXISTS analytics_decision_update_gestor ON analytics.decision_record;
CREATE POLICY analytics_decision_update_gestor ON analytics.decision_record FOR UPDATE TO authenticated USING (public.is_gestor_interno()) WITH CHECK (public.is_gestor_interno());
DROP POLICY IF EXISTS analytics_scenario_select_gestor ON analytics.scenario;
CREATE POLICY analytics_scenario_select_gestor ON analytics.scenario FOR SELECT TO authenticated USING (public.is_gestor_interno());
DROP POLICY IF EXISTS analytics_scenario_insert_gestor ON analytics.scenario;
CREATE POLICY analytics_scenario_insert_gestor ON analytics.scenario FOR INSERT TO authenticated WITH CHECK (public.is_gestor_interno());

GRANT USAGE ON SCHEMA analytics TO authenticated, service_role;
GRANT SELECT ON analytics.indicator_definition, analytics.analysis_run, analytics.indicator_snapshot, analytics.insight, analytics.alert, analytics.decision_record, analytics.scenario TO authenticated;
GRANT INSERT, UPDATE ON analytics.insight, analytics.decision_record TO authenticated;
GRANT SELECT, INSERT, UPDATE ON analytics.analysis_run, analytics.indicator_snapshot, analytics.insight, analytics.alert, analytics.decision_record, analytics.scenario TO service_role;
GRANT SELECT, INSERT ON analytics.indicator_definition TO service_role;

CREATE OR REPLACE FUNCTION public.list_decision_facts(
  p_period_start date DEFAULT NULL,
  p_period_end date DEFAULT NULL,
  p_limit integer DEFAULT 5000
)
RETURNS TABLE(
  fact_id uuid, fact_code text, category_code text, value_kind warehouse.value_kind,
  numeric_value numeric, text_value text, date_value date, boolean_value boolean,
  json_payload jsonb, unit text, currency char(3), confidence numeric,
  validation_status warehouse.validation_status, sensitivity private_ingestion.sensitivity,
  entity_label text, entity_key text, observed_at date, period_start date, period_end date,
  document_id uuid, document_version_id uuid, source_path text, page_start integer,
  page_end integer, created_at timestamptz
)
LANGUAGE sql STABLE SECURITY INVOKER
SET search_path = public, private_ingestion, knowledge, warehouse, analytics, pg_temp
AS $$
  SELECT f.id, ft.code, ft.category_code, f.value_kind, f.numeric_value, f.text_value,
    f.date_value, f.boolean_value, f.json_value, f.unit, f.currency, f.confidence,
    f.validation_status, f.sensitivity, f.entity_label, f.entity_key, f.observed_at,
    f.period_start, f.period_end, d.id, v.id, sf.path_display, sl.page_start, sl.page_end, f.created_at
  FROM warehouse.fact_record f
  JOIN warehouse.fact_type ft ON ft.id = f.fact_type_id
  JOIN knowledge.knowledge_document_version v ON v.id = f.document_version_id
  JOIN knowledge.knowledge_document d ON d.id = v.document_id
  JOIN private_ingestion.source_file sf ON sf.id = d.source_file_id
  JOIN knowledge.source_locator sl ON sl.id = f.locator_id
  WHERE (public.is_gestor_interno() OR auth.role() = 'service_role')
    AND (p_period_start IS NULL OR coalesce(f.period_end, f.period_start, f.observed_at, f.date_value) >= p_period_start)
    AND (p_period_end IS NULL OR coalesce(f.period_start, f.observed_at, f.date_value) <= p_period_end)
  ORDER BY coalesce(f.period_start, f.observed_at, f.date_value), f.id
  LIMIT LEAST(GREATEST(coalesce(p_limit, 5000), 1), 10000);
$$;

REVOKE ALL ON FUNCTION public.list_decision_facts(date, date, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_decision_facts(date, date, integer) TO authenticated, service_role;

COMMIT;
