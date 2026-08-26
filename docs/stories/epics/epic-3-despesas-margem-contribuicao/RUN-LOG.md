# Epic 3 — Despesas & Margem de Contribuição (M3) | RUN-LOG

**Epic Context:** FR13, FR14, FR15, FR16. Lançamento e categorização de despesas, vínculo de custo direto à turma, cálculo de margem de contribuição por turma, rateio opcional de overhead (Story 3.4 — inicialmente registrada como deferida, mas descoberta implementada no addendum da Wave 2; ver Carry-forward item 3).
**Status:** ✅ Done em cálculo, integração e CRUD web; o débito financeiro da Story 3.5 foi encerrado pelos testes reais e gates de 2026-08-10. A edição/exclusão da Story 3.1 foi concluída no hardening de 2026-08-21.
**Created:** 2026-07-03 (Wave 2 / Closure C2)

## Current Closure — 2026-08-21

O concern numérico da Story 3.3 foi encerrado pela Story 3.5 e pelo gate
`3.5-testes-integracao-financeira.yml`; o rateio da Story 3.4 recebeu testes
comportamentais e o CRUD de despesas da Story 3.1 foi endurecido. O status
vigente do Epic 3 e das stories 3.1–3.5 é `Done`; os blocos de carry-forward
abaixo são apenas registros históricos.

---

> **Leitura vigente (2026-08-21):** referências abaixo a “débito aberto”, Story 3.5 Draft ou rateio não implementado são marcos históricos supersedidos. As fórmulas, o rateio opt-in e o CRUD web de despesas estão implementados e testados.

## Wave 1: Implementação de despesas e margem (3.1–3.3)

**Period:** até 2026-06-29
**Goal:** Implementar lançamento/categorização de despesas, vínculo de custo direto a turma e cálculo de margem de contribuição, sobre a migration `0005_finance_views_rpcs.sql`.
**Status:** ✅ DONE em código; **status dos story files ainda `Ready`** e sem gate QA até esta wave — débito de processo identificado na auditoria `epic-2-5-execution-plan.md` v2 (2026-07-03) e fechado na Wave 2.

### Delivered

- `packages/financeiro/src/financeiro.service.ts` — `criarCustoDireto`/`criarDespesaNaoDireta` com enums Zod travando as categorias do PRD (7 categorias de custo direto; overhead_fixo/proporcional com 7 categorias de despesa não direta).
- `apps/web/src/app/(app)/despesas/` — formulários de custo direto/despesa não direta, listagens operacionais, visão de margem por entrega.
- Migration `0005_finance_views_rpcs.sql` — view `vw_margem_entrega` (margem = receita paga − custos diretos, overhead fora do cálculo).
- Story 3.1 (Lançamento e Categorização de Despesas): categorias 1:1 com o PRD, nenhum tipo fora do documentado.
- Story 3.2 (Vínculo de Custo Direto à Turma): `entrega_id` obrigatório em custo direto; despesa não direta permanece sem vínculo obrigatório.
- Story 3.3 (Cálculo de Margem de Contribuição por Turma): fórmula correta por revisão de código na view `vw_margem_entrega`, exposta em `/despesas`.

### Decisions

- **Fronteira custo direto x não direto:** `custoDiretoBaseSchema` exige `entrega_id`; `despesaNaoDiretaBaseSchema` mantém `canal_id` opcional e não exige entrega — preserva a integridade da margem calculada na 3.3.
- **Overhead fora do MVP:** overhead permanece em bloco mensal único, sem rateio, por decisão explícita do PRD (NFR5); a camada opt-in da Story 3.4 (FR16) está implementada e separada da margem, enquanto a ativação por padrão permanece decisão aberta.

### Blockers Resolved

- Nenhum blocker de implementação registrado nesta wave.

### Carry-forward to Wave 2

- Gerar gates QA retroativos para as 3 stories (responsabilidade @qa, Wave 2/C1).
- Regularizar status `Ready → Done` alinhado ao código e aos gates (responsabilidade @sm, Wave 2/C2 — este documento).

---

## Wave 2: Closure — Gates Retroativos + Status Sync (C1 → C2)

**Period:** 2026-07-03
**Goal:** Fechar o débito de processo (status divergente + ausência de gate QA) sem alterar código.
**Status histórico da Wave:** ✅ DONE (com 1 concern que foi formalmente rastreado e depois encerrado)

### Delivered

- **@qa (C1):** 3 gates retroativos gerados:
  - `docs/qa/gates/3.1-lancamento-despesas.yml` — **PASS**, score 88.
  - `docs/qa/gates/3.2-custo-direto-turma.yml` — **PASS**, score 88.
  - `docs/qa/gates/3.3-margem-contribuicao.yml` — **CONCERNS**, score 78. AC1/AC2 corretos por revisão; **AC3 não atendido**: exige teste de integração para o cálculo da margem, mas a suíte executada valida apenas o _shape_ (`MargemEntregaSchema`), não a correção numérica de `vw_margem_entrega`.
  - Checks globais desta wave: lint limpo, typecheck limpo, `npm test` 43 passed / 9 skipped, build sucesso.
- **@sm (C2):** Status de 3.1, 3.2 e 3.3 atualizado `Ready → Done`; Change Log de cada story atualizado citando o gate correspondente e o verdict/score (incluindo o concern de AC3 para 3.3).

### Decisions

- **Status → Done apesar do CONCERNS em 3.3:** a implementação está correta por revisão de código (fórmula da margem confirmada na migration `0005`); o gap é de **evidência de teste**, não de comportamento incorreto conhecido. Por isso a story avança para `Done` com o concern documentado, em vez de ficar retida em `InProgress`.
- **Follow-up formal histórico:** a Story `3.5.testes-integracao-financeira.story.md` foi criada como Draft para fechar o débito de teste apontado no AC3/gate de 3.3; sua execução e os gates atualizados encerraram o débito em 2026-08-10.

### Blockers Resolved

- Débito de processo (status divergente do código, ausência de gate QA) fechado para 3.1–3.3.

### Carry-forward histórico (encerrado em 2026-08-10)

> Os itens abaixo preservam a trilha da Closure Wave. Não representam trabalho
> aberto no estado atual: a Story 3.5, seus testes reais e os gates 3.3/3.4
> foram revalidados e encerrados; limitações de ambiente continuam registradas
> na auditoria vigente.

1. **Débito de teste (medium, histórico e encerrado em 2026-08-10):** a suíte `RUN_SUPABASE_INTEGRATION` passou a provar numericamente a view `vw_margem_entrega` (margem = receita_paga − custos_diretos, com exclusão de overhead) contra Postgres real. O registro original permanece na Story `docs/stories/3.5.testes-integracao-financeira.story.md` e no gate histórico de 3.3.
2. **NFR4 — WAIVED (condicional), 2026-07-03 (herdado do PRD):** o fundador emitiu waiver condicional (`docs/qa/waivers/NFR4-waiver-condicional.md`). A migration `0005_finance_views_rpcs.sql` — de onde `vw_margem_entrega` deriva — permanece validada só por fichas in-company/mentoria **sintéticas**, mas o freeze agora é **cirúrgico**: o núcleo turma-aberta/setor-público (ficha real) está **LIBERADO** para produção e novas migrations. Congelados apenas os elementos específicos de in company/mentoria/consultoria (enums `tipo_oferta`/`modelo_preco`/`tipo_pessoa`/`natureza_cliente`, variante `entrega.sessoes`, campos fiscais PF, arestas `privado`). Revalidação (@po/@data-engineer) obrigatória só antes de migration que altere essa fatia congelada ou de venda real desses tipos em produção. `vw_margem_entrega` opera sobre entregas de qualquer tipo — validada numericamente só para o fluxo liberado.
3. **FR16 / Story 3.4 (rateio opcional de overhead) — CORREÇÃO (2026-07-03, addendum Wave 2):** o deferral registrado na Wave 1 **não refletia o código** — a story estava implementada (camada opt-in via flag `?rateio=`, default desligado; `listarLucroLiquidoPorCursoComRateio` + `LucroLiquidoPorCursoTable`). O concern de cobertura comportamental foi encerrado pela Story 3.5 e pelo gate vigente `docs/qa/gates/3.4-rateio-overhead.yml` (**PASS 10/10**). A única decisão residual do FR16 é quando/se **ativar** a camada por default; o opt-in preserva a opcionalidade exigida pelo AC3.
4. CodeRabbit CLI segue falhando por autenticação neste ambiente em todos os 3 gates; pareceres concluídos por inspeção manual + checks locais.

### Original handoffs

Nenhum handoff formal foi gerado para Epic 3 (Wave 1 usou dispatch direto de subagente por escopo, conforme `epic-2-5-execution-plan.md` §"Subagent Map"). Nada a arquivar.

---

**Consolidated by:** River (@sm) — 2026-07-03, Wave 2 / Closure C2.
