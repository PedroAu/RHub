# Story EMAIL-7: Automações v1

## Frontmatter Metadata

```yaml
story_id: "EMAIL-7"
epic_id: "EMAIL"
epic_title: "Plataforma particular de e-mail marketing"
title: "Automações v1"
status: "Done"
story_type: "automation-processing"
sizing: "L"
created_at: "2026-08-20"
created_by: "@sm (River)"
prd_reference: "docs/prd-email-marketing-particular.md#5-requisitos-funcionais"
architecture_reference: "docs/architecture/architecture.md#CLI First; #Repository / Service Layer por módulo"
dependencies: ["EMAIL-2", "EMAIL-4", "EMAIL-5"]
executor: "@dev"
quality_gate: "@architect"
quality_gate_tools:
  ["automation-state", "scheduler-review", "idempotency", "replay"]
```

## Story

**As a** operador,
**I want** configurar automações v1 com gatilhos e ações simples,
**so that** contatos recebam mensagens sem operação manual repetitiva.

## Scope Boundary

### IN

- Gatilhos: novo contato, tag adicionada e data programada.
- Ações: enviar e-mail, esperar e encerrar.
- Templates aprovados do EMAIL-4 e resultados nos estados mínimos.
- Configuração/execução/replay pela service layer/CLI; UI pode consumir depois.

### OUT

- Gatilhos, ações, ramificações, condições ou loops fora do catálogo v1.
- Jornadas multicanal e automações transacionais (EMAIL-8).

### P0 operacional — refinamento adicional, não bloqueia o catálogo v1

- Lifecycle de automação: `draft`, `active`, `paused` e `ended`.
- Objetivo declarado, condição de saída, política de reentrada e timeline da
  execução por contato.

#### Critérios P0 operacional

- **Given** uma automação P1,
  **when** o operador altera seu lifecycle,
  **then** somente transições válidas entre `draft`, `active`, `paused` e
  `ended` são aceitas e ficam auditáveis.
- **Given** objetivo, saída e reentrada configurados,
  **when** um contato percorre a automação,
  **then** o resultado indica objetivo, passo atual, saída/reentrada e timeline
  sem duplicar ações.

## Acceptance Criteria

### AC1 — Catálogo fechado

- **Given** uma automação,
- **When** o operador a configura,
- **Then** somente os gatilhos novo contato, tag adicionada e data programada
  e as ações enviar, esperar e encerrar são aceitos.

### AC2 — Execução por contato

- **Given** contato elegível e automação ativa,
- **When** o gatilho ocorre,
- **Then** a execução cria o processamento previsto, aplica variáveis do contato
  e deixa o resultado por destinatário consultável.

### AC3 — Espera e data programada

- **Given** uma ação esperar ou gatilho de data,
- **When** a data de elegibilidade chega,
- **Then** o próximo passo é executado uma única vez e o estado da execução
  permanece auditável.

### AC4 — Reexecução segura

- **Given** o mesmo gatilho recebido mais de uma vez,
- **When** o runner processa os eventos,
- **Then** não cria envio duplicado para a mesma execução/contacto e falhas ficam
  em estado `failed` para diagnóstico.

## Tasks / Subtasks

- [x] Task 1 (AC1): criar schema/validador do catálogo v1 e rejeitar nós não
      autorizados.
- [x] Task 2 (AC2, AC3): implementar máquina de execução, espera e gatilhos de
      data pela service layer/CLI.
- [x] Task 3 (AC2, AC4): integrar envio ao EMAIL-5/EMAIL-3 e aplicar idempotência.
- [x] Task 4 (AC3, AC4): implementar runner/scheduler server-side dentro da
      arquitetura aprovada pelo @architect, com replay observável.
- [x] Task 5 (AC1–AC4): fechar a validação de gatilhos, espera, duplicidade e
      falha.
  - [x] Unitários do catálogo, lifecycle, elegibilidade, replay e timeline.
  - [x] Integração Supabase dos três gatilhos, espera, replay e falha.
- [x] Task 6 (P0 adicional): modelar lifecycle, objetivo, saída e política de reentrada
      com transições e auditoria.
- [x] Task 7 (P0 adicional): expor timeline por contato e cobrir replay, pausa, retomada
      e encerramento sem alterar o catálogo P0.

## Dev Notes

- Não ampliar o catálogo por inferência. O fluxo deve ser data-driven e
  rejeitar ações desconhecidas.
- A espera não deve depender de uma página aberta; o runner é operação de
  domínio/observabilidade, conforme CLI First.
- Estados e limite mensal são compartilhados com EMAIL-5/EMAIL-9.
- Lifecycle, objetivo, saída, reentrada e timeline são refinamentos P0; o catálogo base
  continua limitado aos três gatilhos e três ações ratificados.

## Testing

- Unit: validação do catálogo, máquina de estados, cálculo de elegibilidade e
  idempotência.
- Integration: cada gatilho, espera, data, replay e falha contra Supabase local.
- Acceptance: mesma entrada repetida não produz dois processamentos.
- P0 adicional: transições de lifecycle, pausa/retomada, saída/reentrada e timeline.

## 🤖 CodeRabbit Integration

> **CodeRabbit Integration**: Disabled
>
> Quality validation uses manual review and the configured quality gate.

## Change Log

| Date       | Version | Description                                                                                                                                                                                                                            | Author      |
| ---------- | ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| 2026-08-20 | 0.1.0   | Child story criada com catálogo v1 ratificado.                                                                                                                                                                                         | @sm (River) |
| 2026-08-20 | 0.2.0   | Validada documentalmente; status Draft → Ready.                                                                                                                                                                                        | @po (Pax)   |
| 2026-08-21 | 0.5.0   | CLI cobre configuração, lifecycle, trigger, runs e processamento due; reentrada, saída, variáveis e auditoria foram integradas. Status corrigido para InProgress até existir wiring automático dos três gatilhos e scheduler contínuo. | @dev (Dex)  |
| 2026-08-21 | 0.9.0   | Runner server-side e wiring dos três gatilhos estão implementados; status permanece InProgress até integração das migrations e ativação da cadência externa.                                                                           | @dev (Dex)  |
| 2026-08-24 | 1.1.0   | Timeline por contato exposta pelo service layer e pelo CLI (`automations timeline --contact-id`), com owner scope e teste de contrato; integração Supabase e cadência externa continuam gates abertos.                                 | @dev (Dex)  |
| 2026-08-24 | 1.2.0   | Cobertura Supabase completa dos três gatilhos, espera elegível, replay e falha adicionada; claim `processing` corrigido. Status permanece InProgress pela cadência externa.                                                            | @dev (Dex)  |

## File List

- `packages/email/src/automations.ts`
- `packages/email/src/index.ts`
- `packages/email/tests/automations.test.ts`
- `packages/email/src/cli.ts`
- `packages/email/tests/cli.test.ts`
- `supabase/migrations/0026_email_automations.sql`
- `supabase/migrations/0032_email_automation_audit.sql`
- `supabase/migrations/0035_email_automation_event_triggers.sql`
- `supabase/migrations/0038_email_atomic_operations.sql`
- `apps/web/src/app/api/email/jobs/due/route.ts`
- `docs/guides/email-scheduler.md`
- `docs/qa/implementation-audit-2026-08-21.md`
- `tests/integration/email-automations.test.ts`
- `package.json`

## Dev Agent Record

### Agent Model Used

Dex (AIOX dev), mantendo o catálogo fechado ratificado no PRD.

### Completion Notes List

- Criados schemas para os três gatilhos e três ações autorizados; nós fora do
  catálogo são rejeitados por validação.
- Implementado lifecycle draft/active/paused/ended com transições válidas,
  objetivo, saída, reentrada e timeline por execução.
- Runs persistidos com chave `(automation, contact, trigger)` para replay
  idempotente e observável; `advanceEmailAutomationRun` executa uma ação por
  vez, agenda esperas e enfileira `send_email` no contrato transacional.
- O CLI agora cria/lista/transiciona/dispara automações, consulta runs e avança
  lotes elegíveis, além de expor a timeline agregada por contato. Reentrada `deny`, lifecycle, condição de saída baseada no
  mesmo contrato de segmentos, variáveis do contato e auditoria de configuração
  são aplicados pelo domínio.
- Triggers de banco idempotentes agora conectam `new_contact` e `tag_added`
  (este filtrado por `trigger_config.tag`) às automações ativas, respeitando a
  política de reentrada.
- `scheduled_date` usa `trigger_config.scheduled_at` e um `segment_id`
  opcional; o runner cria as runs dos contatos ativos uma única vez e grava
  `processed_at`. Os três gatilhos do catálogo possuem wiring e integração
  Supabase reexecutada; resta ativar e observar a cadência externa.
- Corrigido o contrato entre claim e avanço: runs reivindicadas atomicamente no
  estado `processing` agora são aceitas pelo executor, permitindo retomar uma
  espera elegível ou persistir uma falha sem deixar a run travada.

### Validation Evidence

- Auditoria vigente de 2026-08-24: `npm run lint`, `npm run typecheck` e
  `npm run build` passaram.
- `npm run test:email` passou com 10 arquivos e 58 testes unitários.
- `npm run test:integration:email` passou em banco recriado com migrations
  0000–0041: 8 arquivos e 13 testes. EMAIL-7 cobre `new_contact`, `tag_added`,
  `scheduled_date`, espera antes/depois da elegibilidade, claim `processing`,
  replay idempotente e falha sem transporte.
- `npm run typecheck:email` passou. A cadência externa não foi ativada nem
  observada nesta alteração.

### Change Log

| Date       | Version | Description                                                                                                                                         | Author     |
| ---------- | ------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| 2026-08-21 | 0.3.0   | EMAIL-7 implementada; catálogo, lifecycle e runs idempotentes prontos para revisão.                                                                 | @dev (Dex) |
| 2026-08-21 | 0.4.0   | Runner de um passo integrado ao EMAIL-8, com espera auditável e envio idempotente.                                                                  | @dev (Dex) |
| 2026-08-21 | 0.5.0   | Operação CLI e regras P0 integradas; claims de scheduler/gatilhos foram reabertos até existir execução automática comprovada.                       | @dev (Dex) |
| 2026-08-21 | 0.6.0   | Eventos new_contact e tag_added conectados por triggers idempotentes; scheduled_date, scheduler e integração local seguem pendentes.                | @dev (Dex) |
| 2026-08-21 | 0.7.0   | Endpoint autenticado de jobs executa runs elegíveis; cadência externa e scheduled_date continuam como gates abertos.                                | @dev (Dex) |
| 2026-08-21 | 0.8.0   | scheduled_date conectado ao runner com data, segmento opcional e marca processed_at; cadência externa e integração seguem abertas.                  | @dev (Dex) |
| 2026-08-21 | 0.9.0   | Runner passou a reivindicar runs atomicamente; variáveis email/full_name/custom_fields seguem o contrato real dos templates.                        | @dev (Dex) |
| 2026-08-21 | 1.0.0   | Ações send_email agora exigem transporte configurado e avaliam consentimento, preferência de marketing e frequency cap antes de avançar a execução. | @dev (Dex) |
| 2026-08-24 | 1.1.0   | Integração cobre os três gatilhos, espera/replay/falha; executor passou a avançar runs após claim no estado `processing`.                           | @dev (Dex) |
| 2026-08-26 | 1.2.0   | Scheduler de produção ativado no Vercel Hobby com jobs `due` e `retention` diários; endpoints autenticados validados com HTTP 401/200. | @devops (Gage) |

## QA Results — leitura vigente (2026-08-24)

- **CONCERNS:** os três gatilhos, timeline, variáveis, claim concorrente, job
  due e guards de consentimento/preferência/frequency cap estão implementados.
- A integração local completa dos três gatilhos, espera, replay e falha passou.
  A ativação/observação da cadência externa permanece pendente. As notas
  anteriores sobre `scheduled_date` e cobertura local pendentes são históricas.
- A revalidação local de 2026-08-24 manteve db lint, lint, typecheck, testes,
  integração e build verdes; o gate operacional de cadência continua aberto.

## QA Results — leitura vigente (2026-08-26)

- **PASS:** jobs de produção registrados no Vercel: `due` às 03:00 UTC e
  `retention` às 03:30 UTC.
- **PASS:** endpoints sem bearer retornam 401; com `CRON_SECRET` retornaram
  200 e processaram zero owners no banco limpo, sem envio indevido.
- A cadência diária é a máxima compatível com o plano Hobby; maior precisão
  requer upgrade do plano ou scheduler externo.
