---
name: project-rhub-schema
description: RHub v2.0 DB schema layout, the NFR4 freeze on the sales domain, and the state-machine design decision
metadata:
  type: project
---

RHub v2.0 = RH Cursos internal strategic-management platform (Next.js + Supabase). Schema authored in `supabase/migrations/` as `0000`–`0006` + `seed.sql`.

**Why:** Delegated by @architect (Aria) per `docs/architecture/architecture.md` §12.1 (the exact 13-item data-engineer scope). Canonical model is in §4 (ER) + §4.4 (state machine) + §5 (RLS/LGPD).

**How to apply:**
- **NFR4 GATE** is load-bearing: migrations `0003_sales_core`, `0004_finance_costs`, `0005_finance_views_rpcs` are validated only against SYNTHETIC fichas — must be revalidated against 1-2 REAL fichas (in company, mentoria, venda pública) before applying to a production Supabase (Epic 2). Foundation `0001_foundation_profiles` and catalog `0002_catalog_oferta_entrega_canal` are NOT gated (Epic 1 may proceed).
- State machine (empenho cycle): implemented as data-driven `transicao_permitida` table + `enforce_status_transition()` trigger (NOT hardcoded CHECK), so the founder can adjust the allowed graph without a deploy. `transicao_status` is append-only audit. See [[feedback-local-pg-validation]] for how this was verified.
- All financial indicators are VIEW/RPC (NFR2/ADR-6) — zero persisted derived numbers. Margem = receita paga − custos diretos, SEM overhead rateio (NFR5/ADR-7). Overhead rateio (FR16) deliberately excluded — backlog.
- RLS: single `gestor_interno` papel in MVP; enum `papel_usuario` is the extension point. `profiles.papel` immutable by self (anti-escalation). Helper fns `current_papel()`/`is_gestor_interno()` read from profiles, not JWT.
- IGNORE `docs/prd-v1-obsoleto.md` and `docs/architecture/architecture-v1-obsoleto.md` — v1 was a discarded B2C/EdTech vision.
