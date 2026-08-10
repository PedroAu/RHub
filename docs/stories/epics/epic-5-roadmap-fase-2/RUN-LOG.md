# Epic 5 — Roadmap Fase 2 (M5/M6 + Documentos + Logística + NFS-e) | RUN-LOG

**Epic Context:** 6 stories que preservam decisões de roadmap de Fase 2 — ROI por canal, Capacidade/Contratação, Geração automática de documentos, Logística/Entrega, Emissão de NFS-e, Produtos novos (Materiais e Assinaturas). Nenhuma delas entrega código de feature no MVP (Article IV — No Invention).
**Status:** `Roadmap` nas 6 stories — validadas **GO** pelo @po em 2026-07-06 como documentos de decisão/pesquisa (não como features de Fase 2 propriamente ditas). Reclassificadas de `Draft` para `Roadmap` em 2026-07-07 (ver "Convenção de status" abaixo).
**Created:** 2026-07-07 — migrado de `docs/stories/epics/epic-2-5-execution-plan.md` (seção "Epic 5 — Restructuring Decision", decisão @pm 2026-07-06), a pedido do handoff `@po → @pm` (`.aiox/handoffs/handoff-po-to-pm-epic5-archival-20260706.yaml`).

## Convenção de status: `Roadmap` (novo, 2026-07-07)

O lifecycle padrão do SDC (`Draft → Ready → InProgress → InReview → Done`) não tem casa para uma story que foi **validada GO como marcador de roadmap, mas NÃO deve ser desenvolvida** até uma precondição de negócio/dados ser cumprida. Marcá-las `Ready` sinalizaria "implementável" (risco de uma wave automática puxar uma feature XL bloqueada); deixá-las `Draft` contradiz o GO já emitido.

Por isso as 6 stories usam `status: "Roadmap"` = **marcador validado, parqueado, fora do `*develop`**. Elas re-entram no lifecycle padrão só quando a precondição de desbloqueio (coluna "Precondição" abaixo) for satisfeita — momento em que uma story de **implementação** é redigida (Draft) a partir do entregável de decisão/pesquisa produzido aqui. Os campos `sizing`/`executor`/`quality_gate` de cada story descrevem o **entregável acionável agora** (o doc), não a feature de Fase 2 (cujo teto de esforço fica como nota "feature ceiling").

---

## Origem

Epic 5 nasceu como roadmap navegável em `/painel/roadmap` (Wave 1, ver `epic-2-5-execution-plan.md`), sem lógica de negócio inventada. Na Wave 2, o @po rodou `*validate-story-draft` nas 6 stories e reprovou todas (NO-GO, 4/10) — motivo: marcadores de Fase 2 (sizing TBD, ACs declarativos) não atendem ao checklist de Ready-gate padrão.

**Decisão do @pm (2026-07-06):** manter Epic 5 no pipeline SDC, mas reescrever cada story (@sm, v0.2) para que o **entregável validável seja a resolução da precondição de negócio/técnica**, não a feature de Fase 2 em si — que permanece OUT of MVP e não sizeable até a precondição ser cumprida.

## Story Map — Entregável validável vs. Precondição da feature

| Story | Entregável validável agora | Precondição p/ feature real | Executor → Gate | Sizing do doc (feature ceiling) |
|---|---|---|---|---|
| 5.1 ROI por canal | Relatório de prontidão de dados (`docs/research/5.1-*.md`) | Volume de dados de canal pós-MVP | @analyst → @architect | S (M) |
| 5.2 Capacidade/Contratação | Documento de decisão da métrica de carga por área | Decisão do fundador/@po | @analyst → @po | S (L) |
| 5.3 Geração de documentos | Especificação de templates aprovada | Fluxo base de anexos (2.6) em produção | @analyst → @architect | S (L) |
| 5.4 Logística/Entrega | Especificação de recorte operacional aprovada | Levantamento de requisitos operacionais | @analyst → @po | S (L) |
| 5.5 Emissão de NFS-e | Spike de viabilidade do portal ISS Fazenda DF (`*research`) | Resultado GO do spike | @analyst → @architect | M (XL) |
| 5.6 Materiais/Assinaturas | Documento de decisão de recorrência/entrega | Decisão do fundador (Backlog puro, não Roadmap) | @analyst → @po | S (XL) |

Detalhes completos de scope, AC, sizing e dependências vivem nos próprios story files (`docs/stories/5.1.*.story.md` … `5.6.*.story.md`) — este RUN-LOG não os duplica.

## Wave 1: Refactor decisão-primeiro + validação (concluída)

**Period:** 2026-06-29 → 2026-07-06
**Goal:** Transformar as 6 stories de "marcadores de roadmap vagos" em documentos de decisão/pesquisa concretos, sizeable e Article-IV-compliant.

### Delivered
- 6 stories reescritas (@sm v0.2) com `mvp_boundary` explícito no frontmatter e entregável validável separado da feature de Fase 2.
- Refactor ratificado sem ressalvas pelo @pm (Change Log v0.3/v0.4 em cada story).
- Re-validação @po: 5.1 GO (8/10) em 2026-07-06; 5.2–5.6 GO (8/10) na mesma leva (7 validações, 0 NO-GO — ver `docs/qa/validation-reports/VALIDATION-EPIC5-REFINEMENT-2026-07-06.md`).

### Decisions
- Padrão "decisão-primeiro → implementação" adotado para toda a Fase 2, evitando violações do Article IV.
- Epic 5 passa a ter home dedicado (esta pasta) em vez de viver apenas como seção dentro de `epic-2-5-execution-plan.md`.

### Blockers Resolved
- NO-GO original (checklist de Ready-gate padrão não se aplicava a placeholders de Fase 2) — resolvido com o refactor decisão-primeiro.

### Carry-forward
- Nenhuma story de Epic 5 deve ser priorizada para `*develop` antes que sua precondição de desbloqueio (coluna acima) seja satisfeita.

---

## Wave 2: Reavaliação de forma (@pm, 2026-07-07)

**Period:** 2026-07-07
**Goal:** Auditar se a Epic 5 estava "na melhor forma possível" após a criação do home dedicado, e corrigir defeitos.

### Delivered
- **Erro de categoria fechado:** as 6 stories deixaram de ser encaixadas na máquina de status de implementação. Novo `status: "Roadmap"` (ver "Convenção de status" acima); `sizing` reframado para o entregável acionável (o doc) com "feature ceiling" como nota.
- **Bug corrigido — 5.5 executor:** `@dev` → `@analyst`, alinhando o frontmatter à decisão ratificada em v0.3 (spike = `@analyst *research`).
- **Bug corrigido — tabelas de Change Log:** linha separadora fora de posição em 5.2–5.6 (markdown quebrado) reparada.
- **Gates coerentes:** `quality_gate_tools` passaram de tooling de código (`code-review`, `integration-tests`, `api-contract-validation`) para revisão de documento (`doc-review`, `decision-doc-review`, `spec-review`, `viability-review`, `data-readiness-review`). `executor != quality_gate` preservado em todas.
- Change Log v0.5 registrado nas 6 stories.

### Decisions
- Escolha do fundador: **Option A** (status `Roadmap`), sobre Option B (dividir em spike + feature parqueada) e Option C (só sincronizar Draft→Ready). Motivo: mais leve, e remove o sinal falso "Ready = implementável" que arriscava uma wave puxar feature bloqueada.

### Carry-forward
- Aprovação final da estrutura + reclassificação pendente do @po (handoff `handoff-pm-to-po-epic5-structure-20260707.yaml`).
- Convenção `status: "Roadmap"` é local à Epic 5 por ora; se o padrão se repetir na Fase 2, avaliar formalizá-la em `.claude/rules/story-lifecycle.md`.

---

**Referência cruzada:** `docs/stories/epics/epic-2-5-execution-plan.md` (Story Matrix, seção "Epic 5 — Restructuring Decision") mantém o registro histórico da decisão original; este RUN-LOG é o home vivo da epic a partir de 2026-07-07.
