# RHub Product Requirements Document (PRD)

> **Status:** **Final Gate — GO reconfirmado** para os Epics 1–5 (re-validação @po Pax, 2026-06-26) + **Epic 6 implementado e em revisão operacional** (migrations 0008–0013, CLI, APIs e integração local validados em 2026-08-08). O baseline dos Epics 1–5 não é alterado.
> **Autor:** @pm (Morgan)
> **Data:** 2026-06-24 (conteúdo) · 2026-06-26 (gate final @po) · 2026-08-05 (adendo Epic 6)
> **Fonte canônica:** `docs/brainstorming-session-results.md` (sessão de redefinição do produto, 2026-06-24, facilitada por @analyst Atlas)
> **Substitui:** `docs/prd-v1-obsoleto.md` (PRD v1.0 — visão B2C/EdTech descartada)
> **Próximo passo:** para o baseline existente, seguir o fluxo normal de stories. Para o Epic 6, configurar as raízes autorizadas `01_RH-CURSOS_ATUAL`, `02_RH-CURSOS_HISTORICO` e, após autorização explícita em 2026-08-27, `05_FISCAL_NFE`; medir a cota Free e executar o piloto com `scripts/epic6-ingest.mjs`. O acervo integral e uploads de binários continuam fora do compromisso do plano Free.

> **Nota de rastreabilidade (Constitution Art. IV — No Invention):** Cada requisito abaixo rastreia a um achado da sessão de brainstorming canônica. As tags entre colchetes (ex.: `[BS:M1]`, `[BS:Insight-margem]`, `[BS:Decisão-fechada]`) referenciam a seção de origem em `docs/brainstorming-session-results.md`. Itens ainda em aberto na sessão são tratados como **questões para o arquiteto/PO**, não como requisitos inventados.

---

## Goals and Background Context

### Goals

- Eliminar a **cegueira estratégica** da RH Cursos: consolidar dados hoje fragmentados (Vendas, Financeiro, Marketing, Fiscal, Admin) num único centro de comando que habilite decisão. `[BS:First-Principles-1; Executive-Summary]`
- Entregar o diferencial não-copiável: **lucro por curso/turma e lucro por canal**, via custo direto por turma — responder "qual curso/canal mais LUCRA", não apenas "qual mais vende". `[BS:Insight-central; Future-Innovations]`
- Modelar corretamente a venda **B2B com setor público (90% via empenho)**, incluindo o ciclo de vida do empenho como fluxo principal e comprador ≠ participante. `[BS:Decisão-fechada; Morphological-2]`
- Fornecer **previsão de faturamento** ancorada no histórico de vendas e no prazo empenho→pagamento (15–30 dias). `[BS:M4; Decisão-fechada]`
- Reduzir a dor de "caçar documento em pasta" ao **anexar documentos (empenho, contrato, NF)** diretamente a cada venda. `[BS:M1-leve]`
- Entregar um **MVP enxuto (M1–M4)** que comece pequeno e cresça por dados, sem inventar features fora das decisões reais do fundador. `[BS:Immediate-Opportunities; Insights-Decisão-dirige-escopo]`

### Background Context

A RH Cursos vende treinamentos majoritariamente para o setor público (≈90% do faturamento via empenho), num modelo B2B onde quem compra é uma empresa/órgão — não um aluno avulso. Os dados de cada venda existem (ficha de inscrição, contrato, empenho, NF, despesas da turma), mas estão espalhados em fontes desconectadas. A consequência é cegueira estratégica: a liderança não consegue enxergar quais cursos e canais realmente lucram, cortar despesas com segurança, nem prever o faturamento do ano. O problema-raiz não é falta de dado — é **ausência de consolidação**. `[BS:Executive-Summary; First-Principles-1]`

O RHub v2.0 é uma **plataforma interna de gestão estratégica** (uso interno, não produto vendido) que funciona como uma lente sobre o negócio. Partindo de uma ficha de inscrição real (curso "Auditoria da Folha de Pagamento"), a sessão de descoberta mapeou o modelo de dados central (Cliente → Inscrição/Venda → Turma → Canal → Pagamento, com Responsável ≠ Participantes) e revelou o insight diferenciador: com custo direto por turma é possível calcular **margem por turma**, e daí lucro por curso e por canal — o "porquê próprio" do sistema frente a um ERP genérico. O MVP aprovado pelo fundador concentra-se em quatro módulos (Cadastro de Vendas, Catálogo/Cronograma, Despesas por margem de contribuição, Painel Estratégico). A Fase 2 preserva ROI por canal, capacidade/contratação, emissão de NFS-e e geração documental ampla como roadmap; o incremento autorizado de propostas comerciais (Story 5.3.1) já foi implementado sem promover os demais tipos de documento. `[BS:Morphological-1/2; Insight-central; Decisão-fechada]`

### Change Log

| Date       | Version | Description                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Author               |
| ---------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------- |
| 2026-06-23 | 1.0     | PRD inicial — visão B2C/EdTech (arquivado como `docs/prd-v1-obsoleto.md`)                                                                                                                                                                                                                                                                                                                                                                                                | @pm (Morgan)         |
| 2026-06-24 | 2.0     | Redefinição total: plataforma interna de gestão estratégica. Novo PRD a partir de `docs/brainstorming-session-results.md`. v1.0 arquivado.                                                                                                                                                                                                                                                                                                                               | @pm (Morgan)         |
| 2026-06-24 | 2.0     | Validação @po: **GO (9/10)**. PRD aprovado para arquitetura (@architect/@data-engineer) e criação de stories (@sm). Seção "PO Validation Report" anexada. Status do documento Draft → Validated.                                                                                                                                                                                                                                                                         | @po (Pax)            |
| 2026-06-26 | 2.0     | **Gate final (re-validação @po): GO reconfirmado — 9.5/10.** Verificado contra os artefatos a jusante (arquitetura v2.0, stories 1.1–1.5, pesquisa de modelo de dados): os 5 ajustes recomendados foram **todos absorvidos**; NFR4 endereçado (caveat: fichas in-company/mentoria sintéticas — revalidar antes das migrations do Epic 2). Premissas técnicas do PRD confirmadas pela arquitetura. Status Validated → **Final/Baselined**. Subseção "Final Gate" anexada. | @po (Pax)            |
| 2026-07-03 | 2.0     | **NFR4 → WAIVED (condicional).** O fundador resolveu o gate NFR4 por **waiver condicional**: núcleo turma-aberta/setor-público (ficha real) LIBERADO para produção e novas migrations; freeze cirúrgico mantido só sobre elementos de schema de in company/mentoria/consultoria (respaldo sintético) até revalidação com fichas reais. Sem alteração de FR/NFR — decisão de gate. Documento: `docs/qa/waivers/NFR4-waiver-condicional.md`.                               | Fundador + @po (Pax) |
| 2026-08-05 | 2.1     | **Adendo de produto — Epic 6 proposto e ratificado pelo @pm:** ingestão documental, warehouse de fatos e base de conhecimento pesquisável para as duas raízes do HD, com acesso restrito ao fundador/diretora, processamento local/Supabase, preservação de versões, exclusão de certificados e piloto no plano Free. O adendo não promove a Story 6.1 a Ready; validação @po e handoffs @architect/@data-engineer permanecem obrigatórios.                              | @pm (Morgan)         |
| 2026-08-27 | 2.1.1   | **Origem fiscal autorizada:** `05_FISCAL_NFE` foi incluída como terceira raiz de proveniência para XMLs fiscais; `03_PESSOAL` e `04_FOTOS` permanecem explicitamente fora do BI.                                                                                                  | @data-engineer (Dara) |
| 2026-08-07 | 2.2     | **Epic 6 implementado:** migrations 0008–0012, catálogo de fatos, ingestão/replay, FTS/pgvector, RLS, quota, purge, APIs e CLI validados contra Supabase local; stories 6.1–6.4 em `Ready for Review`.                                                                                                                                                                                                                                                                   | @dev (Dex)           |
| 2026-08-10 | 2.3     | **Epic 6 concluído:** migrations 0008–0015, guards de integridade, publicação/replay, quota, purge, FTS/pgvector, RLS, APIs e CLI validados contra reset limpo; gate QA PASS 10/10 e stories 6.1–6.4 prontas para aceite final.                                                                                                                                                                                                                                          | @dev (Dex)           |
| 2026-08-24 | 2.4     | **Auditoria as-built:** FR16/Story 3.4 registrada como camada opt-in implementada (ativação padrão continua decisão aberta); documentação histórica dos Epics 3/4/6 e do módulo EMAIL sincronizada com o checkout e os gates locais atuais.                                                                                                                                                                                                                           | @dev (Dex)           |

> **Decisão sobre o v1.0 (documentada):** O PRD v1.0 foi **arquivado** como `docs/prd-v1-obsoleto.md` (com banner de obsolescência), e este v2.0 ocupa o caminho canônico `docs/prd.md` (= `core-config.yaml → prd.prdFile`). Motivo: manter a referência canônica apontando para a visão vigente, preservando o histórico sem sobrescrevê-lo.

---

## Requirements

### Functional

- **FR1:** O sistema deve registrar cada **venda/inscrição** como entidade central, vinculando Cliente, Turma, Canal, Responsável, Participantes e Pagamento, espelhando os campos da ficha de inscrição real. `[BS:M1; Morphological-1]`
- **FR2:** O sistema deve cadastrar **Clientes** como empresa/órgão (CNPJ, Inscrição Estadual, endereço) e classificá-los como **público ou privado**. `[BS:Morphological-1]`
- **FR3:** Cada venda deve distinguir o **Responsável (decisor/pagador)** de **N Participantes (quem assiste)**, permitindo múltiplos participantes por venda. `[BS:Morphological-2]`
- **FR4:** O sistema deve registrar o **Canal** de cada venda (site, WhatsApp, e-mail, indicação, prospecção) para posterior atribuição de lucro por canal. `[BS:Morphological-1; Insight-central]`
- **FR5:** O sistema deve gerenciar o **ciclo de vida da venda pública (empenho)** através da máquina de status: **Proposta → Empenhado → Curso Realizado → NF Emitida → Liquidado → Pago**. `[BS:M1; Decisão-fechada]`
- **FR6:** O sistema deve suportar o **fluxo de venda privada simplificado** (cartão/boleto, ≈10%): **Proposta → Pago**, como caminho curto da mesma máquina de status. `[BS:M1; Decisão-fechada]`
- **FR7:** O sistema deve registrar o **Pagamento** de cada venda: forma (Depósito/Boleto/Empenho/Cartão), vencimento e status — alimentando a receita do Financeiro. `[BS:Morphological-1]`
- **FR8:** O sistema deve **registrar a Nota Fiscal** vinculada à venda (número, data, valor, status). A emissão permanece manual via portal ISS Fazenda DF no MVP (emissão automática é Fase 2). `[BS:M1; Decisão-fechada]`
- **FR9:** O sistema deve permitir **anexar documentos** (empenho, contrato, NF) a cada venda, com armazenamento e vínculo (não gera documentos — apenas armazena/vincula). `[BS:M1-leve]`
- **FR10:** O sistema deve manter um **catálogo de Cursos/ofertas**, suportando tipos de oferta como variações de uma mesma entidade: turma aberta, in company, mentoria/consultoria. `[BS:M2; Morphological-3]`
- **FR11:** O sistema deve registrar **Turmas** (curso + datas + modalidade), sendo a Turma a unidade que também origina o cronograma. `[BS:M2; Morphological-1]`
- **FR12:** O sistema deve apresentar uma **visão de calendário/cronograma anual** derivada das Turmas com datas (cronograma é dado derivado, não módulo separado). `[BS:M2; Insights-Cronograma]`
- **FR13:** O sistema deve registrar **Despesas** com classificação em três categorias: **diretas da turma** (instrutor, transmissão, transporte, aluguel de espaço, coffee break, material, estadia), **overhead fixo** (equipe, aluguel, internet, energia) e **proporcionais** (marketing/anúncios por canal, impostos como % da receita). `[BS:M3; Morphological-4]`
- **FR14:** Despesas diretas devem poder ser **vinculadas a uma Turma**; despesas de overhead/proporcionais podem existir sem vínculo a turma. `[BS:M3; Morphological-4]`
- **FR15:** O sistema deve calcular a **margem de contribuição por turma** = `Receita da turma − Custos Diretos da turma`, tratando overhead como bloco mensal único (sem rateio) no MVP. `[BS:M3; Decisão-fechada-rateio]`
- **FR16:** O sistema deve oferecer, como **camada extra opcional** (fora do núcleo MVP), o rateio de overhead por receita para apurar lucro líquido por curso, sem confundir com a margem de contribuição. `[BS:M3; Decisão-fechada-rateio; Ainda-aberto]`
- **FR17:** O Painel Estratégico deve exibir **receita consolidada** com recortes temporais. `[BS:M4]`
- **FR18:** O Painel Estratégico deve exibir **lucro por curso** (com base em receita − custos diretos das turmas do curso). `[BS:M4; Insight-central]`
- **FR19:** O Painel Estratégico deve exibir **lucro por canal** (com base na atribuição de canal das vendas). `[BS:M4; Insight-central]`
- **FR20:** O Painel Estratégico deve exibir **previsão de faturamento**, usando vendas Empenhadas/Liquidadas e o prazo empenho→pagamento de 15–30 dias. `[BS:M4; Decisão-fechada]`

### Non Functional

- **NFR1:** A plataforma é de **uso interno** da RH Cursos; não há concorrência de mercado a vencer e o MVP pode começar enxuto e crescer por dados. `[BS:Executive-Summary; Insights-Uso-interno]`
- **NFR2:** O modelo de dados deve ser **fonte única de verdade**: todos os indicadores do Painel derivam de M1 (Vendas) + M3 (Despesas), sem números fictícios ou duplicação de origem. `[BS:Action-Planning-#1; M3]`
- **NFR3:** Documentos anexados (empenho, contrato, NF) devem ser **persistidos com baixo custo técnico** em bucket privado do Supabase Storage, conforme a arquitetura e a Story 2.6. `[BS:M1-leve]`
- **NFR4:** O modelo de dados deve ser **validado contra fontes reais adicionais** (ao menos 1–2 fichas/contratos de in company, mentoria e venda pública) antes de congelar o schema. `[BS:Action-Planning-#1; Next-Session]`
- **NFR5:** A apuração financeira do MVP deve usar **margem de contribuição** (sem rateio de overhead), mantendo o rateio por receita como camada separada e claramente distinta. `[BS:Decisão-fechada-rateio]`
- **NFR6:** O sistema deve preservar o **histórico de vendas como ativo comercial** (base para futura geração de atestado de capacidade técnica em Fase 2). `[BS:Moonshot-3; Future-Innovations-4]`

> **Questões abertas registradas pela sessão (a resolver com @architect/@po — NÃO viram requisito MVP até decisão):** (a) regras de recorrência/assinatura e seu impacto no faturamento previsto; (b) quando ativar **por padrão** e como evoluir a exibição do rateio por receita (camada B), cuja implementação opt-in já existe; (c) definição da área "Inovação" antes de qualquer escopo; (d) quantos usuários internos e quais papéis/permissões; (e) se o RHub substitui ou convive com as ferramentas atuais. `[BS:Ainda-aberto; Questions-That-Emerged]`

---

## User Interface Design Goals

> Pré-preenchido com base no contexto da sessão (não há spec de UI detalhada; estas são premissas de produto a confirmar pelo @ux-design-expert).

### Overall UX Vision

Uma ferramenta de **gestão interna orientada a decisão**: telas de cadastro eficientes (digitação rápida da ficha de inscrição) que alimentam um **painel estratégico de leitura clara**. O foco da experiência não é o registro transacional em si, mas a **visibilidade consolidada** — o gestor abre o RHub para _decidir_, não apenas para _digitar_. `[BS:First-Principles-Insights; Executive-Summary]`

### Key Interaction Paradigms

- **Cadastro guiado de venda** que espelha a ficha de inscrição real, reduzindo atrito na entrada de dados (Cliente, Turma, Canal, Participantes, Pagamento). `[BS:Morphological-1]`
- **Avanço de status da venda** ao longo do ciclo de empenho (Proposta → … → Pago) como ação central e visível. `[BS:M1]`
- **Painel com recortes** por curso, por canal e por período; leitura de "o que lucra" em destaque sobre "o que vende". `[BS:M4; Insight-central]`
- **Anexar/visualizar documentos** no contexto da venda. `[BS:M1-leve]`

### Core Screens and Views

- Tela de Cadastro/Edição de Venda (com participantes, pagamento, status e anexos). `[BS:M1]`
- Lista/Pipeline de Vendas por status do ciclo de empenho. `[BS:M1]`
- Catálogo de Cursos & Turmas. `[BS:M2]`
- Calendário/Cronograma Anual. `[BS:M2]`
- Lançamento de Despesas (com categorização e vínculo a turma). `[BS:M3]`
- Painel Estratégico (receita, lucro por curso, lucro por canal, previsão de faturamento). `[BS:M4]`

### Accessibility: WCAG AA

`[AUTO-DECISION] Nível de acessibilidade não especificado na sessão → WCAG AA (reason: padrão pragmático para ferramenta interna; alinhado ao default sugerido pelo template; revisável pelo @ux-design-expert se uso interno restrito justificar relaxar)`

### Branding

Nenhum guia de marca foi definido na sessão. Premissa: aplicar identidade visual sóbria e funcional da RH Cursos; a definir com @ux-design-expert. `[AUTO-DECISION] sem dado na sessão → adiar para UX (reason: No Invention — não inventar requisitos de marca)`

### Target Device and Platforms: Web Responsive

`[AUTO-DECISION] plataforma-alvo não fixada na sessão → Web Responsive (reason: stack Next.js + Supabase confirmada no handoff; uso interno em desktop com acesso eventual mobile; arquitetura registrada em docs/architecture/architecture.md)`

---

## Technical Assumptions

> Pré-populado a partir do handoff (@analyst → @pm) e da sessão. Decisões técnicas finais são autoridade do @architect.

### Repository Structure: Monorepo

`[AUTO-DECISION] estrutura de repositório não definida na sessão → Monorepo (reason: projeto solo/interno, app único Next.js + Supabase; monorepo simplifica setup e está alinhado às convenções AIOX (packages/). Confirmada no handoff de arquitetura.)`

### Service Architecture

**Monolito modular** servido por Next.js com backend gerenciado pelo Supabase (Postgres + Auth + Storage). A sessão indicou essa stack como provável; o handoff do @architect formalizou a arquitetura em `docs/architecture/architecture.md`. `[BS:handoff-stack; Action-Planning-#1]`

### Testing Requirements

`[AUTO-DECISION] nível de testes não especificado na sessão → Unit + Integration (reason: financeiro/cálculo de margem exige testes de integração confiáveis sobre o cálculo Receita−Custos; Article V Quality First. Pirâmide completa fica a critério do @architect/@qa.)`

### Additional Technical Assumptions and Requests

- **Stack confirmada:** Next.js (frontend/app) + Supabase (Postgres, Auth, Storage), conforme `docs/architecture/architecture.md`. `[BS:handoff-stack]`
- **Modelo de dados central** já esboçado pela sessão (Cliente, Inscrição/Venda, Turma, Canal, Pagamento, Despesa; Responsável ≠ Participantes; máquina de status do empenho) deve ser formalizado em schema pelo @data-engineer, validado contra fichas reais adicionais antes de congelar. `[BS:Morphological-1/2; Action-Planning-#1; NFR4]`
- **Cálculo financeiro:** margem de contribuição como método-padrão do MVP; rateio por receita isolado em camada opcional. `[BS:Decisão-fechada-rateio]`
- **Armazenamento de documentos:** Supabase Storage privado para anexos da venda, conforme a arquitetura e a Story 2.6. `[BS:M1-leve; NFR3]`
- **Viabilidade de NFS-e (Fase 2):** o portal ISS Fazenda DF provavelmente não tem API limpa; exige pesquisa de viabilidade antes de prometer emissão automática. `[BS:Moonshot-2]`

---

## Epic List

> Sequência seguindo boas práticas ágeis: o Epic 1 estabelece a fundação **e** entrega valor inicial (cadastro de cursos/turmas, que também é o cronograma — baixo esforço, base de M1). Cada epic subsequente é um incremento implantável de valor. Os epics 1–4 cobrem o MVP aprovado (M1–M4); o Epic 5 agrupa o roadmap de Fase 2.

- **Epic 1 — Fundação & Catálogo/Cronograma (M2):** Estabelecer infraestrutura do app (Next.js + Supabase, auth, deploy, schema base) e entregar o primeiro valor: catálogo de cursos e turmas com visão de cronograma anual. `[BS:M2]`
- **Epic 2 — Cadastro de Vendas & Ciclo do Empenho (M1):** Registrar a venda como fonte de verdade (Cliente, Participantes, Canal, Pagamento), com a máquina de status do empenho e anexos de documentos. `[BS:M1; M1-leve]`
- **Epic 3 — Despesas & Margem de Contribuição (M3):** Lançar despesas classificadas e calcular margem por turma — habilitando "cortar despesas" e a base do lucro. `[BS:M3]`
- **Epic 4 — Painel Estratégico (M4):** Consolidar M1+M3 em receita, lucro por curso, lucro por canal e previsão de faturamento — a entrega de valor que justifica o produto. `[BS:M4]`
- **Epic 5 — Roadmap Fase 2 (M5/M6 + Documentos + Logística + NFS-e):** Agrupar as inovações futuras: ROI por canal, capacidade/contratação, geração automática de documentos, logística/entrega e emissão de NFS-e. `[BS:Future-Innovations; Moonshots]`
- **Epic 6 — Ingestão Documental, Warehouse de Fatos e Base de Conhecimento (adendo de produto):** Criar uma camada somente pesquisável sobre o acervo administrativo/financeiro do HD, habilitando busca documental, RAG e fatos estratégicos com proveniência, sem mutar o domínio operacional. O piloto é local/Supabase, restrito ao fundador e à diretora, com guarda de cota no plano Free. `[Founder-confirmed-2026-08-05]`

---

## Epic 1 — Fundação & Catálogo/Cronograma (M2)

**Objetivo:** Levantar a infraestrutura mínima do RHub (app Next.js + Supabase com auth e deploy) e, no mesmo incremento, entregar o módulo de menor esforço e maior base — Catálogo de Cursos e Turmas — que também origina o cronograma anual. Ao fim do epic há um app implantado, autenticável e já útil para responder "quais cursos temos" e "qual o calendário do ano". `[BS:M2; Insights-Cronograma]`

### Story 1.1 Fundação do projeto e canary

As a gestor interno da RH Cursos,
I want um app RHub implantado e acessível com uma página de saúde,
so that exista uma base técnica funcionando de ponta a ponta para construir os módulos.

#### Acceptance Criteria

2: Conexão com Supabase (Postgres) verificada por uma rota/página de health-check ("canary") que confirma app + banco operantes.
3: Estrutura de pastas e padrões base estabelecidos conforme arquitetura definida pelo @architect.

### Story 1.2 Autenticação de usuário interno

As a usuário interno autorizado,
I want fazer login no RHub,
so that apenas pessoas autorizadas acessem os dados estratégicos da empresa.

#### Acceptance Criteria

1: Login/logout via Supabase Auth funcionando.
2: Rotas/telas do RHub protegidas — acesso só após autenticação.
3: A definição de papéis/permissões fica registrada como questão aberta para refinamento (a sessão não fixou papéis); MVP usa acesso autenticado único. `[BS:Questions-That-Emerged]`

### Story 1.3 Cadastro de Cursos e tipos de oferta

As a gestor,
I want cadastrar cursos e seus tipos de oferta (turma aberta, in company, mentoria/consultoria),
so that exista um catálogo central que as vendas e turmas referenciam.

#### Acceptance Criteria

1: CRUD de Curso (criar, listar, editar, inativar).
2: Cada Curso suporta tipos de oferta como variações da mesma entidade (turma aberta, in company, mentoria/consultoria). `[BS:Morphological-3]`
3: Catálogo listável e pesquisável.

### Story 1.4 Cadastro de Turmas (curso + datas + modalidade)

As a gestor,
I want registrar turmas com curso, datas e modalidade,
so that cada oferta concreta seja rastreável e sirva de base para vendas e despesas.

#### Acceptance Criteria

1: CRUD de Turma vinculada a um Curso, com datas e modalidade (presencial/telepresencial/etc.). `[BS:Morphological-1]`
2: Turma é a unidade à qual vendas (M1) e custos diretos (M3) se vincularão.
3: Listagem de turmas por curso e por período.

### Story 1.5 Cronograma anual derivado das turmas

As a gestor,
I want visualizar o calendário anual das turmas,
so that eu enxergue o cronograma do ano sem manter um módulo separado.

#### Acceptance Criteria

1: Visão de calendário/cronograma que deriva automaticamente das Turmas com datas (sem entidade "cronograma" separada). `[BS:Insights-Cronograma]`
2: Filtro por período (mês/ano) e por curso.

---

## Epic 2 — Cadastro de Vendas & Ciclo do Empenho (M1)

**Objetivo:** Implementar a entidade central do sistema — a venda/inscrição — espelhando a ficha real, com Cliente B2B, Responsável ≠ Participantes, Canal, Pagamento, a máquina de status do empenho e o anexo de documentos. Ao fim, toda venda vira fonte de verdade auditável e a previsão de faturamento passa a ter insumo. `[BS:M1; M1-leve; Action-Planning-#1]`

### Story 2.1 Cadastro de Clientes (empresa/órgão)

As a gestor,
I want cadastrar clientes como empresa/órgão com seus dados e natureza pública/privada,
so that as vendas se vinculem ao comprador correto e o domínio B2B fique fiel.

#### Acceptance Criteria

1: CRUD de Cliente com CNPJ, Inscrição Estadual e endereço. `[BS:Morphological-1]`
2: Cliente classificado como público ou privado. `[BS:Morphological-1]`
3: Cliente pesquisável por nome/CNPJ.

### Story 2.2 Registro de Venda/Inscrição com participantes

As a gestor,
I want registrar uma venda vinculando Cliente, Turma, Canal, Responsável e N Participantes,
so that exista a fonte de verdade da qual todos os indicadores derivam.

#### Acceptance Criteria

1: Venda vincula Cliente, Turma e Canal. `[BS:M1; Morphological-1]`
2: Venda distingue Responsável (decisor/pagador) de N Participantes (quem assiste). `[BS:Morphological-2]`
3: Canal registrado a partir de lista (site, WhatsApp, e-mail, indicação, prospecção). `[BS:Morphological-1]`
4: Formulário espelha os campos da ficha de inscrição real.

### Story 2.3 Pagamento da venda

As a gestor,
I want registrar a forma, vencimento e status de pagamento de cada venda,
so that a receita do Financeiro seja alimentada com precisão.

#### Acceptance Criteria

1: Pagamento registra forma (Depósito/Boleto/Empenho/Cartão), vencimento e status. `[BS:Morphological-1]`
2: O pagamento é a fonte de receita usada por M3/M4.

### Story 2.4 Máquina de status do ciclo do empenho

As a gestor,
I want avançar a venda pelo ciclo Proposta → Empenhado → Curso Realizado → NF Emitida → Liquidado → Pago,
so that o fluxo do setor público (90% do faturamento) seja gerido como regra, não exceção.

#### Acceptance Criteria

1: Máquina de status pública implementada: Proposta → Empenhado → Curso Realizado → NF Emitida → Liquidado → Pago. `[BS:M1; Decisão-fechada]`
2: Caminho privado curto suportado: Proposta → Pago (cartão/boleto, ≈10%). `[BS:M1; Decisão-fechada]`
3: Pipeline de vendas listável por status.
4: Transições inválidas bloqueadas.

### Story 2.5 Registro de Nota Fiscal

As a gestor,
I want registrar os dados da NF (número, data, valor, status) na venda,
so that o controle fiscal viva junto da venda enquanto a emissão segue manual.

#### Acceptance Criteria

1: NF registrada na venda com número, data, valor e status. `[BS:M1; Decisão-fechada]`
2: Fica explícito que a emissão é manual via portal ISS Fazenda DF no MVP (emissão automática é Fase 2). `[BS:Decisão-fechada]`

### Story 2.6 Anexar documentos à venda

As a gestor,
I want anexar empenho, contrato e NF a cada venda,
so that eu pare de caçar documentos espalhados em pastas.

#### Acceptance Criteria

1: Upload e vínculo de documentos (empenho, contrato, NF) à venda. `[BS:M1-leve]`
2: Visualização/download dos anexos no contexto da venda.
3: Apenas armazenamento/vínculo — sem geração de documentos (geração é Fase 2). `[BS:M1-leve]`

---

## Epic 3 — Despesas & Margem de Contribuição (M3)

**Objetivo:** Permitir o lançamento de despesas classificadas (diretas da turma, overhead fixo, proporcionais) e calcular a margem de contribuição por turma, habilitando as decisões "cortar despesas" e a base do "lucro por curso". Sem este epic não há lucro — apenas receita. `[BS:M3; Action-Planning-#2]`

### Story 3.1 Lançamento e categorização de Despesas

As a gestor,
I want lançar despesas classificadas como diretas, overhead ou proporcionais,
so that os custos do negócio fiquem organizados para apuração de margem.

#### Acceptance Criteria

1: CRUD de Despesa com categoria: direta da turma, overhead fixo, ou proporcional. `[BS:M3; Morphological-4]`
2: Categorias-padrão pré-definidas (ex.: instrutor, transmissão, transporte, aluguel, coffee break, material, estadia para diretas; equipe, aluguel, internet, energia para overhead; mkt/anúncios e impostos para proporcionais). `[BS:Morphological-4]`

### Story 3.2 Vínculo de custo direto à Turma

As a gestor,
I want vincular despesas diretas a uma turma específica,
so that cada turma carregue seu custo real para o cálculo de margem.

#### Acceptance Criteria

1: Despesa direta pode ser vinculada a uma Turma. `[BS:M3; Morphological-4]`
2: Despesas de overhead/proporcionais podem existir sem vínculo a turma. `[BS:M3]`

### Story 3.3 Cálculo de margem de contribuição por turma

As a gestor,
I want ver a margem de contribuição de cada turma (Receita − Custos Diretos),
so that eu saiba quais turmas realmente contribuem para o resultado.

#### Acceptance Criteria

1: Margem por turma = Receita da turma − Custos Diretos da turma. `[BS:M3; Decisão-fechada-rateio]`
2: Overhead tratado como bloco mensal único, sem rateio, no MVP. `[BS:Decisão-fechada-rateio]`
3: Cálculo coberto por testes de integração (financeiro confiável). `[NFR alinhado a Quality First]`

### Story 3.4 (Opcional) Rateio de overhead por receita

As a gestor,
I want opcionalmente ratear overhead por receita para ver lucro líquido por curso,
so that eu tenha uma visão líquida quando precisar, sem confundir com a margem de contribuição.

#### Acceptance Criteria

1: Camada opcional, fora do núcleo MVP, que rateia overhead por receita. `[BS:Decisão-fechada-rateio]`
2: Lucro líquido exibido de forma claramente distinta da margem de contribuição. `[BS:Ainda-aberto]`
3: A camada permanece opt-in e a decisão de "quando ativar" por padrão continua aberta; isso não bloqueia a implementação nem altera o núcleo MVP. `[BS:Ainda-aberto]`

---

## Epic 4 — Painel Estratégico (M4)

**Objetivo:** Consolidar os dados de M1 (vendas) e M3 (despesas) num painel que entrega a visibilidade que hoje falta: receita, lucro por curso, lucro por canal e previsão de faturamento. É a entrega que justifica a existência do RHub — transformar dado fragmentado em decisão. `[BS:M4; Action-Planning-#3]`

### Story 4.1 Receita consolidada

As a gestor,
I want ver a receita consolidada com recortes temporais,
so that eu acompanhe o desempenho financeiro do negócio.

#### Acceptance Criteria

1: Receita agregada a partir dos pagamentos das vendas. `[BS:M4; Morphological-1]`
2: Recortes por período (mês/trimestre/ano).

### Story 4.2 Lucro por curso

As a gestor,
I want ver o lucro por curso,
so that eu invista nos cursos que mais LUCRAM, não apenas nos que mais vendem.

#### Acceptance Criteria

1: Lucro por curso calculado a partir da receita e dos custos diretos das turmas do curso. `[BS:M4; Insight-central]`
2: Ranking/visão comparativa entre cursos.

### Story 4.3 Lucro por canal

As a gestor,
I want ver o lucro por canal de aquisição,
so that eu escolha onde investir em marketing com base em retorno real.

#### Acceptance Criteria

1: Lucro por canal calculado a partir da atribuição de canal das vendas e custos proporcionais. `[BS:M4; Insight-central]`
2: Visão comparativa entre canais.

### Story 4.4 Previsão de faturamento

As a gestor,
I want ver a previsão de faturamento,
so that eu planeje o ano com base em vendas já empenhadas e o prazo de pagamento.

#### Acceptance Criteria

1: Previsão considera vendas Empenhadas/Liquidadas e o prazo empenho→pagamento de 15–30 dias. `[BS:M4; Decisão-fechada]`
2: Visão consolidada que apoia planos estratégicos de gestão. `[BS:M4]`

---

## Epic 5 — Roadmap Fase 2 (M5/M6 + Documentos + Logística + NFS-e)

**Objetivo:** Agrupar, como roadmap explícito (não escopo do MVP), as inovações futuras que dependem de dados acumulados ou de pesquisa de viabilidade. Cada story aqui é um marcador de Fase 2 — refinada quando o MVP estiver em uso e gerando dados. `[BS:Future-Innovations; Moonshots]`

### Story 5.1 ROI por canal (M5)

As a gestor,
I want análise dedicada de ROI por canal,
so that eu otimize o investimento de marketing com base em retorno acumulado.

#### Acceptance Criteria

1: Depende de M1 com atribuição de canal consistente acumulada. `[BS:M5]`
2: Marcado como Fase 2 — refinar após volume de dados.

### Story 5.2 Capacidade/Contratação (M6)

As a gestor,
I want visão de carga/volume por área vs. capacidade,
so that eu decida onde contratar.

#### Acceptance Criteria

1: Definir como medir carga por área (questão de definição). `[BS:M6]`
2: Marcado como Fase 2.

### Story 5.3 Geração automática de documentos

As a gestor,
I want gerar proposta, recibo, contrato, certificado e atestado de capacidade técnica a partir dos dados da venda,
so that eu elimine retrabalho e use o histórico como ativo para licitações.

#### Acceptance Criteria

1: Templates de documento + merge dos dados de M1. `[BS:Future-Innovations-4]`
2: Atestado de capacidade técnica usa o histórico de vendas como ativo. `[BS:Moonshot-3]`
3: Marcado como Fase 2 (MVP apenas anexa documentos, não gera).

### Story 5.4 Logística/Entrega

As a gestor operacional,
I want agendar sala/transmissão, imprimir material, emitir certificados e confirmar presença,
so that a operação por turma seja gerida.

#### Acceptance Criteria

1: Fluxo operacional vinculado a participantes e turma. `[BS:Future-Innovations-5]`
2: Marcado como Fase 2.

### Story 5.5 Emissão de NFS-e (portal ISS Fazenda DF)

As a gestor,
I want emitir a NFS-e direto do RHub,
so that eu elimine a ida manual ao portal do governo num negócio 90% público.

#### Acceptance Criteria

1: Pesquisa de viabilidade do portal ISS Fazenda DF (provável ausência de API limpa) ANTES de prometer a feature. `[BS:Moonshot-2]`
2: Marcado como Fase 2 / Moonshot, condicionado à viabilidade técnica.

### Story 5.6 (Backlog) Produtos novos: Materiais e Assinaturas

As a gestor,
I want oferecer novos tipos de produto (materiais, assinaturas),
so that o negócio expanda além de turmas e mentorias.

#### Acceptance Criteria

1: Regras de recorrência (assinatura) e entrega de material a definir. `[BS:Future-Innovations-3; Ainda-aberto]`
2: Backlog — depende de definição de recorrência (questão aberta).

> **Backlog indefinido registrado:** área "Inovação" mencionada na sessão permanece **indefinida** e fora de escopo até que seu significado seja definido. NÃO gerar stories para ela (No Invention). `[BS:Ainda-aberto]`

---

## Epic 6 — Ingestão Documental, Warehouse de Fatos e Base de Conhecimento (Adendo v2.1)

> **Status do adendo:** `Implemented / QA PASS 10/10` (2026-08-10). O baseline dos Epics 1–5 permanece inalterado; Epic 5 continua roadmap de fase 2. O detalhamento operacional e a evidência vivem em [`docs/stories/epics/epic-6-ingestao-documental/RUN-LOG.md`](stories/epics/epic-6-ingestao-documental/RUN-LOG.md) e no gate final.

**Objetivo:** transformar o acervo administrativo/financeiro das raízes autorizadas do HD em uma camada pesquisável do RHub que responda, simultaneamente, a buscas documentais, perguntas por significado (RAG) e consultas de fatos estratégicos/mensuráveis, preservando a proveniência e sem alterar automaticamente as tabelas operacionais. `[Founder-confirmed-2026-08-05; fiscal-root-authorized-2026-08-27]`

**Fronteira do piloto:** processamento somente local ou dentro do Supabase; acesso apenas do fundador e da diretora; a versão mais recente é vigente e as anteriores permanecem auditáveis; certificados, chaves, credenciais e arquivos equivalentes são excluídos/quarentenados; o plano Free serve apenas para medir um piloto, não para prometer a carga integral do acervo. `[Founder-confirmed-2026-08-05]`

### Story map do adendo

| Story                                            | Entregável                                                                   | Limite de produto                                                                       | Dependência principal                            |
| ------------------------------------------------ | ---------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- | ------------------------------------------------ |
| 6.1 — Fundação de ingestão e catálogo documental | CLI/control plane, inventário idempotente e extração com estados explícitos  | Não promove fatos ao domínio operacional e não congela decisões vetoriais ainda abertas | Stories 1.2 e 2.6; handoff inicial de @architect |
| 6.2 — Warehouse de fatos e proveniência          | Fatos pesquisáveis com confiança, localização, versão e validação humana     | Não substitui vendas, clientes, pagamentos ou despesas oficiais                         | 6.1; catálogo de fatos de @data-engineer/@po     |
| 6.3 — Knowledge base e busca híbrida             | Full-text + similaridade vetorial com filtros e citações de origem           | Modelo/dimensão de embedding e contrato de consulta dependem da arquitetura             | 6.1; decisões @architect/@data-engineer          |
| 6.4 — Piloto, segurança e operação               | RLS, guarda de cota Free, retomada, observabilidade e relatório de qualidade | Sem carga integral de binários e sem APIs externas                                      | 6.1–6.3; Story 3.5 para integração               |
| 6.5 — Inteligência de decisão e análise histórica | Catálogo versionado, fatos elegíveis, indicadores, tendências, alertas, insights, cenários e registro de decisões | Somente leitura sobre fontes operacionais; sem promoção automática ou decisão autônoma | 6.1–6.4; Stories 1.2 e 4.1–4.4 |

### Critérios de sucesso do epic

1. O inventário em modo dry-run classifica os candidatos das raízes autorizadas, bloqueia segredos/certificados e é reexecutável.
2. SHA-256 elimina duplicatas exatas; a versão mais recente é vigente e versões anteriores são auditáveis.
3. Texto/dados e falhas de extração são persistidos com estado explícito e localização de origem quando disponível.
4. Fatos estratégicos mantêm documento, versão, localização, extrator, confiança e validação humana, sem mutação automática do domínio operacional.
5. Busca textual e semântica retorna origem/página e respeita filtros, sensibilidade e versão vigente.
6. RLS nega anônimos e limita o domínio aos dois usuários internos; `service_role` não chega ao browser.
7. O piloto interrompe antes de exceder a cota Free, pode ser retomado e entrega relatório de cobertura, qualidade, erros e consumo.
8. A Story 6.5 transforma fatos validados em resultados determinísticos com `run_id`, cobertura, confiança, evidência, alertas e insights rastreáveis; cenários e decisões humanas permanecem separados do domínio operacional.

### Governança do adendo

- @architect/@data-engineer registraram as fronteiras e o desenho físico em `docs/architecture/` e migrations 0008–0013.
- @sm refinou a Story 6.1 e criou as Stories 6.2–6.4; todas têm file list, Dev Agent Record e gate QA final PASS 10/10.
- @dev implementou o vertical slice completo e validou-o em Supabase local; a próxima decisão de produto é a aprovação do relatório do piloto e eventual expansão do corpus.

---

## Checklist Results Report

> **Concluído por validação manual equivalente.** Os arquivos `pm-checklist` e
> `po-master-checklist` existem em `.aiox-core/product/checklists/`, mas o
> comando automatizado correspondente não estava disponível neste install; por
> isso o @po aplicou manualmente o checklist AIOX de 10 pontos. O resultado, a
> pontuação e as ressalvas estão registrados imediatamente abaixo em **PO
> Validation Report** e foram revalidados no **Final Gate**.

---

## PO Validation Report

> **Validado por:** @po (Pax) · **Data:** 2026-06-24 · **Método:** checklist de 10 pontos do AIOX (`story-lifecycle.md`) aplicado em nível de PRD/epics/stories. O arquivo `po-master-checklist.md` está em `.aiox-core/product/checklists/`; a execução foi manual porque o comando automatizado não estava disponível. Esta seção é de autoria do @po e **não altera** o conteúdo de autoria do @pm.

### Veredito: GO — 9/10

PRD coerente, rastreável à fonte canônica e com sequenciamento incremental sólido. Aprovado para seguir para @architect/@data-engineer (schema) e @sm (draft do Epic 1). Os pontos abaixo são ajustes de refinamento, não bloqueios.

### Pontuação item a item

| #   | Critério                                     | Nota   | Observação                                                                                                                                                                                                           |
| --- | -------------------------------------------- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Título claro e objetivo                      | ✅ 1.0 | Epics e stories com títulos claros (módulo + objetivo).                                                                                                                                                              |
| 2   | Descrição completa (problema/necessidade)    | ✅ 1.0 | "Cegueira estratégica" bem articulada; cada story tem As-a/I-want/so-that.                                                                                                                                           |
| 3   | Critérios de aceitação testáveis             | ⚠️ 0.7 | ACs claros e em sua maioria testáveis, mas em formato declarativo, não Given/When/Then. Story 2.4 (transições inválidas bloqueadas) e 3.3 (cálculo de margem) precisam de ACs mais granulares por transição/fórmula. |
| 4   | Escopo bem definido (IN/OUT)                 | ✅ 1.0 | IN (M1–M4) vs OUT (Fase 2 no Epic 5) explícito; "Inovação" marcada como fora de escopo.                                                                                                                              |
| 5   | Dependências mapeadas                        | ✅ 1.0 | Sequência 1→2→3→4 sem dependência para frente; Epic 4 depende de M1+M3, Epic 3 de M1, todos sobre fundação do Epic 1.                                                                                                |
| 6   | Estimativa de complexidade                   | ⚠️ 0.6 | Ausente. PRD não traz sizing por story/epic. Aceitável neste estágio (sizing é trabalho do @sm no draft), mas registrado como gap.                                                                                   |
| 7   | Valor de negócio claro                       | ✅ 1.0 | Cada epic conecta a uma decisão do fundador (cortar despesa, lucro por curso/canal, prever faturamento).                                                                                                             |
| 8   | Riscos documentados                          | ✅ 1.0 | NFR4 (validar schema contra fichas reais), Story 5.5 (viabilidade NFS-e antes de prometer), rateio isolado — riscos endereçados.                                                                                     |
| 9   | Critérios de Done                            | ✅ 0.9 | Objetivos de epic funcionam como DoD; cálculo financeiro com testes de integração (Story 3.3 AC3). Falta DoD transversal de NFR (LGPD/RLS) — ver ajuste 3.                                                           |
| 10  | Alinhamento com a fonte (brainstorming v2.0) | ✅ 1.0 | Rastreabilidade `[BS:*]` exemplar em todos FRs/NFRs/stories. Article IV (No Invention) satisfeito.                                                                                                                   |

**Total: 9.0/10** (média ponderada dos critérios; ≥7 = GO).

### Cobertura dos 4 módulos do MVP

| Módulo                 | Epic   | FRs       | Status                                              |
| ---------------------- | ------ | --------- | --------------------------------------------------- |
| M2 Catálogo/Cronograma | Epic 1 | FR10–FR12 | ✅ Coberto + fundação técnica embutida              |
| M1 Vendas/Empenho      | Epic 2 | FR1–FR9   | ✅ Coberto (ciclo empenho, B2B, anexos)             |
| M3 Despesas/Margem     | Epic 3 | FR13–FR16 | ✅ Coberto (margem de contribuição; rateio isolado) |
| M4 Painel              | Epic 4 | FR17–FR20 | ✅ Coberto (receita, lucro curso/canal, previsão)   |

Sequenciamento aprovado: Epic 1 entrega fundação **e** valor (catálogo/cronograma de baixo esforço), evitando epic puramente técnico. Cada epic posterior é incremento implantável. Boas práticas ágeis respeitadas.

### Tratamento das questões em aberto (Article IV)

Verificado que as 5 questões em aberto da sessão foram corretamente mantidas como **questões**, não como requisitos inventados:

- (a) Recorrência/assinatura → Story 5.6 (backlog, condicionada). ✅
- (b) Rateio por receita (camada B) → FR16/NFR5 + Story 3.4 (implementada opt-in; ativação por padrão continua decisão aberta). ✅
- (c) "Inovação" → explicitamente marcada como indefinida e fora de escopo, sem stories. ✅
- (d) Papéis/permissões → Story 1.2 AC3 (MVP = acesso autenticado único; papéis = questão aberta). ✅
- (e) Substituir vs. conviver com ferramentas atuais → permanece como questão (não vira requisito). ✅

### Decisões que o PO resolveu no baseline (registro histórico)

- **[AUTO-DECISION]** Status do documento Draft v2.0 → **Validated v2.0** (reason: veredito GO; alinha ao story-lifecycle, onde o GO do @po promove o artefato).
- **[AUTO-DECISION — resolvida]** Artefatos órfãos da visão v1 em `docs/stories/` (`epic-5-social-sharing-distribution.md`, `5.1.linkedin-share-service.md`) foram marcados como obsoletos e arquivados em `docs/stories/_v1-obsoleto/`. Eles não são fonte canônica e foram preservados como histórico para evitar colisão com a numeração vigente do Epic 5.

### Ajustes recomendados no draft do Epic 1 (histórico — todos fechados)

1. **Arquivar artefatos v1 antes de criar stories novas:** concluído em `docs/stories/_v1-obsoleto/`; a numeração `5.x` agora pertence ao Epic 5 v2.0 (Roadmap Fase 2).
2. **ACs em Given/When/Then:** ao expandir as stories do Epic 1 (1.1–1.5), reescrever ACs no formato Given/When/Then para testabilidade (item 3 do checklist).
3. **Adicionar sizing por story** (pontos ou T-shirt) no draft — gap do PRD (item 6).
4. **NFR transversal de segurança/dados:** a Story 1.2 (auth) deve carregar, como AC ou Dev Note, a expectativa de **RLS no Supabase** e tratamento **LGPD** (dados B2B de órgãos públicos: CNPJ, IE, participantes). Hoje o PRD não distribui explicitamente NFRs de LGPD/RLS — registrar para @architect formalizar e @sm referenciar. **Não bloqueia o Epic 1**, mas deve nascer na fundação para não virar retrofit.
5. **Story 1.1 (fundação):** garantir que "padrões base conforme @architect" só seja iniciada após o handoff de arquitetura (dependência soft de @architect), evitando retrabalho de estrutura de pastas.

### Open items — fundador (NÃO bloqueiam o MVP)

- (a) Regras de recorrência/assinatura e impacto na previsão de faturamento → afeta só Story 5.6 (Fase 2).
- (b) Quando ativar por padrão e como evoluir a exibição do rateio por receita (camada B) → afeta só Story 3.4 (opcional, já implementada opt-in).
- (c) Definição da área "Inovação" → sem escopo até definição; não gerar stories.
- (d) Quantos usuários internos e quais papéis/permissões → MVP roda com acesso autenticado único (Story 1.2); refinar quando o fundador definir papéis.
- (e) RHub substitui ou convive com ferramentas atuais → decisão estratégica do fundador; não afeta o build do MVP.

### Open items — BLOQUEANTES (registro histórico da validação inicial)

Nenhum bloqueia o início do desenvolvimento. Há **um pré-requisito de arquitetura (não bloqueia o PRD, bloqueia o congelamento de schema):**

- **NFR4 — validar o modelo de dados contra 1–2 fichas/contratos reais adicionais** (in company, mentoria, venda pública) **antes de congelar o schema**. Essa era a recomendação da validação inicial; o Epic 1 podia começar, mas o congelamento do schema central de vendas (Epic 2) aguardava essa validação.

> **Estado vigente:** o fundador resolveu este gate em 2026-07-03 por waiver condicional. O núcleo turma-aberta/setor público está liberado; permanece apenas o freeze cirúrgico de elementos in company/mentoria/consultoria até fichas reais. Ver `docs/qa/waivers/NFR4-waiver-condicional.md`.

---

## Final Gate — Re-validação (@po Pax, 2026-06-26)

> **Método:** re-aplicação do checklist de 10 pontos do AIOX, desta vez **com os artefatos a jusante já existentes** (arquitetura v2.0, stories 1.1–1.5, pesquisa de modelo de dados). Um gate final honesto verifica coerência do pacote completo — não só reconfirma o veredito de 24/06. Esta subseção é de autoria do @po e **não altera** o conteúdo de autoria do @pm.

### Veredito: GO reconfirmado — 9.5/10 (PRD baselined para desenvolvimento)

A validação inicial (24/06) era em nível de PRD/epics; desde então o @sm draftou as stories e o @architect entregou a arquitetura. A re-validação confirma que **todos os ajustes recomendados foram absorvidos**, elevando os dois únicos itens não-1.0 da pontuação original.

### Verificação dos 5 ajustes recomendados (todos fechados)

| #   | Ajuste recomendado (24/06)                                                 | Status                | Evidência                                                                                                                                   |
| --- | -------------------------------------------------------------------------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Limpar stories v1 obsoletas antes do draft (risco de colisão de IDs `5.x`) | ✅ Fechado            | `epic-5-social-sharing-distribution.md` e `5.1.linkedin-share-service.md` movidas para `docs/stories/_v1-obsoleto/`.                        |
| 2   | ACs em Given/When/Then                                                     | ✅ Fechado            | Stories 1.1–1.2 confirmadas em formato G/W/T (ex.: 1.2 AC1–AC5).                                                                            |
| 3   | Sizing por story                                                           | ✅ Fechado            | 1.1=L(8), 1.2=M(5), 1.3=M(5), 1.4=M(5), 1.5=S(3).                                                                                           |
| 4   | NFR de LGPD/RLS nascendo na fundação (auth)                                | ✅ Fechado (exemplar) | Story 1.2 **AC4 dedicado a RLS+LGPD** + teste de integração obrigatório; `architecture.md §5.1` adota RLS-first como princípio.             |
| 5   | Dependência soft de @architect antes de fixar estrutura                    | ✅ Fechado            | `docs/architecture/architecture.md` v2.0 entregue; stories 1.1/1.2 referenciam §§ específicas; 1.1 AC3 marca a dependência como satisfeita. |

### Re-pontuação dos itens que eram <1.0 na validação inicial

| #   | Critério                         | Nota 24/06 | Nota 26/06 | Justificativa                                                                                                                          |
| --- | -------------------------------- | ---------- | ---------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| 3   | Critérios de aceitação testáveis | ⚠️ 0.7     | ✅ 1.0     | ACs declarativos do PRD foram expandidos em G/W/T nas stories (camada correta para granularidade por transição/fórmula).               |
| 6   | Estimativa de complexidade       | ⚠️ 0.6     | ✅ 0.9     | Sizing agora presente em todas as stories do Epic 1. (Epics 2–4 ainda sem sizing — normal: serão dimensionados no draft de cada epic.) |

**Total recalculado: 9.5/10.**

### NFR4 — status no gate final

A pesquisa `docs/research/validacao-modelo-dados-vendas.md` estressou o modelo contra os 3 tipos de venda e produziu 4 generalizações (Cliente polimórfico PJ/PF; Oferta+Entrega; Pagamento 1:N parcelas; status do empenho desacoplado do tipo), **absorvidas pela `architecture.md`** (modelo central §; "recomendação 4 da validação do modelo de dados"). ~~**Residual remanescente (não-bloqueante):** as fichas in-company/mentoria usadas são **sintéticas** — o congelamento das migrations do **Epic 2** deve aguardar revalidação contra fichas reais quando o fundador as tiver. O Epic 1 (fundação + catálogo) está liberado.~~

> **Atualização (2026-07-03) — NFR4 WAIVED (condicional).** O fundador resolveu o gate NFR4 via **waiver condicional** (de "residual não-bloqueante" para **WAIVED**). O núcleo validado (fluxo turma-aberta / setor público, com ficha real, ~90% do faturamento) está **LIBERADO** para produção e novas migrations. Permanece um **freeze cirúrgico** apenas sobre os elementos de schema específicos de in company e mentoria/consultoria (respaldo só sintético), até revalidação com fichas reais. Documento formal, escopo LIBERADO vs CONGELADO e gatilhos de revalidação: **`docs/qa/waivers/NFR4-waiver-condicional.md`**.

### Confirmação das premissas técnicas do PRD pela arquitetura

| Premissa do PRD (era "a confirmar")              | Confirmação na `architecture.md`                                                       |
| ------------------------------------------------ | -------------------------------------------------------------------------------------- |
| Stack Next.js + Supabase (Technical Assumptions) | Confirmada: Next.js App Router + Supabase + Vercel (§ stack/seleção).                  |
| Margem de contribuição sem rateio (FR15/NFR5)    | §4.5: `Σ receita − Σ custos_diretos` por entrega; overhead em bloco mensal sem rateio. |
| Máquina de status do empenho (FR5/FR6)           | State machine explícita, desacoplada do tipo de oferta.                                |
| Storage de documentos (NFR3)                     | Supabase Storage (bucket privado `documentos-privados`).                               |

### Itens de higiene registrados e resolvidos

- **`core-config.yaml`:** o PRD opera como arquivo único (`docs/prd.md`) e o
  flag vigente é `prdSharded: false`; a recomendação histórica de criar
  `docs/prd/` shards não se aplica mais.

### Conclusão do gate final

PRD v2.0 **baselined**. A revalidação arquitetural do modelo de vendas e as
migrations dos Epics 1–4 foram executadas posteriormente; os gates externos
remanescentes estão consolidados na auditoria vigente, sem alterar o contrato
do PRD.

---

## Next Steps (registro histórico dos handoffs; execução registrada nos artefatos vigentes)

> Os prompts abaixo preservam a sequência original de trabalho. A arquitetura,
> o schema principal, o cálculo financeiro e o adendo Epic 6 já foram
> materializados nos documentos/stories referenciados; somente decisões
> explicitamente externas ou abertas continuam pendentes.

### UX Expert Prompt

@ux-design-expert: use este PRD (`docs/prd.md`, v2.0) como insumo. Crie a especificação de UX/UI focada no fluxo Cadastro de Venda (ficha real, participantes, status do empenho, anexos) e no Painel Estratégico (lucro por curso/canal, previsão). Confirme acessibilidade (WCAG AA presumido), plataforma (Web Responsive presumido) e branding da RH Cursos. Valide com Role Playing quais indicadores do painel realmente importam ao gestor.

### Architect Prompt

@architect (+ @data-engineer): use este PRD (`docs/prd.md`, v2.0) como insumo. Formalize o schema a partir do modelo de dados esboçado na sessão (Cliente, Inscrição/Venda, Turma, Canal, Pagamento, Despesa; Responsável ≠ Participantes; máquina de status do empenho), validando contra 1–2 fichas/contratos reais adicionais antes de congelar (NFR4). A stack Next.js + Supabase e a arquitetura de serviços estão confirmadas em `docs/architecture/architecture.md`; o cálculo de margem e o rateio opt-in estão cobertos pelas stories/gates vigentes. Avalie a viabilidade de NFS-e (Story 5.5) apenas em Fase 2.

### Epic 6 Addendum Prompt

@architect + @data-engineer: use o adendo Epic 6 e o RUN-LOG (`docs/stories/epics/epic-6-ingestao-documental/RUN-LOG.md`) como insumo. Formalize as fronteiras de ingestão, warehouse, busca híbrida, RLS e Storage sem alterar as tabelas operacionais. Registre as decisões de DDL, catálogo de fatos, extensão vetorial, modelo/dimensão de embedding, extração local e guarda de cota Free. O @sm deve então refinar a Story 6.1 e criar 6.2–6.4; o @po só promove 6.1 após validar os handoffs e os ACs.
