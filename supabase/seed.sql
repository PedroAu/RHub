-- =============================================================================
-- seed.sql — Minimal development seed for RHub v2.0
-- Author: @data-engineer (Dara)   Date: 2026-06-24
-- Source: architecture.md §12.1 item 13 (ofertas e canais de exemplo)
-- =============================================================================
-- NFR4 GATE STATUS: NOT GATED.
--   Seeds only the UNGATED domains: canal (FR4 controlled list) and a few
--   example ofertas/entregas (catalog/M2). NO sales/cliente/pagamento data is
--   seeded — that domain is under the NFR4 freeze (revalidate vs real fichas).
-- =============================================================================
-- Idempotent: safe to run multiple times (ON CONFLICT guards).
-- Run locally with: supabase db reset  (auto-runs seed) OR
--   psql "$SUPABASE_DB_URL" -f supabase/seed.sql
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- USUÁRIO ADMINISTRADOR LOCAL
-- -----------------------------------------------------------------------------
-- Desenvolvimento local apenas: o trigger `on_auth_user_created` da migration
-- 0001 cria automaticamente o profile com papel `gestor_interno`.
-- O ON CONFLICT preserva a senha caso o usuário já exista no volume local.
-- Nunca reutilizar esta credencial em Supabase remoto/produção.
INSERT INTO auth.users (
  id, instance_id, aud, role, email, encrypted_password,
  email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
  created_at, updated_at, is_super_admin, confirmation_token,
  recovery_token, email_change_token_new, email_change, is_sso_user, is_anonymous
)
VALUES (
  '00000000-0000-4000-8000-000000000099',
  '00000000-0000-0000-0000-000000000000',
  'authenticated',
  'authenticated',
  'admin@rhcursos.com.br',
  crypt('RHubLocal#2026', gen_salt('bf')),
  now(),
  '{"provider":"email","providers":["email"]}'::jsonb,
  '{"nome":"Administrador local"}'::jsonb,
  now(), now(), false, '', '', '', '', false, false
)
ON CONFLICT DO NOTHING;

INSERT INTO public.profiles (id, email, nome, papel)
SELECT id, email, 'Administrador local', 'gestor_interno'::public.papel_usuario
FROM auth.users
WHERE email = 'admin@rhcursos.com.br'
ON CONFLICT (id) DO UPDATE SET
  email = EXCLUDED.email,
  nome = EXCLUDED.nome,
  papel = EXCLUDED.papel;

-- -----------------------------------------------------------------------------
-- CANAIS (FR4 — lista controlada de atribuição de origem da venda)
-- -----------------------------------------------------------------------------
INSERT INTO public.canal (nome, ativo) VALUES
  ('site',        true),
  ('whatsapp',    true),
  ('email',       true),
  ('indicacao',   true),
  ('prospeccao',  true)
ON CONFLICT (nome) DO NOTHING;

-- -----------------------------------------------------------------------------
-- OFERTAS de exemplo (catálogo M2) — cobrem os 3 tipos de venda validados,
-- mais material/assinatura (preparados p/ Fase 2, ADR-4/§3).
-- Fixed UUIDs so entregas below can reference them deterministically.
-- -----------------------------------------------------------------------------
INSERT INTO public.oferta (id, nome, tipo, modelo_preco, descricao, ativo) VALUES
  ('a0000000-0000-4000-8000-000000000001',
     'Auditoria da Folha de Pagamento', 'turma_aberta', 'por_vaga',
     'Curso aberto — base da ficha real.', true),
  ('a0000000-0000-4000-8000-000000000002',
     'Gestão de Conflitos e Liderança de Equipes', 'in_company', 'por_grupo',
     'Turma fechada na sede do contratante (ficha-exemplo in company).', true),
  ('a0000000-0000-4000-8000-000000000003',
     'Consultoria em Estruturação de Departamento Pessoal', 'consultoria', 'por_projeto',
     'Projeto com sessões recorrentes (ficha-exemplo mentoria/consultoria).', true),
  ('a0000000-0000-4000-8000-000000000004',
     'Mentoria Individual de Carreira em RH', 'mentoria', 'por_hora',
     'Sessões individuais; pode ser cliente PF.', true),
  ('a0000000-0000-4000-8000-000000000005',
     'Apostila Digital — Reforma Trabalhista', 'material', 'por_vaga',
     'Material digital (preparado para Fase 2).', true)
ON CONFLICT (id) DO UPDATE SET
  nome = EXCLUDED.nome, tipo = EXCLUDED.tipo, modelo_preco = EXCLUDED.modelo_preco;

-- -----------------------------------------------------------------------------
-- ENTREGAS de exemplo (turmas com data alimentam o cronograma FR12;
-- projeto sem data fixa demonstra o caso mentoria).
-- -----------------------------------------------------------------------------
INSERT INTO public.entrega (id, oferta_id, modalidade, data_inicio, data_fim, local, sessoes) VALUES
  ('b0000000-0000-4000-8000-000000000001',
     'a0000000-0000-4000-8000-000000000001', 'telepresencial',
     DATE '2026-07-15', DATE '2026-07-16', 'Plataforma online', '[]'::jsonb),
  ('b0000000-0000-4000-8000-000000000002',
     'a0000000-0000-4000-8000-000000000002', 'presencial',
     DATE '2026-06-18', DATE '2026-06-19', 'Sede do contratante — Brasília/DF', '[]'::jsonb),
  ('b0000000-0000-4000-8000-000000000003',
     'a0000000-0000-4000-8000-000000000003', 'remoto',
     NULL, NULL, 'Remoto', '[{"n":1,"dur_min":90},{"n":2,"dur_min":90}]'::jsonb)
ON CONFLICT (id) DO UPDATE SET
  modalidade = EXCLUDED.modalidade, data_inicio = EXCLUDED.data_inicio,
  data_fim = EXCLUDED.data_fim, local = EXCLUDED.local;

COMMIT;

-- -----------------------------------------------------------------------------
-- VERIFICATION
-- -----------------------------------------------------------------------------
SELECT 'canal'   AS tabela, COUNT(*) AS linhas FROM public.canal
UNION ALL
SELECT 'oferta',  COUNT(*) FROM public.oferta
UNION ALL
SELECT 'entrega', COUNT(*) FROM public.entrega;
