# Epic 2-5 Execution Plan

> Objetivo: desenvolver todas as epics do PRD com o menor custo de coordenação possível, usando subagentes com escopos disjuntos.
>
> **v2 (2026-07-03):** plano auditado contra o PRD v2.0, story files, gates de QA e código real. Corrigidas inconsistências de status, adicionada matriz de rastreabilidade FR→Story, pré-condição NFR4 e a **Closure Wave** (Wave 2). Autor da revisão: @aiox-master (Orion).

> **Leitura vigente (2026-08-21):** este arquivo é o plano histórico da Closure
> Wave; sua baseline abaixo não é a fonte atual de status. Consulte o parecer
> [implementation-audit-2026-08-21](../../qa/implementation-audit-2026-08-21.md)
> e os RUN-LOGs dos épicos. A Story 1.1 foi fechada como Done em 2026-08-25
> após evidência remota; Epic 5 continua roadmap; o restante foi revalidado conforme
> os artefatos atuais.

> **Escopo histórico:** as matrizes, pendências e decisões detalhadas abaixo
> registram a Closure Wave de 2026-07-03. Elas são preservadas para auditoria e
> não substituem os status atuais dos story files, dos RUN-LOGs ou da auditoria
> de implementação vigente.

## Baseline histórico da Wave 1 (auditado 2026-07-03)

> Os status abaixo descrevem a fotografia da Closure Wave de 2026-07-03. Não
> substituem os status atuais: a Story 1.1 foi concluída após evidência de
> preview Vercel e `/health` remoto.

- `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` reportados green na Wave 1 (revalidar na Closure Wave).
- **Epic 1** (1.1–1.5): registrado como `Done` **com gates QA** (`docs/qa/gates/1.x-*.yml`) e Story 1.1 fechada após evidência remota em 2026-08-25.
- **Epic 2** (2.1–2.6): story files em `Done`, código em `packages/vendas/` + `apps/web/src/app/(app)/vendas/`. ⚠️ **Sem gate files de QA** — violação do story-lifecycle (`InReview → Done` exige gate @qa).
- **Epic 3** (3.1–3.3): implementado (`packages/financeiro/`, rotas `/despesas`), mas story files ainda em `Ready` na fotografia inicial; depois foram regularizados. `3.4` aparecia como deferido no snapshot, mas foi reconhecido como implementado opt-in (ver FR16 abaixo).
- **Epic 4** (4.1–4.4): implementado na rota `apps/web/src/app/(app)/painel/` com consultas derivadas; story files estavam em `Ready` na fotografia e foram posteriormente regularizados para `Done`.
- **Epic 5** (5.1–5.6): `Draft` na fotografia inicial, visível como roadmap em `/painel/roadmap`; desde então 5.2 e 5.3.1 foram autorizadas, implementadas e têm status `Done`. As demais continuam Roadmap, sem lógica de negócio inventada (Art. IV ok).

## Rastreabilidade FR → Story (cobertura do PRD)

| FRs              | Epic/Stories     | Situação                                                                                                                                                                                                                                                  |
| ---------------- | ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR10, FR11, FR12 | Epic 1 (1.3–1.5) | Done + gate                                                                                                                                                                                                                                               |
| FR1–FR9          | Epic 2 (2.1–2.6) | Implementado; **gate pendente**                                                                                                                                                                                                                           |
| FR13, FR14, FR15 | Epic 3 (3.1–3.3) | Implementado; **gate + status pendentes**                                                                                                                                                                                                                 |
| FR16             | Story 3.4        | **Implementado** (descoberto na Wave 2/C2 — o "deferral" da Wave 1 não refletia o código). Camada opt-in (flag `?rateio=`, default desligado); o gate retroativo original `3.4-rateio-overhead.yml` CONCERNS (80) foi superseded pelo fechamento da Story 3.5 e gate QA PASS 10/10. Ativação como decisão de produto permanece aberta |
| FR17–FR20        | Epic 4 (4.1–4.4) | Implementado; **gate + status pendentes**                                                                                                                                                                                                                 |
| — (Fase 2)       | Epic 5 (5.1–5.6) | Roadmap; fora do MVP                                                                                                                                                                                                                                      |

| NFRs                   | Tratamento                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| NFR1, NFR2, NFR5, NFR6 | Absorvidos pela arquitetura/implementação; verificados nos gates                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| NFR3                   | Supabase Storage (Story 2.6)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| **NFR4**               | ✅ **RESOLVIDO — WAIVED (condicional), 2026-07-03.** O fundador emitiu waiver condicional (`docs/qa/waivers/NFR4-waiver-condicional.md`). Núcleo turma-aberta/setor-público (ficha real) **LIBERADO** para produção e novas migrations. **Freeze cirúrgico** mantido só sobre elementos de schema de in company/mentoria/consultoria (respaldo sintético). Pré-condição de revalidação (@po/@data-engineer) agora incide **apenas** sobre a fatia congelada: nova migration que altere os enums `tipo_oferta`/`modelo_preco`/`tipo_pessoa`/`natureza_cliente`, `entrega.sessoes`, campos fiscais PF ou arestas `privado`; ou antes de venda real in company/mentoria em produção. |

## Subagent Map (Wave 1 — concluída)

| #   | Agent               | Scope                                | Write Set                                                    | Exit Criteria                                                                                                                                                                                                                                  |
| --- | ------------------- | ------------------------------------ | ------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | `@sm`               | Story inventory and status hygiene   | `docs/stories/*.story.md`, `docs/stories/epics/*/RUN-LOG.md` | All missing Epic 2-5 stories identified and documented; status/file lists aligned                                                                                                                                                              |
| 2   | `@architect`        | Service/contracts review             | architecture docs, package boundaries                        | Remaining technical decisions for Epics 2-5 are explicit and minimal                                                                                                                                                                           |
| 3   | `@data-engineer`    | Schema/RLS/migrations                | `supabase/*`, DB-related tests                               | Sales, expenses, and dashboard data model is frozen for implementation **(NFR4 WAIVED condicional 2026-07-03: pré-condição de revalidação só sobre a fatia congelada in company/mentoria — ver `docs/qa/waivers/NFR4-waiver-condicional.md`)** |
| 4   | `@dev`              | Epic 2 core sales flow               | `packages/vendas/`, `apps/web/src/app/(app)/vendas/`         | Stories 2.2-2.6 implemented and tests green                                                                                                                                                                                                    |
| 5   | `@dev`              | Epic 3 finance/margins               | finance package, expense pages, integration tests            | Stories 3.1-3.4 implemented and tests green                                                                                                                                                                                                    |
| 6   | `@dev`              | Epic 4 dashboard                     | dashboard routes/components/tests                            | Stories 4.1-4.4 implemented and tests green                                                                                                                                                                                                    |
| 7   | `@dev`              | Shared utilities/types cleanup       | `packages/shared/`, test helpers                             | No duplicate domain logic remains between packages                                                                                                                                                                                             |
| 8   | `@qa`               | Test matrix and regression gate      | tests, QA docs, story QA sections                            | Coverage is explicit per story and blockers are surfaced early                                                                                                                                                                                 |
| 9   | `@ux-design-expert` | Only unblocker UX                    | UI specs and screen flows                                    | UX decisions that block implementation are resolved                                                                                                                                                                                            |
| 10  | `@devops`           | Deploy readiness and release hygiene | config, scripts, status docs                                 | Final build/deploy path is verified and documented                                                                                                                                                                                             |

**Retrospectiva Wave 1:** os subagentes 4–7 entregaram; o subagente 8 (@qa) não produziu gate files para Epics 2–4 e o subagente 1 (@sm) não alinhou os status de 3.x/4.x. A Wave 2 fecha exatamente esses dois furos.

## Wave 2 — Closure Wave (histórica; concluída)

Fechamento de processo, sem código novo. 3 agentes, sequência obrigatória:

| #   | Agent     | Scope                                                                                           | Write Set                                                                                                                                  | Exit Criteria                                                                                        |
| --- | --------- | ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| C1  | `@qa`     | Gates retroativos 2.1–2.6, 3.1–3.3, 4.1–4.4 (7 checks + evidência de lint/typecheck/test/build) | `docs/qa/gates/*.yml`, seção "QA Results" dos story files                                                                                  | 13 gate files existentes com verdict PASS/CONCERNS/FAIL; blockers explícitos                         |
| C2  | `@sm`     | Status sync + RUN-LOG                                                                           | Campo Status + Change Log dos story files, `docs/stories/epics/*/RUN-LOG.md`, consolidação `.aiox/handoffs/` (regra handoff-consolidation) | Status de todas as stories coerentes com gates e código; handoffs consumidos consolidados em RUN-LOG |
| C3  | `@devops` | Commit/push hygiene                                                                             | git (add/commit/push), artefatos de QA/status versionados                                                                                  | Worktree limpo; artefatos da closure versionados; push feito                                         |

**Regras da Wave 2:**

- C2 só inicia após C1 concluir (status depende dos verdicts).
- C3 só inicia após C2 (commit único e coerente da closure).
- @qa NÃO altera campo Status (retroativo → responsabilidade de hygiene do @sm, com Change Log citando o gate).
- Qualquer verdict FAIL interrompe a wave e volta para @dev com feedback específico.

## Pendências de decisão (@po)

1. ~~FR16 / Story 3.4 — registrar formalmente o deferral~~ **Resolvida (2026-07-03):** a story estava implementada (camada opt-in). Gate retroativo CONCERNS (80). Pendência residual do FR16: decidir quando/se **ativar** a camada por default — hoje é opt-in via flag, o que preserva a decisão.
2. ~~**NFR4** — revalidar modelo com fichas reais ou emitir waiver documentado antes de qualquer migration nova.~~ **Resolvida (2026-07-03):** waiver condicional emitido pelo fundador (`docs/qa/waivers/NFR4-waiver-condicional.md`). Núcleo turma-aberta LIBERADO; freeze agora é **cirúrgico** (só in company/mentoria/consultoria). Revalidação (@po/@data-engineer) permanece obrigatória apenas antes de migration que altere a fatia congelada ou antes de venda real desses tipos em produção. 3 pontos pendentes de confirmação do @architect no §4.6 do waiver.

## Story Matrix (estado real auditado)

### Epic 2 — implementado; gates pendentes (Wave 2/C1)

- `2.1` Cadastro de Clientes — Done\*
- `2.2` Registro de Venda/Inscrição com participantes — Done\*
- `2.3` Pagamento da venda — Done\*
- `2.4` Máquina de status do ciclo do empenho — Done\*
- `2.5` Registro de Nota Fiscal — Done\*
- `2.6` Anexar documentos à venda — Done\*

\* `Done` no story file, mas sem gate QA na fotografia inicial — regularização
  posterior concluída; os gates vigentes estão nos arquivos de `docs/qa/gates/`.

### Epic 3 — snapshot histórico antes da regularização (Wave 2)

- `3.1` Lançamento e categorização de Despesas — Ready na fotografia; regularizada posteriormente e hoje Done
- `3.2` Vínculo de custo direto à Turma — Ready na fotografia; regularizada posteriormente e hoje Done
- `3.3` Cálculo de margem de contribuição por turma — Ready na fotografia; regularizada posteriormente e hoje Done
- `3.4` Rateio opcional de overhead por receita — **Done** (implementada na Wave 1; gate retroativo CONCERNS 80 superseded pelo gate QA PASS 10/10 posterior; opt-in preservado)

### Epic 4 — snapshot histórico antes da regularização (Wave 2)

- `4.1` Receita consolidada — Ready na fotografia; regularizada posteriormente e hoje Done
- `4.2` Lucro por curso — Ready na fotografia; regularizada posteriormente e hoje Done
- `4.3` Lucro por canal — Ready na fotografia; regularizada posteriormente e hoje Done
- `4.4` Previsão de faturamento — Ready na fotografia; regularizada posteriormente e hoje Done

### Epic 5 — Fase 2 (NFR4 WAIVED condicional: freeze cirúrgico só sobre schema de in company/mentoria)

> Home dedicado: `docs/stories/epics/epic-5-roadmap-fase-2/RUN-LOG.md` (2026-07-07).

- `5.1` ROI por canal — Roadmap Fase 2
- `5.2` Capacidade/Contratação — Roadmap Fase 2
- `5.3` Geração automática de documentos — Roadmap Fase 2
- `5.4` Logística/Entrega — Roadmap Fase 2
- `5.5` Emissão de NFS-e — Moonshot / viabilidade pendente
- `5.6` Produtos novos: Materiais e Assinaturas — Backlog indefinido

## Token-Saving Rules

- Keep one subagent per write set.
- Never duplicate exploration already done by another subagent.
- Prefer file-level answers over narrative summaries.
- Validate only the story slice that changed.
- Update status docs once per wave, not after every micro-edit.
- **Roteamento de modelo por fase:** verificação/status-sync → haiku; implementação → sonnet; decisões de schema e gate NFR4 → opus.
- **Builds/testes em background** para não bloquear o agente coordenador.
- **Gate files como fonte de estado:** o próximo agente lê o YAML do gate, não a story inteira.
- **PRD sharded:** apontar cada agente para a seção do seu epic, não para `docs/prd.md` integral.

## Epic 5 — Restructuring Decision (@pm, 2026-07-06)

> **📌 Arquivado (2026-07-07):** Epic 5 ganhou home dedicado em `docs/stories/epics/epic-5-roadmap-fase-2/RUN-LOG.md`. A seção abaixo permanece como registro histórico da decisão original; atualizações futuras da Epic 5 (waves, status, novas precondições) vão no RUN-LOG dedicado, não aqui.

**Gatilho:** @po rodou `*validate-story-draft` nas 6 stories do Epic 5 e reprovou todas com NO-GO (4/10) — motivo: marcadores de Fase 2 do PRD (sizing TBD, ACs declarativos "marcado como Fase 2") não atendem ao checklist de Ready-gate padrão, com recomendação de escalar a @pm.

**Decisão:** não mover Epic 5 para fora do pipeline SDC. Em vez disso, cada story foi reescrita (@sm, v0.2) para que o **entregável validável seja a resolução da precondição de negócio/técnica**, não a feature de Fase 2 em si — que permanece OUT do MVP e não sizeable até a precondição ser cumprida:

| Story                      | Entregável validável agora                                                                                | Precondição p/ feature real                               |
| -------------------------- | --------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| 5.1 ROI por canal          | Relatório de prontidão de dados (`docs/research/5.1-*.md`)                                                | Volume de dados de canal pós-MVP                          |
| 5.2 Capacidade/Contratação | Documento de decisão da métrica de carga por área                                                         | Decisão do fundador/@po                                   |
| 5.3 Geração de documentos  | Especificação de templates aprovada                                                                       | Fluxo base de anexos (2.6) em produção                    |
| 5.4 Logística/Entrega      | Especificação de recorte operacional aprovada                                                             | Levantamento de requisitos operacionais                   |
| 5.5 Emissão de NFS-e       | Spike de viabilidade do portal ISS Fazenda DF — recomendado executor `@analyst` (`*research`), não `@dev` | Resultado GO do spike                                     |
| 5.6 Materiais/Assinaturas  | Documento de decisão de recorrência/entrega                                                               | Decisão do fundador (permanece Backlog puro, não Roadmap) |

**Status da re-validação (2026-07-06):** 5.1 já re-validada GO (8/10) pelo @po; 5.2–5.6 encaminhadas para re-validação. Refactor do @sm (v0.2) ratificado sem ressalvas em todas as 6 stories (Change Log v0.3/v0.4, autor @pm).

**Ratificado por:** @pm (Morgan)

## Immediate Next Step

**Wave 2 status (2026-07-03):** C1 ✅ (14 gates retroativos: 9 PASS, 5 CONCERNS, 0 FAIL) · C2 ✅ (status sync 8 stories, 4 RUN-LOGs, 8 handoffs arquivados, Story 3.5 criada) · **C3 pendente** (@devops commit/push da closure). Decisão @po **NFR4 resolvida (2026-07-03):** waiver condicional emitido (`docs/qa/waivers/NFR4-waiver-condicional.md`) — núcleo turma-aberta LIBERADO, freeze cirúrgico só sobre in company/mentoria/consultoria.

## Wave 1 Result

1. Epic 2 contracts and UI flows were implemented.
2. Epic 3 core finance/margin flow was implemented without the optional overhead allocation.
3. Epic 4 strategic dashboard was implemented at `/painel`.
4. Epic 5 was surfaced as navigable roadmap at `/painel/roadmap`, without inventing future business logic.
5. **Débito de processo:** gates QA e transições de status não acompanharam a implementação — endereçado na Wave 2.
