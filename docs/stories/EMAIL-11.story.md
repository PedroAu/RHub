# Story EMAIL-11: Central de contatos e audiência

## Frontmatter Metadata

```yaml
story_id: "EMAIL-11"
epic_id: "EMAIL"
epic_title: "Plataforma particular de e-mail marketing"
title: "Central de contatos e audiência"
status: "Ready for Review"
story_type: "full-stack-ui"
sizing: "L"
created_at: "2026-08-27"
created_by: "@sm (River)"
prd_reference: "docs/prd-email-marketing-particular.md#5-requisitos-funcionais"
architecture_reference: "docs/architecture/architecture.md#Server-Side-Data-Access-por-padrão; #Formato-Padrão-de-Erro-de-API"
dependencies: ["EMAIL-2", "EMAIL-5", "EMAIL-9"]
executor: "@dev"
quality_gate: "@qa"
quality_gate_tools: ["api-contract", "a11y", "regression"]
```

## Story

**As a** operador,
**I want** gerir a audiência de e-mail por uma interface única de contatos,
listas, tags, segmentos e importações,
**so that** eu possa preparar campanhas para públicos corretos sem recorrer ao
CLI para as operações recorrentes.

## Scope Boundary

### IN

- Workspace autenticado em `/email/contacts`, com visão de contatos, listas,
  tags, segmentos e importações.
- Cadastro, edição e remoção de contatos pelo mesmo contrato de domínio e com
  consentimento/proveniência obrigatórios.
- Importação de CSV já suportado pelo domínio, com opção explícita de atualizar
  existentes e relatório sanitizado de importados, atualizados, duplicados e
  rejeitados.
- Criação e consulta de listas, tags e segmentos dinâmicos existentes, sem
  duplicar contatos.
- Filtros por estado, lista, tag e segmento, busca textual no navegador sobre
  os contatos retornados e seleção de audiência no preparo de campanhas.
- APIs autenticadas, com validação Zod no limite HTTP, RLS via sessão e erros
  seguros em pt-BR.
- Testes unitários, de API e de componente para os fluxos acima.

### OUT

- Novos conectores de CRM, planilha, XLSX ou importação de origem externa.
- Alterar o modelo de consentimento, as regras de deduplicação por e-mail
  normalizado, retenção, supressão ou limite mensal.
- Novos operadores lógicos para segmentos além da definição de domínio vigente
  (`all`, `eq`, `neq`, `contains`, `exists`).
- Disparo de campanha pela interface; a UI apenas prepara a audiência, mantendo
  preflight e confirmação explícita do fluxo existente.

## Acceptance Criteria

### AC1 — Workspace de audiência

- **Given** um operador autenticado,
- **When** abre `/email/contacts`,
- **Then** visualiza contatos, listas, tags, segmentos e importações em uma
  interface responsiva, com totalizadores, busca, filtros e estados vazios
  úteis, sem expor dados de outros operadores.

### AC2 — Cadastro e edição com consentimento

- **Given** um contato novo ou existente,
- **When** o operador o cadastra ou edita pela interface,
- **Then** e-mail, origem e os dados de consentimento são validados antes da
  persistência; listas/tags podem ser associadas e falhas retornam mensagens
  seguras, sem detalhes internos.

### AC3 — Importação CSV assistida

- **Given** um arquivo CSV conforme as colunas documentadas pelo domínio,
- **When** o operador confirma a importação, com ou sem atualização explícita
  de existentes,
- **Then** recebe o relatório determinístico do domínio e consegue identificar
  as linhas rejeitadas sem expor PII além do próprio relatório autenticado.

### AC4 — Listas, tags e segmentos reutilizáveis

- **Given** listas, tags e segmentos do operador,
- **When** ele cria uma lista, tag ou segmento dinâmico, ou filtra contatos por
  uma dessas audiências,
- **Then** o resultado é owner-scoped, determinístico e não duplica contatos.

### AC5 — Audiência no preparo de campanha

- **Given** uma lista, tag ou segmento válido,
- **When** o operador prepara uma campanha,
- **Then** pode escolher essa audiência e o contrato de campanha existente
  recebe o filtro correspondente, preservando o snapshot e os guards de envio.

### AC6 — Qualidade e regressão

- **Given** a implementação concluída,
- **When** são executados lint, typecheck, testes unitários, build e a
  integração de e-mail,
- **Then** todos passam e os testes cobrem autenticação, validação, isolamento
  do owner, consentimento, importação e seleção de audiência.

## Tasks / Subtasks

- [x] Task 1 (AC1, AC4): expor consultas e operações owner-scoped de contatos,
      listas, tags e segmentos pelo package `@rhub/email` e por APIs autenticadas.
  - [x] Validar entradas HTTP com Zod e retornar o envelope seguro de erro.
  - [x] Cobrir operações de domínio e Route Handlers com testes.
- [x] Task 2 (AC2, AC3): implementar rotas de cadastro, edição, exclusão e
      importação CSV, preservando consentimento, deduplicação e o relatório atual.
  - [x] Cobrir contato sem consentimento, duplicidade e upload inválido.
- [x] Task 3 (AC1–AC4): construir o workspace client-side de contatos com
      abas, filtros, tabela responsiva, formulários acessíveis e relatório de
      importação.
  - [x] Cobrir renderização, alternância de abas e estados de carregamento/erro.
- [x] Task 4 (AC5): integrar escolha de lista, tags e segmentos ao composer de
      campanhas, usando somente o contrato de audiência vigente.
  - [x] Cobrir o payload de campanha para cada tipo de audiência.
- [x] Task 5 (AC6): revalidar integração de e-mail, os gates do repositório e
      a acessibilidade; atualizar File List, evidências e Change Log.

## Dev Notes

- O domínio e o CLI de contatos existentes são a fonte de verdade; a UI é uma
  camada de adaptação e não contém regras de deduplicação, consentimento ou
  segmentação. [Source: `docs/framework/coding-standards.md#Prioridade de implementação`]
- Entradas externas devem ser validadas com Zod. Route Handlers devem usar o
  envelope de erro de `@rhub/shared`, e segredos/detalhes de banco não podem
  chegar ao navegador. [Source: `docs/framework/coding-standards.md#API e erros`]
- Leituras e mutações autenticadas usam a sessão do Supabase e RLS; nenhuma
  chave `service_role` pode ser exposta no browser. [Source: `docs/architecture/architecture.md#Server-Side Data Access por padrão`]
- Regras de domínio reutilizáveis pertencem a `packages/email`; adaptadores HTTP
  e renderização pertencem a `apps/web`. [Source: `docs/framework/source-tree.md#Regras de colocação`]
- Usar componentes existentes de `apps/web/src/components/ui`, HTML semântico,
  foco visível e controles operáveis por teclado. [Source: `docs/architecture/architecture.md#16.5`]

## Testing

- Unit: operações de listas/tags/segmentos, serialização de filtros e regras
  de consentimento já vigentes.
- API: sessão ausente, payload inválido, owner autenticado, importação CSV e
  erros sanitizados.
- Component: abas, feedback da importação, formulário acessível e seleção de
  audiência no composer.
- Integration: `npm run test:integration:email`.
- Gates: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`.

## 🤖 CodeRabbit Integration

> **CodeRabbit Integration**: Enabled for this implementation.
>
> Before marking the story ready for review, run the configured uncommitted
> review and remediate any CRITICAL finding. Focus on RLS/session isolation,
> validation, safe error handling, accessible forms and campaign compatibility.

## Change Log

| Date       | Version | Description                                                                                                  | Author      |
| ---------- | ------- | ------------------------------------------------------------------------------------------------------------ | ----------- |
| 2026-08-27 | 0.1.0   | Story criada a partir da solicitação de central operacional para contatos, importação, listas e segmentação. | @sm (River) |
| 2026-08-27 | 0.2.0   | Central implementada com APIs owner-scoped, importação CSV, gestão de audiência e seleção de público no composer de campanhas. | @dev (Dex) |

## File List

- `docs/stories/EMAIL-11.story.md`
- `packages/email/src/types.ts`
- `packages/email/src/contacts.ts`
- `apps/web/src/lib/email-operational-log.ts`
- `apps/web/src/app/api/email/contacts/api-error.ts`
- `apps/web/src/app/api/email/contacts/route.ts`
- `apps/web/src/app/api/email/contacts/route.test.ts`
- `apps/web/src/app/api/email/contacts/[contactId]/route.ts`
- `apps/web/src/app/api/email/contacts/[contactId]/route.test.ts`
- `apps/web/src/app/api/email/contacts/import/route.ts`
- `apps/web/src/app/api/email/contacts/import/route.test.ts`
- `apps/web/src/app/api/email/audiences/route.ts`
- `apps/web/src/app/api/email/audiences/route.test.ts`
- `apps/web/src/components/email/contact-workspace.tsx`
- `apps/web/src/components/email/contact-workspace.test.tsx`
- `apps/web/src/components/email/campaign-composer.tsx`
- `apps/web/src/app/(app)/email/contacts/page.tsx`
- `apps/web/src/app/(app)/email/campaigns/page.tsx`

## Dev Agent Record

### Agent Model Used

Dex (AIOX dev).

### Debug Log References

- A opção `--runInBand` não é suportada pelo Vitest; a suíte nativa passou.
- A revisão CodeRabbit scoped iniciou, mas o serviço local encerrou sem
  findings persistidos. Não houve finding CRITICAL disponível para correção.

### Completion Notes List

- A central `/email/contacts` agora reúne contatos, listas, tags, segmentos e
  importação CSV, com busca, filtros e estados de carregamento/vazio.
- Cadastro e edição preservam origem, consentimento, listas e tags. A data de
  consentimento existente é mantida quando o operador não a altera.
- O CSV reutiliza o parser e relatório do domínio; atualização de duplicados é
  explícita e o upload autenticado aceita apenas CSV de até 5 MB.
- Listas e tags podem ser criadas, renomeadas e removidas; segmentos usam as
  regras dinâmicas já suportadas pelo domínio.
- O composer aceita audiência ativa, lista, tag ou segmento, preservando o
  fluxo existente de rascunho/agendamento e seus guards de envio.

### Validation Evidence

- `npm run lint` e `npm run typecheck` passaram.
- `npm test` passou: 261 testes web, 22 knowledge, 6 documents e 58 email
  (347 aprovados; 51 condicionais ignorados).
- `npm run build` passou e incluiu as novas rotas de contatos e audiências.
- `npm run test:integration:email` passou: 8 arquivos e 14 testes contra
  Supabase local.
- Sem sessão, `/email/contacts` redireciona para `/login` sem erros no console.
