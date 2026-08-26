# Story EMAIL-8: API e CLI de e-mail transacional

## Frontmatter Metadata

```yaml
story_id: "EMAIL-8"
epic_id: "EMAIL"
epic_title: "Plataforma particular de e-mail marketing"
title: "API e CLI de e-mail transacional"
status: "InProgress"
story_type: "authenticated-api"
sizing: "M"
created_at: "2026-08-20"
created_by: "@sm (River)"
prd_reference: "docs/prd-email-marketing-particular.md#5-requisitos-funcionais; #6-requisitos-não-funcionais-e-constraints"
architecture_reference: "docs/architecture/architecture.md#Autenticação e Sessão; #Repository / Service Layer por módulo"
dependencies: ["EMAIL-3", "EMAIL-4"]
executor: "@dev"
quality_gate: "@architect"
quality_gate_tools:
  ["transactional-contract", "p95-acceptance", "idempotency", "auth-review"]
```

## Story

**As a** sistema autenticado do operador,
**I want** submeter e-mails transacionais por API ou CLI,
**so that** eventos válidos sejam processados rapidamente e sem duplicidade.

## Contract

```json
{
  "event_type": "string",
  "recipient": "email válido",
  "template": "template aprovado",
  "variables": "objeto de variáveis",
  "idempotency_key": "string obrigatória"
}
```

## Scope Boundary

### IN

- Endpoint e CLI autenticados com o contrato acima.
- Validação de destinatário/template/variáveis.
- Idempotência por `idempotency_key`.
- Processamento pelo adapter SES e estados mínimos.
- Aceite p95 de processamento de até 2 minutos.

### OUT

- Eventos adicionais não definidos pelo contrato, broadcast, marketing
  segmentado e autenticação anônima.

## Acceptance Criteria

### AC1 — Contrato autenticado

- **Given** uma requisição/execução CLI autenticada com os cinco campos,
- **When** o contrato é validado,
- **Then** a submissão é aceita e recebe identificador de processamento sem
  expor credenciais ou permitir acesso anônimo.

### AC2 — Validação negativa

- **Given** campo ausente, destinatário/template/variável inválido ou chamada
  não autenticada,
- **When** a submissão é recebida,
- **Then** ela é rejeitada com erro estável e seguro, sem enfileirar envio.

### AC3 — Idempotência

- **Given** a mesma combinação de identidade do evento e
  `idempotency_key` submetida duas vezes,
- **When** ambas são processadas,
- **Then** existe no máximo um processamento e a segunda resposta referencia o
  resultado existente.

### AC4 — Latência

- **Given** uma submissão válida em ambiente de aceite,
- **When** o processamento transacional é medido,
- **Then** o p95 entre aceite e disponibilização do resultado inicial é ≤ 2 min.

### AC5 — Resultado

- **Given** uma submissão aceita,
- **When** SES responde ou emite evento,
- **Then** o resultado fica consultável por destinatário nos estados mínimos.

## Tasks / Subtasks

- [x] Task 1 (AC1, AC2): publicar schema/validador e endpoint/CLI autenticados.
- [x] Task 2 (AC3): persistir chave de idempotência e resposta/replay seguro.
- [x] Task 3 (AC1, AC5): integrar template, variáveis e adapter SES.
- [x] Task 4 (AC4): medir p95 em ambiente de aceite e ajustar o runner conforme
      decisão arquitetural do @architect.
- [x] Task 5 (AC1–AC5): fechar a validação de autenticação, duplicidade,
      estados e latência.
  - [x] Unitários de contrato, idempotência, supressão, quota e lifecycle.
  - [x] Integração Supabase autenticada com transporte fake, replay idempotente
        e lifecycle até `delivered`.
  - [x] Relatório de p95 no ambiente de aceite.

## Dev Notes

- A autenticação deve usar mecanismo server-side compatível com o RHub e ser
  aprovada pelo @architect; não inventar chave pública ou segredo no browser.
- `idempotency_key` é obrigatória e não pode ser ignorada para “facilitar” o
  envio.
- O p95 é critério de aceite, não promessa de SLA para provedores externos fora
  do ambiente medido.

## Testing

- Unit: contrato, validação, idempotência e estados.
- Integration: sessão autenticada/anônima, adapter fake/SES sandbox, reenvio e
  correlação.
- Performance: fixture representativa e relatório de p50/p95/p99, sem PII.

## 🤖 CodeRabbit Integration

> **CodeRabbit Integration**: Disabled
>
> Quality validation uses manual review and the configured quality gate.

## Change Log

| Date       | Version | Description                                                                                                                                | Author      |
| ---------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ----------- |
| 2026-08-20 | 0.1.0   | Child story criada com contrato transacional ratificado.                                                                                   | @sm (River) |
| 2026-08-20 | 0.2.0   | Validada documentalmente; status Draft → Ready.                                                                                            | @po (Pax)   |
| 2026-08-24 | 0.3.0   | Harness acceptance-only com transporte fake e relatório sanitizado p50/p95/p99 adicionado; medição no ambiente de aceite permanece aberta. | @dev (Dex)  |
| 2026-08-24 | 0.4.0   | Auditoria confirmou autenticação, transporte fake, replay idempotente e lifecycle local; o relatório p95 autoritativo permanece externo.   | @dev (Dex)  |

## File List

- `packages/email/src/transactional.ts`
- `packages/email/src/cli.ts`
- `packages/email/src/index.ts`
- `packages/email/tests/transactional.test.ts`
- `supabase/migrations/0027_email_transactional.sql`
- `supabase/migrations/0030_email_quota_delivery_correlation.sql`
- `supabase/migrations/0034_email_transactional_delivery_states.sql`
- `supabase/migrations/0038_email_atomic_operations.sql`
- `apps/web/src/app/api/email/transactional/route.ts`
- `apps/web/src/app/api/email/transactional/[id]/route.ts`
- `scripts/email-cli.mjs`
- `tests/integration/email-transactional.test.ts`
- `tests/integration/email-acceptance-harness.test.ts`
- `scripts/run-email-acceptance.mjs`
- `packages/email/tests/support/acceptance-harness.ts`
- `packages/email/tests/acceptance-harness.test.ts`
- `output/email-acceptance/acceptance-20260826a.json`
- `output/email-acceptance/acceptance-20260826b.json`
- `docs/guides/email-acceptance-harness.md`
- `package.json`

## Dev Agent Record

### Agent Model Used

Dex (AIOX dev), reutilizando templates publicados e o adapter da EMAIL-3.

### Completion Notes List

- Implementado contrato transacional estrito com os cinco campos obrigatórios,
  validação de template publicado e variáveis JSON.
- Endpoint e CLI autenticados criam o registro sem expor segredos e, quando o
  SES server-side está configurado, enviam imediatamente pelo adapter e
  persistem `MessageId`/`delivery_id`; sem SES permanecem fail-closed.
- Idempotência é garantida por constraint `(owner_id, idempotency_key)` e replay
  devolve o resultado original sem segundo processamento.
- Integração opcional com transport adapter atualiza delivery/status quando o
  ambiente SES estiver configurado; sem credenciais, permanece queued.
- Antes do envio real, o transacional agora valida supressão, reserva a quota
  mensal agregada e renderiza o documento publicado com as variáveis recebidas.
- Eventos posteriores do transporte agora propagam `delivered`, `bounced`,
  `complaint`, `unsubscribed` e `failed` ao resultado transacional consultável.
  A integração local da migration atual passou; a medição p95 permanece
  pendente em ambiente de aceite.
- Adicionado harness autenticado e parametrizado que mede do início da
  submissão até o primeiro resultado `sent` com transporte fake, calcula
  p50/p95/p99 nearest-rank e rejeita produção, SES/AWS ou configuração implícita.

### Validation Evidence

- Auditoria vigente de 2026-08-24: `npm run lint`, `npm run typecheck` e
  `npm run build` passaram, incluindo as rotas transacionais.
- `npm test` passou com 303 testes executados (web 227, knowledge 12,
  documents 6, email 58) e 45 testes condicionais ignorados.
- A integração Supabase local e o db lint passaram; relatório p50/p95/p99 e
  envio SES real permanecem gates de aceite.
- A sanitização e as guardas fail-closed do relatório passaram em testes
  unitários. Nenhuma medição em ambiente de aceite foi executada; Tasks 4–5
  permanecem abertas e SES real continua gate separado.
- Smoke local `local-smoke-20260825b` passou com 20/20 transportes fake,
  p50 316,67 ms, p95 418,22 ms e p99 452,10 ms, além de cleanup verificado. O
  relatório declara `local_readiness_only` e `acceptance_claim=false`; portanto
  não fecha as Tasks 4–5.
- Aceite `acceptance-20260826a` mediu 100 submissões com transporte fake, p95 de
  1.779,15 ms contra limite de 120.000 ms, sem falhas e com cleanup verificado.
- Aceite `acceptance-20260826b` repetiu 100 submissões com transporte fake, p95 de
  1.635,07 ms contra limite de 120.000 ms, sem falhas e com cleanup verificado.

### Change Log

| Date       | Version | Description                                                                                                                                           | Author       |
| ---------- | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| 2026-08-21 | 0.3.0   | EMAIL-8 implementada; contrato autenticado, idempotência e consulta prontos para revisão.                                                             | @dev (Dex)   |
| 2026-08-21 | 0.4.0   | CLI e endpoint transacional conectados ao SES server-side para o primeiro envio controlado.                                                           | @dev (Dex)   |
| 2026-08-21 | 0.5.0   | Variáveis, supressão e quota agregada aplicadas antes do transporte; status volta a InProgress até medição p95, estados completos e integração.       | @dev (Dex)   |
| 2026-08-21 | 0.6.0   | Lifecycle completo do delivery propagado ao resultado transacional; p95 e integração local continuam pendentes.                                       | @dev (Dex)   |
| 2026-08-21 | 0.7.0   | Falhas de transporte agora persistem estado owner-scoped e são relançadas ao caller; automações não avançam um envio falho.                           | @dev (Dex)   |
| 2026-08-24 | 0.8.0   | Harness seguro p50/p95/p99 com transporte fake foi adicionado; o relatório autoritativo em aceite e o gate SES real continuam pendentes.              | @dev (Dex)   |
| 2026-08-24 | 0.9.0   | Smoke local 20 samples gerou p50/p95/p99 sanitizados e cleanup sem resíduos; medição autoritativa em aceite continua pendente.                        | @dev (Dex)   |
| 2026-08-24 | 0.10.0  | Auditoria separou a integração autenticada com transporte fake, já comprovada localmente, do p95 autoritativo e do SES real externos.                 | @dev (Dex)   |
| 2026-08-25 | 0.11.0  | Integração transacional em banco limpo e smoke `local-smoke-20260825b` reexecutados; p95 fake 418,22 ms, sem converter a evidência em aceite externo. | @aiox-master |
| 2026-08-26 | 0.12.0  | Aceite `acceptance-20260826a` comprovou p95 transacional fake de 1.779,15 ms e cleanup; SES/eventos reais permanecem gates separados. | @aiox-master |
| 2026-08-26 | 0.13.0  | Aceite `acceptance-20260826b` repetiu p95 transacional fake de 1.635,07 ms; autenticação, idempotência e estados permanecem verdes em integração. | @aiox-master |

## QA Results — leitura vigente (2026-08-24)

- **CONCERNS:** contrato, idempotência, variáveis, quota, supressão e lifecycle
  de falha passam localmente.
- A medição p95 em aceite e o envio SES real permanecem pendentes.
- A revalidação local de 2026-08-24 manteve db lint, lint, typecheck, testes,
  integração e build verdes.

## QA Results — leitura vigente (2026-08-26)

- **PASS:** harness no ambiente de aceite executou 100 transações fake sem falhas,
  com p50 1.537,10 ms, p95 1.779,15 ms e p99 1.848,14 ms; p95 dentro do limite.
- **PENDENTE:** envio SES real, eventos correlacionados e piloto pelo service layer.
- **PASS:** validação autenticada, idempotência, estados e p95 no ambiente de
  aceite passou com o relatório `acceptance-20260826b`.
