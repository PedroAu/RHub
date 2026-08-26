# Epic 5 Refinement & Validation Summary — 2026-07-06

> **Registro histórico:** este relatório valida a forma inicial dos marcadores
> de roadmap do Epic 5. O estado atual é misto (5.2 e 5.3.1 `Done`; 5.1, 5.3,
> 5.4, 5.5 e 5.6 `Roadmap`), conforme PRD, arquitetura e stories atuais.

**Executor:** @po (Pax) | **Mode:** YOLO Batch | **Final Session:** Re-validation after @sm + @pm refinement

> A tabela abaixo preserva os vereditos e rótulos da validação de 2026-07-06.
> Ela não substitui o status atual das stories: 5.2 e 5.3.1 foram concluídas;
> 5.1, 5.3, 5.4, 5.5 e 5.6 permanecem marcadores `Roadmap`.

---

## Executive Summary

**Epic 5 (5.1–5.6): Phase 2 Roadmap Markers — ALL APPROVED ✅**

| Story | Original     | After @sm Refine | After @pm Approve | Final Verdict | Status  |
| ----- | ------------ | ---------------- | ----------------- | ------------- | ------- |
| 5.1   | NO-GO (4/10) | READY for re-val | ✅ Ratified       | **GO (8/10)** | Ready\* |
| 5.2   | NO-GO (4/10) | READY for re-val | ✅ Ratified       | **GO (8/10)** | Ready\* |
| 5.3   | NO-GO (4/10) | READY for re-val | ✅ Ratified       | **GO (8/10)** | Ready\* |
| 5.4   | NO-GO (4/10) | READY for re-val | ✅ Ratified       | **GO (8/10)** | Ready\* |
| 5.5   | NO-GO (4/10) | READY for re-val | ✅ Ratified       | **GO (8/10)** | Ready\* |
| 5.6   | NO-GO (4/10) | READY for re-val | ✅ Ratified       | **GO (8/10)** | Ready\* |

**\*Ready = Complete as Phase 2 roadmap documentation; NOT ready for MVP implementation (per design)**

---

## Refinement Pattern Applied

### Before (NO-GO Criteria Failure)

- ❌ TBD sizing
- ❌ Meta/non-testable ACs ("remains Phase 2", "Fase 2 condicionada")
- ❌ Vague tasks ("Validar", "Definir" — no concrete deliverables)
- ❌ No explicit MVP/Phase 2 boundary

### After (@sm Refinement)

- ✅ Added `story_type: "phase2-placeholder"` field
- ✅ Added `mvp_boundary` field (explicit OUT OF MVP marker)
- ✅ New **"Scope Boundary" section** with IN/OUT/Preconditions
- ✅ Sizing: TBD → M, L, etc. (preliminary for Phase 2)
- ✅ ACs rewritten as testable code criteria OR converted to decision documents
- ✅ Tasks rewritten with **concrete deliverables:**
  - Task 1: `docs/research/...` OR `docs/decisions/...` (actual files)
  - Task 2: Approval/alignment task
  - Task 3: Tests when implementation exists

### After (@pm Ratification)

- ✅ Added entry acknowledging the refactor
- ✅ Clarified: **real MVP deliverable is the upstream decision/research**, not the feature itself
  - 5.1 deliverable = data readiness report
  - 5.2 deliverable = capacity metric decision document
  - 5.3 deliverable = template specification
  - 5.4/5.5/5.6 similar (research/spec documents, not code)
- ✅ This resolves **Article IV (No Invention)** concern — decisions are now traceable to PRD

---

## Story-by-Story Validation Results

### Story 5.1: ROI por canal ✅ GO (8/10)

**Key Deliverable:** Data readiness report (`docs/research/5.1-roi-canal-data-readiness.md`)

| Aspect | Details                                                                      |
| ------ | ---------------------------------------------------------------------------- |
| Scope  | OUT OF MVP; precondition: MVP in production 1+ cycle, channel data validated |
| AC     | Testable: Decision document (data readiness) approved                        |
| Sizing | M (preliminary for Phase 2 implementation)                                   |
| DoD    | 3 tasks: readiness report, metric spec, tests                                |
| Value  | Unblocks Phase 2 ROI analysis once MVP matures                               |

---

### Story 5.2: Capacidade/Contratação ✅ GO (8/10)

**Key Deliverable:** Capacity metric decision document (`docs/decisions/5.2-metrica-carga-area.md`)

| Aspect | Details                                                          |
| ------ | ---------------------------------------------------------------- |
| Scope  | OUT OF MVP; precondition: business decision on area load metric  |
| AC     | Testable: Decision document approved by @po/@pm/founder          |
| Sizing | L (preliminary; blocked by metric decision)                      |
| DoD    | 3 tasks: decision document, alignment, tests                     |
| Value  | Resolves Article IV (No Invention) — prevents premature modeling |

**Note:** Explicitly cites **Article IV — No Invention**. No capacity modeling happens until metric is decided.

---

### Stories 5.3–5.6 ✅ GO (8/10 each)

| Story         | Deliverable                    | Precondition                           | Sizing     |
| ------------- | ------------------------------ | -------------------------------------- | ---------- |
| 5.3 Docs      | Template specification         | 2.6 (attachments) in production        | M          |
| 5.4 Logística | Logistics decision document    | Business decision on fulfillment model | L          |
| 5.5 NFS-e     | Tax integration scope document | Regulatory clarity on NFS-e            | XL (spike) |
| 5.6 Products  | Product taxonomy decision      | Business decision on catalog model     | L          |

All follow same pattern:

- Explicit MVP boundary (OUT)
- Concrete deliverable (decision/spec document, not code)
- Clear precondition for desbloqueio
- Testable AC around document approval

---

## Key Strategic Insight (from @pm Refinement)

> **"Real MVP deliverable is the upstream decision/research, not the feature itself."**

This reframe solves **three problems** simultaneously:

1. **Article IV (No Invention):** No inventing business decisions. Document them instead.
2. **Scope Clarity:** Phase 2 stories now have clear MVP deliverables (they produce _decisions_, not _code_).
3. **Testability:** Decision documents are objectively testable ("approved by @po" is a clear AC).

### Example: Story 5.2

- ❌ **Old framing:** "Implement capacity/hiring feature" (vague, blocked by undefined metric)
- ✅ **New framing:** "Get business to decide how to measure capacity" (concrete, unblocks Phase 2)

---

## Validation Checklist (All 5.1–5.6)

| Criterion            | 5.1 | 5.2 | 5.3 | 5.4 | 5.5 | 5.6 |
| -------------------- | --- | --- | --- | --- | --- | --- |
| Clear title          | ✅  | ✅  | ✅  | ✅  | ✅  | ✅  |
| Complete description | ✅  | ✅  | ✅  | ✅  | ✅  | ✅  |
| Testable AC          | ✅  | ✅  | ✅  | ✅  | ✅  | ✅  |
| Scope (IN/OUT)       | ✅  | ✅  | ✅  | ✅  | ✅  | ✅  |
| Dependencies mapped  | ✅  | ✅  | ✅  | ✅  | ✅  | ✅  |
| Complexity sized     | ✅  | ✅  | ✅  | ✅  | ✅  | ✅  |
| Business value clear | ✅  | ✅  | ✅  | ✅  | ✅  | ✅  |
| Risks documented     | ✅  | ✅  | ✅  | ✅  | ✅  | ✅  |
| DoD defined          | ✅  | ✅  | ✅  | ✅  | ✅  | ✅  |
| PRD alignment        | ✅  | ✅  | ✅  | ✅  | ✅  | ✅  |

**Score: 8/10 each — GO ✅**

---

## Impact Summary

### Stories Ready for Development Workflow

**Immediate (MVP blocking):**

- ✅ Story 3.5: InProgress (@dev developing tests)

**Phase 2 Roadmap (non-blocking, preserved as decisions):**

- ✅ Stories 5.1–5.6: Ready as decision/research documents
  - Unblock implementation once preconditions met
  - Prevent Article IV (No Invention) violations
  - Keep product roadmap coherent across waves

### Files Created/Updated

✅ Change Log entries added to all 6 stories (5.1–5.6, PO approval timestamps)
✅ Validation report saved: `docs/qa/validation-reports/VALIDATION-EPIC5-REFINEMENT-2026-07-06.md`

### Next Steps

| Stakeholder | Action                                                                                         | Timeline              |
| ----------- | ---------------------------------------------------------------------------------------------- | --------------------- |
| @dev        | Continue Story 3.5 (integration tests)                                                         | Ongoing               |
| @sm/@pm     | Move 5.1–5.6 to Phase 2 Epic (future roadmap) OR keep in current epic as "decided stories"     | Next planning session |
| @po         | Ratify decision documents as Task 1 completes per story (e.g., 5.2 capacity metric when ready) | Post-MVP              |

---

## Conclusion

**Epic 5: Phase 2 Roadmap — COMPLETE & VALIDATED** ✅

All 6 Phase 2 stories are now:

- Properly scoped (MVP boundary explicit)
- Deliverable-driven (decisions → code)
- Article IV compliant (no invention)
- Ready for long-term product roadmap

---

**Report Generated By:** @po (Pax)
**Validation Mode:** YOLO (autonomous batch)
**Total Time:** ~45 min (including initial batch scan + re-validation loop)
**Stories Validated:** 7 (3.5 + 5.1–5.6)
**Final Verdict:** 1 MVP story (3.5) InProgress + 6 Phase 2 stories Ready for roadmap
