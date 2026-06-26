---
name: rhub-redefinition
description: RHub product was fully redefined from B2C EdTech to an internal strategic-management platform; which PRD/brainstorm files are canonical vs obsolete
metadata:
  type: project
---

RHub was redefined on 2026-06-24 from a B2C/EdTech course product into an **internal strategic-management platform** for the company RH Cursos (consolidates Vendas, Financeiro, Marketing, Fiscal, Admin into one decision cockpit).

**Why:** The v1 "individual student" model was incompatible with the real domain — sales are B2B, ~90% public sector via empenho, buyer (Responsável) ≠ participants. Root pain is "strategic blindness" (data exists but fragmented), not lack of features. The non-copyable differentiator is **profit per course/channel** via direct cost per turma (margem de contribuição).

**Canonical vs obsolete files:**
- Canonical PRD: `docs/prd.md` (v2.0, validated GO 9/10 by @po 2026-06-24)
- Canonical source: `docs/brainstorming-session-results.md` (the redefinition session)
- OBSOLETE — do NOT use: `docs/prd-v1-obsoleto.md` and `docs/brainstorming-session.md` (old session)

MVP = 4 modules: M2 Catálogo/Cronograma (Epic 1, also carries tech foundation), M1 Vendas/Empenho (Epic 2), M3 Despesas/Margem (Epic 3), M4 Painel (Epic 4). Epic 5 = Fase 2 roadmap.

**How to apply:** When working PRD/epic/story tasks on RHub, treat v2.0 as truth. Empenho status machine (Proposta→Empenhado→Curso Realizado→NF Emitida→Liquidado→Pago) and margem de contribuição (no overhead rateio in MVP) are core. See [[orphan-v1-stories]].
