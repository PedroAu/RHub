# Epic 4 — Painel Estratégico (M4) | RUN-LOG

**Epic Context:** FR17–FR20. Receita consolidada, lucro por curso, lucro por canal, previsão de faturamento.
**Status:** ✅ Done (4.1–4.4); os débitos numéricos rastreados na Story 3.5 foram encerrados pelos testes reais e gates de 2026-08-10.
**Created:** 2026-07-03 (Wave 2 / Closure C2)

## Current Closure — 2026-08-21

Os quatro concerns numéricos foram encerrados pela Story 3.5 e pelos gates
`4.1`–`4.4` atualizados para `PASS`. O status vigente do Epic 4 e das stories
4.1–4.4 é `Done`; os blocos de carry-forward abaixo são apenas registros
históricos.

---

> **Leitura vigente (2026-08-21):** menções cronológicas abaixo a débitos de teste abertos ou stories ainda `Ready` preservam o estado da wave original e foram supersedidas pelos gates atuais.

## Wave 1: Implementação do painel estratégico (4.1–4.4)

**Period:** até 2026-06-29
**Goal:** Implementar as 4 leituras estratégicas do painel — receita consolidada, lucro por curso, lucro por canal, previsão de faturamento — como camada de leitura sobre a fonte única de vendas/pagamentos/despesas (Epics 1–3), sem números manuais (NFR2).
**Status:** ✅ DONE em código; **status dos story files ainda `Ready`** e sem gate QA até esta wave — débito de processo identificado na auditoria `epic-2-5-execution-plan.md` v2 (2026-07-03) e fechado na Wave 2.

### Delivered

- `apps/web/src/app/(app)/painel/page.tsx` — carregamento de indicadores em paralelo (`Promise.all`), todos atrás de `requireAuth`.
- Migration `0005_finance_views_rpcs.sql` — views `vw_receita_consolidada`, `vw_lucro_por_curso`, `vw_lucro_por_canal` e RPC `previsao_faturamento` (SECURITY INVOKER, `search_path` fixo).
- Story 4.1 (Receita Consolidada): view `vw_receita_consolidada` + função pura `aggregateReceita` (agregação mensal/trimestral/anual) em `painel/page.tsx`.
- Story 4.2 (Lucro por Curso): view `vw_lucro_por_curso` agrega margens de contribuição das entregas por oferta; rateio opcional (FR16/3.4) isolado atrás do flag `mostrarRateio`.
- Story 4.3 (Lucro por Canal): view `vw_lucro_por_canal` = receita paga do canal − custos proporcionais, usando o canal explícito da venda; custos diretos corretamente fora do cálculo.
- Story 4.4 (Previsão de Faturamento): RPC `previsao_faturamento` projeta vendas Empenhadas/Liquidadas na janela empenho→pagamento de 15–30 dias, derivada da máquina de status (Epic 2) e dos pagamentos.

### Decisions

- **Leitura sem persistência de números derivados (NFR2):** todos os 4 indicadores são calculados via view/RPC no momento da leitura, nunca pré-computados e salvos.
- **Separação lucro vs. rateio de overhead:** o lucro por curso (4.2) mantém o indicador principal do MVP (margem de contribuição agregada) separado de qualquer rateio opcional de overhead (FR16/Story 3.4, tratado como deferido na wave original; hoje implementado opt-in, com ativação padrão ainda aberta).

### Blockers Resolved

- Nenhum blocker de implementação registrado nesta wave.

### Carry-forward to Wave 2

- Gerar gates QA retroativos para as 4 stories (responsabilidade @qa, Wave 2/C1).
- Regularizar status `Ready → Done` alinhado ao código e aos gates (responsabilidade @sm, Wave 2/C2 — este documento).

---

## Wave 2: Closure — Gates Retroativos + Status Sync (C1 → C2)

**Period:** 2026-07-03
**Goal:** Fechar o débito de processo (status divergente + ausência de gate QA) sem alterar código.
**Status histórico da Wave:** ✅ DONE (com 4 concerns que foram formalmente rastreados e depois encerrados)

### Delivered

- **@qa (C1):** 4 gates retroativos gerados, todos **CONCERNS**:
  - `docs/qa/gates/4.1-receita-consolidada.yml` — score 80. AC1–AC3 implementados; nem a view `vw_receita_consolidada` nem a função pura `aggregateReceita` têm teste executado (só o _shape_ é validado).
  - `docs/qa/gates/4.2-lucro-por-curso.yml` — score 82. AC1–AC3 implementados; correção numérica de `vw_lucro_por_curso` sem teste de integração executado.
  - `docs/qa/gates/4.3-lucro-por-canal.yml` — score 82. AC1–AC3 implementados; correção numérica de `vw_lucro_por_canal` sem teste de integração executado.
  - `docs/qa/gates/4.4-previsao-faturamento.yml` — score 80. AC1–AC3 implementados; correção da projeção da RPC `previsao_faturamento` (janela de datas e `valor_a_receber`) sem teste de integração executado.
  - Checks globais desta wave: lint limpo, typecheck limpo, `npm test` 43 passed / 9 skipped, build sucesso.
- **@sm (C2):** Status de 4.1, 4.2, 4.3 e 4.4 atualizado `Ready → Done`; Change Log de cada story atualizado citando o gate correspondente, o verdict CONCERNS e o score, com o concern específico de cada indicador.

### Decisions

- **Status → Done apesar de CONCERNS nas 4 stories:** em todos os 4 casos a implementação está correta por revisão de código (fórmulas conferidas contra a migration `0005` e o PRD); o gap é consistentemente de **evidência de teste executado** (apenas _shape_/schema é validado, não o valor calculado), não de comportamento incorreto conhecido. Por isso as 4 stories avançam para `Done` com os concerns documentados.
- **Follow-up formal histórico único para os 4 concerns:** em vez de abrir 4 stories de débito redundantes, foi criada a Story `3.5.testes-integracao-financeira.story.md` (inicialmente Draft) cobrindo as 4 views/RPC do Epic 4 e a view do Epic 3; sua execução e os gates atualizados encerraram o débito em 2026-08-10.

### Blockers Resolved

- Débito de processo (status divergente do código, ausência de gate QA) fechado para 4.1–4.4.

### Carry-forward histórico (encerrado em 2026-08-10)

> Os itens abaixo preservam a trilha da Closure Wave. Não representam trabalho
> aberto no estado atual: a Story 3.5 e os gates 4.1–4.4 foram revalidados e
> atualizados para PASS; limitações de ambiente continuam registradas na
> auditoria vigente.

1. **Débito de teste (medium, histórico e encerrado em 2026-08-10):** a suíte `RUN_SUPABASE_INTEGRATION` passou a provar numericamente `vw_receita_consolidada`, `vw_lucro_por_curso`, `vw_lucro_por_canal` e a RPC `previsao_faturamento` contra Postgres real, além de `aggregateReceita`. O registro original permanece na Story `docs/stories/3.5.testes-integracao-financeira.story.md` e nos gates históricos de 4.1–4.4.
2. **NFR4 — WAIVED (condicional), 2026-07-03 (herdado do PRD):** o fundador emitiu waiver condicional (`docs/qa/waivers/NFR4-waiver-condicional.md`). A migration `0005_finance_views_rpcs.sql` — de onde todas as views/RPC deste epic derivam — permanece validada só por fichas in-company/mentoria **sintéticas**, mas o freeze agora é **cirúrgico**: o núcleo turma-aberta/setor-público (ficha real) está **LIBERADO** para produção e novas migrations. Congelados apenas os elementos específicos de in company/mentoria/consultoria. Revalidação (@po/@data-engineer) obrigatória só antes de migration que altere essa fatia congelada ou de venda real desses tipos em produção.
3. CodeRabbit CLI segue falhando por autenticação neste ambiente em todos os 4 gates; pareceres concluídos por inspeção manual + checks locais.

### Original handoffs

Nenhum handoff formal foi gerado para Epic 4 (Wave 1 usou dispatch direto de subagente por escopo, conforme `epic-2-5-execution-plan.md` §"Subagent Map"). Nada a arquivar.

---

**Consolidated by:** River (@sm) — 2026-07-03, Wave 2 / Closure C2.
