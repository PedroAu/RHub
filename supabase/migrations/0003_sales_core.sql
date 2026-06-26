-- =============================================================================
-- Migration 0003 — Sales core: cliente, venda, itens, participantes,
--                   pagamentos, documentos, máquina de status (M1 / Epic 2)
-- Project: RHub v2.0    Author: @data-engineer (Dara)   Date: 2026-06-24
-- Source:  architecture.md §4.2-4.4, §5, §12.1 items 1-5,7,8,10,12
-- =============================================================================
-- ##############################  NFR4 GATE  ################################
-- # GATED — DO NOT APPLY TO PRODUCTION WITHOUT REAL FICHAS.
-- #
-- # This SALES schema was validated against SYNTHETIC fichas only (1 real
-- # turma-aberta ficha + 2 synthetic exemplos: in company & mentoria).
-- # The synthetic fichas confirm the SHAPE/variability of the model, NOT the
-- # exact fields/values of in company & mentoria sales.
-- #
-- # REQUIRED BEFORE PRODUCTION (Epic 2):
-- #   Revalidate this schema against 1-2 REAL fichas/contracts (in company,
-- #   mentoria, venda pública). See architecture.md §12.1 gate note, R2, NFR4.
-- #
-- # Foundation (0001) and Catalog (0002) are NOT gated and may be applied now.
-- ###########################################################################
-- Implements:
--   ADR-2 : cliente polimórfico (PJ/PF) numa entidade.
--   ADR-4 : pagamento 1:N (parcelas) desde o schema.
--   ADR-5 : status como máquina de estados desacoplada do tipo de oferta,
--           via tabela `transicao_permitida` (data-driven, §4.4 AUTO-DECISION)
--           + trigger de bloqueio (defesa dupla com a service layer).
--   FR1-FR9 : venda central, itens, participantes, pagamento, NF registrada
--             (não emitida — FR8), documentos anexos.
--   §5.1.5 : ON DELETE CASCADE coerente para expurgo LGPD.
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- ENUMS (sales domain)
-- -----------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'tipo_pessoa') THEN
    CREATE TYPE public.tipo_pessoa AS ENUM ('PJ', 'PF');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'natureza_cliente') THEN
    CREATE TYPE public.natureza_cliente AS ENUM ('publico', 'privado');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'status_venda') THEN
    -- Order is meaningful for the public path (FR5).
    CREATE TYPE public.status_venda AS ENUM
      ('Proposta', 'Empenhado', 'Realizado', 'NFEmitida', 'Liquidado', 'Pago');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'forma_pagamento') THEN
    CREATE TYPE public.forma_pagamento AS ENUM ('deposito', 'boleto', 'empenho', 'cartao');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'status_pagamento') THEN
    CREATE TYPE public.status_pagamento AS ENUM ('pendente', 'liquidado', 'pago');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'tipo_documento') THEN
    CREATE TYPE public.tipo_documento AS ENUM ('empenho', 'contrato', 'nf', 'outro');
  END IF;
END;
$$;

-- -----------------------------------------------------------------------------
-- TABLE: cliente  (ADR-2 — polimórfico PJ/PF; FR2)
--   documento UNIQUE (CNPJ ou CPF); IE nullable (PF/isento);
--   natureza publico|privado (drives the state-machine path choice in service).
--   CHECK: PJ requires razao_social_ou_nome present (always required, but PF too)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.cliente (
  id                    uuid PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
  tipo_pessoa           public.tipo_pessoa NOT NULL,
  documento             text NOT NULL,                 -- CNPJ ou CPF (apenas dígitos)
  razao_social_ou_nome  text NOT NULL,
  inscricao_estadual    text,                          -- nullable (PF / isento)
  natureza              public.natureza_cliente NOT NULL,
  email                 text,
  telefone              text,
  endereco              jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT cliente_documento_unico UNIQUE (documento)
);

COMMENT ON TABLE  public.cliente            IS 'Comprador polimórfico PJ/PF (ADR-2, FR2). documento UNIQUE; IE opcional p/ PF.';
COMMENT ON COLUMN public.cliente.documento  IS 'CNPJ (PJ) ou CPF (PF), somente dígitos. UNIQUE.';
COMMENT ON COLUMN public.cliente.natureza   IS 'publico|privado. privado habilita o caminho curto da máquina de status (Proposta->Pago, FR6).';

DROP TRIGGER IF EXISTS trg_cliente_updated_at ON public.cliente;
CREATE TRIGGER trg_cliente_updated_at
  BEFORE UPDATE ON public.cliente
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- -----------------------------------------------------------------------------
-- TABLE: venda  (FR1/FR5-FR8 — ENTIDADE CENTRAL, fonte de verdade)
--   responsavel: decisor/pagador (pessoa de contato) — distinto dos participantes (FR3).
--     Stored inline (the ficha treats it as contact data on the sale), not a FK to
--     auth.users; this is a contact person at the client, not an app user.
--   nota_fiscal JSONB: NF REGISTRADA (numero/data/valor/status), NÃO emitida (FR8).
--   valor_total: NÃO persistido — derivado via VIEW (NFR2, §4.2 nota, ADR-6, §12.1.7).
--   status: default 'Proposta'; transições controladas pela máquina (abaixo).
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.venda (
  id                 uuid PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
  cliente_id         uuid NOT NULL REFERENCES public.cliente (id) ON DELETE CASCADE,
  canal_id           uuid REFERENCES public.canal (id) ON DELETE SET NULL,
  responsavel_nome   text,
  responsavel_email  text,
  responsavel_cargo  text,
  status             public.status_venda NOT NULL DEFAULT 'Proposta',
  data_proposta      date NOT NULL DEFAULT current_date,
  nota_fiscal        jsonb,        -- {numero, data, valor, status} — NF registrada (FR8)
  observacoes        text,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE  public.venda              IS 'Entidade central — fonte de verdade (FR1/FR5-8). status segue máquina de estados (§4.4). valor_total é DERIVADO (VIEW vw_venda_total), não persistido (NFR2/ADR-6).';
COMMENT ON COLUMN public.venda.nota_fiscal  IS 'NF REGISTRADA (numero/data/valor/status). Emissão é manual/Fase 2 (FR8).';
COMMENT ON COLUMN public.venda.canal_id     IS 'Atribuição de canal (FR4/FR19). ON DELETE SET NULL: nunca apagar venda por causa do canal.';

DROP TRIGGER IF EXISTS trg_venda_updated_at ON public.venda;
CREATE TRIGGER trg_venda_updated_at
  BEFORE UPDATE ON public.venda
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- -----------------------------------------------------------------------------
-- TABLE: item_venda  (FR1 — linha da venda: oferta vendida, opc. ligada a entrega)
--   entrega_id nullable até a entrega ser criada/escolhida.
--   valor + quantidade conforme modelo_preco da oferta.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.item_venda (
  id          uuid PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
  venda_id    uuid NOT NULL REFERENCES public.venda (id)   ON DELETE CASCADE,
  oferta_id   uuid NOT NULL REFERENCES public.oferta (id)  ON DELETE RESTRICT,
  entrega_id  uuid REFERENCES public.entrega (id)          ON DELETE SET NULL,
  valor       numeric(14,2) NOT NULL CHECK (valor >= 0),
  quantidade  integer NOT NULL DEFAULT 1 CHECK (quantidade >= 1),
  created_at  timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.item_venda IS 'Linha da venda (FR1). Liga venda<->oferta<->entrega. entrega_id nullable até a entrega existir.';

-- -----------------------------------------------------------------------------
-- TABLE: participante  (FR3 — N por venda, distinto do responsável)
-- PII (nome/email/cargo) — minimização LGPD §5.1.5; cascateia no expurgo.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.participante (
  id           uuid PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
  venda_id     uuid NOT NULL REFERENCES public.venda (id) ON DELETE CASCADE,
  nome         text NOT NULL,
  email        text,
  cargo_setor  text,
  created_at   timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.participante IS 'Participante/assistente (FR3). N por venda, distinto do responsável. PII — minimização LGPD §5.1.5.';

-- -----------------------------------------------------------------------------
-- TABLE: pagamento  (ADR-4/FR7 — 1:N parcelas por venda)
--   parcela_num 1..N; UNIQUE (venda_id, parcela_num).
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.pagamento (
  id           uuid PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
  venda_id     uuid NOT NULL REFERENCES public.venda (id) ON DELETE CASCADE,
  forma        public.forma_pagamento NOT NULL,
  valor        numeric(14,2) NOT NULL CHECK (valor >= 0),
  vencimento   date,
  status       public.status_pagamento NOT NULL DEFAULT 'pendente',
  parcela_num  integer NOT NULL DEFAULT 1 CHECK (parcela_num >= 1),
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pagamento_parcela_unica UNIQUE (venda_id, parcela_num)
);

COMMENT ON TABLE public.pagamento IS 'Receita 1:N (parcelas) da venda (ADR-4/FR7). Alimenta receita do Painel (M4).';

DROP TRIGGER IF EXISTS trg_pagamento_updated_at ON public.pagamento;
CREATE TRIGGER trg_pagamento_updated_at
  BEFORE UPDATE ON public.pagamento
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- -----------------------------------------------------------------------------
-- TABLE: documento  (FR9/NFR3 — metadados; arquivo no bucket privado)
--   só armazena/vincula (não gera). storage_path aponta para bucket privado
--   `documentos-privados` (migration 0006). ON DELETE CASCADE com a venda;
--   a remoção do objeto no Storage é responsabilidade da service layer.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.documento (
  id            uuid PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
  venda_id      uuid NOT NULL REFERENCES public.venda (id) ON DELETE CASCADE,
  tipo          public.tipo_documento NOT NULL,
  storage_path  text NOT NULL,
  file_size     bigint,
  file_type     text,
  uploaded_at   timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.documento IS 'Metadados de anexo da venda (FR9/NFR3). Arquivo no bucket privado documentos-privados (signed URL server-side, §5.1.4).';

-- =============================================================================
-- MÁQUINA DE STATUS DO EMPENHO (ADR-5 / FR5/FR6 / §4.4)
-- -----------------------------------------------------------------------------
-- DECISION: data-driven table `transicao_permitida` + trigger (NOT a hardcoded
-- CHECK). Rationale (architecture §4.4 AUTO-DECISION): the empenho cycle is a
-- CENTRAL business rule; externalizing it as data lets the founder adjust the
-- allowed graph WITHOUT a deploy, and it is directly testable. A CHECK would
-- bake the graph into DDL (requires migration to change) and cannot express
-- "natureza-conditional" edges cleanly. The trigger is the DB-side half of the
-- "defesa dupla" — the service layer is the other half (§4.4).
-- =============================================================================

-- Allowed transitions. `natureza` constrains an edge to a client nature, or NULL
-- = applies to any nature. This encodes:
--   Público (90%): Proposta->Empenhado->Realizado->NFEmitida->Liquidado->Pago
--   Privado (~10%): Proposta->Pago (caminho curto)
CREATE TABLE IF NOT EXISTS public.transicao_permitida (
  de_status   public.status_venda NOT NULL,
  para_status public.status_venda NOT NULL,
  natureza    public.natureza_cliente,        -- NULL = qualquer natureza
  PRIMARY KEY (de_status, para_status, natureza)
);

COMMENT ON TABLE public.transicao_permitida IS 'Grafo de transições válidas do empenho (ADR-5/§4.4). Data-driven: ajustável sem deploy. natureza NULL = qualquer.';

-- transicao_permitida is reference data, seeded here (idempotent).
INSERT INTO public.transicao_permitida (de_status, para_status, natureza) VALUES
  -- Caminho público (FR5) — vale para natureza 'publico'
  ('Proposta',  'Empenhado',  'publico'),
  ('Empenhado', 'Realizado',  'publico'),
  ('Realizado', 'NFEmitida',  'publico'),
  ('NFEmitida', 'Liquidado',  'publico'),
  ('Liquidado', 'Pago',       'publico'),
  -- Caminho privado curto (FR6)
  ('Proposta',  'Pago',       'privado')
ON CONFLICT (de_status, para_status, natureza) DO NOTHING;

-- -----------------------------------------------------------------------------
-- TABLE: transicao_status  (FR5/NFR6 — histórico append-only / auditoria)
--   base da "previsão de faturamento" (FR20): mede empenho->pagamento.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.transicao_status (
  id           uuid PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
  venda_id     uuid NOT NULL REFERENCES public.venda (id) ON DELETE CASCADE,
  de_status    public.status_venda,           -- NULL no estado inicial (criação)
  para_status  public.status_venda NOT NULL,
  por_usuario  uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  em           timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.transicao_status IS 'Histórico append-only da máquina de status (FR5/NFR6). Base da previsão empenho->pagamento (FR20).';

-- Guard append-only: block UPDATE/DELETE on the audit log.
CREATE OR REPLACE FUNCTION public.transicao_status_append_only()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'transicao_status é append-only (auditoria NFR6): % proibido', TG_OP
    USING ERRCODE = 'restrict_violation';
END;
$$;

DROP TRIGGER IF EXISTS trg_transicao_status_no_update ON public.transicao_status;
CREATE TRIGGER trg_transicao_status_no_update
  BEFORE UPDATE OR DELETE ON public.transicao_status
  FOR EACH ROW EXECUTE FUNCTION public.transicao_status_append_only();

-- -----------------------------------------------------------------------------
-- TRIGGER: enforce_status_transition()
-- On venda INSERT: log the initial state (de=NULL -> para=status).
-- On venda UPDATE of status: verify the (de, para) edge exists in
-- transicao_permitida for the client's natureza (or natureza-agnostic), then
-- append a transicao_status row. Invalid transitions are RAISEd (blocked at DB).
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.enforce_status_transition()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_natureza public.natureza_cliente;
  v_ok       boolean;
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.transicao_status (venda_id, de_status, para_status, por_usuario)
    VALUES (NEW.id, NULL, NEW.status, auth.uid());
    RETURN NEW;
  END IF;

  -- UPDATE: only act when status actually changes.
  IF NEW.status IS NOT DISTINCT FROM OLD.status THEN
    RETURN NEW;
  END IF;

  SELECT natureza INTO v_natureza FROM public.cliente WHERE id = NEW.cliente_id;

  SELECT EXISTS (
    SELECT 1 FROM public.transicao_permitida tp
    WHERE tp.de_status = OLD.status
      AND tp.para_status = NEW.status
      AND (tp.natureza IS NULL OR tp.natureza = v_natureza)
  ) INTO v_ok;

  IF NOT v_ok THEN
    RAISE EXCEPTION
      'Transição de status inválida: % -> % (natureza=%) [máquina de empenho §4.4]',
      OLD.status, NEW.status, v_natureza
      USING ERRCODE = 'check_violation';
  END IF;

  INSERT INTO public.transicao_status (venda_id, de_status, para_status, por_usuario)
  VALUES (NEW.id, OLD.status, NEW.status, auth.uid());

  RETURN NEW;
END;
$$;

COMMENT ON FUNCTION public.enforce_status_transition() IS
  'Defesa-dupla DB-side da máquina de status (ADR-5/§4.4): valida edge em transicao_permitida e grava histórico append-only.';

DROP TRIGGER IF EXISTS trg_venda_status_insert ON public.venda;
CREATE TRIGGER trg_venda_status_insert
  AFTER INSERT ON public.venda
  FOR EACH ROW EXECUTE FUNCTION public.enforce_status_transition();

DROP TRIGGER IF EXISTS trg_venda_status_update ON public.venda;
CREATE TRIGGER trg_venda_status_update
  BEFORE UPDATE OF status ON public.venda
  FOR EACH ROW EXECUTE FUNCTION public.enforce_status_transition();

-- =============================================================================
-- INDEXES — hot paths (§12.1.12)
-- =============================================================================
-- pipeline de vendas por status
CREATE INDEX IF NOT EXISTS idx_venda_status        ON public.venda (status);
-- vendas por canal (lucro por canal FR19)
CREATE INDEX IF NOT EXISTS idx_venda_canal_id      ON public.venda (canal_id);
-- vendas por período (previsão / agregações por período)
CREATE INDEX IF NOT EXISTS idx_venda_data_proposta ON public.venda (data_proposta);
-- vendas por cliente
CREATE INDEX IF NOT EXISTS idx_venda_cliente_id    ON public.venda (cliente_id);
-- vendas por oferta (lucro por curso FR18) — via item_venda
CREATE INDEX IF NOT EXISTS idx_item_venda_venda_id   ON public.item_venda (venda_id);
CREATE INDEX IF NOT EXISTS idx_item_venda_oferta_id  ON public.item_venda (oferta_id);
CREATE INDEX IF NOT EXISTS idx_item_venda_entrega_id ON public.item_venda (entrega_id)
  WHERE entrega_id IS NOT NULL;
-- pagamentos por venda + por vencimento (receita / previsão FR20)
CREATE INDEX IF NOT EXISTS idx_pagamento_venda_id   ON public.pagamento (venda_id);
CREATE INDEX IF NOT EXISTS idx_pagamento_vencimento ON public.pagamento (vencimento)
  WHERE vencimento IS NOT NULL;
-- participantes / documentos por venda
CREATE INDEX IF NOT EXISTS idx_participante_venda_id ON public.participante (venda_id);
CREATE INDEX IF NOT EXISTS idx_documento_venda_id    ON public.documento (venda_id);
-- histórico por venda + por estado/tempo (previsão empenho->pagamento)
CREATE INDEX IF NOT EXISTS idx_transicao_status_venda_id ON public.transicao_status (venda_id);
CREATE INDEX IF NOT EXISTS idx_transicao_status_para_em  ON public.transicao_status (para_status, em);

-- =============================================================================
-- RLS — matriz §5.3: gestor_interno autenticado = R/W; resto NEGADO.
-- transicao_permitida: leitura para autenticados (a UI consulta o grafo);
--   escrita só service_role (reference data, gerida fora do app).
-- transicao_status: SELECT/INSERT para gestor; UPDATE/DELETE já bloqueados por
--   trigger (append-only) — não criamos policy de UPDATE/DELETE.
-- =============================================================================
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'cliente','venda','item_venda','participante','pagamento','documento'
  ] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', t);
    EXECUTE format('ALTER TABLE public.%I FORCE  ROW LEVEL SECURITY;', t);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I;', t||'_all_gestor', t);
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR ALL TO authenticated '
      'USING (public.is_gestor_interno()) WITH CHECK (public.is_gestor_interno());',
      t||'_all_gestor', t);
  END LOOP;
END;
$$;

-- transicao_permitida: read-only to authenticated managers.
ALTER TABLE public.transicao_permitida ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transicao_permitida FORCE  ROW LEVEL SECURITY;
DROP POLICY IF EXISTS transicao_permitida_select_gestor ON public.transicao_permitida;
CREATE POLICY transicao_permitida_select_gestor ON public.transicao_permitida
  FOR SELECT TO authenticated USING (public.is_gestor_interno());

-- transicao_status: select + insert for managers (insert also happens via the
-- SECURITY DEFINER trigger; an explicit policy keeps direct service-layer writes
-- consistent). UPDATE/DELETE intentionally have NO policy and are blocked by trigger.
ALTER TABLE public.transicao_status ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transicao_status FORCE  ROW LEVEL SECURITY;
DROP POLICY IF EXISTS transicao_status_select_gestor ON public.transicao_status;
CREATE POLICY transicao_status_select_gestor ON public.transicao_status
  FOR SELECT TO authenticated USING (public.is_gestor_interno());
DROP POLICY IF EXISTS transicao_status_insert_gestor ON public.transicao_status;
CREATE POLICY transicao_status_insert_gestor ON public.transicao_status
  FOR INSERT TO authenticated WITH CHECK (public.is_gestor_interno());

COMMIT;
