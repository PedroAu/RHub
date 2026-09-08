# Story EMAIL-5: Campanhas, segmentação e limite mensal

## Frontmatter Metadata

```yaml
story_id: "EMAIL-5"
epic_id: "EMAIL"
epic_title: "Plataforma particular de e-mail marketing"
title: "Campanhas, segmentação e limite mensal"
status: "Ready for Review"
story_type: "campaign-processing"
sizing: "L"
created_at: "2026-08-20"
created_by: "@sm (River)"
prd_reference: "docs/prd-email-marketing-particular.md#5-requisitos-funcionais; #6-requisitos-não-funcionais-e-constraints"
architecture_reference: "docs/architecture/architecture.md#Repository / Service Layer por módulo; #CLI First"
dependencies: ["EMAIL-2", "EMAIL-3", "EMAIL-4"]
executor: "@dev"
quality_gate: "@architect"
quality_gate_tools:
  ["campaign-contract", "delivery-state", "capacity-limit", "idempotency"]
```

## Story

**As a** operador,
**I want** criar e agendar campanhas para segmentos da audiência,
**so that** eu envie a mensagem certa e controle o volume mensal agregado.

## Scope Boundary

### IN

- Campanha manual imediata ou agendada.
- Segmentação por lista, tags, status e origem.
- Conteúdo proveniente de template aprovado.
- Processamento por destinatário com os sete estados mínimos.
- Contador agregado de 15.000 envios/mês, alerta no limite e bloqueio até
  confirmação manual.

### OUT

- Automação e transacional (EMAIL-7/EMAIL-8), edição de template (EMAIL-4) e
  novas regras de segmentação não ratificadas.

### P0 operacional — refinamento adicional, não bloqueia o disparo básico

- Checklist de pré-envio com validações de remetente, assunto, links,
  variáveis, supressão, audiência e limite.
- Dry-run sem envio real e test audience explícita antes da confirmação.
- Duplicação de campanha e versionamento do snapshot/conteúdo usado.

#### Critérios P0 operacional

- **Given** uma campanha pronta,
  **when** o operador executa checklist ou dry-run,
  **then** recebe falhas/avisos por item e nenhum destinatário real é enviado.
- **Given** uma test audience confirmada,
  **when** o operador solicita teste,
  **then** somente esse público recebe o conteúdo de teste, fora do disparo
  real e com resultado identificável.
- **Given** uma campanha existente,
  **when** ela é duplicada,
  **then** a cópia recebe novo identificador/snapshot e a original permanece
  imutável.

## Acceptance Criteria

### AC1 — Segmentação

- **Given** contatos com listas, tags, status e origem,
- **When** o operador combina filtros ao criar uma campanha,
- **Then** a audiência resultante é determinística, deduplicada por e-mail
  normalizado e visível antes da confirmação.

### AC2 — Imediato e agendado

- **Given** um template aprovado e uma audiência válida,
- **When** o operador inicia agora ou define uma data futura,
- **Then** a campanha é enfileirada no momento correto e cada destinatário
  recebe um resultado consultável.

### AC3 — Estados por destinatário

- **Given** um destinatário processado pelo transport adapter,
- **When** o transporte retorna aceitação ou evento posterior,
- **Then** o registro transita sem salto inválido entre `queued`, `sent`,
  `delivered`, `bounced`, `complaint`, `unsubscribed` e `failed`.

### AC4 — Limite mensal

- **Given** o contador agregado de campanhas, automações e transacionais,
- **When** o total chega a 15.000 no mês,
- **Then** um alerta é registrado e novos envios são bloqueados até confirmação
  manual explícita do operador; envios já aceitos não são duplicados.

### AC5 — Cancelamento de campanha não iniciada

- **Given** uma campanha agendada ainda não iniciada,
- **When** o operador a cancela,
- **Then** nenhum destinatário novo é enfileirado e o cancelamento fica
  auditável.

## Tasks / Subtasks

- [x] Task 1 (AC1): implementar construção/preview de segmentos por lista, tags,
      status e origem.
- [x] Task 2 (AC2, AC5): criar ciclo de vida de campanha, agendamento e
      cancelamento pela service layer/CLI.
- [x] Task 3 (AC2, AC3): implementar processamento por destinatário usando o
      adapter EMAIL-3 e a topologia server-side aprovada pelo @architect.
- [x] Task 4 (AC4): implementar contador mensal atômico, alerta, bloqueio e
      confirmação manual auditável.
- [x] Task 5 (AC1–AC5): fechar a validação de estados, idempotência,
      agendamento e capacidade.
  - [x] Unitários e fixtures de integração para quota, retry, estados e agendamento.
  - [x] Execução Supabase/capacidade de 15.000 em aceite.
  - [x] Scheduler de produção diário ativado e validado com bearer.
- [x] Task 6 (P0 adicional): implementar checklist, dry-run e test audience com bloqueio
      explícito de envio real.
- [x] Task 7 (P0 adicional): implementar duplicação e versionamento do snapshot/conteúdo
      da campanha; cobrir com testes de isolamento.

## Dev Notes

- A unidade de volume é um destinatário processado; a soma é global entre os
  três modos.
- Bloqueio no teto é fail-closed para novos envios. A confirmação manual não
  deve apagar histórico nem duplicar a fila.
- A implementação não pode tornar a UI a única forma de criar/agendar/cancelar;
  disponibilizar operações CLI/service layer primeiro.
- Checklist, dry-run, test audience, duplicação e versionamento são refinamentos P0 e devem
  ser ativados sem enfraquecer supressão, limite ou idempotência do MVP.

## Testing

- Unit: filtros, deduplicação, estados, janela mensal e cancelamento.
- Integration: RLS, campanha imediata/agendada, limite concorrente de 15.000,
  confirmação manual e adapter fake.
- Acceptance: relatório por destinatário e alerta/bloqueio no teto.
- P0 adicional: checklist negativo, dry-run sem envio, test audience isolada e cópia
  imutável de campanha.

## 🤖 CodeRabbit Integration

> **CodeRabbit Integration**: Disabled
>
> Quality validation uses manual review and the configured quality gate.

## Change Log

| Date       | Version | Description                                                                                                                                             | Author      |
| ---------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| 2026-08-20 | 0.1.0   | Child story criada com segmentação, agendamento e limite ratificados.                                                                                   | @sm (River) |
| 2026-08-20 | 0.2.0   | Validada documentalmente; status Draft → Ready.                                                                                                         | @po (Pax)   |
| 2026-08-24 | 0.3.0   | Harness acceptance-only de quota concorrente parametrizada até 15.000 e overflow fail-closed adicionado; scheduler/capacidade em aceite seguem abertos. | @dev (Dex)  |

## File List

- `packages/email/src/campaigns.ts`
- `packages/email/src/send.ts`
- `packages/email/src/cli.ts`
- `packages/email/src/index.ts`
- `packages/email/tests/campaigns.test.ts`
- `supabase/migrations/0024_email_campaigns.sql`
- `supabase/migrations/0030_email_quota_delivery_correlation.sql`
- `supabase/migrations/0036_email_campaign_send_idempotency.sql`
- `supabase/migrations/0044_email_campaign_audit_authenticated_insert.sql`
- `supabase/migrations/0048_email_campaign_failed_status.sql`
- `supabase/migrations/0038_email_atomic_operations.sql`
- `tests/integration/email-campaigns.test.ts`
- `tests/integration/email-acceptance-harness.test.ts`
- `scripts/run-email-acceptance.mjs`
- `packages/email/tests/support/acceptance-harness.ts`
- `packages/email/tests/acceptance-harness.test.ts`
- `output/email-acceptance/acceptance-20260826a.json`
- `apps/web/src/app/api/email/jobs/due/route.ts`
- `apps/web/src/app/api/email/campaigns/route.ts`
- `apps/web/src/app/api/email/campaigns/route.test.ts`
- `apps/web/src/app/(app)/email/campaigns/page.tsx`
- `apps/web/src/components/email/campaign-composer.tsx`
- `apps/web/src/components/email/campaign-composer.test.tsx`
- `docs/guides/email-scheduler.md`
- `docs/guides/email-acceptance-harness.md`
- `package.json`

## Dev Agent Record

### Agent Model Used

Dex (AIOX dev), usando os contratos de contatos, templates e transporte das stories anteriores.

### Completion Notes List

- Implementado ciclo de campanha com snapshot de audiência e conteúdo,
  imediato/agendado, cancelamento e duplicação isolada.
- Adicionado preflight determinístico, dry-run sem fila real e confirmação de
  test audience limitada ao snapshot.
- Criada reserva mensal atômica via RPC, com limite de 15.000, alerta e bloqueio
  fail-closed; quota é compartilhada pelo owner para campanhas/automações/API.
- CLI expõe listagem, cancelamento, duplicação, dry-run e confirmação de teste.
- Hardening integra preflight ao envio real, impede processamento antes de
  `scheduled_at`, aplica preferências/frequency cap, expõe criação/processamento
  de campanha por CLI e adiciona confirmação manual auditável da quota.
- O runner CLI `campaigns process-due` busca apenas campanhas `scheduled`
  elegíveis, em lotes limitados, e registra falhas por campanha sem antecipar
  agendamentos futuros.
- `campaigns test-send` envia somente a audiência explícita que pertence ao
  snapshot, aplica consentimento, preferências, frequency cap, preflight e
  quota, não altera os estados do disparo principal e usa um lock persistido
  para impedir reenvio acidental do mesmo teste.
- O disparo principal exige evidência de test audience com ao menos um envio
  aceito. Retentativas recuperam deliveries já criados por destinatário e um
  índice único impede segundo envio de transporte para o mesmo recipient.
- A quota passou a ser reservada também pelo transacional e, por consequência,
  pelas ações de automação que usam esse fluxo. O envio real da test audience
  está implementado; o endpoint de jobs aguarda ativação/cadência externa e as
  migrations recentes aguardam integração Supabase.
- O harness de aceite divide deterministicamente a quota configurada em
  operações concorrentes, verifica persistência no teto e bloqueio do overflow
  quando executado com 15.000. Transporte permanece obrigatoriamente fake.
- Aceite `acceptance-20260826a` passou com 15.000 contatos, quota 15.000/15.000,
  overflow bloqueado, 100 transações fake e cleanup owner-scoped sem resíduos.
- Corrigida a política RLS da auditoria de campanha para permitir que o service
  layer autenticado registre o `test_audience` sem abrir leitura/escrita entre
  owners; o contrato é coberto pela integração autenticada.

### Validation Evidence

- Auditoria vigente de 2026-08-24: `npm run lint`, `npm run typecheck` e
  `npm run build` passaram.
- `npm test` passou com 303 testes executados (web 227, knowledge 12,
  documents 6, email 58) e 45 testes condicionais ignorados.
- A integração Supabase local de campanhas, quota, idempotência e estados passou
  em banco limpo; capacidade de 15.000 em aceite e cadência externa permanecem
  gates abertos.
- Testes unitários cobrem o particionamento exato da quota e guardas do runner,
  sem executar a carga. Task 5 e o scheduler de aceite permanecem abertos.
- Smoke local `local-smoke-20260825b` reservou 500/500 unidades em 150
  operações com concorrência 10 e zero falhas; cleanup terminou sem resíduos.
  O teto de 15.000 e a cadência no ambiente de aceite não foram executados.
- Aceite `acceptance-20260826a` persistiu 15.000 contatos em 30 lotes e
  confirmou quota integral, isolamento, overflow bloqueado e cleanup.
- Revalidação de 2026-09-07: a API passou a gerar o snapshot HTML no servidor
  a partir da versão publicada e a página só oferece templates publicados;
  testes de contrato cobrem HTML enviado pelo cliente sendo ignorado e versões
  incompatíveis sendo rejeitadas. O estado terminal `failed` foi adicionado ao
  contrato e à migration incremental 0048, com teste de integração para falha
  total em campanhas imediatas e agendadas. Lint, typecheck, testes (345 testes,
  51 condicionais ignorados), build e integração de e-mail (16 testes) passaram;
  cadência de produção e aprovação SES continuam gates externos.
- A migration 0048 foi aplicada e validada no Supabase local. O projeto Supabase
  remoto usado pela produção está `INACTIVE` e não foi alterado; a aplicação
  remota precisa ser feita após reativação e confirmação do ambiente.

### Change Log

| Date       | Version | Description                                                                                                                                                                   | Author       |
| ---------- | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| 2026-08-21 | 0.3.0   | EMAIL-5 implementada; campanhas, preflight, quota e dry-run prontos para revisão.                                                                                             | @dev (Dex)   |
| 2026-08-21 | 0.4.0   | Hardening de agendamento, preflight, quota agregada/confirmação, preferências, frequency cap e CLI; status volta a InProgress até scheduler/test audience e integração local. | @dev (Dex)   |
| 2026-08-21 | 0.5.0   | Runner em lote de campanhas vencidas adicionado ao CLI; instalação do scheduler contínuo e test audience real continuam pendentes.                                            | @dev (Dex)   |
| 2026-08-21 | 0.6.0   | Envio real e isolado da test audience adicionado ao CLI com guardas de elegibilidade e quota; integração local/scheduler continuam pendentes.                                 | @dev (Dex)   |
| 2026-08-21 | 0.7.0   | Disparo principal exige teste aceito e recupera retries por recipient com correlação única; integração local/scheduler continuam pendentes.                                   | @dev (Dex)   |
| 2026-08-21 | 0.8.0   | Endpoint autenticado de jobs conecta o runner a um scheduler externo; ativação/cadência Vercel segue como gate operacional documentado.                                       | @dev (Dex)   |
| 2026-08-21 | 0.9.0   | Criação de campanha/destinatários tornou-se atômica; test-send ganhou estado próprio e persistência de MessageId foi separada da falha de transporte.                         | @dev (Dex)   |
| 2026-08-21 | 1.0.0   | Campanhas sem nenhum destinatário aceito agora terminam em `failed`; campanhas com ao menos um aceite permanecem `completed` com relatório por destinatário.                  | @dev (Dex)   |
| 2026-08-24 | 1.1.0   | Harness seguro de concorrência no teto agregado foi adicionado; capacidade no ambiente de aceite e cadência externa continuam pendentes.                                      | @dev (Dex)   |
| 2026-08-24 | 1.2.0   | Smoke local de quota 500/500 passou sem falhas e com cleanup verificado; teto 15.000/scheduler em aceite seguem abertos.                                                      | @dev (Dex)   |
| 2026-08-25 | 1.3.0   | Integrações de campanhas/quota em banco limpo e smoke `local-smoke-20260825b` reexecutados sem falhas; capacidade integral e scheduler externo continuam abertos.             | @aiox-master |
| 2026-08-26 | 1.4.0   | Scheduler Vercel Hobby ativado para o job `due` diário; endpoint protegido respondeu 401 sem token e 200 com `CRON_SECRET`. Capacidade de 15.000 permanece gate de aceite. | @devops (Gage) |
| 2026-08-26 | 1.5.0   | Aceite `acceptance-20260826a` comprovou capacidade integral de contatos/quota, bloqueio de overflow e latência transacional fake dentro do limite. | @aiox-master |
| 2026-08-26 | 1.6.0   | Política RLS de `email_campaign_audit` passou a permitir INSERT owner-scoped no service layer autenticado, com teste de regressão integrado. | @aiox-master |
| 2026-09-07 | 1.7.0   | Snapshot de campanha passou a ser renderizado server-side somente de template publicado; falha total agora persiste `failed` com migration incremental e cobertura imediata/agendada. | @dev (Dex) |

## QA Results — leitura vigente (2026-08-24)

- **CONCERNS:** campanhas, test audience, quota, retry, atomicidade, jobs due e
  migrations passam localmente.
- Ativação/cadência externa e capacidade de 15.000 em aceite ainda não foram
  comprovadas.
- A revalidação local de 2026-08-24 manteve db lint, lint, typecheck, testes,
  integração e build verdes.

## QA Results — leitura vigente (2026-08-26)

- **PASS:** job `due` registrado em produção às 03:00 UTC e endpoint validado
  com autenticação.
- **PASS:** `acceptance-20260826a` executou 15.000 contatos e 15.000 unidades de
  quota no ambiente de aceite, com 150 operações concorrentes, overflow bloqueado,
  100 transações fake e p95 de 1.779,15 ms (limite 120.000 ms).
