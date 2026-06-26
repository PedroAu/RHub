-- =============================================================================
-- Migration 0005 — Finance VIEWs/RPCs: margem, lucro curso/canal, receita,
--                   previsão de faturamento (M4 / Epic 4)
-- Project: RHub v2.0    Author: @data-engineer (Dara)   Date: 2026-06-24
-- Source:  architecture.md §4.5, §2.5 (NFR2), ADR-6, §12.1 items 6,7
-- =============================================================================
-- ##############################  NFR4 GATE  ################################
-- # GATED — derives entirely from the SALES (0003) + COSTS (0004) schema,
-- # which are under the NFR4 freeze. Revalidate against real fichas before
-- # production. These objects persist NOTHING (ADR-6/NFR2): every indicator
-- # is a derived query — zero pre-calculated/duplicated numbers.
-- ###########################################################################
-- Design notes:
--   * Receita da entrega: a venda's revenue lives on `pagamento` (per venda),
--     but costs live per `entrega`. A venda may have items spanning multiple
--     entregas. We ALLOCATE each venda's paid revenue to its entregas in
--     proportion to item value (item.valor*qtd) per entrega. Items without an
--     entrega_id are excluded from per-entrega revenue (cannot attribute).
--   * "Receita realizada" = pagamentos com status='pago' (caixa).
--     vw_receita_consolidada also exposes liquidado/pendente para o Painel.
--   * Margem de contribuição = receita realizada da entrega - custos diretos
--     da entrega. Overhead (despesa_nao_direta) NUNCA entra (NFR5/§4.5).
--   * Rateio de overhead (FR16) é camada OPCIONAL ISOLADA — NÃO incluída aqui
--     (backlog até decisão do fundador, ADR-7). Nunca misturar com a margem.
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- VIEW: vw_venda_total  (§4.2 nota / §12.1.7 — valor_total DERIVADO, não persistido)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE VIEW public.vw_venda_total AS
SELECT
  v.id AS venda_id,
  COALESCE(SUM(iv.valor * iv.quantidade), 0)::numeric(14,2) AS valor_total
FROM public.venda v
LEFT JOIN public.item_venda iv ON iv.venda_id = v.id
GROUP BY v.id;

COMMENT ON VIEW public.vw_venda_total IS 'valor_total da venda DERIVADO da soma dos itens (NFR2/ADR-6). Não persistido (§12.1.7).';

-- -----------------------------------------------------------------------------
-- VIEW: vw_pagamento_venda  — receita por venda, por estágio de pagamento.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE VIEW public.vw_pagamento_venda AS
SELECT
  p.venda_id,
  SUM(p.valor) FILTER (WHERE p.status = 'pago')        AS receita_paga,
  SUM(p.valor) FILTER (WHERE p.status = 'liquidado')   AS receita_liquidada,
  SUM(p.valor) FILTER (WHERE p.status = 'pendente')    AS receita_pendente,
  SUM(p.valor)                                         AS receita_total_prevista
FROM public.pagamento p
GROUP BY p.venda_id;

COMMENT ON VIEW public.vw_pagamento_venda IS 'Receita por venda agregada por estágio (pago/liquidado/pendente). Fonte única (NFR2).';

-- -----------------------------------------------------------------------------
-- VIEW: vw_item_peso_entrega — peso de cada (venda, entrega) na venda.
-- Allocates venda revenue across entregas proportionally to item value.
-- Only items with an entrega_id participate.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE VIEW public.vw_item_peso_entrega AS
WITH item_attr AS (
  SELECT
    iv.venda_id,
    iv.entrega_id,
    SUM(iv.valor * iv.quantidade) AS valor_entrega_na_venda
  FROM public.item_venda iv
  WHERE iv.entrega_id IS NOT NULL
  GROUP BY iv.venda_id, iv.entrega_id
),
venda_attr AS (
  SELECT venda_id, SUM(valor_entrega_na_venda) AS valor_atribuivel_venda
  FROM item_attr
  GROUP BY venda_id
)
SELECT
  ia.venda_id,
  ia.entrega_id,
  ia.valor_entrega_na_venda,
  va.valor_atribuivel_venda,
  CASE WHEN va.valor_atribuivel_venda > 0
       THEN ia.valor_entrega_na_venda / va.valor_atribuivel_venda
       ELSE 0 END AS peso
FROM item_attr ia
JOIN venda_attr va ON va.venda_id = ia.venda_id;

COMMENT ON VIEW public.vw_item_peso_entrega IS 'Peso de cada entrega dentro de uma venda (rateio de receita por valor de item). Itens sem entrega_id ficam fora.';

-- -----------------------------------------------------------------------------
-- VIEW: vw_receita_entrega — receita (paga) atribuída a cada entrega.
-- receita_entrega = Σ_venda ( peso(venda,entrega) * receita_paga(venda) )
-- -----------------------------------------------------------------------------
CREATE OR REPLACE VIEW public.vw_receita_entrega AS
SELECT
  pe.entrega_id,
  SUM(pe.peso * COALESCE(pv.receita_paga, 0))::numeric(14,2)      AS receita_paga,
  SUM(pe.peso * COALESCE(pv.receita_liquidada, 0))::numeric(14,2) AS receita_liquidada,
  SUM(pe.peso * COALESCE(pv.receita_pendente, 0))::numeric(14,2)  AS receita_pendente
FROM public.vw_item_peso_entrega pe
LEFT JOIN public.vw_pagamento_venda pv ON pv.venda_id = pe.venda_id
GROUP BY pe.entrega_id;

COMMENT ON VIEW public.vw_receita_entrega IS 'Receita atribuída por entrega (rateio proporcional por valor de item). Insumo da margem.';

-- -----------------------------------------------------------------------------
-- VIEW: vw_margem_entrega  (FR15/§4.5 — margem de contribuição POR ENTREGA)
-- margem = receita realizada (paga) - custos diretos. SEM overhead (NFR5).
-- -----------------------------------------------------------------------------
CREATE OR REPLACE VIEW public.vw_margem_entrega AS
SELECT
  e.id AS entrega_id,
  e.oferta_id,
  COALESCE(re.receita_paga, 0)::numeric(14,2)          AS receita_paga,
  COALESCE(cd.total_custos_diretos, 0)::numeric(14,2)  AS custos_diretos,
  (COALESCE(re.receita_paga, 0) - COALESCE(cd.total_custos_diretos, 0))::numeric(14,2)
                                                       AS margem_contribuicao
FROM public.entrega e
LEFT JOIN public.vw_receita_entrega re ON re.entrega_id = e.id
LEFT JOIN (
  SELECT entrega_id, SUM(valor) AS total_custos_diretos
  FROM public.custo_direto
  GROUP BY entrega_id
) cd ON cd.entrega_id = e.id;

COMMENT ON VIEW public.vw_margem_entrega IS 'Margem de contribuição por entrega = receita paga - custos diretos (FR15/§4.5). SEM rateio de overhead (NFR5).';

-- -----------------------------------------------------------------------------
-- VIEW: vw_lucro_por_curso  (FR18 — agregação das margens por oferta/curso)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE VIEW public.vw_lucro_por_curso AS
SELECT
  o.id AS oferta_id,
  o.nome AS curso,
  o.tipo,
  SUM(me.receita_paga)::numeric(14,2)         AS receita_paga,
  SUM(me.custos_diretos)::numeric(14,2)       AS custos_diretos,
  SUM(me.margem_contribuicao)::numeric(14,2)  AS margem_contribuicao
FROM public.oferta o
LEFT JOIN public.vw_margem_entrega me ON me.oferta_id = o.id
GROUP BY o.id, o.nome, o.tipo;

COMMENT ON VIEW public.vw_lucro_por_curso IS 'Lucro por curso (FR18) = agregação das margens de contribuição das entregas da oferta.';

-- -----------------------------------------------------------------------------
-- VIEW: vw_lucro_por_canal  (FR19)
-- = receita por canal (paga) - custos proporcionais atribuídos ao canal
--   (despesa_nao_direta.tipo='proporcional' com canal_id).
-- Custos diretos NÃO entram aqui (são por entrega, não por canal).
-- -----------------------------------------------------------------------------
CREATE OR REPLACE VIEW public.vw_lucro_por_canal AS
WITH receita_canal AS (
  SELECT
    v.canal_id,
    SUM(COALESCE(pv.receita_paga, 0))::numeric(14,2) AS receita_paga
  FROM public.venda v
  LEFT JOIN public.vw_pagamento_venda pv ON pv.venda_id = v.id
  GROUP BY v.canal_id
),
custo_canal AS (
  SELECT canal_id, SUM(valor)::numeric(14,2) AS custos_proporcionais
  FROM public.despesa_nao_direta
  WHERE tipo = 'proporcional' AND canal_id IS NOT NULL
  GROUP BY canal_id
)
SELECT
  c.id AS canal_id,
  c.nome AS canal,
  COALESCE(rc.receita_paga, 0)::numeric(14,2)          AS receita_paga,
  COALESCE(cc.custos_proporcionais, 0)::numeric(14,2)  AS custos_proporcionais,
  (COALESCE(rc.receita_paga, 0) - COALESCE(cc.custos_proporcionais, 0))::numeric(14,2)
                                                       AS lucro_canal
FROM public.canal c
LEFT JOIN receita_canal rc ON rc.canal_id = c.id
LEFT JOIN custo_canal   cc ON cc.canal_id = c.id;

COMMENT ON VIEW public.vw_lucro_por_canal IS 'Lucro por canal (FR19) = receita paga do canal - custos proporcionais atribuídos ao canal.';

-- -----------------------------------------------------------------------------
-- VIEW: vw_receita_consolidada  (NFR2 — receita do negócio por estágio/período)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE VIEW public.vw_receita_consolidada AS
SELECT
  date_trunc('month', COALESCE(p.vencimento, v.data_proposta))::date AS competencia,
  SUM(p.valor) FILTER (WHERE p.status = 'pago')      AS receita_paga,
  SUM(p.valor) FILTER (WHERE p.status = 'liquidado') AS receita_liquidada,
  SUM(p.valor) FILTER (WHERE p.status = 'pendente')  AS receita_pendente,
  SUM(p.valor)                                       AS receita_total_prevista
FROM public.pagamento p
JOIN public.venda v ON v.id = p.venda_id
GROUP BY 1;

COMMENT ON VIEW public.vw_receita_consolidada IS 'Receita consolidada por mês e estágio de pagamento (NFR2). Fonte única para o Painel.';

-- -----------------------------------------------------------------------------
-- RPC: previsao_faturamento(dias_min int, dias_max int)  (FR20 / Story 4.4)
-- Previsão = vendas Empenhadas/Liquidadas, projetando o recebimento na janela
-- empenho->pagamento de 15-30 dias (default). Usa o histórico de transição para
-- 'Empenhado' e a receita ainda não-paga da venda.
-- Returns a window [data_prevista_min, data_prevista_max] por venda + valor.
-- SECURITY INVOKER (default): runs under caller RLS; only managers see data.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.previsao_faturamento(
  dias_min integer DEFAULT 15,
  dias_max integer DEFAULT 30
)
RETURNS TABLE (
  venda_id            uuid,
  status              public.status_venda,
  empenhado_em        timestamptz,
  valor_a_receber     numeric,
  data_prevista_min   date,
  data_prevista_max   date
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
  WITH empenho AS (
    -- momento em que cada venda entrou em 'Empenhado' (ou 'Liquidado' fallback)
    SELECT ts.venda_id,
           MIN(ts.em) FILTER (WHERE ts.para_status = 'Empenhado') AS empenhado_em
    FROM public.transicao_status ts
    GROUP BY ts.venda_id
  )
  SELECT
    v.id,
    v.status,
    e.empenhado_em,
    COALESCE(pv.receita_total_prevista, 0) - COALESCE(pv.receita_paga, 0) AS valor_a_receber,
    (COALESCE(e.empenhado_em, v.created_at)::date + (dias_min || ' days')::interval)::date,
    (COALESCE(e.empenhado_em, v.created_at)::date + (dias_max || ' days')::interval)::date
  FROM public.venda v
  LEFT JOIN empenho e             ON e.venda_id = v.id
  LEFT JOIN public.vw_pagamento_venda pv ON pv.venda_id = v.id
  WHERE v.status IN ('Empenhado', 'Liquidado')
    AND COALESCE(pv.receita_total_prevista, 0) - COALESCE(pv.receita_paga, 0) > 0;
$$;

COMMENT ON FUNCTION public.previsao_faturamento(integer, integer) IS
  'Previsão de faturamento (FR20/Story 4.4): vendas Empenhadas/Liquidadas projetadas na janela empenho->pagamento (default 15-30 dias).';

COMMIT;
