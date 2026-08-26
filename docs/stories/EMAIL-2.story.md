# Story EMAIL-2: Fundação de contatos e audiência

## Frontmatter Metadata

```yaml
story_id: "EMAIL-2"
epic_id: "EMAIL"
epic_title: "Plataforma particular de e-mail marketing"
title: "Fundação de contatos e audiência"
status: "Ready for Review"
story_type: "data-foundation"
sizing: "L"
created_at: "2026-08-20"
created_by: "@sm (River)"
prd_reference: "docs/prd-email-marketing-particular.md#5-requisitos-funcionais"
architecture_reference: "docs/architecture/architecture.md#Repository / Service Layer por módulo; #Estratégia de RLS por Papel e LGPD"
dependencies: ["Auth/RLS existentes do RHub"]
executor: "@data-engineer"
quality_gate: "@dev"
quality_gate_tools: ["schema-review", "rls-integration", "capacity-test"]
```

## Story

**As a** único operador,
**I want** importar, cadastrar, organizar e governar meus contatos,
**so that** campanhas, automações e transacionais usem uma audiência confiável.

## Scope Boundary

### IN

- Tabela/domínio de contatos com e-mail normalizado, status, origem,
  consentimento/proveniência, listas e tags.
- Entrada por CSV e cadastro manual via CLI/service layer.
- Deduplicação por e-mail normalizado; inválidos rejeitados com relatório;
  atualização de existentes somente mediante opção explícita.
- Consultas e seleção por lista, tags, status e origem.
- Operação limitada ao operador autenticado e capacidade de 15.000 contatos.

### OUT

- Formulário incorporável (EMAIL-6), campanhas (EMAIL-5), automações
  (EMAIL-7), templates/editor (EMAIL-4) e transporte SES (EMAIL-3).
- Métricas de entrega, supressão de hard bounce/complaint e piloto (EMAIL-9).

### P0 operacional — refinamento adicional, não altera o contrato base

- Campos personalizados de contato, preferências por categoria e limite de
  frequência por contato.
- Segmentos dinâmicos avaliados na consulta/execução, além dos filtros básicos
  do MVP.

#### Critérios P0 operacional

- **Given** um campo personalizado ou preferência de categoria configurado,
  **when** o operador grava um contato, **then** o valor fica tipado,
  auditável e disponível para segmentação.
- **Given** um contato com frequency cap, **when** um novo envio elegível é
  avaliado, **then** a regra impede excesso e deixa o motivo consultável.
- **Given** uma definição de segmento dinâmico, **when** a audiência é
  recalculada, **then** ela reflete os atributos atuais sem duplicar contatos.

## Acceptance Criteria

### AC1 — Isolamento e capacidade

- **Given** um operador autenticado e até 15.000 contatos válidos,
- **When** a base é persistida e consultada,
- **Then** os contatos permanecem consultáveis/selecionáveis, acesso anônimo é
  negado por RLS e a operação não cria entidades de equipe ou tenant.

### AC2 — CSV com relatório de rejeições

- **Given** um CSV contendo válidos, inválidos e e-mails repetidos,
- **When** `email contacts import-csv` é executado,
- **Then** válidos são persistidos uma única vez, inválidos são rejeitados com
  motivo e o relatório informa importados, rejeitados, duplicados e atualizados.

### AC3 — Cadastro e atualização explícita

- **Given** um e-mail novo e um e-mail já existente,
- **When** o operador usa `email contacts add` sem opção de atualização,
- **Then** o novo contato é criado e o existente não é alterado; com a opção
  explícita de atualização, somente os campos autorizados são atualizados.

### AC4 — Audiência e proveniência

- **Given** contatos com listas, tags, status, origem e consentimento,
- **When** o operador consulta a audiência por qualquer combinação desses
  filtros,
- **Then** a seleção retornada é determinística e a proveniência/consentimento
  de cada contato permanece auditável.

### AC5 — Exportação e exclusão

- **Given** contatos do operador,
- **When** `email contacts export` ou `email contacts delete` é solicitado,
- **Then** a exportação contém os dados autorizados e a exclusão remove o
  contato da audiência ativa, preservando apenas o registro mínimo de auditoria
  permitido pela política de retenção.

## Tasks / Subtasks

- [x] Task 1 (AC1): modelar contatos, listas, tags, origem, consentimento e
      status; adicionar índices e unicidade por e-mail normalizado.
- [x] Task 2 (AC1, AC4): criar migration/RLS e service layer em `packages/email`
      seguindo o padrão do RHub.
- [x] Task 3 (AC2): implementar parser/validador CSV e relatório sanitizado de
      rejeições, duplicados e atualizações.
- [x] Task 4 (AC3, AC4): implementar comandos CLI de cadastro, atualização,
      listas, tags e filtros por audiência.
- [x] Task 5 (AC5): implementar exportação e exclusão com retenção/auditoria
      compatíveis com EMAIL-9.
- [x] Task 6 (AC1–AC5): fechar a validação completa contra Supabase local,
      incluindo RLS anônima e carga de 15.000 contatos.
  - [x] Unitários, contrato CLI e fixtures de integração versionados.
  - [x] Execução Supabase/RLS em banco local limpo, incluindo contatos,
        auditoria, CSV e segmentos.
  - [x] Carga de 15.000 no ambiente de aceite.
- [x] Task 7 (P0 adicional): modelar campos personalizados, preferências, frequency cap e
      definições de segmento dinâmico sem alterar os contratos P0.
- [x] Task 8 (P0 adicional): fechar a validação dos limites, preferências e
      recálculo determinístico de segmentos.
  - [x] Unitários de campos, preferências, frequency cap e segmentos dinâmicos.
  - [x] Integração em migration limpa e recálculo determinístico após alterar
        campos personalizados e preferências, sem duplicar contatos.
  - [x] Recálculo sob carga real no ambiente de aceite.

## Dev Notes

- O domínio deve ficar em `packages/email`; operações de domínio e CLI precedem
  qualquer tela (`.aiox-core/constitution.md#I-CLI-First-NON-NEGOTIABLE`).
- Migrations ficam em `supabase/migrations`; acesso da aplicação passa por
  service layer e RLS, conforme `docs/architecture/architecture.md`.
- O e-mail normalizado é a chave de deduplicação. Não atualizar existentes sem
  flag explícita. Todas as entradas devem registrar origem e proveniência.
- Os refinamentos P0 operacionais não podem alterar a regra base de segmentação,
  deduplicação ou limite mensal sem nova decisão do @po.

## Testing

- Unit: normalização, validação CSV, classificação de duplicados, filtros,
  consentimento e transições de status.
- Integration: migration limpa, RLS com sessão/anônimo, 15.000 contatos,
  exportação e exclusão.
- CLI: importar CSV com fixture mista e verificar relatório determinístico.
- P0 adicional: testar tipagem de campos, preferências, frequency cap e segmentos
  recalculados contra contatos alterados.
- Gates do repositório: `npm run lint`, `npm run typecheck`, `npm test`.

## 🤖 CodeRabbit Integration

> **CodeRabbit Integration**: Disabled
>
> Quality validation uses manual review and the configured quality gate.

## Change Log

| Date       | Version | Description                                                                                                                                                                                                          | Author      |
| ---------- | ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| 2026-08-20 | 0.1.0   | Child story criada a partir das decisões ratificadas do EMAIL.                                                                                                                                                       | @sm (River) |
| 2026-08-20 | 0.2.0   | Validada documentalmente; status Draft → Ready.                                                                                                                                                                      | @po (Pax)   |
| 2026-08-21 | 0.4.0   | Consentimento/proveniência tornou-se obrigatório e tipado; campos/preferências escalares, auditoria create/update e segmentos por eventos foram adicionados. Status InProgress até revalidar migrations e carga 15k. | @dev (Dex)  |
| 2026-08-24 | 0.5.0   | Harness acceptance-only parametrizado para carga de até 15.000, isolamento de owner, cleanup verificado e relatório sanitizado; execução no ambiente de aceite permanece aberta.                                     | @dev (Dex)  |
| 2026-08-24 | 0.6.0   | Auditoria de completude confirmou a integração local e o recálculo determinístico; carga de 15.000 e recálculo sob carga real permanecem gates externos.                                                             | @dev (Dex)  |

## File List

- `packages/email/package.json`
- `packages/email/tsconfig.json`
- `packages/email/src/types.ts`
- `packages/email/src/contacts.ts`
- `packages/email/src/cli.ts`
- `packages/email/src/index.ts`
- `packages/email/tests/contacts.test.ts`
- `packages/email/tests/cli.test.ts`
- `scripts/email-cli.mjs`
- `scripts/run-email-integration.mjs`
- `scripts/run-email-acceptance.mjs`
- `packages/email/tests/support/acceptance-harness.ts`
- `packages/email/tests/acceptance-harness.test.ts`
- `output/email-acceptance/acceptance-20260826a.json`
- `output/email-acceptance/acceptance-20260826b.json`
- `docs/guides/email-acceptance-harness.md`
- `supabase/migrations/0020_email_contacts.sql`
- `supabase/migrations/0021_email_contact_audit.sql`
- `supabase/migrations/0033_email_contact_governance.sql`
- `supabase/migrations/0038_email_atomic_operations.sql`
- `tests/integration/email-contacts.test.ts`
- `tests/integration/email-acceptance-harness.test.ts`
- `package.json`

## Dev Agent Record

### Agent Model Used

Dex (AIOX dev) com orientação de Dara (data-engineer).

### Completion Notes List

- Implementado domínio de contatos, listas, tags, consentimento/proveniência,
  campos personalizados, preferências, frequency cap e segmentos dinâmicos.
- Adicionado CLI autenticado `email:cli` para add, update, list, import-csv,
  export, delete e criação de segmentos.
- Aplicadas migrations `0020` e `0021` com constraints, índices, RLS por
  operador e auditoria mínima antes da exclusão.
- Entradas manuais/CSV agora falham sem consentimento explícito. Registros
  legados sem prova são migrados como `granted=false`; campos personalizados
  aceitam somente escalares, preferências somente booleanos e create/update
  geram auditoria sanitizada.
- Segmentos dinâmicos podem usar `events.<tipo>` e resolvem eventos correlatos
  sem duplicar contatos. Campanhas e automações bloqueiam consentimento não
  concedido antes do envio.
- Integração real validou importação CSV, filtros, segmento dinâmico, RLS
  anônima e auditoria de exclusão.
- Adicionado harness exclusivo de teste/aceite com fixture determinística de
  até 15.000 contatos, segundo owner/anônimo para isolamento e cleanup por
  owner verificado. O runner não executa sem ambiente e confirmação explícitos.
- Aceite `acceptance-20260826a` comprovou 15.000 contatos, quota integral,
  bloqueio de overflow, isolamento e cleanup sem resíduos; o relatório é
  sanitizado e usa transporte fake.
- Aceite `acceptance-20260826b` comprovou recálculo de segmento dinâmico sob
  carga: 7.500 contatos elegíveis antes e 7.499 após alteração, sem duplicidade,
  além de isolamento e cleanup verdes.

### Validation Evidence

- Auditoria vigente de 2026-08-24: `npm run lint`, `npm run typecheck` e
  `npm run build` passaram.
- `npm test` passou com 303 testes executados (web 227, knowledge 12,
  documents 6, email 58) e 45 testes condicionais ignorados.
- O runner local agora reinicia o Supabase efêmero com as migrations atuais;
  `supabase db lint --local` passou e a suíte EMAIL-2–9 passou com 8 arquivos e
  13 testes. A carga de 15.000 contatos em aceite permanece gate aberto.
- Os testes unitários do harness validam guardas fail-closed, determinismo,
  percentis e sanitização sem executar carga. Nenhum resultado local de 15.000
  foi produzido nesta alteração; Task 6 permanece aberta.
- Smoke local `local-smoke-20260825b` passou com 100/100 contatos, outro owner
  vendo zero linhas, anônimo recebendo negação explícita e cleanup de dois
  owners com zero resíduos. O teste Supabase específico do harness também
  passou; essa escala local não fecha a carga de 15.000 em aceite.

### Change Log

| Date       | Version | Description                                                                                                                                                              | Author       |
| ---------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------ |
| 2026-08-20 | 0.3.0   | EMAIL-2 implementada; status Ready → Ready for Review após gates técnicos e integração Supabase.                                                                         | @dev (Dex)   |
| 2026-08-21 | 0.4.0   | Hardening de governança implementado; claims de integração/capacidade reabertos até validar migrations 0030–0033 em Supabase local.                                      | @dev (Dex)   |
| 2026-08-21 | 0.5.0   | E-mail canônico e paginação explícita até 15.000 contatos evitam identidades divergentes e truncamento silencioso da audiência.                                          | @dev (Dex)   |
| 2026-08-21 | 0.6.0   | Descadastro autenticado passou a ter comando explícito `contacts unsubscribe`, mantendo a auditoria de mudança e os guards promocionais.                                 | @dev (Dex)   |
| 2026-08-24 | 0.7.0   | Runner local de integração passou a preparar o Supabase e carregar chaves efêmeras automaticamente; RLS/CSV/segmentos foram revalidados, mantendo a carga 15k como gate. | @dev (Dex)   |
| 2026-08-24 | 0.8.0   | Harness seguro e parametrizado para carga de contatos foi adicionado; execução de 15.000 no ambiente de aceite continua pendente.                                        | @dev (Dex)   |
| 2026-08-24 | 0.9.0   | Isolamento passou a reconhecer somente zero linhas/negação explícita; smoke 100 contatos e cleanup owner-scoped foram comprovados localmente.                            | @dev (Dex)   |
| 2026-08-24 | 0.10.0  | Auditoria separou a integração/recomputação local comprovada dos gates externos de carga 15.000 e recálculo sob carga real.                                              | @dev (Dex)   |
| 2026-08-25 | 0.11.0  | Integração Supabase em banco limpo e smoke `local-smoke-20260825b` reexecutados; 100 contatos, quota 500/500, isolamento e cleanup passaram.                             | @aiox-master |
| 2026-08-26 | 0.12.0  | Aceite `acceptance-20260826a` comprovou 15.000 contatos, quota integral, isolamento e cleanup; recálculo P0 sob carga real continua pendente.                         | @aiox-master |
| 2026-08-26 | 0.13.0  | Harness passou a validar recálculo de segmento dinâmico sob carga; `acceptance-20260826b` confirmou 15.000 contatos e 7.500→7.499 sem duplicidade. | @aiox-master |

## QA Results — leitura vigente (2026-08-24)

- **CONCERNS:** domínio, paginação e contratos passam; RLS e fluxos de
  integração foram reexecutados em Supabase local limpo. A carga real de
  15.000 contatos em aceite ainda não foi comprovada.
- A revalidação local de 2026-08-24 manteve db lint, lint, typecheck, testes,
  integração e build verdes.

## QA Results — leitura vigente (2026-08-26)

- **PASS:** aceite `acceptance-20260826a` persistiu 15.000 contatos em 30 lotes,
  confirmou isolamento owner/anônimo, quota 15.000/15.000, bloqueio do overflow
  e cleanup sem resíduos.
- **PASS:** `acceptance-20260826b` recalculou segmento dinâmico em 15.000 contatos
  (7.500 → 7.499 após alteração), sem duplicidade e com cleanup sem resíduos.
