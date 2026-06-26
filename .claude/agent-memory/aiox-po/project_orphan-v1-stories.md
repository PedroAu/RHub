---
name: orphan-v1-stories
description: Stale v1 EdTech stories left in docs/stories that collide with the new PRD v2.0 Epic 5 numbering and must be cleaned before @sm drafts
metadata:
  type: project
---

`docs/stories/` contains leftover artifacts from the obsolete v1 EdTech vision that conflict with PRD v2.0:
- `epic-5-social-sharing-distribution.md` (references old FR14/FR15)
- `5.1.linkedin-share-service.md`

**Why it matters:** PRD v2.0 reuses Epic 5 for the Fase 2 roadmap (M5/M6 + Documentos + Logística + NFS-e). The orphan `5.x` files create a real ID collision and reference requirements that no longer exist. They belong to the discarded B2C vision.

**How to apply:** Before @sm drafts Epic 1 stories for RHub, these orphan files must be archived/removed. Flagged in the PO Validation Report in `docs/prd.md` as a recommended adjustment for @sm. PO scope is validate, not clean runtime, so they were left in place — @sm owns the cleanup. See [[rhub-redefinition]].
