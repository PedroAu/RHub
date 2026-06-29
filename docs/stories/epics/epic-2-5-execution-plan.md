# Epic 2-5 Execution Plan

> Objetivo: desenvolver todas as epics do PRD com o menor custo de coordenação possível, usando 10 subagentes com escopos disjuntos.

## Current Baseline

- `npm run lint` green
- `npm run typecheck` green
- `npm test` green
- `npm run build` green
- Epic 1 stories are Done
- Epic 2 stories `2.1` to `2.6` are implemented and documented
- Epic 3 stories `3.1` to `3.3` are implemented; `3.4` remains optional backlog
- Epic 4 stories `4.1` to `4.4` are implemented in `/painel`
- Epic 5 stories `5.1` to `5.6` remain roadmap items and are now visible in `/painel/roadmap`

## Subagent Map

| # | Agent | Scope | Write Set | Exit Criteria |
|---|-------|-------|-----------|---------------|
| 1 | `@sm` | Story inventory and status hygiene | `docs/stories/*.story.md`, `docs/stories/epics/*/RUN-LOG.md` | All missing Epic 2-5 stories identified and documented; status/file lists aligned |
| 2 | `@architect` | Service/contracts review | architecture docs, package boundaries | Remaining technical decisions for Epics 2-5 are explicit and minimal |
| 3 | `@data-engineer` | Schema/RLS/migrations | `supabase/*`, DB-related tests | Sales, expenses, and dashboard data model is frozen for implementation |
| 4 | `@dev` | Epic 2 core sales flow | `packages/vendas/`, `apps/web/src/app/(app)/vendas/` | Stories 2.2-2.6 implemented and tests green |
| 5 | `@dev` | Epic 3 finance/margins | finance package, expense pages, integration tests | Stories 3.1-3.4 implemented and tests green |
| 6 | `@dev` | Epic 4 dashboard | dashboard routes/components/tests | Stories 4.1-4.4 implemented and tests green |
| 7 | `@dev` | Shared utilities/types cleanup | `packages/shared/`, test helpers | No duplicate domain logic remains between packages |
| 8 | `@qa` | Test matrix and regression gate | tests, QA docs, story QA sections | Coverage is explicit per story and blockers are surfaced early |
| 9 | `@ux-design-expert` | Only unblocker UX | UI specs and screen flows | UX decisions that block implementation are resolved |
| 10 | `@devops` | Deploy readiness and release hygiene | config, scripts, status docs | Final build/deploy path is verified and documented |

## Execution Order

1. `@sm` and `@architect` establish the minimal remaining scope.
2. `@data-engineer` freezes the schema and RLS assumptions.
3. `@dev` workers execute Epics 2, 3, 4, and shared cleanup in parallel on disjoint files.
4. `@qa` validates completed slices as they land.
5. `@devops` closes the deployment path only after the quality gates remain green.

## Story Matrix

### Epic 2

- `2.1` Cadastro de Clientes - Done
- `2.2` Registro de Venda/Inscrição com participantes - Ready
- `2.3` Pagamento da venda - Ready
- `2.4` Máquina de status do ciclo do empenho - Ready
- `2.5` Registro de Nota Fiscal - Ready
- `2.6` Anexar documentos à venda - Ready

### Epic 3

- `3.1` Lançamento e categorização de Despesas - Ready
- `3.2` Vínculo de custo direto à Turma - Ready
- `3.3` Cálculo de margem de contribuição por turma - Ready
- `3.4` Rateio opcional de overhead por receita - Backlog opcional

### Epic 4

- `4.1` Receita consolidada - Ready
- `4.2` Lucro por curso - Ready
- `4.3` Lucro por canal - Ready
- `4.4` Previsão de faturamento - Ready

### Epic 5

- `5.1` ROI por canal - Roadmap Fase 2
- `5.2` Capacidade/Contratação - Roadmap Fase 2
- `5.3` Geração automática de documentos - Roadmap Fase 2
- `5.4` Logística/Entrega - Roadmap Fase 2
- `5.5` Emissão de NFS-e - Moonshot / viabilidade pendente
- `5.6` Produtos novos: Materiais e Assinaturas - Backlog indefinido

## Token-Saving Rules

- Keep one subagent per write set.
- Never duplicate exploration already done by another subagent.
- Prefer file-level answers over narrative summaries.
- Validate only the story slice that changed.
- Update status docs once per wave, not after every micro-edit.

## Immediate Next Step

Evaluate whether Story `3.4` should remain deferred or be pulled into scope; if not, the next material work starts only when Epic 5 items leave roadmap status.

## Wave 1 Result

1. Epic 2 contracts and UI flows were implemented.
2. Epic 3 core finance/margin flow was implemented without the optional overhead allocation.
3. Epic 4 strategic dashboard was implemented at `/painel`.
4. Epic 5 was surfaced as navigable roadmap at `/painel/roadmap`, without inventing future business logic.
