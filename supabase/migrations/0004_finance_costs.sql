-- =============================================================================
-- Migration 0004 — Finance: custo_direto, despesa_nao_direta (M3 / Epic 3)
-- Project: RHub v2.0    Author: @data-engineer (Dara)   Date: 2026-06-24
-- Source:  architecture.md §4.2-4.3, §4.5, §12.1 item 5
-- =============================================================================
-- ##############################  NFR4 GATE  ################################
-- # GATED — custo_direto references `entrega` and is the base of the
-- # margem-de-contribuição calculation that the sales schema (0003, gated)
-- # feeds. Treated under the NFR4 freeze together with the sales domain:
-- # revalidate against real fichas before production. despesa_nao_direta
-- # (overhead) does NOT reference sales and is structurally stable, but is
-- # shipped here for cohesion of the finance domain (Epic 3 depends on Epic 2).
-- ###########################################################################
-- Implements:
--   FR13/FR14 : custos diretos por entrega; despesas classificadas.
--   FR15/NFR5 : margem = receita - custos diretos, SEM rateio de overhead.
--   §4.5      : overhead = bloco mensal único, NÃO entra na margem.
--   FR19      : despesa proporcional pode ter canal (marketing por canal).
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- ENUMS (finance domain)
-- -----------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'categoria_custo_direto') THEN
    CREATE TYPE public.categoria_custo_direto AS ENUM
      ('instrutor','transmissao','transporte','aluguel_espaco','coffee','material','estadia');
  END IF;

  -- Tipo da despesa não-direta (overhead): fixo vs proporcional (§4.3/§4.5).
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'tipo_despesa_nao_direta') THEN
    CREATE TYPE public.tipo_despesa_nao_direta AS ENUM ('overhead_fixo','proporcional');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'categoria_despesa_nao_direta') THEN
    CREATE TYPE public.categoria_despesa_nao_direta AS ENUM
      ('equipe','aluguel','internet','energia','marketing','impostos','outro');
  END IF;
END;
$$;

-- -----------------------------------------------------------------------------
-- TABLE: custo_direto  (FR13/FR14 — vinculado à ENTREGA, base da margem)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.custo_direto (
  id          uuid PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
  entrega_id  uuid NOT NULL REFERENCES public.entrega (id) ON DELETE CASCADE,
  categoria   public.categoria_custo_direto NOT NULL,
  descricao   text,
  valor       numeric(14,2) NOT NULL CHECK (valor >= 0),
  data        date NOT NULL DEFAULT current_date,
  created_at  timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.custo_direto IS 'Custo direto vinculado à entrega (FR13/FR14). Base da margem de contribuição (FR15/§4.5).';

-- -----------------------------------------------------------------------------
-- TABLE: despesa_nao_direta  (overhead — SEM vínculo a entrega; §4.3/§4.5)
--   overhead_fixo = bloco mensal único (NÃO entra na margem, NFR5).
--   proporcional pode ter canal (marketing por canal — FR19).
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.despesa_nao_direta (
  id          uuid PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
  tipo        public.tipo_despesa_nao_direta NOT NULL,
  categoria   public.categoria_despesa_nao_direta NOT NULL,
  descricao   text,
  valor       numeric(14,2) NOT NULL CHECK (valor >= 0),
  competencia date NOT NULL,                 -- mês de referência (use dia 1)
  canal_id    uuid REFERENCES public.canal (id) ON DELETE SET NULL,  -- só proporcional/marketing
  created_at  timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.despesa_nao_direta IS 'Overhead (§4.3/§4.5). SEM vínculo a entrega. NÃO entra na margem de contribuição (NFR5). canal_id só p/ proporcional (FR19).';
COMMENT ON COLUMN public.despesa_nao_direta.competencia IS 'Mês de referência (convenção: dia 1 do mês).';

-- -----------------------------------------------------------------------------
-- INDEXES — hot paths (§12.1.12)
-- -----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_custo_direto_entrega_id      ON public.custo_direto (entrega_id);
CREATE INDEX IF NOT EXISTS idx_despesa_nd_competencia       ON public.despesa_nao_direta (competencia);
CREATE INDEX IF NOT EXISTS idx_despesa_nd_canal_id          ON public.despesa_nao_direta (canal_id)
  WHERE canal_id IS NOT NULL;

-- -----------------------------------------------------------------------------
-- RLS — matriz §5.3: gestor_interno = R/W; resto NEGADO.
-- -----------------------------------------------------------------------------
ALTER TABLE public.custo_direto       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.custo_direto       FORCE  ROW LEVEL SECURITY;
ALTER TABLE public.despesa_nao_direta ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.despesa_nao_direta FORCE  ROW LEVEL SECURITY;

DROP POLICY IF EXISTS custo_direto_all_gestor ON public.custo_direto;
CREATE POLICY custo_direto_all_gestor ON public.custo_direto FOR ALL TO authenticated
  USING (public.is_gestor_interno()) WITH CHECK (public.is_gestor_interno());

DROP POLICY IF EXISTS despesa_nd_all_gestor ON public.despesa_nao_direta;
CREATE POLICY despesa_nd_all_gestor ON public.despesa_nao_direta FOR ALL TO authenticated
  USING (public.is_gestor_interno()) WITH CHECK (public.is_gestor_interno());

COMMIT;
