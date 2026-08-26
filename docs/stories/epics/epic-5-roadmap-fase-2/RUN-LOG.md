# Epic 5 — Roadmap Fase 2 (M5/M6 + Documentos + Logística + NFS-e) | RUN-LOG

**Epic Context:** 6 stories de Fase 2 — ROI por canal, Capacidade/Contratação, Geração automática de documentos, Logística/Entrega, Emissão de NFS-e, Produtos novos (Materiais e Assinaturas). O padrão decisão-primeiro preserva o Artigo IV; cada feature só entra em desenvolvimento após ratificação explícita.
**Status:** entregáveis de prontidão **PASS 10/10**. As Stories 5.2 (capacidade) e 5.3.1 (proposta comercial) estão implementadas e `Done` com gates próprios; 5.1 tem métrica aprovada mas aguarda amostra real; 5.3 restante, 5.4, 5.5 e 5.6 continuam em `Roadmap` até suas precondições.
**Created:** 2026-07-07 — migrado de `docs/stories/epics/epic-2-5-execution-plan.md` (seção "Epic 5 — Restructuring Decision", decisão @pm 2026-07-06), a pedido do handoff `@po → @pm` (`.aiox/handoffs/handoff-po-to-pm-epic5-archival-20260706.yaml`).

## Convenção de status: `Roadmap` (novo, 2026-07-07)

O lifecycle padrão do SDC (`Draft → Ready → InProgress → InReview → Done`) não tem casa para uma story que foi **validada GO como marcador de roadmap, mas NÃO deve ser desenvolvida** até uma precondição de negócio/dados ser cumprida. Marcá-las `Ready` sinalizaria "implementável" (risco de uma wave automática puxar uma feature XL bloqueada); deixá-las `Draft` contradiz o GO já emitido.

Por isso os marcadores ainda não promovidos usam `status: "Roadmap"` = **marcador validado, parqueado, fora do `*develop`**. A 5.2 saiu desse estado após ratificação e a 5.3 originou a story independente 5.3.1. Os demais re-entram no lifecycle padrão só quando a precondição de desbloqueio for satisfeita — momento em que uma story de **implementação** é redigida em Draft a partir do entregável de decisão/pesquisa produzido aqui.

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

### Carry-forward histórico da decisão (encerrado em 2026-08-10)
- Aprovação final da estrutura e reclassificação pelo @po foram concluídas e
  estão refletidas no gate `EPIC5-ROADMAP-QA-GATE-2026-08-10.yml`; o handoff
  original permanece preservado como evidência.
- A convenção `status: "Roadmap"` continua deliberadamente local à Epic 5;
  uma eventual formalização geral exige nova decisão, não é uma pendência
  desta implementação.

---

**Referência cruzada:** `docs/stories/epics/epic-2-5-execution-plan.md` (Story Matrix, seção "Epic 5 — Restructuring Decision") mantém o registro histórico da decisão original; este RUN-LOG é o home vivo da epic a partir de 2026-07-07.

## Wave 3: Entregáveis de prontidão (2026-08-10)

### Delivered

- 5.1: relatório de prontidão de canal e especificação candidata de ROI.
- 5.2: documento de opções para métrica de carga por área, com decisão explicitamente adiada.
- 5.3: especificação candidata de templates e guardrails de geração.
- 5.4: recorte operacional candidato, sem tabelas especulativas.
- 5.5: spike do portal oficial DF com recomendação NO-GO imediato/GO condicionado a homologação.
- 5.6: documento de decisão de recorrência/entrega, adiado sem inventar regras.
- Teste de rastreabilidade: `tests/epic5-roadmap-docs.test.ts` — 7 casos PASS.

### Gate

`docs/qa/gates/EPIC5-ROADMAP-QA-GATE-2026-08-10.yml` — **PASS 10/10** para os
entregáveis de roadmap. A nota não declara as features de Fase 2 implementadas;
ela confirma que cada precondição está documentada e que o Artigo IV foi respeitado.

## Wave 4: Capacidade/Contratação — implementação autorizada (2026-08-10)

### Decision

- Áreas: Comercial, Marketing, Operacional e Financeira.
- Unidade: horas equivalentes; meta produtiva de 80%; atenção acima de 80% até
  90%; sobrecarga acima de 90%.
- Sinal de contratação somente após três meses consecutivos de sobrecarga com
  lacuna positiva; decisão permanece humana.

### Delivered

- Migration 0016 aditiva com colaboradores, vigência, indisponibilidades, tipos,
  snapshots de esforço, carga, constraints, índices e RLS `FORCE`.
- Package de domínio e CLI para cadastros/listas/relatório sem dependência da UI.
- Rota protegida `/capacidade` com resumo e detalhamento das quatro áreas.
- Guia operacional, validação de datas reais e runner de integração Supabase.

### Quality Gate

- `docs/qa/gates/5.2-capacidade-contratacao.yml` — **PASS 10/10**.
- 30 testes específicos PASS; regressão web/knowledge 110 PASS; integração real
  3/3 PASS; lint, typecheck, build e db lint PASS.
- Story 5.2: `InReview → Done`.
