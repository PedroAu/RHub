-- =============================================================================
-- Migration 0002 — Catalog: oferta, entrega, canal (M2 / Epic 1)
-- Project: RHub v2.0    Author: @data-engineer (Dara)   Date: 2026-06-24
-- Source:  architecture.md §4.2-4.3 (ER + business rules), §12.1 items 1,12
-- =============================================================================
-- NFR4 GATE STATUS: NOT GATED.
--   Catalog (oferta/entrega) for M2/Epic 1 is explicitly OUTSIDE the freeze
--   (spawn brief + §12.1 gate note). `canal` is reference data for vendas but
--   is a controlled list (FR4), stable, and required by Epic 1 seed — included
--   here. SALES tables that reference these live in 0003 (GATED).
-- =============================================================================
-- Implements:
--   ADR-3 : Oferta + Entrega generalize the 3 sale types (turma/in company/
--           mentoria). Cronograma (FR12) is DERIVED from entrega-of-type-turma
--           with dates — NOT a separate entity.
--   FR4   : canal is a controlled list.
--   FR10/FR11/FR12 : catalog + turma + cronograma.
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- ENUMS (catalog domain)
-- -----------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'tipo_oferta') THEN
    CREATE TYPE public.tipo_oferta AS ENUM
      ('turma_aberta', 'in_company', 'mentoria', 'consultoria', 'material', 'assinatura');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'modelo_preco') THEN
    CREATE TYPE public.modelo_preco AS ENUM
      ('por_vaga', 'por_grupo', 'por_projeto', 'por_hora', 'recorrente');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'modalidade_entrega') THEN
    CREATE TYPE public.modalidade_entrega AS ENUM
      ('presencial', 'telepresencial', 'remoto', 'hibrido');
  END IF;
END;
$$;

-- -----------------------------------------------------------------------------
-- TABLE: canal  (FR4 — controlled list, attribution of sale origin)
-- nome is a free controlled string (not enum) so the founder can add channels
-- without a deploy; `ativo` toggles availability.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.canal (
  id          uuid PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
  nome        text NOT NULL UNIQUE,
  ativo       boolean NOT NULL DEFAULT true,
  created_at  timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.canal IS 'Canal de atribuição da venda (FR4). Lista controlada: site/whatsapp/email/indicacao/prospeccao.';

-- -----------------------------------------------------------------------------
-- TABLE: oferta  (FR10 — catalog of courses/services)
-- One oferta generates N entregas. tipo + modelo_preco enumerated (ADR-3).
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.oferta (
  id            uuid PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
  nome          text NOT NULL,
  tipo          public.tipo_oferta NOT NULL,
  modelo_preco  public.modelo_preco NOT NULL,
  descricao     text,
  ativo         boolean NOT NULL DEFAULT true,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.oferta IS 'Catálogo de cursos/serviços (FR10). tipo+modelo_preco enumerados (ADR-3). Uma oferta gera N entregas.';

DROP TRIGGER IF EXISTS trg_oferta_updated_at ON public.oferta;
CREATE TRIGGER trg_oferta_updated_at
  BEFORE UPDATE ON public.oferta
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- -----------------------------------------------------------------------------
-- TABLE: entrega  (FR11 — executed instance: turma com datas OU projeto/sessões)
-- Cronograma (FR12) is a DERIVED query over entrega WHERE data_inicio IS NOT NULL
-- and the oferta is of a turma type — no separate cronograma entity (ADR-3).
-- `sessoes` JSONB carries the mentoria session list (Fase 2 detalha a forma).
-- CHECK: when both dates present, fim >= inicio.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.entrega (
  id           uuid PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
  oferta_id    uuid NOT NULL REFERENCES public.oferta (id) ON DELETE RESTRICT,
  modalidade   public.modalidade_entrega NOT NULL,
  data_inicio  date,                       -- nullable: projeto sem data fixa
  data_fim     date,
  local        text,
  sessoes      jsonb NOT NULL DEFAULT '[]'::jsonb,  -- mentoria: lista de sessões
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT entrega_datas_coerentes
    CHECK (data_fim IS NULL OR data_inicio IS NULL OR data_fim >= data_inicio)
);

COMMENT ON TABLE public.entrega IS 'Instância executada de uma oferta (FR11). Turma=datas; projeto=sessoes. Cronograma (FR12) deriva daqui.';
COMMENT ON COLUMN public.entrega.sessoes IS 'Lista de sessões (mentoria). Forma detalhada na Fase 2.';

DROP TRIGGER IF EXISTS trg_entrega_updated_at ON public.entrega;
CREATE TRIGGER trg_entrega_updated_at
  BEFORE UPDATE ON public.entrega
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- -----------------------------------------------------------------------------
-- INDEXES (hot paths — §12.1.12)
--   entregas por data: feeds the cronograma (FR12).
--   entregas por oferta: agregação lucro por curso (FR18).
-- -----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_entrega_data_inicio ON public.entrega (data_inicio)
  WHERE data_inicio IS NOT NULL;          -- partial: only schedulable deliveries
CREATE INDEX IF NOT EXISTS idx_entrega_oferta_id   ON public.entrega (oferta_id);
CREATE INDEX IF NOT EXISTS idx_oferta_tipo         ON public.oferta (tipo) WHERE ativo;

-- -----------------------------------------------------------------------------
-- RLS (matriz §5.3): authenticated gestor_interno = R/W; everyone else denied.
-- FORCE RLS so even table owner is subject to policy (defense in depth).
-- -----------------------------------------------------------------------------
ALTER TABLE public.canal   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.canal   FORCE  ROW LEVEL SECURITY;
ALTER TABLE public.oferta  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.oferta  FORCE  ROW LEVEL SECURITY;
ALTER TABLE public.entrega ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.entrega FORCE  ROW LEVEL SECURITY;

DROP POLICY IF EXISTS canal_all_gestor   ON public.canal;
CREATE POLICY canal_all_gestor   ON public.canal   FOR ALL TO authenticated
  USING (public.is_gestor_interno()) WITH CHECK (public.is_gestor_interno());

DROP POLICY IF EXISTS oferta_all_gestor  ON public.oferta;
CREATE POLICY oferta_all_gestor  ON public.oferta  FOR ALL TO authenticated
  USING (public.is_gestor_interno()) WITH CHECK (public.is_gestor_interno());

DROP POLICY IF EXISTS entrega_all_gestor ON public.entrega;
CREATE POLICY entrega_all_gestor ON public.entrega FOR ALL TO authenticated
  USING (public.is_gestor_interno()) WITH CHECK (public.is_gestor_interno());

COMMIT;
