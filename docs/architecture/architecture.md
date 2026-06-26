# RHub v2.0 — Documento de Arquitetura Fullstack (MVP)

> **Status:** Draft v2.0
> **Autor:** @architect (Aria)
> **Data:** 2026-06-24
> **Fonte canônica:** `docs/prd.md` (v2.0, GO 9/10 @po Pax) + `docs/research/validacao-modelo-dados-vendas.md` (modelo de dados revisado e validado — @analyst Atlas)
> **Substitui:** `docs/architecture/architecture-v1-obsoleto.md` (arquitetura v1.0, baseada no PRD v1.0 B2C/EdTech descartado)
> **Preset técnico ativo:** `nextjs-react` (`.aiox-core/data/technical-preferences.md`)
> **Próximo passo:** Handoff → @data-engineer (Dara) para DDL/RLS/índices/migrations; @ux-design-expert (Uma) para design; depois @sm drafta Epic 1.

---

## 0. Como ler este documento

Este é o documento unificado de arquitetura fullstack do **RHub v2.0** — a **plataforma interna de gestão estratégica** da RH Cursos (uso interno, NÃO produto vendido). É a **fonte única de verdade técnica** para o desenvolvimento orientado a IA do MVP. Cobre frontend, backend, dados, segurança, testes e padrões.

**Regra constitucional aplicada (Artigo IV — No Invention):** toda decisão de arquitetura abaixo rastreia explicitamente a um FR/NFR do PRD v2.0, a uma recomendação da validação do modelo de dados, ou a uma constraint do handoff. Onde a decisão é escolha técnica de implementação sem requisito direto, está marcada `[DECISÃO-TÉCNICA]`. Onde decidi autonomamente algo deixado aberto, está marcado `[AUTO-DECISION]`.

**O que NÃO está aqui (delegado a @data-engineer — Dara):**
- DDL final, tipos exatos, índices, constraints físicas, enums e o SQL das policies RLS.
- Migrations e `seed.sql`.
- Este documento entrega o modelo **conceitual/lógico de alto nível** (entidades + relacionamentos) e os **princípios** de RLS — não o SQL de produção. Ver §12.1.

**O que NÃO está aqui (delegado a @ux-design-expert — Uma):**
- Wireframes, design system, tokens visuais. Ver §12.2.

> ⚠️ **GATE NFR4 (congelamento de schema):** o modelo de dados abaixo está **validado contra fichas sintéticas** (1 ficha real de turma aberta + 2 fichas-exemplo sintéticas de in company e mentoria). As fichas de in company/mentoria confirmam a **forma/variabilidade** do modelo, **não os campos/valores exatos**. **Revalidar com 1–2 fichas/contratos REAIS adicionais antes de gerar migrations de produção do schema central de vendas (Epic 2).** O Epic 1 (fundação + catálogo) pode começar sem esse gate; o congelamento do schema de vendas o exige.

---

## 1. Introdução

Este documento descreve a arquitetura fullstack do RHub v2.0: o backend gerenciado (Supabase), a aplicação Next.js (frontend + API), e a integração entre eles. A abordagem unificada reflete a realidade de um **monolito serverless** mantido por **um desenvolvedor solo** com **teto de custo ~R$200/mês** — onde separar "doc de backend" e "doc de frontend" só adicionaria atrito.

O propósito do sistema é eliminar a **cegueira estratégica** da RH Cursos consolidando dados hoje fragmentados (Vendas, Financeiro, Fiscal, Marketing) em um centro de comando que responde "qual curso/canal mais **LUCRA**" — não apenas "qual mais vende". O diferencial não-copiável é a **margem de contribuição por entrega**, daí lucro por curso e por canal (FR15/FR18/FR19; PRD Goals).

### 1.1 Starter Template / Projeto Existente

**Greenfield sobre repositório git existente.**

- O repositório já existe e já é repo git. **Não inicializar do zero.** A app Next.js e a estrutura de pacotes são adicionadas ao repo atual (Story 1.1).
- Sem starter template opinativo (T3, Turborepo starter). `[AUTO-DECISION]` Não adotar meta-starter → razão: Next.js (App Router) + Supabase é convencional o suficiente para `create-next-app` + bibliotecas oficiais Supabase. Um starter com tRPC/Prisma conflitaria com a constraint de usar Supabase como backend gerenciado e **RLS no servidor** (NFR2). Menos camadas = mais solo-mantível (NFR1).
- Base: `create-next-app` (App Router, TypeScript) + `@supabase/ssr` + `@supabase/supabase-js`.

### 1.2 Change Log

| Date       | Version | Description                                                                                  | Author            |
|------------|---------|----------------------------------------------------------------------------------------------|-------------------|
| 2026-06-23 | 1.0     | Arquitetura inicial do MVP a partir do PRD v1.0 (visão B2C/EdTech). Arquivada como obsoleta. | @architect (Aria) |
| 2026-06-24 | 2.0     | Redefinição total para plataforma interna de gestão estratégica. Novo modelo de dados de vendas/empenho a partir do PRD v2.0 + validação do modelo de dados. v1.0 arquivada. | @architect (Aria) |

---

## 2. Arquitetura de Alto Nível

### 2.1 Resumo Técnico

O RHub v2.0 é um **monolito serverless Jamstack** construído em **Next.js (App Router)** hospedado na **Vercel**, com **Supabase** (Postgres + Auth + Storage) como backend totalmente gerenciado (PRD Technical Assumptions; decisão de stack confirmada). O frontend (React Server Components + Client Components) e a camada de API (Route Handlers + Server Actions) vivem no mesmo deploy. O controle de acesso é empurrado para o **banco via RLS** — aplicado **no servidor de dados** (NFR2), não só na UI: dados B2B sensíveis (CNPJ/CPF, participantes, valores de venda) exigem isso por LGPD. O modelo de dados central — **Cliente polimórfico → Venda/Contrato (ciclo do empenho) → Itens/Oferta → Entrega → Pagamentos/Participantes/Documentos/Custos Diretos** — é a fonte única de verdade da qual derivam todos os indicadores do Painel (NFR2). A arquitetura maximiza a velocidade de um dev solo, mantém o custo em free tiers (NFR1) e deixa fronteiras de módulo prontas para a Fase 2 (ROI/capacidade/NFS-e) sem retrabalho estrutural (Epic 5).

### 2.2 Plataforma e Infraestrutura — confirmação da stack

`[DECISÃO-TÉCNICA — CONFIRMA a stack do handoff]`. A stack provável foi **confirmada**, não contestada. Registro as alternativas avaliadas para rastreabilidade:

| Opção | Prós | Contras | Veredito |
|-------|------|---------|----------|
| **Vercel + Supabase** (escolhida) | Postgres relacional (essencial p/ vendas↔entregas↔pagamentos↔custos); RLS nativa (NFR2 LGPD); Auth/Storage prontos; free tiers cabem em R$200 (NFR1); zero infra custom; deploy Git nativo; um dev solo mantém | Lock-in moderado no Supabase; cold start serverless | **SELECIONADA** — única alinhada às constraints |
| Postgres self-hosted + app em VPS | Sem lock-in; controle total | Operação de banco/backup/segurança recai sobre o dev solo → viola NFR1 (manutenível por solo) e arrisca LGPD | Rejeitada |
| Firebase / NoSQL | Rápido de iniciar | NoSQL é hostil ao modelo **fortemente relacional** (venda↔itens↔entrega↔pagamentos↔custos↔participantes); cálculo de margem por entrega exige joins/agregações relacionais; RLS relacional inexistente | Rejeitada |
| AWS (Lambda+RDS+Cognito+S3) | Escala enterprise | Custo/complexidade incompatíveis com solo/R$200 (viola NFR1) | Rejeitada |

**Conclusão:** confirmo **Next.js (App Router) + Supabase (Postgres/Auth/Storage) + Vercel**. O caráter fortemente relacional do domínio (margem = agregação de receita − custos por entrega) reforça Postgres como escolha certa; um backend NoSQL seria um erro arquitetural aqui.

**Platform:** Vercel (hosting/edge/CI-CD) + Supabase (Postgres, Auth, Storage)
**Deployment Host/Regions:** Vercel (edge global; função em região São Paulo `gru1` quando disponível). Supabase em região **South America (São Paulo)** `[AUTO-DECISION]` → menor latência para uso interno BR e dado pessoal de brasileiros mais próximo da jurisdição (LGPD/NFR2).

### 2.3 Estrutura do Repositório

**Structure:** Monorepo (PRD Technical Assumptions → Repository Structure: Monorepo). **CONFIRMADO.**
**Monorepo Tool:** **npm workspaces** `[AUTO-DECISION]` → tooling de monorepo mais leve, sem dependências extras, suficiente para 1 app + poucos pacotes internos. Turborepo/Nx agregam cache/orquestração que um dev solo com um único app não precisa ainda (NFR1). Migração futura é trivial. Detalhe em §6.

### 2.4 Diagrama de Arquitetura de Alto Nível

```mermaid
graph TD
    subgraph Cliente["Usuários internos RH Cursos (browser)"]
        U1[Gestor - cadastro de venda / despesas]
        U2[Gestor - leitura do Painel Estratégico]
    end

    subgraph Vercel["Vercel (Next.js App Router - monolito serverless)"]
        RSC[React Server Components + Páginas]
        CC[Client Components / UI de cadastro]
        MW[Middleware de sessão e proteção de rota]
        RH[Route Handlers + Server Actions / API]
    end

    subgraph Supabase["Supabase (backend gerenciado)"]
        AUTH[Supabase Auth - email/senha interno]
        DB[(Postgres + RLS por papel)]
        ST[Storage - bucket privado de documentos: empenho/contrato/NF]
    end

    U1 --> MW
    U2 --> MW
    MW --> RSC
    RSC --> CC
    CC -->|ações de cadastro| RH
    MW -->|valida sessão| AUTH
    RH -->|escrita com sessão do usuário| DB
    RSC -->|leitura server-side / agregações do Painel| DB
    RH -->|signed URLs / upload de documentos| ST
    AUTH -->|trigger cria profile do usuário interno| DB
    DB -.RLS nega acesso não autenticado.-> RH
```

### 2.5 Padrões Arquiteturais

- **Jamstack Serverless:** Next.js App Router (SSR/RSC + funções serverless) sobre backend gerenciado — _Rationale:_ velocidade de dev solo + custo mínimo (NFR1).
- **Security-at-the-Data-Layer (RLS-first):** autorização vive em policies Postgres, não só na aplicação — _Rationale:_ NFR2 (fonte única de verdade) + LGPD sobre dados B2B de órgãos públicos (CNPJ/CPF/participantes). Mesmo que a UI falhe, o banco nega.
- **Server-Side Data Access por padrão:** leituras sensíveis e mutações ocorrem em RSC/Route Handlers/Server Actions com a sessão do usuário; `service_role` jamais exposta ao browser.
- **Modelo de dados como fonte única (NFR2):** **todo** indicador do Painel (Epic 4) é **consulta derivada** de Vendas (M1) + Despesas (M3). **Zero números pré-calculados/duplicados**; sem tabela de "métrica" que possa divergir da origem. Cálculo de margem é uma VIEW/RPC, não um campo persistido.
- **Repository / Service Layer por módulo:** cada pacote expõe funções de domínio (ex.: `registrarVenda`, `avancarStatusVenda`, `calcularMargemEntrega`) que encapsulam o acesso ao Supabase — _Rationale:_ testabilidade dos caminhos críticos (financeiro/RLS, NFR alinhado a Quality First) e fronteiras limpas para Fase 2.
- **State machine explícita (ciclo do empenho):** o status da venda é uma máquina de estados com transições válidas declaradas (não acoplada ao tipo de oferta) — _Rationale:_ FR5/FR6; recomendação 4 da validação do modelo de dados.
- **Feature-by-package (modular monolith):** monolito fatiado por função (catálogo/vendas/financeiro/painel) — _Rationale:_ permite acrescentar ROI/capacidade/NFS-e/documentos na Fase 2 sem refatorar o núcleo (Epic 5).

---

## 3. Tech Stack

> **Esta tabela é a fonte única de verdade técnica.** Versões "latest stable" são as vigentes em 2026-06; @dev fixa as versões exatas no `package.json` na Story 1.1.

| Categoria | Tecnologia | Versão | Propósito | Rationale (traço) |
|-----------|-----------|--------|-----------|-------------------|
| Linguagem (FE+BE) | TypeScript | 5.x | Tipagem fim a fim | Tipos compartilhados FE/BE; preset ativo |
| Framework Fullstack | Next.js (App Router) | 15.x+ | Frontend + API + SSR | PRD Technical Assumptions |
| UI runtime | React | 19.x | Componentes | Base do Next.js |
| Componentes UI | shadcn/ui + Radix | latest | Componentes acessíveis | WCAG AA (UI Goals); preset |
| CSS | Tailwind CSS | 4.x | Estilo utilitário | Preset ativo |
| Estado cliente | Zustand | 5.x | Estado global leve (UI de cadastro) | Preset; leve p/ solo |
| Data fetching/cache | TanStack Query | 5.x | Cache/mutações client-side | Estado de servidor no cliente |
| Backend gerenciado | Supabase | cloud | Postgres+Auth+Storage | Stack confirmada |
| Banco | PostgreSQL (Supabase) | 15+ | Dados relacionais + RLS | Domínio relacional (vendas↔entregas↔custos) |
| Estilo de API | Next Route Handlers + Server Actions | — | Mutações e endpoints | Monolito serverless |
| Cliente Supabase | @supabase/ssr + @supabase/supabase-js | latest | Sessão SSR + queries | Padrão oficial SSR cookies |
| Auth | Supabase Auth (email/senha) | cloud | Login interno | FR/Story 1.2 |
| Storage de arquivos | Supabase Storage (bucket privado) | cloud | Documentos da venda (empenho/contrato/NF) | FR9/NFR3 |
| Validação | Zod | 3.x | Validação input servidor+cliente | Qualidade; tipos compartilhados |
| Datas/cálculo | date-fns | 3.x | Datas (cronograma, previsão empenho→pagto) | FR12/FR20 |
| Testes unitários | Vitest | 1.x/2.x | Unit FE+BE (cálculo de margem puro) | Quality First |
| Testes de componente | React Testing Library | latest | Componentes React | UI crítica |
| Testes de integração | Vitest + Supabase local (Docker) | — | RLS + cálculo de margem + máquina de status | Quality First — caminhos críticos contra Postgres real |
| E2E (mínimo) | Playwright (smoke apenas) | latest | 1-2 fluxos felizes pós-deploy | `[AUTO-DECISION]` e2e completo inviável solo |
| Build/Deploy | Vercel | cloud | CI/CD via Git | Story 1.1 |
| Lint/Format | ESLint + Prettier | latest | Qualidade | Story 1.1 |
| CI checks | GitHub Actions ou Vercel CI | — | lint+typecheck+test | @devops define |
| Monitoramento | Vercel Analytics + Supabase logs | cloud | Web Vitals + erros DB | Custo zero (NFR1) |

**Itens deliberadamente FORA do MVP (Artigo IV — não inventar):** emissão de NFS-e (Fase 2/Story 5.5), geração de documentos (Fase 2/Story 5.3), gateway de pagamento, Redis/cache dedicado, GraphQL/tRPC, microsserviços, IaC, app nativo, motor de recorrência/assinatura (questão aberta — schema preparado, UI não).

---

## 4. Modelagem de Dados (Conceitual / Lógica de Alto Nível)

> Modelo **lógico de alto nível**, refletindo o modelo **revisado e validado** em `docs/research/validacao-modelo-dados-vendas.md`. O **DDL final, tipos exatos, enums, índices, constraints físicas e RLS SQL** são de **@data-engineer (Dara)** — ver §12.1. Aqui defino entidades, atributos-chave, relacionamentos e as regras de negócio que viram constraints.

### 4.1 Os 3 ajustes estruturais absorvidos da validação

A validação estressou o modelo (esboçado a partir de 1 ficha) contra os 3 tipos de venda (turma aberta, in company, mentoria). O modelo abaixo **incorpora** os ajustes críticos:

1. **Cliente polimórfico (PJ **ou** PF):** turma aberta/in company são PJ (CNPJ+IE); mentoria pode ser PF (CPF). → `tipo_pessoa`, `documento`, campos fiscais opcionais.
2. **"Turma" generalizada para Oferta + Entrega:** "Turma" não modela mentoria. → **Oferta** (`tipo`: turma_aberta|in_company|mentoria|consultoria|material|assinatura) + **Entrega** (instância vendida): curso = turma com datas; mentoria = projeto com sessões. Campo `modelo_preco`. O **Cronograma (FR12) é consulta derivada** das entregas-do-tipo-turma com data — não entidade nova.
3. **Pagamento 1:N (parcelas) desde o schema:** mesmo que a UI de recorrência seja Fase 2, o schema não deve impedir N parcelas por venda.
4. **Ciclo do empenho é status da VENDA, transversal aos tipos:** máquina de estados desacoplada do tipo de oferta.

### 4.2 Diagrama Entidade-Relacionamento

```mermaid
erDiagram
    cliente ||--o{ venda : "compra em"
    venda ||--o{ item_venda : "contém"
    oferta ||--o{ item_venda : "é vendida em"
    oferta ||--o{ entrega : "instancia"
    item_venda }o--|| entrega : "refere-se a"
    venda ||--o{ participante : "inclui"
    venda ||--o{ pagamento : "é paga em (1:N parcelas)"
    venda ||--o{ documento : "anexa"
    venda ||--o{ transicao_status : "registra histórico de"
    entrega ||--o{ custo_direto : "acumula"
    canal ||--o{ venda : "atribui"

    cliente {
        uuid id PK
        text tipo_pessoa "PJ|PF"
        text documento "CNPJ ou CPF"
        text razao_social_ou_nome
        text inscricao_estadual "nullable (PF/isento)"
        text natureza "publico|privado"
        jsonb endereco
        timestamptz created_at
    }
    canal {
        uuid id PK
        text nome "site|whatsapp|email|indicacao|prospeccao"
        bool ativo
    }
    venda {
        uuid id PK
        uuid cliente_id FK
        uuid canal_id FK
        uuid responsavel_id FK "decisor/pagador (pessoa de contato)"
        text status "Proposta|Empenhado|Realizado|NFEmitida|Liquidado|Pago"
        date data_proposta
        numeric valor_total "derivado dos itens; ver nota"
        jsonb nota_fiscal "numero, data, valor, status (NF registrada, não emitida - FR8)"
        timestamptz created_at
    }
    oferta {
        uuid id PK
        text nome "curso/serviço"
        text tipo "turma_aberta|in_company|mentoria|consultoria|material|assinatura"
        text modelo_preco "por_vaga|por_grupo|por_projeto|por_hora|recorrente"
        bool ativo
    }
    item_venda {
        uuid id PK
        uuid venda_id FK
        uuid oferta_id FK
        uuid entrega_id FK "nullable até a entrega ser criada"
        numeric valor
        int quantidade "vagas/sessões conforme modelo_preco"
    }
    entrega {
        uuid id PK
        uuid oferta_id FK
        text modalidade "presencial|telepresencial|remoto|hibrido"
        date data_inicio "nullable p/ projeto sem data fixa"
        date data_fim
        jsonb sessoes "p/ mentoria: lista de sessões (Fase 2 detalha)"
        text local
    }
    participante {
        uuid id PK
        uuid venda_id FK
        text nome
        text email
        text cargo_setor
    }
    pagamento {
        uuid id PK
        uuid venda_id FK
        text forma "deposito|boleto|empenho|cartao"
        numeric valor "parcela"
        date vencimento
        text status "pendente|liquidado|pago"
        int parcela_num "1..N"
    }
    documento {
        uuid id PK
        uuid venda_id FK
        text tipo "empenho|contrato|nf|outro"
        text storage_path "bucket privado"
        bigint file_size
        text file_type
        timestamptz uploaded_at
    }
    custo_direto {
        uuid id PK
        uuid entrega_id FK
        text categoria "instrutor|transmissao|transporte|aluguel_espaco|coffee|material|estadia"
        numeric valor
        date data
    }
    transicao_status {
        uuid id PK
        uuid venda_id FK
        text de_status
        text para_status
        uuid por_usuario FK
        timestamptz em
    }
    despesa_nao_direta {
        uuid id PK
        text tipo "overhead_fixo|proporcional"
        text categoria "equipe|aluguel|internet|energia|marketing|impostos"
        numeric valor
        date competencia "mês de referência"
        uuid canal_id FK "nullable - marketing por canal (FR19)"
    }
```

> **Nota sobre `venda.valor_total`:** é **derivado** da soma dos `item_venda.valor` (NFR2 — não duplicar origem). Persistir só se houver razão de performance; preferir VIEW. **Decisão de @data-engineer** (campo gerado/materializado vs. VIEW).

### 4.3 Entidades e regras de negócio (→ constraints para @data-engineer)

| Entidade | Propósito | Regras de negócio → constraint | Traço |
|----------|-----------|-------------------------------|-------|
| **cliente** | Comprador B2B/B2C polimórfico | `tipo_pessoa ∈ {PJ,PF}`; `documento` único; `natureza ∈ {publico,privado}`; IE opcional (null p/ PF/isento) | FR2; validação aj.1 |
| **canal** | Atribuição de origem da venda | lista controlada (site/whatsapp/email/indicacao/prospeccao) | FR4 |
| **venda** | **Entidade central** — fonte de verdade | `status` segue máquina de estados (§4.4); vincula cliente+canal+responsável; NF registrada em `nota_fiscal` (não emitida — FR8) | FR1/FR5/FR6/FR7/FR8; validação aj.4 |
| **oferta** | Catálogo de cursos/serviços | `tipo` e `modelo_preco` enumerados; uma oferta gera N entregas | FR10; validação aj.2 |
| **item_venda** | Linha da venda (oferta vendida) | liga venda↔oferta↔entrega; `valor`+`quantidade` conforme `modelo_preco` | FR1; validação aj.2 |
| **entrega** | Instância executada (turma OU projeto) | turma = datas; projeto = sessões; **cronograma deriva** daqui (FR12) | FR11/FR12; validação aj.2 |
| **participante** | Quem assiste (N, ≠ responsável) | N por venda; distinto do responsável/cliente | FR3 |
| **pagamento** | Receita (1:N parcelas) | 1:N com venda; cada parcela com vencimento/status; alimenta receita do Painel | FR7; validação aj.3 |
| **documento** | Anexo da venda | tipo enumerado; só armazena/vincula (não gera — FR9); bucket privado | FR9/NFR3 |
| **custo_direto** | Custo vinculado à **entrega** | vinculado a entrega → base da margem; categorias-padrão | FR13/FR14; PRD M3 |
| **despesa_nao_direta** | Overhead fixo + proporcional | **sem** vínculo a entrega; overhead = bloco mensal (sem rateio no MVP); proporcional pode ter canal | FR13/FR14/FR15/NFR5 |
| **transicao_status** | Histórico/auditoria da máquina de estados | append-only; bloqueia transições inválidas (Story 2.4 AC4) | FR5; NFR6 (histórico como ativo) |

### 4.4 Máquina de estados do ciclo do empenho (FR5/FR6)

```mermaid
stateDiagram-v2
    [*] --> Proposta
    Proposta --> Empenhado: venda pública
    Proposta --> Pago: venda privada (caminho curto, ~10%)
    Empenhado --> Realizado
    Realizado --> NFEmitida
    NFEmitida --> Liquidado
    Liquidado --> Pago
    Pago --> [*]
```

- **Público (90%):** `Proposta → Empenhado → Realizado → NF Emitida → Liquidado → Pago` (FR5).
- **Privado (~10%):** `Proposta → Pago` (FR6).
- Transições inválidas **bloqueadas** (Story 2.4 AC4) — validar na service layer **e** via constraint/trigger no banco (defesa dupla). Cada transição grava `transicao_status` (auditoria + base para "previsão de faturamento" que usa empenho→pagamento de 15–30 dias, FR20).
- **`[AUTO-DECISION]`** Tabela de transições válidas como dado (não hardcode) → razão: PRD trata o ciclo como regra de negócio central; externalizar permite ajuste sem deploy e é testável. **Ponto para @data-engineer:** modelar como CHECK/trigger ou tabela `transicao_permitida`.

### 4.5 Cálculo financeiro — margem de contribuição (FR15, NFR5)

- **Margem de contribuição por entrega** = `Σ receita da entrega − Σ custos_diretos da entrega`.
  - Receita da entrega = soma dos `pagamento` das vendas cujo `item_venda` referencia aquela entrega (recorte por status/realização conforme regra do Painel).
  - **Overhead = bloco mensal único, SEM rateio** no MVP (NFR5). `despesa_nao_direta` não entra na margem de contribuição.
- **Lucro por curso** (FR18) = agregação das margens das entregas daquela oferta/curso.
- **Lucro por canal** (FR19) = receita por canal − custos proporcionais atribuídos ao canal.
- **Rateio de overhead por receita** (FR16/Story 3.4) = **camada opcional, isolada**, fora do núcleo MVP, exibida de forma claramente distinta da margem de contribuição. Backlog até decisão do fundador. **Nunca** misturar com a margem.
- **`[AUTO-DECISION]`** Todo cálculo financeiro é **VIEW/RPC derivada** (NFR2), nunca campo persistido que possa divergir da origem. **Ponto para @data-engineer:** materialização só se o volume exigir (improvável no MVP).

### 4.6 Tipos compartilhados (TypeScript) — esboço para `packages/shared`

```typescript
export type TipoPessoa = 'PJ' | 'PF';
export type NaturezaCliente = 'publico' | 'privado';
export type TipoOferta = 'turma_aberta' | 'in_company' | 'mentoria' | 'consultoria' | 'material' | 'assinatura';
export type ModeloPreco = 'por_vaga' | 'por_grupo' | 'por_projeto' | 'por_hora' | 'recorrente';
export type StatusVenda = 'Proposta' | 'Empenhado' | 'Realizado' | 'NFEmitida' | 'Liquidado' | 'Pago';
export type FormaPagamento = 'deposito' | 'boleto' | 'empenho' | 'cartao';
export type CategoriaDespesa = 'direta' | 'overhead_fixo' | 'proporcional';
// Entidades (Cliente, Venda, Oferta, Entrega, Participante, Pagamento, Documento, CustoDireto...)
// derivadas do schema Supabase via `supabase gen types typescript` e reexportadas de packages/shared.
```

`[DECISÃO-TÉCNICA]` Gerar tipos do schema com `supabase gen types typescript` e reexportar de `packages/shared` → FE/BE compartilham a verdade do banco (evita drift).

---

## 5. Estratégia de RLS por Papel e LGPD (Conceitual)

> Princípios e matriz de acesso. **O SQL das policies é de @data-engineer.** LGPD é crítica aqui: o sistema guarda **dados pessoais de participantes** (nome/email/cargo), **CPF** (clientes PF) e **CNPJ/IE** de órgãos públicos.

### 5.1 Princípios

1. **RLS ON em todas as tabelas de dados.** Nenhuma tabela exposta sem policy (NFR2).
2. **Papel lido do `profiles`, não do JWT editável.** Função `current_role()` (`security definer`) lê `profiles.papel` do usuário autenticado. `[AUTO-DECISION]` evita forja de papel via metadata do token.
3. **`service_role` nunca no browser.** Operações administrativas que precisam furar RLS rodam server-side.
4. **Storage privado por padrão.** Documentos (empenho/contrato/NF) em **bucket privado**; acesso só via **signed URL** emitida server-side após checar sessão (FR9/NFR3). Nunca bucket público — documentos contêm dados sensíveis de órgãos públicos.
5. **Minimização LGPD:** PII de participantes acessível só a usuários autenticados internos; nenhum dado pessoal exposto em rota pública; `ON DELETE CASCADE` coerente para exclusão/expurgo.

### 5.2 Papéis no MVP

`[AUTO-DECISION]` O PRD deixa papéis/permissões como **questão aberta** (Story 1.2 AC3) e define **MVP = acesso autenticado único**. Modelo:

- **Papel único `gestor_interno`** no MVP — todo usuário autenticado é gestor interno com acesso de leitura/escrita ao domínio operacional.
- A coluna `profiles.papel` já existe no schema (preparada para granularidade futura), mas **uma policy "autenticado = acesso"** é suficiente no MVP.
- **Razão:** não inventar papéis que o fundador ainda não definiu (Artigo IV); mas deixar o gancho (`papel`) pronto evita retrofit quando ele definir (ex.: separar quem vê valores financeiros de quem só cadastra). Ver §12.1 ponto 6.

### 5.3 Matriz de acesso (MVP)

| Tabela | Não autenticado | gestor_interno (autenticado) |
|--------|-----------------|------------------------------|
| Todas as tabelas de domínio (cliente, venda, oferta, entrega, participante, pagamento, custo_direto, despesa, transicao_status) | **NEGADO** | R/W |
| documento (metadados) | NEGADO | R/W |
| Storage `documentos-privados` | NEGADO (sem signed URL) | upload/leitura via signed URL server-side |
| profiles | NEGADO | R/W **próprio** |

> Quando o fundador definir papéis (ex.: "operador" só cadastra; "diretor" vê Painel financeiro), a matriz ganha colunas. A arquitetura suporta sem mudança estrutural — só novas policies.

### 5.4 Teste obrigatório de RLS

Teste de integração provando que **um usuário não autenticado não lê nada** e que a separação por papel (quando ativada) é respeitada. Roda contra Supabase local (§8). É o teste de segurança mais crítico do MVP, ao lado do cálculo de margem.

**Ponto para @data-engineer:** escrever policies de cada tabela + Storage policy do bucket privado; função `current_role()`; coluna `profiles.papel` imutável pelo próprio usuário; `ON DELETE CASCADE` para expurgo LGPD.

---

## 6. Estrutura de Monorepo

```plaintext
RHub/                                  # repo existente (NÃO reinicializar)
├── apps/
│   └── web/                           # app Next.js (App Router) — único app no MVP
│       ├── src/
│       │   ├── app/
│       │   │   ├── (auth)/            # login interno
│       │   │   ├── (app)/             # área autenticada
│       │   │   │   ├── catalogo/      # cursos/ofertas + turmas (Epic 1 / M2)
│       │   │   │   ├── cronograma/    # calendário derivado de entregas-turma (FR12)
│       │   │   │   ├── vendas/        # cadastro de venda, pipeline por status (Epic 2 / M1)
│       │   │   │   ├── despesas/      # lançamento e categorização (Epic 3 / M3)
│       │   │   │   └── painel/        # Painel Estratégico (Epic 4 / M4)
│       │   │   ├── api/               # Route Handlers (signed URLs de documentos, etc.)
│       │   │   └── health/            # rota canário (Story 1.1 AC2)
│       │   ├── components/            # UI (shadcn/ui)
│       │   ├── lib/supabase/          # clients server/browser (@supabase/ssr)
│       │   └── middleware.ts          # sessão + proteção de rotas
│       ├── tests/                     # unit + integração + smoke e2e
│       └── package.json
├── packages/                          # módulos internos por função
│   ├── shared/                        # tipos (gerados do schema), Zod schemas, enums, utils
│   ├── auth/                          # helpers de sessão, current_role, guards
│   ├── catalogo/                      # domínio: ofertas, entregas, cronograma (M2)
│   ├── vendas/                        # domínio: venda, itens, participantes, pagamentos, status, documentos (M1)
│   ├── financeiro/                    # domínio: custos diretos, despesas, cálculo de margem (M3)
│   ├── painel/                        # consultas agregadas: receita, lucro curso/canal, previsão (M4)
│   └── config/                        # eslint/tsconfig/tailwind compartilhados
├── supabase/                          # migrations + policies RLS (de @data-engineer)
│   ├── migrations/
│   └── seed.sql
├── docs/                              # prd, architecture, research, stories...
├── .env.example
└── package.json                       # root (npm workspaces)
```

**Justificativa (NFR1 solo + modularidade Fase 2):**
- **Um app, vários packages:** deploy único (monolito serverless) com fronteiras de domínio. Fase 2 (ROI, capacidade, NFS-e, geração de documentos) entra como novo pacote consumindo `shared`/`auth` sem mexer no núcleo.
- **Service layer por package:** o app importa `vendas.registrarVenda()`, `financeiro.calcularMargemEntrega()` — testáveis isoladamente e desacopladas do React.
- `[AUTO-DECISION]` `supabase/` no root → é infra de banco compartilhada; é onde @data-engineer trabalha e onde o CLI `supabase` espera as migrations.

---

## 7. Autenticação e Sessão

- **Supabase Auth (email/senha)** para usuários internos. Sem registro público — `[AUTO-DECISION]` criação de usuários internos via Supabase Studio/convite, não auto-cadastro → razão: ferramenta interna, número pequeno de usuários (questão aberta do PRD), evita superfície de ataque de signup aberto.
- **Trigger** `on auth.users insert` cria `profiles` com `papel='gestor_interno'` (MVP).
- **Middleware** (`apps/web/src/middleware.ts`) com `@supabase/ssr` revalida sessão a cada request; redireciona não autenticados para `/login` (Story 1.2 AC2). Toda a área `(app)` é protegida.
- **A defesa real é a RLS** (§5); o guard de UI é UX, não segurança.
- **LGPD:** rota/ação de expurgo de dados disponível; `ON DELETE CASCADE` coerente. Logs server-side sem PII.

---

## 8. Estratégia de Testes

> Escopo (PRD Technical Assumptions): **unit + integração nos caminhos críticos**, com **ênfase no cálculo de margem (Story 3.3 AC3) e nas policies RLS**. Pirâmide e2e completa fora de escopo (solo); apenas **smoke e2e**.

### 8.1 O que testar (prioridade por risco)

| Caminho crítico | Tipo | Por quê | Traço |
|-----------------|------|---------|-------|
| **Cálculo de margem de contribuição** (receita − custos diretos por entrega) | **Integração + unit** | Coração do diferencial; erro aqui = decisão estratégica errada | FR15/FR18/FR19, Story 3.3 AC3 |
| **RLS por papel / acesso negado a não autenticado** | **Integração (Supabase local)** | Segurança/LGPD; dado de órgão público + PII de participantes | NFR2, §5.4 |
| **Máquina de status do empenho** (transições válidas/inválidas) | Integração | Regra central do negócio público; transição inválida corrompe previsão | FR5/FR6, Story 2.4 AC4 |
| **Previsão de faturamento** (empenho→pagamento 15–30d) | Integração + unit | Decisão de planejamento depende disso | FR20, Story 4.4 |
| **Agregações do Painel** (receita, lucro curso/canal) derivam corretamente de M1+M3 | Integração | NFR2 fonte única — não pode divergir da origem | FR17–19, Epic 4 |
| **Pagamento 1:N (parcelas)** soma corretamente na receita | Integração | Receita errada propaga a todo o Painel | FR7 |
| Lógica pura (validação Zod, formatação) | Unit | Rápido, barato | Quality First |
| Componentes de cadastro e Painel | Componente (RTL) | UX crítica | Stories 2.2/4.x |
| 1-2 fluxos felizes (cadastrar venda → avançar status → ver no Painel) | Smoke e2e (Playwright) | Sinal de regressão pós-deploy | Technical Assumptions |

### 8.2 Ferramentas e organização

- **Vitest** (unit + integração).
- **Supabase local via Docker** (`supabase start`) para integração contra Postgres real **com as policies RLS aplicadas** — única forma fiel de testar RLS. `[AUTO-DECISION]` **não mockar o banco** nos testes de RLS/margem → mock não prova RLS nem o cálculo agregado real.
- **React Testing Library** para componentes.
- **Playwright** só smoke, pós-deploy.
- Testes de integração no CI (Story 1.1) usando Supabase local em container.

---

## 9. Padrões e Convenções

### 9.1 Regras críticas (para @dev)

- **Imports absolutos (Constituição Artigo VI):** `@/...` ou `@rhub/<package>`, nunca `../../..`.
- **Tipos compartilhados:** definir em `packages/shared` (gerados do schema) e importar de lá.
- **Acesso a dados só pela service layer:** app chama `vendas.*`/`financeiro.*`/`painel.*`; nunca `supabase.from(...)` espalhado.
- **Nunca expor `service_role` ao cliente.**
- **Validação na borda:** todo input de Server Action/Route Handler validado com Zod.
- **RLS é a verdade de autorização.**
- **Cálculo financeiro só em VIEW/RPC ou service layer testada** — nunca duplicar a fórmula na UI (NFR2).

### 9.2 Convenções de nomenclatura

| Elemento | Frontend | Backend/DB | Exemplo |
|----------|----------|-----------|---------|
| Componentes | PascalCase | — | `FormularioVenda.tsx` |
| Hooks | camelCase `use*` | — | `useVenda.ts` |
| Funções de service | — | camelCase verbo | `calcularMargemEntrega()` |
| Tabelas/colunas | — | snake_case | `custo_direto`, `data_proposta` |
| Rotas de API | — | kebab-case | `/api/documento-download` |

---

## 10. Mapeamento Epic → Componentes Arquiteturais

| Epic | Exercita | Componentes/arquitetura | Coerência do sequenciamento |
|------|----------|-------------------------|------------------------------|
| **Epic 1 — Fundação & Catálogo/Cronograma (M2)** | Stack ponta a ponta, Auth, RLS base, ofertas+entregas, cronograma derivado | `apps/web` base, `packages/auth`+`catalogo`, middleware, trigger de profile, deploy, `/health`, CI | **Pré-requisito de tudo.** Catálogo é baixo esforço e base de M1. Ordem correta. |
| **Epic 2 — Vendas & Ciclo do Empenho (M1)** | Venda central, cliente polimórfico, participantes, pagamentos 1:N, máquina de status, documentos | `packages/vendas`, tabelas de venda + RLS, Storage privado, máquina de estados | Depende só do Epic 1 (catálogo p/ referenciar oferta/entrega). Sem dependência para frente. |
| **Epic 3 — Despesas & Margem (M3)** | Custos diretos por entrega, despesas, cálculo de margem | `packages/financeiro`, `custo_direto`+`despesa`, VIEW/RPC de margem | Depende do Epic 2 (receita das vendas). Ordem correta. |
| **Epic 4 — Painel Estratégico (M4)** | Agregações: receita, lucro curso/canal, previsão | `packages/painel`, VIEWs/RPCs sobre M1+M3 | **Último epic = correto:** leitura agregada do que os anteriores produziram (NFR2). |
| **Epic 5 — Roadmap Fase 2** | ROI, capacidade, geração de docs, logística, NFS-e | Novos packages; schema já preparado (oferta material/assinatura, pagamento 1:N) | Fora do MVP. Schema não bloqueia. |

**Conclusão de coerência técnica:** o sequenciamento do PRD v2.0 é **tecnicamente sólido** — cada epic só depende de capacidades já entregues. Confirmo o GO do @po do ponto de vista de arquitetura.

---

## 11. Decisões de Arquitetura (ADRs curtos)

| ADR | Decisão | Alternativas | Trade-off / Razão |
|-----|---------|--------------|-------------------|
| **ADR-1** | **Confirmar** Next.js + Supabase + Vercel | Postgres+VPS; Firebase; AWS | Aceita lock-in moderado em troca de velocidade solo, custo em free tier (NFR1) e RLS nativa (NFR2). Postgres é mandatório pelo domínio relacional. |
| **ADR-2** | **Cliente polimórfico (PJ/PF)** em uma entidade | Tabelas separadas PJ/PF | Uma tabela com `tipo_pessoa` simplifica FKs da venda; campos fiscais opcionais. Barato agora, caro depois (validação rec.1). |
| **ADR-3** | **Oferta + Entrega** em vez de "Turma" | Manter "Turma" + tabela à parte p/ mentoria | Generaliza os 3 tipos de venda; cronograma vira consulta derivada de entregas-turma (FR12). Evita duplicação de modelo (validação rec.2). |
| **ADR-4** | **Pagamento 1:N (parcelas)** desde o schema | 1 campo de pagamento por venda | Suporta recorrência/parcelamento (mentoria) sem migration futura; UI de recorrência fica p/ Fase 2 (validação rec.3). |
| **ADR-5** | **Status como máquina de estados desacoplada do tipo de oferta** | Status embutido por tipo | Ciclo do empenho é transversal (público 90%); privado usa subconjunto. Transições validadas em DB + service (validação rec.4; FR5/6). |
| **ADR-6** | **Indicadores do Painel = VIEW/RPC derivada**, zero campo persistido | Tabela de métricas pré-agregada | NFR2 fonte única: número pré-calculado pode divergir da origem. Volume do MVP não justifica materialização. |
| **ADR-7** | **Margem de contribuição sem rateio**; rateio = camada opcional isolada | Rateio embutido no MVP | NFR5: margem de contribuição é simples e confiável; rateio por receita é decisão de negócio aberta (Story 3.4 backlog). |
| **ADR-8** | **Papel único `gestor_interno`** no MVP, com coluna `papel` preparada | Hardcode sem papel; ou papéis completos já | Não inventar papéis (Artigo IV — questão aberta), mas deixar gancho evita retrofit de RLS quando o fundador definir. |
| **ADR-9** | **Storage privado + signed URL** para documentos | Bucket público | Documentos de órgãos públicos contêm dados sensíveis; LGPD exige acesso controlado server-side. |
| **ADR-10** | **Sem auto-cadastro**; usuários internos criados via Studio/convite | Signup público | Ferramenta interna, poucos usuários; reduz superfície de ataque. |

---

## 12. Handoffs Explícitos

### 12.1 → @data-engineer (Dara) — DDL, índices, RLS, Storage, migrations

> ⚠️ **GATE NFR4:** o schema central de vendas está **validado contra fichas SINTÉTICAS**. **Revalidar com 1–2 fichas/contratos REAIS (in company, mentoria, venda pública) antes de gerar migrations de produção do Epic 2.** Epic 1 pode prosseguir.

1. **DDL final** das entidades de §4 com tipos exatos, PKs/FKs, defaults, timestamps. Definir enums (`tipo_pessoa`, `tipo_oferta`, `modelo_preco`, `status_venda`, `forma_pagamento`, `categoria_despesa`).
2. **Cliente polimórfico:** `tipo_pessoa ∈ {PJ,PF}`, `documento` UNIQUE, IE nullable, `natureza ∈ {publico,privado}`.
3. **Máquina de status (FR5/FR6):** decidir CHECK/trigger vs. tabela `transicao_permitida`; bloquear transições inválidas no banco (defesa dupla com a service layer); gravar `transicao_status` (append-only).
4. **Pagamento 1:N (parcelas)** por venda — vencimento/status por parcela.
5. **Custos diretos vinculados à `entrega`** (base da margem); `despesa_nao_direta` sem vínculo a entrega.
6. **Cálculo financeiro como VIEW/RPC** (NFR2): margem por entrega, lucro por curso, lucro por canal, receita consolidada, previsão (empenho→pagamento 15–30d). **Sem campo persistido derivado** (ou justificar materialização por volume). Cobrir com testes de integração (Story 3.3 AC3).
7. **`venda.valor_total`:** decidir VIEW vs. coluna gerada (preferir derivar — NFR2).
8. **RLS:** policies de todas as tabelas conforme matriz §5.3 (MVP = autenticado tem acesso); função `current_role()` (`security definer`) lendo `profiles.papel`; coluna `papel` imutável pelo próprio usuário; deixar estrutura pronta para granularidade futura (§5.2).
9. **Storage:** bucket **privado** `documentos-privados`; policy negando acesso direto; fluxo de **signed URL** server-side (FR9/NFR3).
10. **LGPD:** `ON DELETE CASCADE` coerente para expurgo; minimização de PII de participantes.
11. **Trigger** `on auth.users insert` → cria `profiles` com `papel='gestor_interno'`.
12. **Índices** dos caminhos quentes: pipeline de vendas por status; entregas por data (cronograma); custos por entrega (margem); pagamentos por venda; agregações do Painel por período/curso/canal.
13. **Migrations** em `supabase/migrations/` + `seed.sql` (ofertas e canais de exemplo).

### 12.2 → @ux-design-expert (Uma) — Design

1. Wireframes das Core Screens (PRD §UI): **cadastro de venda** (espelhando a ficha real — cliente, oferta/entrega, canal, responsável, N participantes, pagamento, status, anexos) e **Painel Estratégico** (receita, lucro por curso/canal, previsão).
2. **Pipeline de vendas por status do empenho** como visão central (avanço de status como ação visível).
3. **Cronograma anual** derivado das entregas-turma (filtro por período/curso).
4. Web Responsive (desktop-first, uso interno), **WCAG AA**; branding sóbrio RH Cursos (guia de marca pendente do fundador — coordenar).
5. Estados visuais: status da venda (Proposta→…→Pago), distinção clara entre margem de contribuição e (futuro) lucro líquido rateado.

### 12.3 → @sm (River) — antes do draft do Epic 1

- Limpar `docs/stories/` de artefatos órfãos da visão v1 (o @po sinalizou `epic-5-social-sharing-distribution.md` e `5.1.linkedin-share-service.md`) para evitar colisão de IDs com o Epic 5 v2.0.
- Story 1.1 ("padrões base conforme @architect") só inicia após este handoff de arquitetura (dependência soft).
- Story 1.2 (auth) deve carregar como Dev Note a expectativa de **RLS + LGPD** (§5).

---

## 13. Riscos Técnicos e Mitigações (solo + R$200/mês)

| # | Risco | Prob. | Impacto | Mitigação |
|---|-------|-------|---------|-----------|
| R1 | **Cálculo de margem errado** → decisão estratégica errada | Média | Crítico | Cálculo só em VIEW/RPC/service testada; testes de integração obrigatórios (§8.1, Story 3.3 AC3) |
| R2 | **Schema de vendas congelado sobre fichas sintéticas** diverge do real | Média | Alto | **GATE NFR4:** revalidar com fichas reais antes das migrations do Epic 2 (§12.1) |
| R3 | **RLS mal escrita / Storage público** vaza PII de órgão público (LGPD) | Média | Crítico | RLS-first + bucket privado + signed URL; teste de acesso negado obrigatório (§5.4) |
| R4 | **Estouro de free tier** → custo > R$200 | Baixa | Alto | Sem serviços pagos; limite de tamanho de documento; monitorar uso |
| R5 | **Escopo solo** estoura | Média | Alto | Fatiamento incremental por epic; e2e só smoke; recorrência/NFS-e fora do MVP |
| R6 | **Lock-in Supabase** | Certa | Médio | Aceito (trade-off velocidade/custo); service layer isola acesso a dados |
| R7 | **Drift de tipos FE/BE** | Média | Médio | `supabase gen types` + tipos só em `packages/shared` |
| R8 | **Recorrência/assinatura** vira retrofit doloroso | Média | Médio | Pagamento 1:N e oferta `assinatura` já no schema (ADR-4); só a UI fica p/ Fase 2 |

---

## 14. Pontos que precisam de esclarecimento (@po / @pm / fundador)

> Questões abertas do PRD que afetam arquitetura. Nenhuma bloqueia o Epic 1; algumas afetam o congelamento do schema (Epic 2) ou Fase 2.

1. **GATE NFR4:** obter 1–2 fichas/contratos REAIS de in company/mentoria/venda pública antes de congelar o schema de vendas (Epic 2). **Bloqueia migrations de produção do Epic 2.**
2. **Papéis/permissões internos:** MVP roda com `gestor_interno` único; quando o fundador definir papéis (ex.: separar quem vê valores financeiros), a matriz RLS ganha colunas (§5.2/5.3). Não bloqueia MVP.
3. **Quando ativar o rateio por receita** (FR16/Story 3.4) — backlog até decisão. Não bloqueia.
4. **Regras de recorrência/assinatura** (Story 5.6) — schema preparado (ADR-4); UI/regras são Fase 2.
5. **Definição de "Inovação"** — fora de escopo até definição (Artigo IV).
6. **Viabilidade de NFS-e** (Story 5.5) — pesquisa antes de prometer; Fase 2.

---

## 15. Checklist Results Report

> Pendente. Após confirmação, executar `architect-checklist` (`.aiox-core/product/checklists/architect-checklist.md`) e popular esta seção. Validação preliminar (auto): todos os 20 FR e 6 NFR do PRD v2.0 têm cobertura arquitetural rastreada acima; o modelo de dados reflete as 4 recomendações da validação; sem requisitos órfãos detectados.
