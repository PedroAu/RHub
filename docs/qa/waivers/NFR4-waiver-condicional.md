# Waiver Condicional — NFR4 (Validação do Modelo de Dados de Vendas)

> **Tipo:** Waiver de gate (decisão de Product Owner)
> **Gate alvo:** NFR4 (PRD `docs/prd.md`)
> **Verdict:** **WAIVED (condicional)**
> **Data:** 2026-07-03
> **Responsável pela decisão:** Fundador / dono do produto (RH Cursos)
> **Formalizado por:** @po (Pax)
> **Escopo:** decisão **documental** — não altera schema, migrations nem código.

---

## 1. Contexto

**NFR4** (PRD `docs/prd.md`, seções "Requirements/NFR" e "NFR4 — status no gate final", ~linha 584) exige que o
modelo de dados de vendas seja **validado contra fichas/contratos reais dos 3 tipos de venda** (turma aberta, in company,
mentoria/consultoria) **antes de congelar o schema para produção**.

Estado factual em 2026-07-03 (rastreado, não presumido):

- O modelo foi validado na pesquisa `docs/research/validacao-modelo-dados-vendas.md` (@analyst, 2026-06-24) contra:
  - **1 ficha REAL** — turma aberta / setor público (Auditoria da Folha de Pagamento). Este fluxo representa **~90% do faturamento**.
  - **2 fichas SINTÉTICAS** — in company e mentoria (`docs/research/fichas-exemplo/`). Confirmam a **forma/variabilidade** do modelo, **não** os campos/valores exatos desses dois tipos.
- As 4 generalizações da pesquisa já estão implementadas no schema:
  1. Cliente polimórfico PJ/PF — `supabase/migrations/0003_sales_core.sql` (`cliente`, enum `tipo_pessoa`).
  2. Oferta + Entrega — `supabase/migrations/0002_catalog_oferta_entrega_canal.sql` (`oferta`, `entrega`, enums `tipo_oferta`, `modelo_preco`).
  3. Pagamento 1:N (parcelas) — `0003` (`pagamento`).
  4. Status do empenho desacoplado do tipo — `0003` (`status_venda`, `transicao_permitida`, `transicao_status`).
- A migration `0005_finance_views_rpcs.sql` deriva de `0003`/`0004` e carrega o gate NFR4 no header.
- **Nada está em produção hoje.** O freeze descrito no header das migrations `0003`/`0004` é **preventivo**.

**Limite explícito da validação** (pesquisa, §"Limite desta validação"): as fichas de in company e mentoria são sintéticas
porque o fundador não possuía exemplos reais na data da pesquisa. A revalidação com fichas reais foi diferida.

---

## 2. Decisão

O fundador decide resolver o gate NFR4 via **WAIVER CONDICIONAL**, e não via bloqueio total:

- **LIBERA** deploy de produção e novas migrations para o **núcleo validado** — o fluxo turma-aberta / setor público, que
  possui ficha real e responde por ~90% do faturamento.
- **MANTÉM um freeze cirúrgico** sobre os elementos de schema **específicos de in company e mentoria/consultoria**, cuja
  validação hoje é apenas sintética, até que fichas reais desses tipos existam e o modelo seja revalidado.

Justificativa: bloquear todo o schema penaliza o fluxo que já foi validado com dado real e concentra a operação. O risco
residual do NFR4 está isolado nos elementos que só têm respaldo sintético — e é sobre eles, e apenas eles, que o freeze
permanece.

> **Natureza atômica dos enums:** valores de enum congelados (ex.: `tipo_oferta = in_company`) **fisicamente coexistem**
> na migration com os valores liberados — não é possível deployar meio-enum. Portanto o freeze cirúrgico é **administrativo**:
> os elementos congelados **não devem ser usados para registrar vendas reais de in company/mentoria em produção** nem
> **alterados por nova migration** até a revalidação. Aplicar as migrations `0000`–`0006` como estão hoje está **liberado**.

---

## 3. Escopo LIBERADO (validado pela ficha real de turma aberta / setor público)

Estruturalmente estável e com respaldo em dado real — **pode ir para produção e receber novas migrations**:

**Migrations inteiras (nunca estiveram sob gate):**
- `0000_init_extensions_helpers.sql`, `0001_foundation_profiles.sql` — fundação.
- `0002_catalog_oferta_entrega_canal.sql` — catálogo (header: "NOT GATED"). Estruturas `canal`, `oferta`, `entrega`.
- `0006_storage_documentos_privados.sql` — storage (não referencia o domínio de vendas).

**Domínio de despesas / overhead:**
- `despesa_nao_direta` (`0004`) — overhead. O header da `0004` declara: não referencia vendas, estruturalmente estável. **LIBERADO integralmente.**

**Fluxo de venda pública / turma aberta (`0003`):**
- Tabelas `venda`, `item_venda`, `participante`, `pagamento`, `documento` — na sua operação pelo caminho público.
- `pagamento` 1:N incluindo **`parcela_num > 1`** (parcelamento) — LIBERADO por decisão do @architect (§4.6.1): comportamento
  genérico de venda pública. Apenas a **recorrência automatizada** (`modelo_preco = recorrente`) permanece congelada (§4.5).
- `cliente` no caminho **PJ / público**: `tipo_pessoa = 'PJ'`, `documento` = CNPJ, `inscricao_estadual` preenchida, `natureza = 'publico'`.
- Enum `tipo_pessoa` valor **`PJ`**.
- Enum `natureza_cliente` valor **`publico`**.
- Enum `tipo_oferta` valor **`turma_aberta`**.
- Enum `modelo_preco` valor **`por_vaga`**.
- Enum `modalidade_entrega` **todos os 4 valores** — `telepresencial`, `presencial` (ficha real: telepresencial / sala
  própria) e, por decisão do @architect (§4.6.2), também `remoto` e `hibrido`: atributo ortogonal em `entrega`, sem
  estrutura específica de in company/mentoria, aplicável a turma aberta (ex.: turma híbrida).
- Enum `status_venda` — cadeia pública completa (`Proposta→Empenhado→Realizado→NFEmitida→Liquidado→Pago`).
- Enum `forma_pagamento` — os 4 valores (`empenho`, `boleto`, `cartao`, `deposito`) aparecem na ficha real de turma aberta.
- Enum `status_pagamento`, enum `tipo_documento` (`empenho`, `contrato`, `nf`) — presentes na ficha real pública.
- `transicao_permitida` — as 6 arestas com `natureza = 'publico'` (caminho do empenho FR5).
- `transicao_status` + máquina de status (triggers `enforce_status_transition`, guard append-only) — genéricos, exercitados pelo caminho público.
- Variante de `entrega` = **turma com datas** (`data_inicio`/`data_fim` NOT NULL) — corresponde à ficha real.
- `custo_direto` (`0004`) vinculado a **entregas do tipo turma** e às categorias que servem a turma aberta (`instrutor`, `transmissao`, `material`, `coffee`, `aluguel_espaco` de sala própria).

**Views/RPC (`0005`)** que consomem exclusivamente o fluxo acima — liberadas para operar sobre o núcleo validado.

---

## 4. Escopo CONGELADO (específico de in company / mentoria — apenas ficha sintética)

Não deve ser **usado para registrar vendas reais em produção** nem **alterado por nova migration** até revalidação com ficha real. Cada item rastreia ao schema e à pesquisa (Art. IV — No Invention).

### 4.1 Caminho Cliente PF / natureza privada
- Enum `tipo_pessoa` valor **`PF`** — só na ficha sintética de mentoria (pesquisa §1). O conjunto de campos fiscais de uma
  venda PF real (CPF, IE isenta, exigências de NF a PF) não foi validado.
- Enum `natureza_cliente` valor **`privado`**.
- `transicao_permitida` — aresta `Proposta→Pago` com `natureza = 'privado'` (caminho curto FR6): só respaldo sintético.

### 4.2 Tipos de oferta específicos de in company / mentoria
- Enum `tipo_oferta` valores **`in_company`**, **`mentoria`**, **`consultoria`**.
  - `in_company` e `mentoria` têm ficha **sintética**.
  - `consultoria` está agrupada com mentoria no cabeçalho da pesquisa ("Mentoria/Consultoria"), mas **não tem ficha própria** — respaldo ainda mais fraco.
- Enum `modelo_preco` valores **`por_grupo`** (in company), **`por_projeto`** e **`por_hora`** (mentoria/consultoria).

### 4.3 Variante de entrega específica de mentoria
- Variante de `entrega` = **projeto / sessões**: `data_inicio`/`data_fim` NULL + `sessoes` JSONB. O comentário da coluna
  `entrega.sessoes` diz explicitamente **"Forma detalhada na Fase 2"** — estrutura só usada por mentoria, **CONGELADA**.

### 4.4 Custos diretos atrelados a entregas não-turma
- Linhas de `custo_direto` vinculadas a entregas de in company / mentoria (ex.: `transporte`, `estadia`, `aluguel_espaco`
  na sede do contratante). Congeladas **por associação** à variante de entrega congelada (§4.3). O enum de categorias em si é
  compartilhado — não é o enum que congela, e sim seu uso sobre entregas não validadas.
- **Confirmação do @architect (§4.6.3):** as categorias `transporte`/`estadia` **não congelam individualmente** — são
  genéricas e uma turma aberta presencial/telepresencial pode incorrer nelas (deslocamento/estadia de instrutor). O freeze é
  exclusivamente **por associação à entrega congelada** (variante projeto/sessões, §4.3), nunca por categoria.

### 4.5 Tipos sem ficha alguma (freeze *a fortiori*)
- Enum `tipo_oferta` valores **`material`** e **`assinatura`** — não têm ficha nem sintética; são tipos especulativos de
  Fase 2. Congelados com prioridade.
- Enum `modelo_preco` valor **`recorrente`** — recorrência é Fase 2 (pesquisa §3); sem ficha. Congelado.

### 4.6 Pontos confirmados pelo @architect (fechamento 100%)

> **Veredito arquitetural — @architect (Aria), 2026-07-03.** Princípio orientador aplicado: o waiver existe para
> desbloquear o núcleo turma-aberta/público (ficha real, ~90% do faturamento). Congelar um elemento apenas se ele for
> **genuinamente específico** de in company/mentoria/consultoria **e não exercido** pelo fluxo real de turma aberta.
> Os três pontos abaixo **não** satisfazem esse critério → **LIBERADOS**. Rastreio ao schema e à ficha real (Art. IV).

1. **Parcelamento (`pagamento.parcela_num > 1`) — LIBERADO.**
   Justificativa: `pagamento` é 1:N com `parcela_num integer NOT NULL DEFAULT 1 CHECK (parcela_num >= 1)` +
   `UNIQUE (venda_id, parcela_num)` (`0003`, tabela `pagamento`) — estrutura já liberada em §3; a forma `cartao` também
   já está liberada em §3 (os 4 valores de `forma_pagamento` aparecem na ficha real). Registrar N parcelas (empenho
   público liquidado em etapas, ou vaga de turma aberta paga em cartão parcelado) é comportamento **genérico de venda
   pública**, não estrutura de mentoria. O elemento genuinamente Fase-2/sintético é a **recorrência automatizada**, que já
   está isolada e congelada em §4.5 via `modelo_preco = recorrente`. Congelar `parcela_num` prenderia funcionalidade
   legítima de turma aberta sem reduzir risco NFR4.
   Condição de liberação: N/A (já liberado). O único freeze correlato permanece em §4.5 (`modelo_preco = recorrente`).

2. **`modalidade_entrega` valores `remoto` / `hibrido` — LIBERADO.**
   Justificativa: enum `modalidade_entrega AS ENUM ('presencial','telepresencial','remoto','hibrido')` (`0002`) é atributo
   **ortogonal** em `entrega.modalidade`, desacoplado de `tipo_oferta`, `modelo_preco`, dos campos fiscais de `cliente` e da
   máquina de status. Não carrega nenhuma estrutura específica de in company/mentoria; uma turma aberta híbrida
   (parte presencial + parte online) é fluxo legítimo. O risco NFR4 reside na **variante de entrega** projeto/sessões
   (§4.3), não no rótulo de modalidade. Congelar esses valores bloquearia rotulagem válida de turma aberta com zero
   redução de risco.
   Condição de liberação: N/A (já liberado).

3. **Categorias `custo_direto` `transporte` / `estadia` — LIBERADAS como categorias (freeze permanece só por associação).**
   Justificativa: `categoria_custo_direto` (`0004`) é enum **compartilhado** — §4.4 já estabelece que "não é o enum que
   congela, e sim seu uso sobre entregas não validadas". `transporte`/`estadia` são categorias genéricas de custo: uma
   turma aberta presencial/telepresencial em sala própria pode incorrer em deslocamento/estadia de instrutor. Portanto as
   **categorias não congelam individualmente**. Permanece congelado, por §4.4, apenas o `custo_direto` **vinculado a uma
   `entrega` congelada** (variante projeto/sessões, §4.3) — freeze **por associação à entrega**, nunca por categoria.
   Condição de liberação: a categoria já está liberada para uso sobre entregas liberadas (turma com datas); o custo sobre
   entrega congelada acompanha a liberação da respectiva entrega (gatilhos de §5).

**Resultado:** os 3 pontos do §4.6 estão resolvidos como **LIBERADO**. Não resta nenhuma dependência de confirmação
arquitetural. O waiver está **100% fechado** no lado do @architect — permanece condicional por desenho (gatilhos §5),
com o freeze cirúrgico restrito aos elementos genuinamente in company/mentoria/consultoria (§4.1–§4.5).

**Assinatura:** @architect (Aria) — 2026-07-03.

---

## 5. Condições de expiração / revalidação obrigatória

O waiver é **condicional**: qualquer um dos gatilhos abaixo **suspende** a liberação sobre a fatia congelada correspondente
e dispara **revalidação obrigatória** (repetir o exercício de `validacao-modelo-dados-vendas.md` com dado real), conduzida
por **@po + @data-engineer**, antes de prosseguir.

1. **Antes de qualquer venda real de in company, mentoria ou consultoria entrar em produção** — i.e., antes de criar em
   produção uma `oferta` com `tipo ∈ {in_company, mentoria, consultoria, material, assinatura}`, uma `venda` para cliente
   `natureza = 'privado'` / `tipo_pessoa = 'PF'`, ou uma `entrega` na variante projeto/sessões.
2. **Antes de qualquer nova migration que altere os elementos congelados** do §4 — adicionar/remover/alterar valores dos
   enums `tipo_oferta`, `modelo_preco`, `tipo_pessoa`, `natureza_cliente`; alterar a semântica de `entrega.sessoes`; alterar
   os campos fiscais PF de `cliente`; ou alterar as arestas `privado` de `transicao_permitida`.
3. **Quando fichas/contratos reais de in company e/ou mentoria passarem a existir** — o fundador aciona a revalidação; ao
   validar cada tipo com dado real, a fatia congelada correspondente é **liberada** por atualização deste documento.

**O que o waiver NÃO autoriza:** alterar o schema/migrations da fatia congelada, registrar vendas reais dos tipos congelados
em produção, ou tratar as fichas sintéticas como validação definitiva.

**O que o waiver autoriza:** aplicar as migrations `0000`–`0006` como estão hoje; operar em produção o fluxo turma-aberta /
setor público (§3); e abrir novas migrations que toquem exclusivamente o escopo liberado (§3).

---

## 6. Referências

- Pesquisa de validação: `docs/research/validacao-modelo-dados-vendas.md`
- Fichas de exemplo (1 real + 2 sintéticas): `docs/research/fichas-exemplo/`
- Schema sob avaliação: `supabase/migrations/0002_catalog_oferta_entrega_canal.sql`, `0003_sales_core.sql`, `0004_finance_costs.sql`, `0005_finance_views_rpcs.sql`
- PRD (gate NFR4): `docs/prd.md` — seção "NFR4 — status no gate final" e Change Log
- Plano de execução: `docs/stories/epics/epic-2-5-execution-plan.md`
- Carry-forwards afetados: `docs/stories/epics/epic-3-despesas-margem-contribuicao/RUN-LOG.md`, `docs/stories/epics/epic-4-painel-estrategico/RUN-LOG.md`

---

## 7. Histórico

| Data | Ação | Autor |
|------|------|-------|
| 2026-07-03 | Waiver condicional NFR4 emitido. Núcleo turma-aberta/público LIBERADO; fatia in company/mentoria/consultoria CONGELADA. 3 pontos pendentes de confirmação do @architect (§4.6). | Fundador + @po (Pax) |
| 2026-07-03 | Veredito arquitetural dos 3 pontos do §4.6: **parcelamento**, **`modalidade_entrega` remoto/hibrido** e **categorias `transporte`/`estadia`** todos **LIBERADOS** (genéricos, exercíveis por turma aberta). §3 e §4.4 ajustados para coerência. Waiver 100% fechado no lado arquitetural. | @architect (Aria) |
