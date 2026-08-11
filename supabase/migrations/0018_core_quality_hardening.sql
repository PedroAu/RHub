-- =============================================================================
-- Migration 0018 — Core quality hardening (Stories 1.2, 2.2 and QA closure)
-- Project: RHub v2.0    Author: @data-engineer (Dara)   Date: 2026-08-11
-- Sources:
--   - docs/qa/gates/2.2-registro-venda.yml (atomicidade venda + filhos)
--   - docs/qa/gates/2.1-cadastro-clientes.yml (anti-escalation/RLS evidence)
--   - architecture.md §4.2, §5.1.2, §5.3 and Constitution Art. V
--
-- The public RPCs below preserve the already-approved sales contract while
-- making the parent sale, items and participants one PostgreSQL transaction.
-- No new business field or state is introduced.
-- =============================================================================

BEGIN;

-- RLS is the authorization boundary, but PostgREST also requires the underlying
-- table privileges. Migration 0015 intentionally exposed reads and left the
-- existing gestor write policies unreachable on the core CRUD tables.
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.canal,
  public.oferta,
  public.entrega,
  public.cliente,
  public.venda,
  public.item_venda,
  public.participante,
  public.pagamento,
  public.documento,
  public.custo_direto,
  public.despesa_nao_direta
TO authenticated;

GRANT SELECT ON TABLE public.transicao_status TO authenticated;
REVOKE INSERT, UPDATE, DELETE ON TABLE public.transicao_status FROM authenticated;

-- A signed-in user may update only profile presentation fields. Keeping table-
-- wide UPDATE would let clients address `papel`; the trigger remains a second
-- line of defence for future enum expansion and privileged maintenance paths.
REVOKE UPDATE ON TABLE public.profiles FROM authenticated;
GRANT UPDATE (nome, email) ON TABLE public.profiles TO authenticated;

CREATE OR REPLACE FUNCTION public.criar_venda_com_detalhes(
  p_venda jsonb,
  p_itens jsonb,
  p_participantes jsonb
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_venda_id uuid;
  v_rows integer;
BEGIN
  IF NOT (public.is_gestor_interno() OR auth.role() = 'service_role') THEN
    RAISE EXCEPTION 'sales_write_not_authorized' USING ERRCODE = '42501';
  END IF;

  IF p_venda IS NULL OR jsonb_typeof(p_venda) <> 'object' THEN
    RAISE EXCEPTION 'venda_must_be_an_object' USING ERRCODE = '22023';
  END IF;

  IF p_venda - ARRAY[
    'cliente_id', 'canal_id', 'responsavel_nome', 'responsavel_email',
    'responsavel_cargo', 'observacoes'
  ] <> '{}'::jsonb THEN
    RAISE EXCEPTION 'venda_contains_unknown_fields' USING ERRCODE = '22023';
  END IF;

  IF NULLIF(BTRIM(p_venda ->> 'cliente_id'), '') IS NULL
     OR NULLIF(BTRIM(p_venda ->> 'canal_id'), '') IS NULL
     OR NULLIF(BTRIM(p_venda ->> 'responsavel_nome'), '') IS NULL THEN
    RAISE EXCEPTION 'venda_required_fields_missing' USING ERRCODE = '23502';
  END IF;

  IF p_itens IS NULL OR jsonb_typeof(p_itens) <> 'array'
     OR jsonb_array_length(p_itens) = 0 THEN
    RAISE EXCEPTION 'venda_requires_at_least_one_item' USING ERRCODE = '23514';
  END IF;

  IF EXISTS (
    SELECT 1
      FROM jsonb_array_elements(p_itens) AS item
     WHERE jsonb_typeof(item) <> 'object'
        OR item - ARRAY['oferta_id', 'entrega_id', 'valor', 'quantidade'] <> '{}'::jsonb
        OR NULLIF(BTRIM(item ->> 'oferta_id'), '') IS NULL
        OR NULLIF(BTRIM(item ->> 'entrega_id'), '') IS NULL
        OR NULLIF(BTRIM(item ->> 'valor'), '') IS NULL
        OR CASE
             WHEN jsonb_typeof(item -> 'valor') = 'number'
               THEN (item ->> 'valor')::numeric < 0
             ELSE true
           END
        OR CASE
             WHEN NOT (item ? 'quantidade') OR item -> 'quantidade' = 'null'::jsonb
               THEN false
             WHEN jsonb_typeof(item -> 'quantidade') = 'number'
               THEN (item ->> 'quantidade')::numeric < 1
                 OR (item ->> 'quantidade')::numeric
                    <> trunc((item ->> 'quantidade')::numeric)
             ELSE true
           END
  ) THEN
    RAISE EXCEPTION 'venda_item_invalid' USING ERRCODE = '22023';
  END IF;

  IF p_participantes IS NULL OR jsonb_typeof(p_participantes) <> 'array'
     OR jsonb_array_length(p_participantes) = 0 THEN
    RAISE EXCEPTION 'venda_requires_at_least_one_participant' USING ERRCODE = '23514';
  END IF;

  IF EXISTS (
    SELECT 1
      FROM jsonb_array_elements(p_participantes) AS participante
     WHERE jsonb_typeof(participante) <> 'object'
        OR participante - ARRAY['nome', 'email', 'cargo_setor'] <> '{}'::jsonb
        OR NULLIF(BTRIM(participante ->> 'nome'), '') IS NULL
  ) THEN
    RAISE EXCEPTION 'venda_participante_invalid' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.venda (
    cliente_id,
    canal_id,
    responsavel_nome,
    responsavel_email,
    responsavel_cargo,
    observacoes
  ) VALUES (
    (p_venda ->> 'cliente_id')::uuid,
    (p_venda ->> 'canal_id')::uuid,
    NULLIF(BTRIM(p_venda ->> 'responsavel_nome'), ''),
    NULLIF(BTRIM(p_venda ->> 'responsavel_email'), ''),
    NULLIF(BTRIM(p_venda ->> 'responsavel_cargo'), ''),
    NULLIF(BTRIM(p_venda ->> 'observacoes'), '')
  )
  RETURNING id INTO v_venda_id;

  INSERT INTO public.item_venda (
    venda_id,
    oferta_id,
    entrega_id,
    valor,
    quantidade
  )
  SELECT
    v_venda_id,
    item.oferta_id,
    item.entrega_id,
    item.valor,
    COALESCE(item.quantidade, 1)
  FROM jsonb_to_recordset(p_itens) AS item(
    oferta_id uuid,
    entrega_id uuid,
    valor numeric,
    quantidade integer
  );

  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows <> jsonb_array_length(p_itens) THEN
    RAISE EXCEPTION 'venda_items_not_fully_persisted' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.participante (
    venda_id,
    nome,
    email,
    cargo_setor
  )
  SELECT
    v_venda_id,
    BTRIM(participante.nome),
    NULLIF(BTRIM(participante.email), ''),
    NULLIF(BTRIM(participante.cargo_setor), '')
  FROM jsonb_to_recordset(p_participantes) AS participante(
    nome text,
    email text,
    cargo_setor text
  );

  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows <> jsonb_array_length(p_participantes) THEN
    RAISE EXCEPTION 'venda_participants_not_fully_persisted' USING ERRCODE = '22023';
  END IF;

  RETURN v_venda_id;
END;
$$;

COMMENT ON FUNCTION public.criar_venda_com_detalhes(jsonb, jsonb, jsonb) IS
  'Creates venda, item_venda and participante atomically for an authenticated gestor or service_role.';

CREATE OR REPLACE FUNCTION public.editar_venda_com_detalhes(
  p_venda_id uuid,
  p_venda jsonb,
  p_itens jsonb,
  p_participantes jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_venda jsonb := COALESCE(p_venda, '{}'::jsonb);
  v_rows integer;
BEGIN
  IF NOT (public.is_gestor_interno() OR auth.role() = 'service_role') THEN
    RAISE EXCEPTION 'sales_write_not_authorized' USING ERRCODE = '42501';
  END IF;

  IF p_venda_id IS NULL THEN
    RAISE EXCEPTION 'venda_id_required' USING ERRCODE = '23502';
  END IF;

  IF jsonb_typeof(v_venda) <> 'object' THEN
    RAISE EXCEPTION 'venda_must_be_an_object' USING ERRCODE = '22023';
  END IF;

  IF v_venda - ARRAY[
    'cliente_id', 'canal_id', 'responsavel_nome', 'responsavel_email',
    'responsavel_cargo', 'observacoes'
  ] <> '{}'::jsonb THEN
    RAISE EXCEPTION 'venda_contains_unknown_fields' USING ERRCODE = '22023';
  END IF;

  IF v_venda = '{}'::jsonb
     AND p_itens IS NULL
     AND p_participantes IS NULL THEN
    RAISE EXCEPTION 'venda_update_requires_changes' USING ERRCODE = '22023';
  END IF;

  IF (v_venda ? 'cliente_id' AND NULLIF(BTRIM(v_venda ->> 'cliente_id'), '') IS NULL)
     OR (v_venda ? 'canal_id' AND NULLIF(BTRIM(v_venda ->> 'canal_id'), '') IS NULL)
     OR (v_venda ? 'responsavel_nome' AND NULLIF(BTRIM(v_venda ->> 'responsavel_nome'), '') IS NULL) THEN
    RAISE EXCEPTION 'venda_required_fields_cannot_be_empty' USING ERRCODE = '23502';
  END IF;

  IF p_itens IS NOT NULL THEN
    IF jsonb_typeof(p_itens) <> 'array' OR jsonb_array_length(p_itens) = 0 THEN
      RAISE EXCEPTION 'venda_requires_at_least_one_item' USING ERRCODE = '23514';
    END IF;

    IF EXISTS (
      SELECT 1
        FROM jsonb_array_elements(p_itens) AS item
       WHERE jsonb_typeof(item) <> 'object'
          OR item - ARRAY['oferta_id', 'entrega_id', 'valor', 'quantidade'] <> '{}'::jsonb
          OR NULLIF(BTRIM(item ->> 'oferta_id'), '') IS NULL
          OR NULLIF(BTRIM(item ->> 'entrega_id'), '') IS NULL
          OR NULLIF(BTRIM(item ->> 'valor'), '') IS NULL
          OR CASE
               WHEN jsonb_typeof(item -> 'valor') = 'number'
                 THEN (item ->> 'valor')::numeric < 0
               ELSE true
             END
          OR CASE
               WHEN NOT (item ? 'quantidade') OR item -> 'quantidade' = 'null'::jsonb
                 THEN false
               WHEN jsonb_typeof(item -> 'quantidade') = 'number'
                 THEN (item ->> 'quantidade')::numeric < 1
                   OR (item ->> 'quantidade')::numeric
                      <> trunc((item ->> 'quantidade')::numeric)
               ELSE true
             END
    ) THEN
      RAISE EXCEPTION 'venda_item_invalid' USING ERRCODE = '22023';
    END IF;
  END IF;

  IF p_participantes IS NOT NULL THEN
    IF jsonb_typeof(p_participantes) <> 'array'
       OR jsonb_array_length(p_participantes) = 0 THEN
      RAISE EXCEPTION 'venda_requires_at_least_one_participant' USING ERRCODE = '23514';
    END IF;

    IF EXISTS (
      SELECT 1
        FROM jsonb_array_elements(p_participantes) AS participante
       WHERE jsonb_typeof(participante) <> 'object'
          OR participante - ARRAY['nome', 'email', 'cargo_setor'] <> '{}'::jsonb
          OR NULLIF(BTRIM(participante ->> 'nome'), '') IS NULL
    ) THEN
      RAISE EXCEPTION 'venda_participante_invalid' USING ERRCODE = '22023';
    END IF;
  END IF;

  UPDATE public.venda
     SET cliente_id = CASE
           WHEN v_venda ? 'cliente_id' THEN (v_venda ->> 'cliente_id')::uuid
           ELSE cliente_id
         END,
         canal_id = CASE
           WHEN v_venda ? 'canal_id' THEN (v_venda ->> 'canal_id')::uuid
           ELSE canal_id
         END,
         responsavel_nome = CASE
           WHEN v_venda ? 'responsavel_nome' THEN NULLIF(BTRIM(v_venda ->> 'responsavel_nome'), '')
           ELSE responsavel_nome
         END,
         responsavel_email = CASE
           WHEN v_venda ? 'responsavel_email' THEN NULLIF(BTRIM(v_venda ->> 'responsavel_email'), '')
           ELSE responsavel_email
         END,
         responsavel_cargo = CASE
           WHEN v_venda ? 'responsavel_cargo' THEN NULLIF(BTRIM(v_venda ->> 'responsavel_cargo'), '')
           ELSE responsavel_cargo
         END,
         observacoes = CASE
           WHEN v_venda ? 'observacoes' THEN NULLIF(BTRIM(v_venda ->> 'observacoes'), '')
           ELSE observacoes
         END
   WHERE id = p_venda_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'venda_not_found' USING ERRCODE = 'P0002';
  END IF;

  IF p_itens IS NOT NULL THEN
    DELETE FROM public.item_venda WHERE venda_id = p_venda_id;

    INSERT INTO public.item_venda (
      venda_id,
      oferta_id,
      entrega_id,
      valor,
      quantidade
    )
    SELECT
      p_venda_id,
      item.oferta_id,
      item.entrega_id,
      item.valor,
      COALESCE(item.quantidade, 1)
    FROM jsonb_to_recordset(p_itens) AS item(
      oferta_id uuid,
      entrega_id uuid,
      valor numeric,
      quantidade integer
    );

    GET DIAGNOSTICS v_rows = ROW_COUNT;
    IF v_rows <> jsonb_array_length(p_itens) THEN
      RAISE EXCEPTION 'venda_items_not_fully_persisted' USING ERRCODE = '22023';
    END IF;
  END IF;

  IF p_participantes IS NOT NULL THEN
    DELETE FROM public.participante WHERE venda_id = p_venda_id;

    INSERT INTO public.participante (
      venda_id,
      nome,
      email,
      cargo_setor
    )
    SELECT
      p_venda_id,
      BTRIM(participante.nome),
      NULLIF(BTRIM(participante.email), ''),
      NULLIF(BTRIM(participante.cargo_setor), '')
    FROM jsonb_to_recordset(p_participantes) AS participante(
      nome text,
      email text,
      cargo_setor text
    );

    GET DIAGNOSTICS v_rows = ROW_COUNT;
    IF v_rows <> jsonb_array_length(p_participantes) THEN
      RAISE EXCEPTION 'venda_participants_not_fully_persisted' USING ERRCODE = '22023';
    END IF;
  END IF;
END;
$$;

COMMENT ON FUNCTION public.editar_venda_com_detalhes(uuid, jsonb, jsonb, jsonb) IS
  'Updates a venda and optionally replaces its items/participants in one transaction.';

REVOKE ALL ON FUNCTION public.criar_venda_com_detalhes(jsonb, jsonb, jsonb)
  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.editar_venda_com_detalhes(uuid, jsonb, jsonb, jsonb)
  FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.criar_venda_com_detalhes(jsonb, jsonb, jsonb)
  TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.editar_venda_com_detalhes(uuid, jsonb, jsonb, jsonb)
  TO authenticated, service_role;

COMMIT;

-- =============================================================================
-- ROLLBACK (manual, forward-only repository)
-- BEGIN;
--   DROP FUNCTION IF EXISTS public.editar_venda_com_detalhes(uuid, jsonb, jsonb, jsonb);
--   DROP FUNCTION IF EXISTS public.criar_venda_com_detalhes(jsonb, jsonb, jsonb);
--   REVOKE INSERT, UPDATE, DELETE ON TABLE public.canal, public.oferta,
--     public.entrega, public.cliente, public.venda, public.item_venda,
--     public.participante, public.pagamento, public.documento,
--     public.custo_direto, public.despesa_nao_direta FROM authenticated;
--   GRANT INSERT ON TABLE public.transicao_status TO authenticated;
--   REVOKE UPDATE (nome, email) ON TABLE public.profiles FROM authenticated;
--   GRANT UPDATE ON TABLE public.profiles TO authenticated;
-- COMMIT;
-- =============================================================================
