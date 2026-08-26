# Story EMAIL-3: Domínio de envio e transporte Amazon SES

## Frontmatter Metadata

```yaml
story_id: "EMAIL-3"
epic_id: "EMAIL"
epic_title: "Plataforma particular de e-mail marketing"
title: "Domínio de envio e transporte Amazon SES"
status: "InProgress"
story_type: "integration-infrastructure"
sizing: "L"
created_at: "2026-08-20"
created_by: "@sm (River)"
prd_reference: "docs/prd-email-marketing-particular.md#4-escopo"
architecture_reference: "docs/architecture/architecture.md#Tech Stack; #Observabilidade"
dependencies: ["EMAIL-2", "conta AWS e acesso DNS fornecidos pelo operador"]
executor: "@devops"
quality_gate: "@architect"
quality_gate_tools:
  ["ses-sandbox", "dns-authentication", "secret-review", "rollback-pilot"]
```

## Story

**As a** operador,
**I want** configurar um subdomínio dedicado e enviar pelo Amazon SES,
**so that** os modos de envio usem um transporte autenticado e observável.

## Scope Boundary

### IN

- Runbook de conta SES, região, identidade e subdomínio dedicado.
- SPF/DKIM/DMARC e validação antes do piloto.
- Transport adapter server-side para o SES API v2.
- Correlação entre ID interno, destinatário e `MessageId` do SES.
- Recepção/mapeamento de eventos para os estados mínimos da iniciativa.

### OUT

- Compra do domínio ou criação da conta AWS pelo agente; são ações do operador.
- Campanhas, automações, editor e formulário.
- Produção sem sandbox, identidade autenticada e aprovação do piloto.

## Acceptance Criteria

### AC1 — Onboarding auditável

- **Given** uma conta AWS e um subdomínio dedicado fornecidos pelo operador,
- **When** o runbook é executado,
- **Then** identidade, SPF, DKIM e DMARC são verificados e nenhum segredo é
  versionado ou exibido em logs.

### AC2 — Adapter isolado

- **Given** uma mensagem válida e um ambiente SES configurado,
- **When** o transport adapter é chamado pelo service layer/CLI,
- **Then** ele envia pelo SES sem expor o SDK ao domínio de campanhas,
  retornando um identificador interno e o `MessageId` externo.

### AC3 — Eventos e estados

- **Given** eventos SES de envio, entrega, bounce, complaint, unsubscribe ou
  falha,
- **When** o receptor correlaciona o `MessageId`,
- **Then** o resultado por destinatário é atualizado para um dos estados
  `queued`, `sent`, `delivered`, `bounced`, `complaint`, `unsubscribed` ou
  `failed`, sem duplicar eventos.

### AC4 — Sandbox e bloqueio de produção

- **Given** identidade ou autenticação incompleta,
- **When** uma operação de envio real é solicitada,
- **Then** o sistema bloqueia o envio e informa a pendência; o piloto só é
  liberado após validação do @architect e checklist operacional.

## Tasks / Subtasks

- [x] Task 1 (AC1): criar runbook de conta, região, identidade, DNS e acesso de
      produção; registrar ações que dependem do operador.
- [x] Task 2 (AC2): implementar interface do transport adapter e adaptador SES
      server-side usando credenciais seguras.
- [x] Task 3 (AC3): definir persistência/correlação de eventos e mapeamento de
      estados, com idempotência do receptor.
- [x] Task 4 (AC4): criar guard de ambiente/sandbox e checklist de piloto.
- [x] Task 5 (AC1–AC4): testar com SES sandbox/fake transport, sem segredos.

## Dev Notes

- SES é decisão de produto ratificada em 2026-08-20, mas conta, DNS e acesso de
  produção são ações externas do operador.
- Usar `@aws-sdk/client-sesv2` somente atrás do adapter; o domínio não pode
  depender diretamente do SDK.
- A topologia concreta do receptor de eventos deve permanecer server-side e ser
  revisada pelo @architect; não criar microserviço ou fila externa por inferência.

## Testing

- Unit: adapter, mapeamento de estados e deduplicação de eventos.
- Integration: SES sandbox/fake transport, correlação de `MessageId`, falhas e
  ausência de segredo em logs.
- Manual: DNS, identidade, SPF/DKIM/DMARC e checklist de piloto.
- Gates: `npm run lint`, `npm run typecheck`, `npm test` e revisão operacional.

## 🤖 CodeRabbit Integration

> **CodeRabbit Integration**: Disabled
>
> Quality validation uses manual review and the configured quality gate.

## Change Log

| Date       | Version | Description                                                                                                                                                 | Author      |
| ---------- | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| 2026-08-20 | 0.1.0   | Child story criada a partir da decisão SES/subdomínio.                                                                                                      | @sm (River) |
| 2026-08-20 | 0.2.0   | Validada documentalmente; status Draft → Ready.                                                                                                             | @po (Pax)   |
| 2026-08-21 | 0.5.0   | Receptor HTTP autenticado implementado; envelope SNS e eventos SES são aceitos sem expor payload bruto. Evidência externa do sandbox/DNS continua pendente. | @dev (Dex)  |
| 2026-08-21 | 0.6.0   | Callback não consulta mais `owner_id` inexistente em recipients; unicidade por `event_key` cobre replay sem `provider_message_id`.                          | @dev (Dex)  |
| 2026-08-26 | 0.8.0   | SNS assinado implementado (RSA, `TopicArn` restrito e confirmação segura); configuration set/tópico SES provisionados e subscription HTTPS confirmada após deploy elegível. | @aiox-master |
| 2026-08-26 | 0.9.0   | Piloto transacional executado pelo service layer com `rhub-email-events`; evento SES `Send` real recebido, correlacionado ao delivery e persistido com idempotência. | @devops (Gage) |

## File List

- `packages/email/package.json`
- `packages/email/src/transport.ts`
- `packages/email/src/events.ts`
- `packages/email/src/send.ts`
- `packages/email/src/index.ts`
- `packages/email/tests/transport.test.ts`
- `apps/web/src/app/api/email/ses-events/route.ts`
- `apps/web/src/lib/email-public-request.ts`
- `apps/web/src/lib/email-public-request.test.ts`
- `supabase/migrations/0022_email_transport.sql`
- `supabase/migrations/0030_email_quota_delivery_correlation.sql`
- `supabase/migrations/0038_email_atomic_operations.sql`
- `supabase/migrations/0039_email_event_key_idempotency.sql`
- `supabase/migrations/0044_email_campaign_audit_authenticated_insert.sql`
- `docs/guides/email-ses-onboarding.md`
- `tests/integration/email-contacts.test.ts`
- `package.json`

## Dev Agent Record

### Agent Model Used

Dex (AIOX dev), com revisão de schema e RLS orientada por Dara.

### Completion Notes List

- Implementado `EmailTransportAdapter` e `SesTransportAdapter` server-side,
  com `SendEmailCommand` isolado do restante do domínio.
- Adicionado guard fail-closed para região, remetente, identidade verificada e
  aprovação de produção; nenhuma credencial é exibida nos logs.
- Criadas tabelas de entregas e eventos com estados congelados, correlação por
  `MessageId`, índice de consulta e chave idempotente.
- Eventos SES atualizam entrega e marcam contato como bounced, complained ou
  unsubscribed quando aplicável; payload persistido é sanitizado.
- O receptor HTTP server-side exige bearer secret forte, aceita o evento SES
  direto ou uma notificação SNS já encaminhada, limita o payload e não registra
  PII bruta em rejeições.
- A correlação entre `email_delivery` e `email_campaign_recipient` passou a
  propagar os eventos posteriores do SES ao resultado do destinatário. O
  receptor HTTP/SNS autenticado está implementado. No piloto de 2026-08-26,
  `Send` real foi correlacionado ao delivery, e os simuladores oficiais
  produziram `Bounce` e `Complaint` com estados terminais.
- Runbook de SPF/DKIM/DMARC, sandbox, piloto e rollback documenta as ações que
  dependem do operador.

### Validation Evidence

- Auditoria vigente de 2026-08-24: `npm run lint`, `npm run typecheck` e
  `npm run build` passaram.
- `npm test` passou com 303 testes executados (web 227, knowledge 12,
  documents 6, email 58) e 45 testes condicionais ignorados.
- A suíte de integração local reexecutou a correlação e o replay das migrations
  atuais; db lint passou. O adapter/fake transport continua coberto por
  unitários sem segredos; a entrega na caixa do destinatário real ainda requer
  confirmação manual enquanto o ambiente permanece em sandbox.

### Change Log

| Date       | Version | Description                                                                                                                                             | Author     |
| ---------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| 2026-08-20 | 0.3.0   | EMAIL-3 implementada; adapter SES, eventos, guardas e runbook prontos para revisão.                                                                     | @dev (Dex) |
| 2026-08-21 | 0.4.0   | Hardening correlaciona eventos de entrega aos destinatários de campanha; story retorna a InProgress até existir receptor server-side e nova integração. | @dev (Dex) |
| 2026-08-21 | 0.5.0   | Receptor server-side autenticado adicionado; a story permanece InProgress somente pelos gates externos de DNS, sandbox e piloto.                        | @dev (Dex) |
| 2026-08-21 | 0.6.0   | Remetente SES passou a ser estrito; eventos canônicos preservam estados terminais e consultas duplicadas são limitadas por owner.                       | @dev (Dex) |
| 2026-08-26 | 0.7.0   | Subdomínio `mail.rhcursos.com.br` verificado no SES `sa-east-1`, DKIM `SUCCESS` confirmado no DNS Cloudflare, piloto sandbox aceito com MessageId real e configuração server-side publicada no Vercel. | @devops (Gage) |

## QA Results — leitura vigente (2026-08-24)

- **CONCERNS:** receptor HTTP/SNS, correlação, remetente estrito e proteção de
  estados terminais estão implementados e cobertos localmente.
- DNS, sandbox SES, MessageId real e piloto permanecem gates externos; a nota
  histórica que chamava o receptor de pendente foi supersedida pela versão 0.5.0.
- A ocorrência semelhante nas Completion Notes é histórica e não representa o
  estado vigente do receptor.
- A revalidação local de 2026-08-24 manteve lint, typecheck, testes e build
  verdes; DNS, SES e eventos reais continuam gates externos.

## QA Results — leitura vigente (2026-08-26)

- **PASS:** identidade de domínio `mail.rhcursos.com.br` verificada no SES em
  `sa-east-1`; DKIM `SUCCESS` e os três CNAMEs resolvendo para
  `dkim.amazonses.com`.
- **PASS:** conta SES saudável, envio habilitado e sandbox ativo (limite de
  200/dia); um piloto controlado foi aceito para destinatário verificado.
- **PASS:** `rhub-vercel-ses` tem somente `ses:SendEmail` para a identidade do
  subdomínio e as credenciais estão armazenadas como variáveis sensíveis no
  Vercel.
- **PASS:** configuration set `rhub-email-events`, tópico SNS dedicado e
  política mínima de publicação pelo SES foram provisionados; o receptor
  valida assinatura RSA, `TopicArn` e confirmação HTTPS oficial.
- **PASS:** subscription HTTPS confirmada no tópico SNS; piloto transacional
  executado pelo service layer com destinatário sandbox verificado; evento SES
  real `Send` recebido pelo endpoint Vercel, correlacionado ao `MessageId` no
  `email_delivery` e persistido em `email_transport_event` sem duplicidade.
- **PENDENTE:** confirmação manual da entrega na caixa e cenários de bounce,
  complaint e unsubscribe de destinatários reais; os estados terminais foram
  verificados com os simuladores oficiais do SES e o ambiente continua em
  sandbox.
- **Gates 2026-08-26:** lint, typecheck, build, db lint, `npm test` (317 testes
  aprovados; 48 condicionais ignorados) e integração de e-mail (14 testes)
  passaram após o hardening da assinatura SNS.
