---
name: rhub-v2-epic1-stories-created
description: RHub v2.0 Epic 1 stories drafted (1.1–1.5) and v1 orphans archived on 2026-06-24
metadata:
  type: project
---

Epic 1 (Fundação & Catálogo/Cronograma) stories 1.1–1.5 drafted and placed in `docs/stories/`. PRD v2.0 validated GO 9/10 by @po. Architecture v2.0 handed off by @architect (Aria). Schema migrations 0001 (profiles/RLS) and 0002 (catalog: oferta/entrega/canal) created by @data-engineer (Dara) — NOT gated by NFR4.

**Why:** RHub v2.0 is a complete pivot from B2C EdTech to internal strategic management platform for RH Cursos. Stories created from scratch using v2.0 PRD/architecture. v1 orphan files (LinkedIn share, social distribution) archived in `docs/stories/_v1-obsoleto/`.

**How to apply:** When creating future stories (Epic 2+), note that Epic 2 sales schema IS gated by NFR4 (must validate against real in-company/mentoria contracts before migrations). Epic 1 is NOT gated. Next story should be 2.1 after @po validates Epic 1 stories.

Key constraints absorbed:
- No auto-signup (ADR-10) — internal users only via Supabase Studio
- RLS-first + LGPD as AC in Story 1.2 (not retrofit)
- Cronograma = derived query from entrega table (no separate entity)
- Schema: oferta+entrega generalize "Turma" (ADR-3)
- NFR4 gate blocks Epic 2 migrations (sales domain), not Epic 1
