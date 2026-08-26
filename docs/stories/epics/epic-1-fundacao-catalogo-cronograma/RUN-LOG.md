# Epic 1 — Fundação & Catálogo/Cronograma (M2) | RUN-LOG

**Epic Context:** Foundation infrastructure for RHub strategic management platform.  
**Status:** Story 1.1 fechada com preview/deploy Vercel `READY` e `/health` remoto HTTP 200 (`db: connected`); CI versionada e gates locais verdes. O CRUD de Turma/Entrega da Story 1.4 foi completado com exclusão fail-closed para registros vinculados.
**Created:** 2026-06-26 (consolidation from 4 handoff YAMLs)

---

> **Leitura histórica (2026-08-21):** as seções cronológicas abaixo preservam decisões e blockers anteriores. O fechamento da Story 1.1 AC4 foi registrado em 2026-08-25 com URL de preview e resposta real de `/health`.

## Pre-Push Audit: 2026-06-27

> **Historical note:** esta auditoria registrou um bloqueio real em 2026-06-27, mas o estado abaixo foi **superado** pelas revalidacoes posteriores documentadas nas stories `1.3`, `1.4` e `1.5`. O Epic 1 nao deve mais ser tratado como bloqueado com base apenas nesta secao.

**Audited By:** Gage (@devops)  
**Decision:** `BLOCKED`

### Summary

Durante o `*pre-push` do Epic 1, foi identificada divergencia documental entre o estado narrado nas stories e o comportamento comprovado no codigo atual:

- **Story 1.3**: status `Done` e QA `PASS`, mas a busca por nome descrita na listagem nao esta implementada e nao ha evidencia de testes especificos da story.
- **Story 1.4**: status `Done` e QA `PASS`, mas os filtros por oferta/periodo e o fluxo de edicao nao estao comprovados no app atual.
- **Story 1.5**: status `Done` e QA `PASS`, mas os itens do cronograma nao linkam para `/catalogo/turmas/{id}` e nao ha evidencia de testes especificos da story.

### Outcome At The Time

Epic 1 nao deve ser tratado como pronto para push/fechamento narrativo ate:

1. @dev corrigir os gaps implementacionais ou
2. @qa revalidar formalmente as stories com base no comportamento atual e ajustar os artefatos

### Responsaveis Para Encerrar a Epic (at the time)

| Etapa | Responsavel | Entrega esperada |
|-------|-------------|------------------|
| Corrigir gaps de implementacao em 1.3, 1.4 e 1.5 | **@dev (Dex)** | Codigo alinhado aos ACs reais ou reducao formal do escopo narrado para refletir o comportamento atual |
| Revalidar stories e gates apos ajustes | **@qa (Quinn)** | Novo parecer de QA confirmando que as stories 1.3, 1.4 e 1.5 podem permanecer como `Done` |
| Executar novo `*pre-push` e empurrar para remote | **@devops (Gage)** | Quality gates verdes, worktree limpo e push autorizado |

**Responsavel primario pelo termino da Epic 1 neste estado:** **@dev (Dex)**  
Motivo: o bloqueio atual nasce de divergencia entre implementacao e artefatos de story; a primeira acao necessaria e tecnica, nao operacional.

### Resolution

As revalidacoes posteriores encerraram os concerns originalmente levantados:

- **Story 1.3**: revalidada por QA em `2026-06-28`; concern de AC4 fechado; verdict final `PASS`.
- **Story 1.4**: revalidada por QA em `2026-06-27`; filtros anual/oferta confirmados; verdict final `PASS`.
- **Story 1.5**: revalidada por QA em `2026-06-27`; filtros saneados e link de navegacao confirmados; verdict final `PASS`.

Com isso, este bloqueio deve ser lido como **registro historico**, nao como estado operacional atual do Epic 1.

---

## Wave 1: Story 1.1 — Fundação do Projeto e Canary

**Period:** 2026-06-23 to 2026-06-26  
**Goal:** Initialize Next.js + Supabase SSR foundation, health check endpoint, npm workspaces  
**Status:** ✅ DONE (QA PASS, Code PUSHED)

### Phases Completed

#### Phase 1: Story Validation (@po Pax)
- **Verdict:** GO (9.6/10)
- **Decision:** No starter template — use create-next-app + @supabase/ssr directly
- **Key validations:** Story ready for dev, all dependencies satisfied, migrations pre-exist
- **Transitioned:** Draft → Ready

#### Phase 2: Story Implementation (@dev Dex)
- **Mode:** YOLO (autonomous)
- **Tasks:** 7/7 completed
- **Acceptance Criteria:** 4/4 satisfied
- **Key decisions documented:**
  - npm workspaces for monorepo (lightweight)
  - Health check at /health endpoint returning JSON {status, db, ts}
  - Service role NEVER exposed to browser
  - RLS-first: migrations 0001/0002 with policies pre-exist
  - Supabase local via Docker (supabase start)
- **Files created:** 30 (package.json, Next.js app structure, Supabase integration)
- **Files modified:** 4 (package.json root, .env.example, .gitignore, story.md)
- **Code quality:**
  - ESLint: configured (next/core-web-vitals)
  - TypeScript: passing (tsc --noEmit: OK)
  - Unit tests: health route test implemented
  - Integration tests: skipped (requires supabase local)
  - CodeRabbit: pending (ran in QA phase)
- **Blockers noted:** Supabase local pending, CI/CD pending @devops

> **Correção de leitura:** essas duas linhas são o snapshot da fase inicial.
> Hoje o workflow CI está versionado, os gates locais passam e o preview Vercel
> com `/health` remoto HTTP 200 foi comprovado em 2026-08-25.

#### Phase 3a: QA Review — Initial (@qa Quinn)
- **Gate Decision:** FAIL (blocking)
- **Blocker:** Critical compilation error — `apps/web/package.json` missing from commit
- **Impact:** Workspace broken, npm scripts unreachable, CI/CD impossible
- **Affected ACs:** AC1, AC3, AC4
- **Resolution:** @dev created apps/web/package.json with full Next.js setup

#### Phase 3b: QA Review — Re-check (@qa Quinn)
- **Gate Decision:** PASS ✅
- **Quality Score:** 88/100
- **Acceptance Criteria Verdict:**
  - AC1: ✅ Next.js + Supabase initialized, npm workspaces, env vars documented
  - AC2: ✅ Health route functional, returns correct JSON, connection checked
  - AC3: ✅ Folder structure matches architecture.md, ESLint/Prettier configured
  - AC4: ✅ Code committed, vercel.json ready, CI scripts passing
- **Deliverables:**
  - Next.js 15 + React 19 + TypeScript at apps/web/
  - npm workspaces: 6 internal packages (@rhub/shared|auth|catalogo|vendas|financeiro|painel)
  - Health endpoint operational, Supabase SSR working
  - Build system validated (lint ✅, typecheck ✅, build ✅)
- **Verification:**
  - npm install: ✅ SUCCESS
  - npm lint: ✅ PASS (no errors)
  - npm typecheck: ✅ PASS (no errors)
  - npm build: ✅ SUCCESS (101 kB First Load JS)
- **Risk assessment:** Security ✅, Performance ✅, Reliability ✅, Compatibility ✅

#### Phase 4: DevOps Push (@devops Gage)
- **Action:** *push story to main
- **Status:** COMPLETE ✅
- **Commit:** 4d53cdc (chore: record story 1.1 QA gate PASS and workflow handoffs)
- **DevOps Tasks Remaining:**
  - Connect RHub to Vercel (vercel.json ready)
  - Configure environment variables in Vercel
  - Trigger first Vercel deployment
  - Setup GitHub Actions CI (optional, not blocking)

### Decisions Made

| Decision | Rationale | Impact |
|----------|-----------|--------|
| No starter template (T3/Turborepo) | Lighter weight, better control for greenfield | Faster setup, clearer structure |
| npm workspaces instead of yarn/pnpm | Lightweight, sufficient for solo dev | Easier dependency management |
| @supabase/ssr directly | Official lib, follows best practices | Better SSR auth patterns |
| Service role isolated from browser | Security-first approach | Zero exposure risk |
| Health check at /health | Simple baseline validation | Deployment monitoring ready |
| Migrations 0001/0002 pre-applied | NFR4 validation gated later | Unblocks dev, schema safe |

### Blockers Resolved

| Blocker | Root Cause | Resolution | Session |
|---------|-----------|-----------|---------|
| Missing apps/web/package.json | Workspace setup incomplete | @dev created with full config | QA Phase 1 → 2 |

### Carry-Forward histórico para Story 1.2 (registro de 2026-06-26; encerrado)

> Os itens abaixo preservam o handoff original. As pendências de migrations,
> CI e autenticação foram encerradas nas stories seguintes; somente a
> evidência de deploy/`/health` remoto continua aberta na Story 1.1.

- **Migrations 0003–0006 (pendência histórica):** foram aplicadas após a
  validação do schema e permanecem no checkout em `supabase/migrations/`.
- **GitHub Actions CI (pendência histórica):** o workflow versionado cobre
  lint, typecheck, testes, build e os checks de integração previstos.
- **Vercel deployment:** Awaiting @devops (vercel.json ready, env vars template provided).
- **Story 1.2 builds on top (estado histórico):** o middleware placeholder foi
  substituído pelos padrões de Supabase Auth e guards server-side da Story 1.2.

### Metrics

| Metric | Value |
|--------|-------|
| Duration | 3 days (2026-06-23 to 2026-06-26) |
| Total sessions | 4 agent handoffs |
| Acceptance criteria met | 4/4 (100%) |
| Code quality (lint/type) | 100% passing |
| Build success rate | 100% |
| QA iterations | 2 (FAIL → PASS) |
| Files created | 30 |
| npm script count | 6 (dev, build, lint, typecheck, test, format) |

### Lessons Learned

1. **Workspace initialization critical:** Missing package.json in workspace root caused entire build to fail. Validate workspace structure early.
2. **QA iteration value:** Initial FAIL caught compilation blocker; re-review confirmed all ACs satisfied. Two-phase QA model effective.
3. **Architecture alignment:** Story implementation matched architecture.md specs exactly — strong design foundation.
4. **Supabase SSR best practices:** Service role isolation and RLS-first approach reduced security review burden.

### Next Action

**Story 1.2 ready for @po validation** → Draft → Ready → @dev implementation (Authentication).

---

## Wave 2: Stories 1.2–1.5 — Autenticação, Catálogo, Turmas, Cronograma

**Period:** 2026-06-26 to 2026-06-30
**Goal:** Validate and implement Stories 1.2 (Auth), 1.3 (Catálogo de Cursos/Ofertas), 1.4 (Turmas/Entregas) and 1.5 (Cronograma Anual); resolve QA concerns found in 1.3–1.5 through a remediation cycle; close Story 1.3 with a final PASS gate.
**Status:** ✅ DONE (1.2 PASS gate with documented CONCERNS follow-ups; 1.3/1.4/1.5 revalidated PASS after remediation)

### Phases Completed

#### Phase 1: Story Close-out 1.1 → Draft trigger for 1.2 (@devops Gage → @sm River)
- **Action:** Story 1.1 pushed to `origin/main` (commit `4d53cdc`), QA gate PASS confirmed.
- **Recommendation:** Draft Story 1.2 (Test Suite/Auth) next; consider handoff consolidation once the 5+ threshold is reached (this Wave 2 entry fulfills that recommendation).

#### Phase 2: Story Validation 1.2–1.5 (@po Pax → @dev Dex)
- **Verdicts:** All GO (YOLO/autonomous validation mode). 1.2: 8/10. 1.3: 9/10. 1.4: 9/10. 1.5: 8/10.
- **Sequencing decision:** 1.2 (auth/RLS foundation) executed first as blocking prerequisite; 1.3–1.5 implemented after, since they depend on auth middleware/guards.
- **Transitions:** All 4 stories Draft → Ready, version 0.1 → 0.2, `executor`/`quality_gate`/`quality_gate_tools` fields added for AIOX Step 1.1 compliance.

#### Phase 3: QA Concerns Round — Stories 1.3–1.5 (@qa Quinn → @dev Dex)
- **Gate decision (interim):** CONCERNS — client-side-only filtering in Catálogo (1.3 AC3), annual filter rejecting year-without-month in Turmas (1.4), unsafe searchParams handling in Cronograma (1.5).
- **Remediation applied:**
  - 1.3: search/type filters moved to server-side query (`listarOfertas({ busca, tipo, incluirInativas })`), URL-synced with debounce.
  - 1.4: annual filter corrected to accept year without month.
  - 1.5: invalid `searchParams` sanitized before querying, safe fallback added.
  - Added automated coverage: `apps/web/src/app/(app)/catalogo/catalogo-query.test.tsx` (6 tests passed), plus `lint`/`typecheck` green.

#### Phase 4: Broader Documental Remediation — Stories 1.3–1.5 (@dev Dex → @qa Quinn)
- Additional gaps closed beyond the concerns round: inactive-offer visibility toggle, offer edit route (`/catalogo/ofertas/[id]`), turma edit route (`/catalogo/turmas/[id]`), cronograma card navigation to turma edit.
- Coverage added: `lista-ofertas.test.ts`, `formulario-entrega.test.ts`, `lista-cronograma.test.tsx`.
- `typecheck`/`test`(3)/`lint` all green.

#### Phase 5: AC4 Regression Fix — Story 1.3 (@dev Dex → @qa Quinn)
- **Blocker found:** an inactivated Oferta stayed visible in the default listing until refresh/re-navigation (AC4 regression).
- **Fix:** logic extracted to `aplicarInativacaoNaLista()`; list now updates functionally on inactivation — removed immediately when "Mostrar inativas" is off, preserved (marked `ativo=false`) when on.
- **Validation:** lint ✅, typecheck ✅, test ✅ (7 tests).

#### Phase 6: Final QA Gate — Story 1.3 (@qa Quinn → @devops Gage)
- **Gate Decision:** PASS, quality score 96 (`docs/qa/gates/1.3-cadastro-cursos.yml`).
- **Story 1.3 status:** `Done`, no open gaps across AC1–AC4.
- Stories 1.4/1.5 also revalidated PASS in this same window (quality score 95 each — see `docs/qa/gates/1.4-cadastro-turmas.yml`, `docs/qa/gates/1.5-cronograma-anual.yml`).
- **Note carried by @qa:** worktree contained uncommitted QA changes plus a dynamic `.aiox/project-status.yaml` diff at handoff time — left to @devops to decide what enters the push commit.

### Decisions Made

| Decision | Rationale | Impact |
|----------|-----------|--------|
| 1.2 executed before 1.3–1.5 | Auth middleware/guards are a hard dependency for the other three stories | Correct sequencing avoided rework |
| Server-side filtering over client-side | QA concern: client-only filters don't scale and don't reflect real query behavior | Catálogo listing now query-driven, testable |
| Extract list-mutation logic to a pure helper (`aplicarInativacaoNaLista`) | Regression was caused by inline state mutation logic; extraction made it independently testable | Closed the AC4 gap with a targeted, reviewed fix |

### Blockers Resolved

| Blocker | Root Cause | Resolution | Session |
|---------|-----------|-----------|---------|
| Catálogo/Turmas/Cronograma QA CONCERNS (1.3 AC3, 1.4 AC3, 1.5 filters) | Client-side-only filtering; unsafe searchParams handling | Server-side query filters, URL sync, input sanitization | 2026-06-27 |
| Story 1.3 AC4 regression (inactivated offer stayed visible) | Inline list-state mutation instead of dedicated pure function | Extracted `aplicarInativacaoNaLista()`, functional state update | 2026-06-28 |

### Carry-Forward

- **Carry-forward histórico:** o gate 1.2 (`docs/qa/gates/1.2-autenticacao-usuario-interno.yml`) aparecia como **CONCERNS** (score 85) nesta wave; o addendum PASS 10/10 de 2026-08-10 encerrou esses pontos. A linha permanece apenas para preservar a cronologia.
- CodeRabbit CLI authentication failures recurred across this whole wave (`authentication_failed`) — every gate in this window was closed via manual inspection + local checks (lint/typecheck/test/build) instead of automated CodeRabbit review. This is an environment issue to resolve, not a story-level concern.

### Original handoffs (consolidated this wave)

- `handoff-2026-06-26-devops-to-sm-story-1.2.yaml` (Story 1.1 close-out → 1.2 draft trigger)
- `handoff-2026-06-26-po-to-dev-stories-1.2-1.5.yaml` (PO validation, all GO)
- `handoff-2026-06-27-dev-to-qa-stories-1.3-1.5-remediation.yaml` (concerns-round remediation)
- `handoff-2026-06-27-dev-to-qa-stories-1.3-1.5-remediated.yaml` (broader documental remediation)
- `handoff-2026-06-28-dev-to-qa-story-1.3-ac4-remediation.yaml` (AC4 regression fix)
- `handoff-2026-06-28-qa-to-devops-story-1.3.yaml` (final PASS gate, handoff to devops)

Archived: `.aiox/handoffs/_archive/epic-1-stories-1.2-1.5/` (all 6 files above)

---

## Archive Notes

**Original handoff YAMLs (consolidated 2026-06-26):**
- `handoff-2026-06-26-po-to-dev-story-1.1.yaml` (PO validation phase)
- `handoff-2026-06-26-dev-to-qa-story-1.1.yaml` (Dev completion phase)
- `handoff-2026-06-26-qa-to-dev-story-1.1.yaml` (QA Phase 1 blocker + fix instructions)
- `handoff-2026-06-26-qa-to-devops-story-1.1.yaml` (QA Phase 2 PASS + DevOps tasks)

**Rationale for consolidation:** 4 handoffs for single story completed cycle. Consolidation improves readability while preserving full history in RUN-LOG. Archival of YAML originals reduces .aiox/handoffs/ clutter per handoff-consolidation.md rule.

---

**Consolidated by:** River (SM) — 2026-06-26 (Wave 1), 2026-07-03 (Wave 2, Closure C2)
**Verification:** All handoff artifacts merged and abstracted into narrative form
