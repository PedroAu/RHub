# Story EMAIL-9: Observabilidade, compliance e piloto de produção

## Frontmatter Metadata

```yaml
story_id: "EMAIL-9"
epic_id: "EMAIL"
epic_title: "Plataforma particular de e-mail marketing"
title: "Observabilidade, compliance e piloto de produção"
status: "Ready for Review"
story_type: "operations-compliance"
sizing: "L"
created_at: "2026-08-20"
created_by: "@sm (River)"
prd_reference: "docs/prd-email-marketing-particular.md#5-requisitos-funcionais; #6-requisitos-não-funcionais-e-constraints"
architecture_reference: "docs/architecture/architecture.md#Observabilidade; #Estratégia de Testes"
dependencies:
  ["EMAIL-2", "EMAIL-3", "EMAIL-4", "EMAIL-5", "EMAIL-6", "EMAIL-7", "EMAIL-8"]
executor: "@dev"
quality_gate: "@architect"
quality_gate_tools:
  [
    "event-correlation",
    "suppression-review",
    "retention-test",
    "pilot-checklist",
  ]
```

## Story

**As a** operador,
**I want** acompanhar resultados, supressões, privacidade e um piloto
controlado,
**so that** a plataforma opere de forma segura e verificável antes de uso real.

## Scope Boundary

### IN

- Consulta de estados/resultados por destinatário e por origem de envio.
- Eventos de entrega/bounce/complaint/unsubscribe correlacionados.
- Descadastro e supressão automática de hard bounce/complaint.
- Retenção de dados por 24 meses, exportação e exclusão.
- Alertas de limite mensal, falha, bounce/complaint e bloqueio.
- Checklist de subdomínio/SES, piloto controlado, rollback e runbook.

### OUT

- Analytics comercial avançado, scoring de reputação proprietário e expansão
  de volume além do limite confirmado.

### P0 operacional — refinamento adicional, não bloqueia a operação mínima

- Painel de entregabilidade com tendências de entrega, bounce, complaint,
  unsubscribe e falhas.
- Engajamento por campanha/segmento conforme eventos disponíveis do transporte.
- Segmento de contatos inativos com janela escolhida pelo operador e fluxo de
  reengajamento usando campanha existente, respeitando supressão/descadastro.

#### Critérios P0 operacional

- **Given** eventos e resultados de envio disponíveis,
  **when** o operador abre o painel de entregabilidade,
  **then** vê métricas/tendências por período, campanha e segmento sem PII
  bruta nos logs.
- **Given** uma janela de inatividade selecionada,
  **when** o segmento é calculado,
  **then** contatos sem engajamento no período são identificados de forma
  determinística e não incluem suprimidos/descadastrados.
- **Given** um segmento de inativos,
  **when** o operador inicia reengajamento,
  **then** a campanha usa o fluxo existente, registra origem e respeita limite,
  supressão e descadastro.

## Acceptance Criteria

### AC1 — Estados e resultados

- **Given** processamentos nos três modos,
- **When** o operador consulta a observabilidade,
- **Then** vê cada destinatário e seu estado entre `queued`, `sent`,
  `delivered`, `bounced`, `complaint`, `unsubscribed` e `failed`, sem PII bruta
  em logs.

### AC2 — Supressão e descadastro

- **Given** hard bounce, complaint ou solicitação de descadastro,
- **When** o evento é confirmado,
- **Then** o contato é suprimido/bloqueado para novos envios promocionais e a
  ação fica auditável.

### AC3 — Retenção, exportação e exclusão

- **Given** dados com mais de 24 meses ou solicitação do operador,
- **When** a política é executada,
- **Then** dados expirados são tratados conforme retenção e exportação/exclusão
  remove os dados autorizados sem apagar a auditoria mínima necessária.

### AC4 — Limite e alertas

- **Given** o contador mensal chega a 15.000 ou um erro operacional relevante,
- **When** o evento é registrado,
- **Then** há alerta sanitizado, novos envios são bloqueados no teto e o operador
  consegue confirmar manualmente a retomada conforme EMAIL-5.

### AC5 — Piloto controlado

- **Given** subdomínio autenticado, SES configurado, testes locais verdes e
  checklist aprovado,
- **When** o piloto é executado com volume controlado,
- **Then** eventos, estados, supressão, descadastro, rollback e runbook são
  comprovados antes da liberação operacional.

## Tasks / Subtasks

- [x] Task 1 (AC1): criar consultas CLI/observabilidade e correlação sanitizada
      de resultados dos três modos.
- [x] Task 2 (AC2): implementar descadastro, supressão e guard de elegibilidade.
- [x] Task 3 (AC3): implementar job/política de retenção de 24 meses,
      exportação e exclusão auditável.
- [x] Task 4 (AC4): criar alertas de limite, bounce/complaint e falhas, sem PII.
- [x] Task 5 (AC5): produzir runbook, checklist de piloto e rollback em
      `docs/guides/email-ses-onboarding.md`; a evidência controlada do
      SES/subdomínio permanece um gate externo do operador.
- [ ] Task 6 (AC1–AC5): fechar a validação de eventos, supressão, retenção,
      exclusão, alertas e piloto/fake transport.
  - [x] Unitários e fixtures de observabilidade, retenção, supressão e reengajamento.
  - [x] Integração Supabase local de eventos, supressão, retenção, exclusão e
        alertas com transporte fake.
  - [x] Cadência externa e SES/DNS configurados e validados.
  - [x] Piloto controlado pelo service layer com destinatário sandbox
        verificado e evento SES `Send` correlacionado por `MessageId`.
  - [x] Eventos SES do simulador para entrega, bounce e complaint observados e
        correlacionados por `MessageId`; descadastro permanece coberto pelo
        fluxo autenticado e pelos testes de integração.
  - [ ] Evidenciar manualmente a entrega na caixa do destinatário real.
- [x] Task 7 (P0 adicional): criar painel de entregabilidade/engajamento por período,
      campanha e segmento, com métricas provenientes dos eventos disponíveis.
- [x] Task 8 (P0 adicional): criar segmento configurável de inativos e fluxo de
      reengajamento baseado em campanha, com exclusão de suprimidos.

## Dev Notes

- A operação deve continuar utilizável por CLI/service layer; UI é camada de
  observação posterior.
- Hard bounce e complaint entram automaticamente na supressão; descadastro
  deve ser respeitado em novos envios promocionais.
- Retenção de 24 meses e exportação/exclusão são decisões de produto
  ratificadas; detalhes físicos devem respeitar RLS e o padrão do RHub.
- O piloto exige subdomínio dedicado e autenticação concluída; não enviar para
  produção como parte de testes locais.
- Painel, inativos e reengajamento são refinamentos P0 operacionais; não transformam métricas de
  abertura/clique em requisito de entrega se o transporte não as fornecer.

## Testing

- Unit: estados, supressão, descadastro, retenção, alertas e sanitização.
- Integration: eventos SES/fake, RLS, exportação/exclusão e limite mensal.
- Manual: checklist DNS/SES, piloto controlado, rollback e runbook.
- Gates: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`.
- P0 adicional: fixtures de tendências, janela de inatividade, exclusão de supressão e
  reengajamento sem duplicidade.

## 🤖 CodeRabbit Integration

> **CodeRabbit Integration**: Disabled
>
> Quality validation uses manual review and the configured quality gate.

## Change Log

| Date       | Version | Description                                                                                                                                                                                                                                      | Author      |
| ---------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------- |
| 2026-08-20 | 0.1.0   | Child story criada para operação, compliance e piloto.                                                                                                                                                                                           | @sm (River) |
| 2026-08-20 | 0.2.0   | Validada documentalmente; status Draft → Ready.                                                                                                                                                                                                  | @po (Pax)   |
| 2026-08-21 | 0.4.0   | Filtros por campanha/segmento, engajamento por Open/Click, reengajamento via campanha, retenção via CLI e alertas automáticos adicionados. Status corrigido para InProgress até scheduler de retenção, tendências, integrações e piloto externo. | @dev (Dex)  |
| 2026-08-21 | 0.5.0   | Tendências diárias de entrega, bounce, complaint, unsubscribe e falha foram integradas ao painel com filtros por período, campanha e segmento.                                                                                                   | @dev (Dex)  |
| 2026-08-21 | 0.6.0   | Retenção ganhou função SQL atômica, auditoria imutável por proprietário e endpoint autenticado para agendamento externo.                                                                                                                         | @dev (Dex)  |
| 2026-08-24 | 0.7.0   | Auditoria confirmou integração Supabase local e transporte fake; cadência externa, SES/DNS e piloto controlado permanecem gates do operador.                                                                                                     | @dev (Dex)  |
| 2026-08-24 | 0.8.0   | Jobs e receptor SES passaram a registrar somente códigos operacionais tipados; mensagens de exceção, payloads, PII e segredos não são emitidos nos logs.                                                                                         | @dev (Dex)  |
| 2026-08-26 | 0.14.0  | Configuration set SES, tópico SNS e política mínima provisionados; receiver SNS assinado implementado e validado localmente, aguardando deploy Vercel para subscription/evento real. | @aiox-master |
| 2026-08-26 | 0.15.0  | Subscription HTTPS confirmada e piloto transacional via service layer executado; evento SES `Send` real correlacionado no RHub com idempotência. | @devops (Gage) |
| 2026-08-26 | 0.16.0  | Centro de comando autenticado adicionado ao app: navegação de e-mail, visão geral operacional, consultas das capacidades do domínio e preparação segura de campanhas com audiência ativa/agendamento. | @dev (Dex) |
| 2026-08-26 | 0.17.0  | Gates automatizados reexecutados: lint, typecheck, suítes unitárias, build e integração Supabase local de e-mail aprovados; CodeRabbit indisponível por falha TRPC do serviço local. | @devops (Gage) |
| 2026-08-27 | 0.18.0  | Workspace de e-mail refinado com navegação lateral responsiva, visão geral orientada a prontidão e lista de campanhas em cards, mantendo o fluxo seguro de preparo/agendamento. | @dev (Dex) |

## File List

- `packages/email/src/observability.ts`
- `packages/email/src/index.ts`
- `packages/email/tests/observability.test.ts`
- `packages/email/src/events.ts`
- `packages/email/src/cli.ts`
- `supabase/migrations/0028_email_observability.sql`
- `supabase/migrations/0030_email_quota_delivery_correlation.sql`
- `supabase/migrations/0037_email_retention_job.sql`
- `supabase/migrations/0038_email_atomic_operations.sql`
- `supabase/migrations/0039_email_event_key_idempotency.sql`
- `supabase/migrations/0044_email_campaign_audit_authenticated_insert.sql`
- `apps/web/src/app/(app)/email/layout.tsx`
- `apps/web/src/app/(app)/email/page.tsx`
- `apps/web/src/app/(app)/email/templates/page.tsx`
- `apps/web/src/app/(app)/email/observability/page.tsx`
- `apps/web/src/app/(app)/email/campaigns/page.tsx`
- `apps/web/src/app/(app)/email/automations/page.tsx`
- `apps/web/src/app/(app)/email/contacts/page.tsx`
- `apps/web/src/app/(app)/email/forms/page.tsx`
- `apps/web/src/app/(app)/email/transactional/page.tsx`
- `apps/web/src/app/(app)/email/settings/page.tsx`
- `apps/web/src/components/email/email-nav.tsx`
- `apps/web/src/components/email/email-format.ts`
- `apps/web/src/components/email/campaign-composer.tsx`
- `apps/web/src/components/email/campaign-composer.test.tsx`
- `apps/web/src/components/email/contact-workspace.tsx`
- `apps/web/src/components/email/contact-workspace.test.tsx`
- `apps/web/src/app/(app)/email/page.test.tsx`
- `apps/web/src/app/api/email/campaigns/route.test.ts`
- `supabase/migrations/0048_email_campaign_failed_status.sql`
- `tests/integration/email-campaigns.test.ts`
- `apps/web/src/components/ui/button.tsx`
- `apps/web/src/components/ui/button.test.tsx`
- `apps/web/src/app/api/email/campaigns/route.ts`
- `apps/web/src/app/api/email/campaigns/route.test.ts`
- `apps/web/src/app/api/email/templates/route.ts`
- `apps/web/src/app/api/email/templates/[templateId]/route.ts`
- `apps/web/src/app/api/email/forms/route.ts`
- `apps/web/src/app/api/email/transactional/route.ts`
- `apps/web/src/app/api/email/transactional/[id]/route.ts`
- `apps/web/src/app/api/email/jobs/due/route.ts`
- `apps/web/src/app/api/email/jobs/due/route.test.ts`
- `apps/web/src/app/api/email/jobs/retention/route.ts`
- `apps/web/src/app/api/email/jobs/retention/route.test.ts`
- `apps/web/src/app/api/email/ses-events/route.ts`
- `apps/web/src/app/api/email/ses-events/route.test.ts`
- `apps/web/src/lib/email-operational-log.ts`
- `packages/email/src/*.ts`
- `packages/email/tests/*.test.ts`
- `tests/integration/email-observability.test.ts`
- `tests/integration/email-{contacts,campaigns,templates,forms,automations,transactional,observability}.test.ts`
- `docs/guides/email-ses-onboarding.md`
- `docs/guides/email-scheduler.md`
- `package.json`

## Dev Agent Record

### Agent Model Used

Dex (AIOX dev), consolidando estados e eventos das stories EMAIL-2 a EMAIL-8.

### Completion Notes List

- Implementadas métricas de entregabilidade/falha, consulta por período e
  painel `/email/observability` sem decisões de envio na UI.
- Adicionados guards de supressão/descadastro, segmento determinístico de
  inativos e suporte para reengajamento via campanhas existentes.
- O CLI expõe `contacts unsubscribe` para registrar descadastro autenticado;
  a auditoria de mudança preserva a ação e os envios promocionais passam a
  bloquear o contato pelo status `unsubscribed`.
- Criadas alertas operacionais sanitizados, purge de eventos/deliveries e
  integração com o runbook SES/piloto; nenhum segredo ou PII bruta é logado.
- Métricas aceitam período, campanha e segmento; inatividade considera eventos
  Open/Click disponíveis (não simples entrega), e o CLI cria campanha de
  reengajamento com snapshot e origem auditável.
- O painel exibe tendências diárias por estado, usando os mesmos filtros e sem
  expor PII bruta.
- O módulo web foi organizado sob `/email`, com visão geral e navegação
  owner-scoped para contatos, campanhas, templates, automações, formulários,
  transacionais, entregabilidade e operação.
- A experiência do módulo ganhou um workspace responsivo inspirado em padrões
  de plataformas de marketing: sidebar por contexto no desktop, navegação mobile,
  CTA persistente de campanha, dashboard de prontidão e campanhas em cards.
- A preparação de campanha usa template/versionamento existentes, audiência
  ativa e agendamento; nenhum disparo real é iniciado pela criação e erros são
  retornados sem detalhes internos.
- O `Button` do design system passou a ser um Client Component. Isso preserva
  seus handlers dentro da fronteira interativa quando usado nas páginas
  server-rendered de `/email`, impedindo o erro de serialização exibido pela
  tela de recuperação.
- Aplicadas as recomendações das skills da Vercel: as três consultas independentes
  do job `due` passaram a iniciar em paralelo com `Promise.all`, e o `Button`
  passou a receber `ref` como prop regular do React 19, sem `forwardRef`.
- Retenção de 24 meses pode ser executada pelo CLI e alertas de quota,
  bounce/complaint/falha são automáticos. A mesma política está exposta por job
  autenticado e preserva contagens imutáveis por proprietário; a cadência
  externa, SES/DNS e o piloto transacional pelo service layer estão ativos.
- A RLS de `email_campaign_audit` foi ajustada pela migration `0044` para que o
  service layer autenticado registre o `test_audience`; o smoke remoto com
  transporte fake passou e o piloto real confirmou o evento SES `Send`
  correlacionado ao delivery.
- Os gates locais atuais passaram: `npm run lint`, `npm run typecheck`,
  `npm test`, `npm run build` e `npm run test:integration:email` (14 testes).
- O item de entrega manual na caixa do destinatário real continua pendente como
  evidência externa; a story está `Ready for Review`, não `Done`.

### Validation Evidence

- Auditoria vigente de 2026-08-24: `npm run lint`, `npm run typecheck` e
  `npm run build` passaram, incluindo painel e job de retenção.
- `npm test` passou com 303 testes executados (web 227, knowledge 12,
  documents 6, email 58) e 45 testes condicionais ignorados.
- A suíte de integração Supabase local reexecutou observabilidade, supressão,
  retenção e auditoria das migrations atuais; cadência externa, SES/DNS e
  piloto continuam gates do operador.
- Após o refinamento visual de 2026-08-27, `npm run lint`, `npm run typecheck`,
  `npm test` (web 241, knowledge 20, documentos 6, e-mail 58) e `npm run build`
  passaram novamente.
- Correção de regressão de 2026-08-27: os logs de produção identificaram o
  handler de `Button` atravessando a fronteira Server/Client em `/email`.
  A fronteira foi corrigida e está coberta por teste; `npm run lint`,
  `npm run typecheck`, `npm test` (244 web, 22 knowledge, 6 documentos,
  58 e-mail) e `npm run build` passaram.
- Revalidação de 2026-09-01 após recomendações Vercel: `npm run lint`,
  `npm run typecheck`, `npm test`, `npm run build` e
  `npm run test:integration:email` passaram; a auditoria não encontra mais
  `forwardRef` no app nem as três consultas sequenciais no job `due`.
- Revalidação de 2026-09-07: o overview passou a contar apenas contatos ativos,
  exigir template publicado, audiência e saldo de quota no checklist; o composer
  atualiza a lista após salvar e não depende do evento React após o `await`.
  A API gera o HTML a partir da versão publicada no servidor e rejeita versões
  incompatíveis. Campanhas com falha total agora persistem `failed` com migration
  incremental e o job preserva esse resultado.
- Revalidação de 2026-09-07: testes de UI/API/domínio passaram (22 testes focados),
  `npm run test:integration:email` passou (16 testes) após aplicar migration 0048
  localmente, e `git diff --check` passou. A entrega na caixa real, reentrega SNS
  operacional, aprovação SES de produção e aplicação da migration 0048 no banco
  remoto continuam pendências externas. O deploy web `dpl_9WCCDkkutVxswWXsNiQVMUjMqraK`
  está `READY` em `https://rhub-lime.vercel.app`.

### Change Log

| Date       | Version | Description                                                                                                                                                  | Author     |
| ---------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------- |
| 2026-08-21 | 0.3.0   | EMAIL-9 implementada; observabilidade, compliance e painel operacional prontos para revisão.                                                                 | @dev (Dex) |
| 2026-08-21 | 0.4.0   | Claims de conclusão reabertos; filtros/reengajamento/alertas foram integrados, mas scheduler, tendências, integração local e piloto seguem pendentes.        | @dev (Dex) |
| 2026-08-21 | 0.5.0   | Tendências diárias adicionadas ao painel; permanecem pendentes o scheduler de retenção, integrações e piloto externo.                                        | @dev (Dex) |
| 2026-08-21 | 0.6.0   | Job de retenção e auditoria imutável adicionados; permanecem pendentes a cadência externa, integrações e piloto.                                             | @dev (Dex) |
| 2026-08-21 | 0.7.0   | Segmentos por eventos e inatividade passaram a joins RPC owner-scoped, evitando varredura e filtros não limitados no cliente.                                | @dev (Dex) |
| 2026-08-21 | 0.8.0   | CLI passou a expor `contacts unsubscribe`, registrando descadastro autenticado e preservando o bloqueio promocional auditável.                               | @dev (Dex) |
| 2026-08-24 | 0.9.0   | Runbook, checklist de piloto e rollback foram consolidados no guia de onboarding SES; a coleta de evidência DNS/SES/piloto permanece explicitamente externa. | @dev (Dex) |
| 2026-08-24 | 0.10.0  | Auditoria separou integração local de eventos/supressão/retenção/alertas com fake transport dos gates externos de cadência, SES/DNS e piloto.                | @dev (Dex) |
| 2026-08-24 | 0.11.0  | Regressões dos Route Handlers confirmam logs com códigos operacionais apenas, sem `error.message`, reason, payloads, PII ou segredos.                        | @dev (Dex) |
| 2026-08-26 | 0.12.0  | SES sandbox, DNS DKIM, piloto controlado e scheduler Vercel diário foram ativados; produção continua limitada ao sandbox até aprovação operacional. | @devops (Gage) |
| 2026-08-26 | 0.13.0  | RLS da auditoria de campanha corrigida para o service layer autenticado; smoke fake remoto passou com cleanup, sem fechar eventos/entrega SES reais. | @aiox-master |
| 2026-08-27 | 0.19.0  | Corrigida a fronteira Server/Client do Button usada nas ações do E-mail Studio; evita a falha de serialização que abria a tela “Tentar novamente”. | @dev (Dex) |
| 2026-09-01 | 0.20.0  | Aplicadas recomendações das skills Vercel para paralelização do job `due` e uso de `ref` como prop regular no React 19; gates locais e integração de e-mail passaram. | @dev (Dex) |
| 2026-09-07 | 0.21.0  | Refinado o workspace com checklist de preparação, contagem correta de audiência ativa, feedback de salvamento resiliente e validações de acessibilidade; API agora fixa snapshot HTML em versão publicada. Corrigido estado terminal `failed`, migration 0048, cobertura de integração e runbooks de cron/rollback. | @dev (Dex) |

## QA Results — leitura vigente (2026-08-24)

- **CONCERNS:** observabilidade, tendências, joins owner-scoped, retenção
  auditável e reengajamento passam localmente.
- Cadência externa, SES/DNS e piloto permanecem pendentes.
- A revalidação local de 2026-08-24 manteve db lint, lint, typecheck, testes,
  integração e build verdes; os gates operacionais externos continuam abertos.

## QA Results — leitura vigente (2026-08-26)

- **PASS parcial:** SES sandbox aceitou um envio controlado para destinatário
  verificado; identidade de domínio e DKIM estão ativos.
- **PASS:** jobs `due`/`retention` estão registrados em produção e foram
  exercitados com autenticação, sem owners elegíveis no banco.
- **PASS:** piloto funcional pelo service layer com destinatário sandbox
  verificado; evento SES `Send` recebido no endpoint SNS/Vercel e correlacionado
  ao `MessageId` no Supabase.
- **PASS:** eventos `Bounce` e `Complaint` do simulador SES foram recebidos pelo
  SNS/Vercel e atualizaram os deliveries para estados terminais; `Delivery`
  também foi observado no fluxo de complaint e não rebaixou o estado terminal.
- **PENDENTE:** confirmação manual da entrega na caixa do destinatário real; o
  ambiente permanece em sandbox.
- **PASS parcial:** smoke autenticado do service layer com transporte fake registrou
  auditoria owner-scoped após migration `0044`; o piloto real já confirmou o
  evento `Send`, enquanto os cenários terminais permanecem pendentes.
- **PASS:** publisher SES/SNS foi provisionado com configuration set, tópico e
  política mínima; receiver assinado tem cobertura unitária e os gates locais
  estão verdes.
- **PASS:** subscription HTTPS confirmada e correlação de evento SES real
  observada no endpoint de produção; o bloqueio de deploy foi resolvido após
  alinhar o e-mail do commit ao endereço noreply do GitHub.
- **Gates 2026-08-26:** lint, typecheck, build, db lint, `npm test` (317 testes
  aprovados; 48 condicionais ignorados) e integração de e-mail (14 testes)
  passaram após a configuração do publisher SNS.
