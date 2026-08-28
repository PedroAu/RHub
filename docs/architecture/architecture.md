# RHub v2.4 — Documento de Arquitetura Fullstack (as-built)

> **Status:** Ativo v2.4.4 (as-built — Epics 1–4 e 6 implementados; Epic 5 com incrementos concluídos e roadmap preservado)
> **Autor:** @architect (Aria)
> **Data:** 2026-06-24 (v2.0) · 2026-07-06 (v2.1 as-built) · 2026-08-05 (v2.2 Epic 6) · 2026-08-21 (v2.4 auditoria as-built) · 2026-08-24 (v2.4.4 revisão de stack/a11y/deploy/backup/evidências)
> **Fonte canônica:** `docs/prd.md` (v2.0 baseline + Epic 6 v2.3 QA PASS) + `docs/research/validacao-modelo-dados-vendas.md` (modelo de dados revisado e validado — @analyst Atlas)
> **Substitui:** `docs/architecture/architecture-v1-obsoleto.md` (arquitetura v1.0, baseada no PRD v1.0 B2C/EdTech descartado)
> **Preset técnico ativo:** `nextjs-react` (`.aiox-core/data/technical-preferences.md`)
> **Estado do MVP:** o núcleo local dos Épicos 1–4 passou pelos QA gates da Wave 2 (2026-07-03) e a Story 1.1 está **Done** após preview Vercel `READY` e `/health` remoto HTTP 200 com `db: connected` (2026-08-25). As demais Stories 1.2–4.4 e 3.5 estão Done; os gates históricos CONCERNS de 1.2 e 3.4 foram encerrados em 2026-08-10 com score 100. Epic 6 recebeu gate final **PASS 10/10** após migrations `0008`–`0015`. No Epic 5, as Stories 5.2 e 5.3.1 estão Done; 5.1, 5.3 pai, 5.4, 5.5 e 5.6 permanecem entregáveis de roadmap/decisão e não autorizam implementação direta.
> **Estado do piloto:** o piloto local com as raízes autorizadas, quota medida e E5 q8 provisionado foi executado; evidências sanitizadas estão em `docs/research/epic-6-pilot-report-e5-2026-08-07.json` e `docs/research/epic-6-search-smoke-e5-2026-08-07.json`. A expansão do corpus e publicação remota continuam condicionadas à revisão PO/Architect e à conectividade do Supabase.

---

## 0. Como ler este documento

Este é o documento unificado de arquitetura fullstack do **RHub v2.0** — a **plataforma interna de gestão estratégica** da RH Cursos (uso interno, NÃO produto vendido). É a **fonte única de verdade técnica** para o desenvolvimento orientado a IA do MVP. Cobre frontend, backend, dados, segurança, testes e padrões.

**Regra constitucional aplicada (Artigo IV — No Invention):** toda decisão de arquitetura abaixo rastreia explicitamente a um FR/NFR do PRD v2.0, a uma recomendação da validação do modelo de dados, ou a uma constraint do handoff. Onde a decisão é escolha técnica de implementação sem requisito direto, está marcada `[DECISÃO-TÉCNICA]`. Onde decidi autonomamente algo deixado aberto, está marcado `[AUTO-DECISION]`.

**Epic 6 as-built:** DDL, tipos, índices, constraints, enums, migrations `0008`–`0013`, seeds e SQL/RLS estão detalhados em `docs/architecture/epic-6-*` e no diretório `supabase/migrations/`. O restante deste documento mantém o modelo conceitual/lógico do MVP e seus princípios de integração.

**O que NÃO está aqui (delegado a @ux-design-expert — Uma):**

- Wireframes, design system, tokens visuais. Ver §12.2.

> ✅ **GATE NFR4 — RESOLVIDO via waiver condicional (2026-07-03):** o fundador emitiu waiver formalizado por @po/@architect em `docs/qa/waivers/NFR4-waiver-condicional.md`. **Liberado:** deploy de produção e novas migrations para o núcleo validado com ficha real — fluxo turma aberta / setor público (~90% do faturamento), despesas/overhead, catálogo, storage e parcelamento (`parcela_num > 1`). **Freeze cirúrgico (administrativo):** elementos de schema específicos de **in company e mentoria/consultoria** (validados só contra fichas sintéticas) não devem registrar vendas reais em produção nem ser alterados por nova migration até revalidação com fichas reais. Aplicar as migrations `0000`–`0006` como estão é liberado.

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

| Date       | Version | Description                                                                                                                                                                                                                                                                                                                                                                                                              | Author            |
| ---------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------- |
| 2026-06-23 | 1.0     | Arquitetura inicial do MVP a partir do PRD v1.0 (visão B2C/EdTech). Arquivada como obsoleta.                                                                                                                                                                                                                                                                                                                             | @architect (Aria) |
| 2026-06-24 | 2.0     | Redefinição total para plataforma interna de gestão estratégica. Novo modelo de dados de vendas/empenho a partir do PRD v2.0 + validação do modelo de dados. v1.0 arquivada.                                                                                                                                                                                                                                             | @architect (Aria) |
| 2026-07-06 | 2.1     | Atualização **as-built** pós-MVP: Épicos 1–4 Done com gates; GATE NFR4 substituído pelo waiver condicional; §12.1 convertido para registro do schema real (migrations `0000`–`0006`); mapeamento do Epic 5 expandido (6 stories); divergências de estrutura do repo documentadas (§6.1).                                                                                                                                 | @architect (Aria) |
| 2026-07-06 | 2.1.1   | Checklist executado (§15: 76%, NEEDS_WORK) e recomendações aplicadas: §16 novo (backup ADR-11 + workflow `db-backup.yml`, observabilidade mínima, formato de erro de API + `shared/api-error.ts`, aceite formal de rate limiting ADR-12, política de dependências, a11y tooling `jsx-a11y` ativo). Warnings a11y encerrados em 2026-08-10 com lint limpo.                                                                | @architect (Aria) |
| 2026-08-05 | 2.2     | **Adendo arquitetural Epic 6:** fronteiras CLI-first, ingestão/extração local, Postgres/Storage, knowledge base e aplicação; contrato lógico de consulta/RPC; política de binários no plano Free; processamento sem APIs externas; RLS/LGPD; observabilidade, replay/idempotência, rollback e compatibilidade com o domínio operacional. DDL, SQL/RLS final, índices e embedding permanecem delegados ao @data-engineer. | @architect (Aria) |
| 2026-08-07 | 2.3     | **Epic 6 as-built:** migrations `0008`–`0012`, pacote `@rhub/knowledge`, CLI, APIs, pgvector/HNSW, RLS, Storage privado sem acesso direto, quota e purge validados em Supabase local; hardening registrado em `docs/architecture/epic-6-*`.                                                                                                                                                                              | @architect (Aria) |
| 2026-08-21 | 2.4     | Auditoria as-built sincroniza o Epic 5: 5.2 e 5.3.1 concluídas; fórmula de 5.1 aprovada mas bloqueada por amostra real; 5.3 restante, 5.4, 5.5 e 5.6 preservadas como decisões/roadmap. Contexto operacional dos agentes materializado em `docs/framework/`.                                                                                                                                                             | @architect (Aria) |
| 2026-08-21 | 2.4.1   | Inventário de workspaces e fronteiras de acesso atualizado para refletir os nove packages atuais; Painel/configuração permanecem em `apps/web`/root, e leituras legadas diretas ao Supabase ficam explicitamente registradas como divergência conhecida.                                                                                                                                                                 | @dev (Dex)        |
| 2026-08-24 | 2.4.2   | Stack, acessibilidade e deploy alinhados ao checkout: tabela as-built sem dependências ausentes, `jsx-a11y/label-has-associated-control` promovida a erro sem violações atuais, e `vercel.json` sem propriedades inválidas; Root Directory/variáveis permanecem configuração externa. A política de rate limiting separa o núcleo interno da exceção pública do EMAIL-6.                                                 | @dev (Dex)        |
| 2026-08-24 | 2.4.3   | Checklist histórico sincronizado com ADR-11 e o workflow de backup versionado: o desenho de backup/recovery não é mais FAIL arquitetural; secrets, ativação, primeiro artifact, restore testado e débitos do workflow permanecem gates operacionais de @devops.                                                                                                                                                          | @architect (Aria) |
| 2026-08-24 | 2.4.4   | Correção incremental da evidência as-built: o inventário vigente de migrations aplicadas/validadas abrange `0000`–`0041`; entradas históricas anteriores permanecem preservadas como retratos das respectivas versões.                                                                                                                                                                                                   | @architect (Aria) |

---

## 2. Arquitetura de Alto Nível

### 2.1 Resumo Técnico

O RHub v2.0 é um **monolito serverless Jamstack** construído em **Next.js (App Router)** hospedado na **Vercel**, com **Supabase** (Postgres + Auth + Storage) como backend totalmente gerenciado (PRD Technical Assumptions; decisão de stack confirmada). O frontend (React Server Components + Client Components) e a camada de API (Route Handlers + Server Actions) vivem no mesmo deploy. O controle de acesso é empurrado para o **banco via RLS** — aplicado **no servidor de dados** (NFR2), não só na UI: dados B2B sensíveis (CNPJ/CPF, participantes, valores de venda) exigem isso por LGPD. O modelo de dados central — **Cliente polimórfico → Venda/Contrato (ciclo do empenho) → Itens/Oferta → Entrega → Pagamentos/Participantes/Documentos/Custos Diretos** — é a fonte única de verdade da qual derivam todos os indicadores do Painel (NFR2). A arquitetura maximiza a velocidade de um dev solo, mantém o custo em free tiers (NFR1) e deixa fronteiras de módulo prontas para a Fase 2 (ROI/capacidade/NFS-e) sem retrabalho estrutural (Epic 5).

### 2.2 Plataforma e Infraestrutura — confirmação da stack

`[DECISÃO-TÉCNICA — CONFIRMA a stack do handoff]`. A stack provável foi **confirmada**, não contestada. Registro as alternativas avaliadas para rastreabilidade:

| Opção                             | Prós                                                                                                                                                                                                           | Contras                                                                                                                                                                                                | Veredito                                        |
| --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------- |
| **Vercel + Supabase** (escolhida) | Postgres relacional (essencial p/ vendas↔entregas↔pagamentos↔custos); RLS nativa (NFR2 LGPD); Auth/Storage prontos; free tiers cabem em R$200 (NFR1); zero infra custom; deploy Git nativo; um dev solo mantém | Lock-in moderado no Supabase; cold start serverless                                                                                                                                                    | **SELECIONADA** — única alinhada às constraints |
| Postgres self-hosted + app em VPS | Sem lock-in; controle total                                                                                                                                                                                    | Operação de banco/backup/segurança recai sobre o dev solo → viola NFR1 (manutenível por solo) e arrisca LGPD                                                                                           | Rejeitada                                       |
| Firebase / NoSQL                  | Rápido de iniciar                                                                                                                                                                                              | NoSQL é hostil ao modelo **fortemente relacional** (venda↔itens↔entrega↔pagamentos↔custos↔participantes); cálculo de margem por entrega exige joins/agregações relacionais; RLS relacional inexistente | Rejeitada                                       |
| AWS (Lambda+RDS+Cognito+S3)       | Escala enterprise                                                                                                                                                                                              | Custo/complexidade incompatíveis com solo/R$200 (viola NFR1)                                                                                                                                           | Rejeitada                                       |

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
- **Repository / Service Layer por módulo:** os pacotes que já possuem domínio isolado expõem funções de domínio (ex.: `registrarVenda`, `avancarStatusVenda`, `calcularMargemEntrega`) e os módulos EMAIL/Knowledge/Documentos/Capacidade seguem esse limite. Algumas telas legadas dos Épicos 1–4 ainda fazem leituras server-side diretas ao Supabase; novas funcionalidades devem usar a service layer e essa divergência permanece registrada para não confundir contrato com as-built.
- **State machine explícita (ciclo do empenho):** o status da venda é uma máquina de estados com transições válidas declaradas (não acoplada ao tipo de oferta) — _Rationale:_ FR5/FR6; recomendação 4 da validação do modelo de dados.
- **Feature-by-package (modular monolith):** monolito fatiado por função (`shared`, `auth`, `catalogo`, `vendas`, `financeiro`, `capacidade`, `documentos`, `knowledge` e `email`); Painel, cronograma e configuração permanecem dentro de `apps/web`. Isso permite evoluir ROI/capacidade/NFS-e/documentos sem criar um segundo app (Epic 5).
- **Separação comercial/pedagógica no catálogo:** a `oferta` continua representando o produto comercial e preserva as referências de `entrega`/vendas; `curso` concentra o conteúdo pedagógico reutilizável, seus módulos e materiais. Os materiais ficam em bucket privado próprio, com metadados, SHA-256, versões e URLs assinadas, sem reutilizar `public.documento` (anexo de venda) nem o armazenamento da Knowledge Base (Story 1.6).

---

### 2.6 Extensão arquitetural do Epic 6 — ingestão, warehouse e knowledge base

> **Escopo as-built:** camada somente pesquisável para o acervo das raízes autorizadas do HD (`01_RH-CURSOS_ATUAL`, `02_RH-CURSOS_HISTORICO` e `05_FISCAL_NFE`), conforme `docs/prd.md#Epic 6` e `docs/stories/epics/epic-6-ingestao-documental/RUN-LOG.md`. `03_PESSOAL` e `04_FOTOS` permanecem fora. As fronteiras e contratos desta seção são implementados nas migrations `0008`–`0013` e `0045`, no pacote `@rhub/knowledge` e nas rotas server-side; modelo local 384d e fallback textual estão congelados para o piloto.

#### 2.6.1 Fronteiras de responsabilidade

| Fronteira                       | Responsabilidade                                                                                                                                                                                                                                                                                          | Não faz                                                                                                                 |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| **CLI local (control plane)**   | Descoberta read-only, `dry-run`, classificação, hash, seleção de versão, orquestração, retomada, relatório e replay. Executa a partir das raízes autorizadas montadas no HD; manifesto curado pode restringir a lista de arquivos.                                                                        | Não concede acesso à aplicação, não publica segredos e não altera tabelas operacionais.                                 |
| **Extração/OCR**                | Leitura de arquivos permitidos, extração de texto/tabelas/XML, normalização, localização (página/seção/linha) e estados explícitos (`succeeded`, `needs_ocr`, `unsupported`, `failed`). OCR pode ser executado localmente; execução dentro do Supabase só quando o componente suportado estiver definido. | Não envia conteúdo para APIs externas; não trata certificados, chaves, credenciais ou arquivos em quarentena.           |
| **Supabase Postgres**           | Catálogo de fontes/versões, estados de execução, texto normalizado, fatos com proveniência, links candidatos e artefatos de busca. É a fonte da camada pesquisável, não do domínio operacional.                                                                                                           | Não promove fatos automaticamente para `cliente`, `venda`, `pagamento`, `despesa`, `documento` ou indicadores oficiais. |
| **Supabase Storage**            | Guarda opcional de originais do piloto, sempre em bucket privado **dedicado à camada de conhecimento**, separado de `documentos-privados`, quando a guarda de cota permitir.                                                                                                                              | Não é destino obrigatório do acervo completo; não há bucket público nem URL permanente para conteúdo sensível.          |
| **Knowledge base**              | Organiza documentos vigentes, chunks, metadados, sensibilidade, referências de origem e representação textual/vetorial produzida localmente ou no Supabase.                                                                                                                                               | Não redefine a regra de versão, não perde versões históricas e não expõe chunks sem autorização.                        |
| **Aplicação RHub (`apps/web`)** | Oferece busca, consulta de fatos e citações de origem por service layer/Route Handler, com sessão do usuário e RLS.                                                                                                                                                                                       | Não lê o HD, não chama `service_role` no browser e não acessa tabelas de ingestão diretamente pela UI.                  |

#### 2.6.2 Fluxo de dados e princípio CLI-first

```mermaid
flowchart LR
    HD["HD: atual + histórico"] --> SCAN["CLI local: scan/dry-run"]
    SCAN --> CLASS["classificação + quarentena"]
    CLASS --> EXTRACT["extração/OCR local"]
    EXTRACT --> CAT["Postgres: catálogo + estados"]
    EXTRACT --> FACT["Postgres: fatos com proveniência"]
    EXTRACT --> KB["Knowledge base: texto/chunks/representação semântica"]
    CLASS -. "originais elegíveis no piloto" .-> STORE["Storage privado (opcional)"]
    CAT --> API["Service layer + RPCs autorizadas"]
    FACT --> API
    KB --> API
    STORE --> API
    API --> APP["RHub: busca, RAG e fatos"]
```

O caminho suportado é `scan → classify → extract → publish → verify`, sempre iniciado pelo CLI. A aplicação pode consultar dados já publicados, mas não é requisito para escanear ou reprocessar o HD. Cada etapa recebe um identificador de execução e mantém estados monotônicos; falhas não são convertidas em sucesso silencioso. O pipeline deve permitir uma execução local contra Supabase local antes de publicar no projeto Free.

#### 2.6.3 Contrato lógico de consulta e RPC

O contrato abaixo é estável para a camada de aplicação; os nomes físicos de funções, tabelas, tipos e índices são decisão do @data-engineer.

**Entrada lógica (`KnowledgeSearchQuery`):**

- `query`: texto da pergunta ou termos exatos;
- `mode`: `text`, `semantic` ou `hybrid` (padrão `hybrid`);
- `filters`: categoria, período, sensibilidade e vínculo opcional a entidade do RHub;
- `current_only`: padrão `true` — consulta a versão vigente, mantendo opção explícita de auditoria histórica;
- `limit` e cursor estável para paginação.

**Saída lógica (`KnowledgeSearchResult`):** cada item retorna identificador do documento e versão, título/nome, trecho, pontuação textual e/ou semântica, caminho de origem, página/seção/linha quando disponível, categoria, sensibilidade, confiança de extração e referências às entidades/fatos relacionados. O resultado deve indicar se o original está no Storage ou permanece no HD; nunca retornar o binário diretamente em uma consulta.

**Operações de serviço/RPC:**

1. `search_knowledge(query)` — busca textual, semântica ou híbrida com os filtros acima;
2. `get_knowledge_document(id, version?)` — metadados, trechos autorizados e citações;
3. `search_warehouse_facts(filters)` — fatos mensuráveis com valor, unidade, confiança, status de validação e proveniência;
4. `get_ingestion_run(id)` — estado, contagens, erros sanitizados, bytes e cota estimada.

As operações são chamadas server-side pela service layer, propagam a sessão autenticada para RLS e aplicam limite/paginação. A UI nunca monta SQL nem faz `supabase.from(...)` para esse domínio. O contrato deve retornar erro seguro no envelope de API existente (§16.3), sem conteúdo de PII em mensagens de erro.

#### 2.6.4 Binários e cota do plano Free

- O HD permanece a fonte autoritativa dos originais quando o arquivo não for publicado. O catálogo guarda caminho, tamanho, MIME, timestamps e SHA-256 para permitir reprocessamento e auditoria.
- O Storage privado recebe somente originais escolhidos pelo piloto e aprovados pela guarda de cota. Não há compromisso de copiar os ~42 GB nem de publicar automaticamente todos os binários.
- A decisão de publicar um binário é feita antes do upload, com estimativa de bytes e margem de segurança baseada no uso real do projeto; ao atingir o guard, a execução registra `paused` (ou `quota_blocked` quando o limite já foi excedido), permitindo retomada posterior.
- Conteúdo extraído (texto/tabelas/fatos) pode ser publicado sem o original, desde que a referência ao HD permaneça. A aplicação deve sinalizar ao usuário quando a citação exige abrir o original fora do Supabase.
- Upload deve ser retomável e verificável por checksum. Objetos incompletos ou que falhem na verificação não entram na versão vigente.

#### 2.6.5 Processamento local/Supabase e exclusões

Todo parser, OCR e geração de representação semântica deve executar no Mac/ambiente local ou em componentes do próprio Supabase. O desenho não autoriza envio a APIs externas de OCR, LLM, embeddings, armazenamento ou telemetria de conteúdo. O pipeline deve bloquear antes de abrir arquivos `.pfx`, `.pem`, `.key`, credenciais, certificados, temporários e itens não classificados; apenas seus metadados mínimos de quarentena podem ser registrados.

#### 2.6.6 RLS, Storage privado e LGPD

- Todas as relações da camada `private_ingestion`, `knowledge` e `warehouse` devem nascer com RLS; sessão anônima é negada por padrão.
- O acesso efetivo fica limitado às duas contas internas provisionadas (fundador e diretora), sob o papel existente `gestor_interno`; criação de novas contas ou papéis exige decisão explícita e nova validação de acesso.
- Originais publicados usam bucket privado dedicado à camada de conhecimento (separado de `documentos-privados`) e signed URL emitida server-side após autorização. `service_role` permanece exclusivamente no servidor/CLI controlado, nunca no browser.
- A classificação de sensibilidade acompanha documento, versão, chunk e fato. CPF, dados de participantes e valores financeiros são restritos; logs, métricas e erros usam IDs/contagens/checksums e não texto bruto.
- Expurgo LGPD deve remover ou anonimizar o conteúdo autorizado sem apagar a trilha mínima de auditoria necessária. Versões históricas não são tornadas vigentes novamente sem ação explícita.

#### 2.6.7 Observabilidade, replay, idempotência e rollback

- Cada execução tem `run_id`, modo (`dry-run`/publicação), origem, versão do pipeline e relógio de início/fim. O relatório registra candidatos, publicados, ignorados, quarentenados, `needs_ocr`, `unsupported`, `failed`, bytes e estimativa de cota.
- Logs são estruturados e sanitizados; o texto do documento e PII não entram em stdout, logs do Supabase, Vercel ou GitHub Actions. Alertas tratam falhas de execução, cota e publicação incompleta.
- Idempotência usa SHA-256 + identidade lógica do arquivo + versão vigente. Repetir um `run_id` ou replayar por arquivo não duplica catálogo, chunks ou fatos; cada tentativa fica auditável.
- Replay relê a fonte ainda disponível e grava uma nova tentativa/versão do extrator. Uma mudança de parser/embedding não sobrescreve silenciosamente a evidência anterior; a versão vigente só avança após verificação.
- Rollback é lógico: marcar a tentativa publicada como inválida/superseded, retirar sua elegibilidade de busca e, se necessário, remover apenas o objeto de Storage não referenciado. A fonte, checksums e histórico de execução permanecem. Restauração de dados persistidos usa o backup existente (§16.1), não reescrita manual de tabelas operacionais.

#### 2.6.8 Compatibilidade com o domínio operacional

- A tabela operacional `documento` continua representando anexos vinculados a `venda`; documentos gerais do HD não serão forçados nessa relação. A knowledge base terá sua própria fronteira e poderá manter vínculo opcional, somente de leitura, com IDs operacionais.
- Nenhuma etapa do Epic 6 grava ou atualiza `cliente`, `venda`, `entrega`, `pagamento`, `despesa`, `participante` ou views/RPCs financeiras existentes. Fatos extraídos exigem validação humana e story posterior para eventual promoção.
- A service layer existente continua o único acesso da aplicação. Um pacote de ingestão/knowledge pode ser adicionado ao monolito, mas não cria microsserviço, fila ou banco paralelo sem nova decisão arquitetural.
- Testes de integração devem provar isolamento das migrations/tabelas existentes, RLS para os dois usuários, replay idempotente, citação de origem e rollback lógico. O CLI permanece executável sem UI, em conformidade com `CLI First → Observability Second → UI Third`.

#### 2.6.9 Inteligência de decisão e análise histórica (Story 6.5)

A análise histórica é um bounded context adicional, materializado no schema `analytics` pela migration `0043_decision_intelligence.sql`. O fluxo é `list_decision_facts → resolução de entidades → catálogo versionado → snapshots determinísticos → tendências/alertas/insights → API/painel`. A execução guarda `run_id`, digests do catálogo e das fontes, versão do pipeline, cobertura, confiança, evidências e relação com reprocessamentos.

O catálogo inicial e suas premissas estão em [`docs/specs/decision-intelligence-indicators.md`](../specs/decision-intelligence-indicators.md). Fatos `pending`, `rejected`, quarentenados, não numéricos, com confiança insuficiente ou sem período não entram no valor; aparecem como lacunas/qualidade. Resolução de entidade aceita apenas chave ou rótulo normalizado determinístico nesta versão. Nenhuma tabela operacional é escrita, e indicadores históricos não substituem receita, margem ou previsão oficiais.

O control plane é `scripts/epic6-analysis.mjs` (catalog, resolve, report/compute, trend, alert, scenario e decision). Route Handlers autenticados ficam em `apps/web/src/app/api/knowledge/analysis/`; o painel `/analise-historica` apenas lê resultados e registra cenários por API, sem cálculo no browser. RLS/`FORCE ROW LEVEL SECURITY` limita consulta e registro aos perfis `gestor_interno`; `service_role` permanece no CLI/backend.

## 3. Tech Stack

> **Esta tabela descreve o as-built.** As versões e dependências efetivas vêm dos manifests versionados (`package.json` e os manifests dos workspaces); propostas que não foram instaladas ficam marcadas como históricas ou dívida explícita.

| Categoria            | Tecnologia                            | Versão     | Propósito                                   | Rationale (traço)                                                  |
| -------------------- | ------------------------------------- | ---------- | ------------------------------------------- | ------------------------------------------------------------------ |
| Linguagem (FE+BE)    | TypeScript                            | 5.x        | Tipagem fim a fim                           | Tipos compartilhados FE/BE; preset ativo                           |
| Framework Fullstack  | Next.js (App Router)                  | 15.x+      | Frontend + API + SSR                        | PRD Technical Assumptions                                          |
| UI runtime           | React                                 | 19.x       | Componentes                                 | Base do Next.js                                                    |
| Componentes UI       | Radix UI Slot + componentes locais    | 1.3.x      | Componentes acessíveis                      | Componentes mantidos em `apps/web`; não há pacote shadcn instalado |
| CSS                  | Tailwind CSS                          | 3.4.x      | Estilo utilitário                           | Preset ativo                                                       |
| Estado cliente       | React state + URLSearchParams         | —          | Estado local e filtros navegáveis           | Não há Zustand instalado                                           |
| Data fetching/cache  | Supabase SSR + service layers         | —          | Leituras server-side e mutações             | Não há TanStack Query instalado                                    |
| Backend gerenciado   | Supabase                              | cloud      | Postgres+Auth+Storage                       | Stack confirmada                                                   |
| Banco                | PostgreSQL (Supabase)                 | 15+        | Dados relacionais + RLS                     | Domínio relacional (vendas↔entregas↔custos)                        |
| Estilo de API        | Next Route Handlers + Server Actions  | —          | Mutações e endpoints                        | Monolito serverless                                                |
| Cliente Supabase     | @supabase/ssr + @supabase/supabase-js | manifests  | Sessão SSR + queries                        | Padrão oficial SSR cookies                                         |
| Auth                 | Supabase Auth (email/senha)           | cloud      | Login interno                               | FR/Story 1.2                                                       |
| Storage de arquivos  | Supabase Storage (bucket privado)     | cloud      | Documentos da venda (empenho/contrato/NF)   | FR9/NFR3                                                           |
| Validação            | Zod                                   | 3.x        | Validação input servidor+cliente            | Qualidade; tipos compartilhados                                    |
| Datas/cálculo        | date-fns                              | 3.x        | Datas (cronograma, previsão empenho→pagto)  | FR12/FR20                                                          |
| Testes unitários     | Vitest                                | 4.1.x      | Unit FE+BE e testes de componentes locais   | Quality First                                                      |
| Testes de componente | Vitest + renderização local           | —          | Componentes React                           | React Testing Library não está instalada                           |
| Testes de integração | Vitest + Supabase local (Docker)      | —          | RLS + cálculo de margem + máquina de status | Quality First — caminhos críticos contra Postgres real             |
| E2E (mínimo)         | —                                     | —          | Não implementado no checkout atual          | Playwright permanece como dívida/decisão futura                    |
| Build/Deploy         | Vercel                                | cloud      | CI/CD via Git                               | Story 1.1                                                          |
| Lint/Format          | ESLint + Prettier                     | latest     | Qualidade                                   | Story 1.1                                                          |
| CI checks            | GitHub Actions                        | versionado | lint+typecheck+test                         | `.github/workflows/ci.yml`; execução remota depende do GitHub      |
| Monitoramento        | Vercel Analytics + Supabase logs      | cloud      | Web Vitals + erros DB                       | Configuração operacional; evidência remota pendente no audit       |

> **Limite de evidência:** Vercel/Supabase/SES são integrações externas. A tabela registra o contrato e a configuração versionada; preview, health remoto, logs de produção e cadência não são declarados comprovados sem execução no ambiente correspondente.

**Itens deliberadamente FORA do MVP (Artigo IV — não inventar):** emissão de NFS-e (Fase 2/Story 5.5), geração documental ampla (Fase 2/Story 5.3; o incremento autorizado de propostas comerciais, Story 5.3.1, já está implementado), gateway de pagamento, Redis/cache dedicado, GraphQL/tRPC, microsserviços, IaC, app nativo, motor de recorrência/assinatura (questão aberta — schema preparado, UI não).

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
        text tipo "empenho|contrato|nf"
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

| Entidade               | Propósito                                 | Regras de negócio → constraint                                                                                                  | Traço                               |
| ---------------------- | ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| **cliente**            | Comprador B2B/B2C polimórfico             | `tipo_pessoa ∈ {PJ,PF}`; `documento` único; `natureza ∈ {publico,privado}`; IE opcional (null p/ PF/isento)                     | FR2; validação aj.1                 |
| **canal**              | Atribuição de origem da venda             | lista controlada (site/whatsapp/email/indicacao/prospeccao)                                                                     | FR4                                 |
| **venda**              | **Entidade central** — fonte de verdade   | `status` segue máquina de estados (§4.4); vincula cliente+canal+responsável; NF registrada em `nota_fiscal` (não emitida — FR8) | FR1/FR5/FR6/FR7/FR8; validação aj.4 |
| **oferta**             | Catálogo de cursos/serviços               | `tipo` e `modelo_preco` enumerados; uma oferta gera N entregas                                                                  | FR10; validação aj.2                |
| **item_venda**         | Linha da venda (oferta vendida)           | liga venda↔oferta↔entrega; `valor`+`quantidade` conforme `modelo_preco`                                                         | FR1; validação aj.2                 |
| **entrega**            | Instância executada (turma OU projeto)    | turma = datas; projeto = sessões; **cronograma deriva** daqui (FR12)                                                            | FR11/FR12; validação aj.2           |
| **participante**       | Quem assiste (N, ≠ responsável)           | N por venda; distinto do responsável/cliente                                                                                    | FR3                                 |
| **pagamento**          | Receita (1:N parcelas)                    | 1:N com venda; cada parcela com vencimento/status; alimenta receita do Painel                                                   | FR7; validação aj.3                 |
| **documento**          | Anexo da venda                            | tipo enumerado; só armazena/vincula (não gera — FR9); bucket privado                                                            | FR9/NFR3                            |
| **custo_direto**       | Custo vinculado à **entrega**             | vinculado a entrega → base da margem; categorias-padrão                                                                         | FR13/FR14; PRD M3                   |
| **despesa_nao_direta** | Overhead fixo + proporcional              | **sem** vínculo a entrega; overhead = bloco mensal (sem rateio no MVP); proporcional pode ter canal                             | FR13/FR14/FR15/NFR5                 |
| **transicao_status**   | Histórico/auditoria da máquina de estados | append-only; bloqueia transições inválidas (Story 2.4 AC4)                                                                      | FR5; NFR6 (histórico como ativo)    |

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
- **`[AUTO-DECISION]`** Tabela de transições válidas como dado (não hardcode) → razão: PRD trata o ciclo como regra de negócio central; externalizar permite ajuste sem deploy e é testável. **✅ IMPLEMENTADO (as-built):** tabela data-driven `transicao_permitida` + trigger de validação em `supabase/migrations/0003_sales_core.sql`; histórico append-only em `transicao_status`.

### 4.5 Cálculo financeiro — margem de contribuição (FR15, NFR5)

- **Margem de contribuição por entrega** = `Σ receita da entrega − Σ custos_diretos da entrega`.
  - Receita da entrega = soma dos `pagamento` das vendas cujo `item_venda` referencia aquela entrega (recorte por status/realização conforme regra do Painel).
  - **Overhead = bloco mensal único, SEM rateio** no MVP (NFR5). `despesa_nao_direta` não entra na margem de contribuição.
- **Lucro por curso** (FR18) = agregação das margens das entregas daquela oferta/curso.
- **Lucro por canal** (FR19) = receita por canal − custos proporcionais atribuídos ao canal.
- **Rateio de overhead por receita** (FR16/Story 3.4) = **camada opcional, isolada**, fora do núcleo MVP, exibida de forma claramente distinta da margem de contribuição. A camada está implementada em modo opt-in; a ativação por padrão continua decisão do fundador. **Nunca** misturar com a margem.
- **`[AUTO-DECISION]`** Todo cálculo financeiro é **VIEW/RPC derivada** (NFR2), nunca campo persistido que possa divergir da origem. **Ponto para @data-engineer:** materialização só se o volume exigir (improvável no MVP).

### 4.6 Tipos compartilhados (TypeScript) — esboço para `packages/shared`

```typescript
export type TipoPessoa = "PJ" | "PF";
export type NaturezaCliente = "publico" | "privado";
export type TipoOferta =
  | "turma_aberta"
  | "in_company"
  | "mentoria"
  | "consultoria"
  | "material"
  | "assinatura";
export type ModeloPreco =
  | "por_vaga"
  | "por_grupo"
  | "por_projeto"
  | "por_hora"
  | "recorrente";
export type StatusVenda =
  | "Proposta"
  | "Empenhado"
  | "Realizado"
  | "NFEmitida"
  | "Liquidado"
  | "Pago";
export type FormaPagamento = "deposito" | "boleto" | "empenho" | "cartao";
export type CategoriaDespesa = "direta" | "overhead_fixo" | "proporcional";
// Entidades (Cliente, Venda, Oferta, Entrega, Participante, Pagamento, Documento, CustoDireto...)
// derivadas do schema Supabase via `supabase gen types typescript` e reexportadas de packages/shared.
```

`[DECISÃO-TÉCNICA]` Gerar tipos do schema com `supabase gen types typescript` e reexportar de `packages/shared` → FE/BE compartilham a verdade do banco (evita drift).

---

## 5. Estratégia de RLS por Papel e LGPD (Conceitual)

> Princípios e matriz de acesso. **O SQL das policies é de @data-engineer.** LGPD é crítica aqui: o sistema guarda **dados pessoais de participantes** (nome/email/cargo), **CPF** (clientes PF) e **CNPJ/IE** de órgãos públicos.

### 5.1 Princípios

1. **RLS ON em todas as tabelas de dados.** Nenhuma tabela exposta sem policy (NFR2).
2. **Papel lido do `profiles`, não do JWT editável.** Função `current_papel()` (`security definer` — nome as-built em `0001`; o plano original dizia `current_role()`) lê `profiles.papel` do usuário autenticado. `[AUTO-DECISION]` evita forja de papel via metadata do token.
3. **`service_role` nunca no browser.** Operações administrativas que precisam furar RLS rodam server-side.
4. **Storage privado por padrão.** Documentos (empenho/contrato/NF) em **bucket privado**; acesso só via **signed URL** emitida server-side após checar sessão (FR9/NFR3). Nunca bucket público — documentos contêm dados sensíveis de órgãos públicos.
5. **Minimização LGPD:** PII de participantes acessível só a usuários autenticados internos; nenhum dado pessoal exposto em rota pública; `ON DELETE CASCADE` coerente para exclusão/expurgo.

### 5.2 Papéis no MVP

`[AUTO-DECISION]` O PRD deixa papéis/permissões como **questão aberta** (Story 1.2 AC3) e define **MVP = acesso autenticado único**. Modelo:

- **Papel único `gestor_interno`** no MVP — todo usuário autenticado é gestor interno com acesso de leitura/escrita ao domínio operacional.
- A coluna `profiles.papel` já existe no schema (preparada para granularidade futura), mas **uma policy "autenticado = acesso"** é suficiente no MVP.
- **Razão:** não inventar papéis que o fundador ainda não definiu (Artigo IV); mas deixar o gancho (`papel`) pronto evita retrofit quando ele definir (ex.: separar quem vê valores financeiros de quem só cadastra). Ver §12.1 ponto 6.

### 5.3 Matriz de acesso (MVP)

| Tabela                                                                                                                          | Não autenticado         | gestor_interno (autenticado)              |
| ------------------------------------------------------------------------------------------------------------------------------- | ----------------------- | ----------------------------------------- |
| Todas as tabelas de domínio (cliente, venda, oferta, entrega, participante, pagamento, custo_direto, despesa, transicao_status) | **NEGADO**              | R/W                                       |
| documento (metadados)                                                                                                           | NEGADO                  | R/W                                       |
| Storage `documentos-privados`                                                                                                   | NEGADO (sem signed URL) | upload/leitura via signed URL server-side |
| profiles                                                                                                                        | NEGADO                  | R/W **próprio**                           |

> Quando o fundador definir papéis (ex.: "operador" só cadastra; "diretor" vê Painel financeiro), a matriz ganha colunas. A arquitetura suporta sem mudança estrutural — só novas policies.

### 5.4 Teste obrigatório de RLS

Teste de integração provando que **um usuário não autenticado não lê nada** e que a separação por papel (quando ativada) é respeitada. Roda contra Supabase local (§8). É o teste de segurança mais crítico do MVP, ao lado do cálculo de margem.

**✅ Entregue por @data-engineer (as-built):** policies de cada tabela + Storage policy do bucket privado (`0006`); função `current_papel()` + `is_gestor_interno()` (`0001`); `profiles.papel` imutável pelo próprio usuário via `prevent_self_papel_change()` (`0001`); `ON DELETE CASCADE` para expurgo LGPD.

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
│       │   ├── components/            # UI local + Radix UI Slot
│       │   ├── lib/supabase/          # clients server/browser (@supabase/ssr)
│       │   └── middleware.ts          # sessão + proteção de rotas
│       ├── tests/                     # unit + integração (E2E ainda não implementado)
│       └── package.json
├── packages/                          # módulos internos por função
│   ├── shared/                        # tipos, schemas, enums e utilitários
│   ├── auth/                          # helpers de sessão e guards
│   ├── catalogo/                      # ofertas, entregas e cronograma
│   ├── vendas/                        # vendas, itens, participantes, pagamentos e status
│   ├── financeiro/                    # custos, despesas e margem
│   ├── capacidade/                    # capacidade/contratação (Epic 5.2)
│   ├── documentos/                    # propostas e artefatos documentais (Epic 5.3.1)
│   ├── knowledge/                     # ingestão, fatos e busca híbrida (Epic 6)
│   └── email/                         # contatos, campanhas, automações e transporte EMAIL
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

### 6.1 Divergências de estrutura observadas (as-built, 2026-08-21)

A estrutura atual é: `apps/web` ✓, nove workspaces em `packages/` (`shared`, `auth`, `catalogo`, `vendas`, `financeiro`, `capacidade`, `documentos`, `knowledge`, `email`) ✓ e `supabase/migrations` ✓. O Painel e a configuração não são workspaces separados; vivem no app oficial e na configuração do root. Divergências detectadas no root do repo:

| Artefato          | Estado                                                                                                               | Avaliação                                                                                                                                                                                                                                                                                                                                                |
| ----------------- | -------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `rhub-frontend/`  | **61 arquivos git-tracked** — app Next.js standalone com "Team Dashboard", "Executive Dashboard" e "Hiring Workflow" | ⚠️ **Órfão:** o conteúdo (gestão de equipe/contratação) não rastreia a nenhum FR do PRD v2.0 nem à v1 EdTech. Aparenta ser protótipo UX de exploração paralela. **Recomendação: arquivar ou remover** — decisão do dono do produto, não executada unilateralmente (Artigo IV). Enquanto existir, NÃO é parte da arquitetura: o app oficial é `apps/web`. |
| `src/` (root)     | Vazio, não trackeado                                                                                                 | Resíduo; remoção segura quando conveniente.                                                                                                                                                                                                                                                                                                              |
| `outputs/` (root) | Não previsto na estrutura                                                                                            | Artefato de tooling; fora da arquitetura da aplicação.                                                                                                                                                                                                                                                                                                   |

---

## 7. Autenticação e Sessão

- **Supabase Auth (email/senha)** para usuários internos. Sem registro público — `[AUTO-DECISION]` criação de usuários internos via Supabase Studio/convite, não auto-cadastro → razão: ferramenta interna, número pequeno de usuários (questão aberta do PRD), evita superfície de ataque de signup aberto.
- **Trigger** `on auth.users insert` cria `profiles` com `papel='gestor_interno'` (MVP).
- **Middleware** (`apps/web/src/middleware.ts`) com `@supabase/ssr` revalida sessão a cada request; redireciona não autenticados para `/login` (Story 1.2 AC2). Toda a área `(app)` é protegida.
- **A defesa real é a RLS** (§5); o guard de UI é UX, não segurança.
- **LGPD:** rota/ação de expurgo de dados disponível; `ON DELETE CASCADE` coerente. Logs server-side sem PII.

---

## 8. Estratégia de Testes

> Escopo (PRD Technical Assumptions): **unit + integração nos caminhos críticos**, com **ênfase no cálculo de margem (Story 3.3 AC3) e nas policies RLS**. A pirâmide E2E completa e o smoke pós-deploy permanecem fora do checkout atual; não há cobertura E2E para contar como entregue.

### 8.1 O que testar (prioridade por risco)

| Caminho crítico                                                                     | Tipo                            | Por quê                                                                | Traço                                 |
| ----------------------------------------------------------------------------------- | ------------------------------- | ---------------------------------------------------------------------- | ------------------------------------- |
| **Cálculo de margem de contribuição** (receita − custos diretos por entrega)        | **Integração + unit**           | Coração do diferencial; erro aqui = decisão estratégica errada         | FR15/FR18/FR19, Story 3.3 AC3         |
| **RLS por papel / acesso negado a não autenticado**                                 | **Integração (Supabase local)** | Segurança/LGPD; dado de órgão público + PII de participantes           | NFR2, §5.4                            |
| **Máquina de status do empenho** (transições válidas/inválidas)                     | Integração                      | Regra central do negócio público; transição inválida corrompe previsão | FR5/FR6, Story 2.4 AC4                |
| **Previsão de faturamento** (empenho→pagamento 15–30d)                              | Integração + unit               | Decisão de planejamento depende disso                                  | FR20, Story 4.4                       |
| **Agregações do Painel** (receita, lucro curso/canal) derivam corretamente de M1+M3 | Integração                      | NFR2 fonte única — não pode divergir da origem                         | FR17–19, Epic 4                       |
| **Pagamento 1:N (parcelas)** soma corretamente na receita                           | Integração                      | Receita errada propaga a todo o Painel                                 | FR7                                   |
| Lógica pura (validação Zod, formatação)                                             | Unit                            | Rápido, barato                                                         | Quality First                         |
| Componentes de cadastro e Painel                                                    | Vitest/local                    | UX crítica                                                             | Stories 2.2/4.x                       |
| 1-2 fluxos felizes (cadastrar venda → avançar status → ver no Painel)               | —                               | E2E pós-deploy ainda não implementado                                  | Dívida explícita; sem cobertura atual |

### 8.2 Ferramentas e organização

- **Vitest** (unit + integração).
- **Supabase local via Docker** (`supabase start`) para integração contra Postgres real **com as policies RLS aplicadas** — única forma fiel de testar RLS. `[AUTO-DECISION]` **não mockar o banco** nos testes de RLS/margem → mock não prova RLS nem o cálculo agregado real.
- Os componentes são exercitados pelos testes Vitest existentes e por renderização local quando aplicável; React Testing Library não está instalada neste checkout.
- E2E pós-deploy ainda não está implementado; Playwright permanece uma opção futura e não deve ser contado como cobertura atual.
- Testes de integração no CI (Story 1.1) usando Supabase local em container.

### 8.3 Estado real da cobertura (as-built, 2026-08-21)

- Épicos 1–4 passaram pelos QA gates (Wave 2 closure) com as coberturas unit/componente exigidas pelas respectivas stories.
- ✅ **Story 3.5 concluída:** os testes de integração financeira para views/RPCs de `0005` e os testes comportamentais do rateio estão implementados e cobertos pelo gate PASS da Story 3.5.

---

## 9. Padrões e Convenções

### 9.1 Regras críticas (para @dev)

- **Imports absolutos (Constituição Artigo VI):** `@/...` ou `@rhub/<package>`, nunca `../../..`.
- **Tipos compartilhados:** definir em `packages/shared` (gerados do schema) e importar de lá.
- **Acesso a dados:** novas operações devem passar por `vendas.*`, `financeiro.*`, `catalogo.*`, `capacidade.*`, `documentos.*`, `knowledge.*` ou `email.*`. As páginas legadas ainda possuem algumas leituras server-side diretas (`supabase.from(...)`), divergência conhecida do as-built que não deve ser ampliada.
- **Nunca expor `service_role` ao cliente.**
- **Validação na borda:** todo input de Server Action/Route Handler validado com Zod.
- **RLS é a verdade de autorização.**
- **Cálculo financeiro só em VIEW/RPC ou service layer testada** — nunca duplicar a fórmula na UI (NFR2).

### 9.2 Convenções de nomenclatura

| Elemento           | Frontend         | Backend/DB      | Exemplo                         |
| ------------------ | ---------------- | --------------- | ------------------------------- |
| Componentes        | PascalCase       | —               | `FormularioVenda.tsx`           |
| Hooks              | camelCase `use*` | —               | `useVenda.ts`                   |
| Funções de service | —                | camelCase verbo | `calcularMargemEntrega()`       |
| Tabelas/colunas    | —                | snake_case      | `custo_direto`, `data_proposta` |
| Rotas de API       | —                | kebab-case      | `/api/documento-download`       |

---

## 10. Mapeamento Epic → Componentes Arquiteturais

| Epic                                             | Exercita                                                                                         | Componentes/arquitetura                                                                                                   | Coerência do sequenciamento                                                                 |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| **Epic 1 — Fundação & Catálogo/Cronograma (M2)** | Stack ponta a ponta, Auth, RLS base, ofertas+entregas, cronograma derivado                       | `apps/web` base, `packages/auth`+`catalogo`, middleware, trigger de profile, deploy, `/health`, CI                        | **Pré-requisito de tudo.** Catálogo é baixo esforço e base de M1. Ordem correta.            |
| **Epic 2 — Vendas & Ciclo do Empenho (M1)**      | Venda central, cliente polimórfico, participantes, pagamentos 1:N, máquina de status, documentos | `packages/vendas`, tabelas de venda + RLS, Storage privado, máquina de estados                                            | Depende só do Epic 1 (catálogo p/ referenciar oferta/entrega). Sem dependência para frente. |
| **Epic 3 — Despesas & Margem (M3)**              | Custos diretos por entrega, despesas, cálculo de margem                                          | `packages/financeiro`, `custo_direto`+`despesa`, VIEW/RPC de margem                                                       | Depende do Epic 2 (receita das vendas). Ordem correta.                                      |
| **Epic 4 — Painel Estratégico (M4)**             | Agregações: receita, lucro curso/canal, previsão                                                 | `apps/web/src/components/painel` e rotas do app, VIEWs/RPCs sobre M1+M3                                                   | **Último epic = correto:** leitura agregada do que os anteriores produziram (NFR2).         |
| **Epic 5 — Fase 2 e Roadmap**                    | ROI, capacidade, geração de docs, logística, NFS-e, materiais/assinaturas                        | `packages/capacidade` e `packages/documentos` implementam 5.2/5.3.1; demais frentes preservam decisões e bases existentes | 5.2 e 5.3.1 concluídas; demais itens condicionados às precondições de §10.1.                |

**Conclusão de coerência técnica:** o sequenciamento do PRD v2.0 é **tecnicamente sólido** — cada epic só depende de capacidades já entregues. Confirmo o GO do @po do ponto de vista de arquitetura.

### 10.1 Epic 5 — mapeamento arquitetural por story (as-built)

> O Epic 5 combina incrementos implementados com marcadores de roadmap. As Stories 5.2 e 5.3.1 possuem gates próprios e estão Done. As demais continuam condicionadas às decisões e precondições registradas; não devem ser executadas diretamente como stories de feature (Artigo IV).

| Story                                    | Encaixe arquitetural                                              | O que o schema/arquitetura já suporta                                                                               | Atenção                                                                                                                                                     |
| ---------------------------------------- | ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **5.1 ROI por canal**                    | Extensão futura de `financeiro`/painel                            | Fórmula ROI/ROAS, coorte e casos-limite aprovados; `vw_lucro_por_canal` fornece base parcial                        | Bloqueada até existir ciclo real e amostra aprovada; derivar, nunca persistir                                                                               |
| **5.2 Capacidade/contratação**           | `packages/capacidade` + migration `0016` + CLI + UI observacional | Carga/capacidade por área, snapshots, vigência e relatórios implementados                                           | **Done**; calibrar esforços-padrão com horas reais sem reabrir o contrato                                                                                   |
| **5.3 Geração automática de documentos** | `packages/documentos` + migration `0017`                          | Proposta comercial automática (5.3.1) implementada com snapshot, hash, PDF privado, CLI e UI observacional          | Proposta **Done**; recibo, contrato, certificado e atestado exigem decisões/stories próprias                                                                |
| **5.4 Logística de entrega**             | Extensão de `catalogo`/`entrega` ou novo package                  | `entrega` (modalidade, local, datas) é o gancho natural                                                             | Pode exigir novas entidades — schema não preparado além de `entrega`                                                                                        |
| **5.5 Emissão de NFS-e**                 | Futuro package + integração externa                               | Spike de viabilidade concluído; `venda.nota_fiscal` continua registrando NF manualmente (FR8)                       | **NO-GO atual** até homologação, certificado e aprovação fiscal; reavaliar rate limiting                                                                    |
| **5.6 Materiais e assinaturas**          | Extensão de `catalogo`/`vendas`                                   | Enums `tipo_oferta` (`material`, `assinatura`) e `modelo_preco` (`recorrente`) + pagamento 1:N já no schema (ADR-4) | 🔒 **Freeze cirúrgico NFR4:** `modelo_preco = recorrente` permanece congelado até revalidação (waiver §4.5); UI de recorrência exige resolver isso primeiro |

### 10.2 Epic 6 — mapeamento arquitetural e sequência de handoffs

| Story                                   | Fronteira primária                 | Resultado arquitetural                                                                                        | Dependência/gate                                                       |
| --------------------------------------- | ---------------------------------- | ------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| **6.1 Fundação de ingestão e catálogo** | CLI local + catálogo Postgres      | `dry-run`, classificação/quarentena, SHA-256, versões vigentes, estados de extração e relatório reprocessável | Este adendo; DDL/RLS do @data-engineer; refinamento @sm; validação @po |
| **6.2 Warehouse de fatos**              | Extração + `warehouse`             | Fatos pesquisáveis, confiança, localização, validação humana e links somente leitura                          | 6.1; catálogo/DDL de fatos do @data-engineer                           |
| **6.3 Knowledge base/busca híbrida**    | Knowledge base + service layer/RPC | Chunks, busca textual/semântica, filtros, citações e versão vigente                                           | 6.1; modelo/dimensão/índices e contrato físico do @data-engineer       |
| **6.4 Piloto e operação**               | Storage privado + observabilidade  | Guarda de cota Free, retomada, RLS, replay, rollback e relatório de qualidade                                 | 6.1–6.3; integração da aplicação e gate @qa                            |

O sequenciamento preserva `CLI First → Observability Second → UI Third`: a primeira evidência é um relatório de execução reproduzível, a segunda é a medição de qualidade/cota, e somente depois a busca é ligada a uma tela do RHub. Nenhuma story do Epic 6 pode alterar o domínio operacional por efeito colateral.

---

## 11. Decisões de Arquitetura (ADRs curtos)

| ADR        | Decisão                                                                           | Alternativas                                                                           | Trade-off / Razão                                                                                                                                                                                                                                                                                                                                            |
| ---------- | --------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **ADR-1**  | **Confirmar** Next.js + Supabase + Vercel                                         | Postgres+VPS; Firebase; AWS                                                            | Aceita lock-in moderado em troca de velocidade solo, custo em free tier (NFR1) e RLS nativa (NFR2). Postgres é mandatório pelo domínio relacional.                                                                                                                                                                                                           |
| **ADR-2**  | **Cliente polimórfico (PJ/PF)** em uma entidade                                   | Tabelas separadas PJ/PF                                                                | Uma tabela com `tipo_pessoa` simplifica FKs da venda; campos fiscais opcionais. Barato agora, caro depois (validação rec.1).                                                                                                                                                                                                                                 |
| **ADR-3**  | **Oferta + Entrega** em vez de "Turma"                                            | Manter "Turma" + tabela à parte p/ mentoria                                            | Generaliza os 3 tipos de venda; cronograma vira consulta derivada de entregas-turma (FR12). Evita duplicação de modelo (validação rec.2).                                                                                                                                                                                                                    |
| **ADR-4**  | **Pagamento 1:N (parcelas)** desde o schema                                       | 1 campo de pagamento por venda                                                         | Suporta recorrência/parcelamento (mentoria) sem migration futura; UI de recorrência fica p/ Fase 2 (validação rec.3).                                                                                                                                                                                                                                        |
| **ADR-5**  | **Status como máquina de estados desacoplada do tipo de oferta**                  | Status embutido por tipo                                                               | Ciclo do empenho é transversal (público 90%); privado usa subconjunto. Transições validadas em DB + service (validação rec.4; FR5/6).                                                                                                                                                                                                                        |
| **ADR-6**  | **Indicadores do Painel = VIEW/RPC derivada**, zero campo persistido              | Tabela de métricas pré-agregada                                                        | NFR2 fonte única: número pré-calculado pode divergir da origem. Volume do MVP não justifica materialização.                                                                                                                                                                                                                                                  |
| **ADR-7**  | **Margem de contribuição sem rateio**; rateio = camada opcional isolada           | Rateio embutido no MVP                                                                 | NFR5: margem de contribuição é simples e confiável; a camada de rateio opt-in está implementada, enquanto a ativação por padrão permanece decisão de negócio aberta.                                                                                                                                                                                         |
| **ADR-8**  | **Papel único `gestor_interno`** no MVP, com coluna `papel` preparada             | Hardcode sem papel; ou papéis completos já                                             | Não inventar papéis (Artigo IV — questão aberta), mas deixar gancho evita retrofit de RLS quando o fundador definir.                                                                                                                                                                                                                                         |
| **ADR-9**  | **Storage privado + signed URL** para documentos                                  | Bucket público                                                                         | Documentos de órgãos públicos contêm dados sensíveis; LGPD exige acesso controlado server-side.                                                                                                                                                                                                                                                              |
| **ADR-10** | **Sem auto-cadastro**; usuários internos criados via Studio/convite               | Signup público                                                                         | Ferramenta interna, poucos usuários; reduz superfície de ataque.                                                                                                                                                                                                                                                                                             |
| **ADR-11** | **Backup lógico diário via GitHub Actions** (pg_dump + GPG, artifact 30d)         | Upgrade Supabase paid (PITR); sem backup                                               | Free tier não tem backup automático e o histórico de vendas é ativo comercial (NFR6). Actions + artifact = R$0 (NFR1). Dump criptografado (LGPD). Workflow: `.github/workflows/db-backup.yml`; ativação por @devops (§16.1).                                                                                                                                 |
| **ADR-12** | **Aceitar formalmente ausência de rate limiting genérico no núcleo MVP**          | Rate limit no middleware; WAF                                                          | O núcleo continua interno, sem signup público (ADR-10), com RLS negando não autenticados. O endpoint público do formulário EMAIL-6 é exceção explícita, protegido por allowlist/CORS e rate limit durável por fingerprint (migration `0031_email_public_form_protection.sql`); novos endpoints públicos exigem proteção própria e revisão desta ADR — §16.4. |
| **ADR-13** | **CLI local como control plane da ingestão**                                      | Job iniciado pela UI; serviço de ingestão separado                                     | O HD é fonte local, o processo precisa de dry-run/replay e o princípio do projeto é CLI-first; a aplicação somente consulta resultados publicados (§2.6.1–2.6.2).                                                                                                                                                                                            |
| **ADR-14** | **Camada pesquisável isolada do domínio operacional**                             | Reutilizar `documento`/`venda` para o acervo histórico; promover fatos automaticamente | Preserva a fonte oficial de vendas e evita corrupção por extração incerta; vínculos com IDs operacionais são opcionais e somente leitura (§2.6.8).                                                                                                                                                                                                           |
| **ADR-15** | **Binários ficam no HD por padrão; Storage privado só no piloto com quota guard** | Copiar todo o acervo para Storage; bucket público                                      | O plano Free não comporta o acervo completo; manter checksum e caminho permite rastreabilidade sem compromisso de capacidade (§2.6.4).                                                                                                                                                                                                                       |
| **ADR-16** | **Processamento exclusivamente local/Supabase e RLS-first**                       | APIs externas de OCR/LLM/embeddings; autorização na UI                                 | Requisito do fundador e minimização LGPD: conteúdo sensível não deixa o ambiente controlado; somente as duas contas internas consultam via service layer/RPC (§2.6.5–2.6.6).                                                                                                                                                                                 |
| **ADR-17** | **Replay/idempotência e rollback lógico como propriedades do pipeline**           | Reprocessar por overwrite; apagar histórico em caso de erro                            | SHA-256 + versão vigente permitem repetir sem duplicar; invalidar tentativa preserva evidência e auditoria (§2.6.7).                                                                                                                                                                                                                                         |

---

## 12. Handoffs Explícitos

### 12.1 → @data-engineer (Dara) — DDL, índices, RLS, Storage, migrations — ✅ ENTREGUE (as-built)

> **Registro histórico do handoff (2026-07-06):** a fundação do schema foi entregue nas migrations `0000`–`0006`. As migrations posteriores de Epic 5, hardening e EMAIL estão documentadas nas seções/stories próprias; este quadro preserva somente o recorte original do handoff. O GATE NFR4 foi resolvido via **waiver condicional** (`docs/qa/waivers/NFR4-waiver-condicional.md`) — núcleo turma aberta/pública liberado; freeze cirúrgico administrativo sobre elementos específicos de in company/mentoria (incl. `modelo_preco = recorrente`).

Registro do que foi implementado, por migration:

| Migration                               | Conteúdo                                                                                                                                                                                                                                                                                                                 | Pontos do handoff cobertos |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------- |
| `0000_init_extensions_helpers.sql`      | Extensions + helper `touch_updated_at()`                                                                                                                                                                                                                                                                                 | Fundação                   |
| `0001_foundation_profiles.sql`          | `profiles`; **`current_papel()`** (security definer — o doc previa o nome `current_role()`, implementado como `current_papel()`), `is_gestor_interno()`; trigger `on_auth_user_created` → `handle_new_user()` cria profile `gestor_interno`; `prevent_self_papel_change()` torna `papel` imutável pelo próprio usuário   | 8, 11                      |
| `0002_catalog_oferta_entrega_canal.sql` | `canal`, `oferta`, `entrega`; enums `tipo_oferta`, `modelo_preco` (header: NOT GATED)                                                                                                                                                                                                                                    | 1 (parcial)                |
| `0003_sales_core.sql`                   | `cliente` (polimórfico PJ/PF, `documento` UNIQUE), `venda`, `item_venda`, `participante`, `pagamento` (1:N parcelas), `documento`; máquina de estados via tabela data-driven **`transicao_permitida`** + trigger; `transicao_status` append-only. `venda.valor_total` **não persistido** — derivado via `vw_venda_total` | 1, 2, 3, 4, 7              |
| `0004_finance_costs.sql`                | `custo_direto` (vinculado a `entrega`), `despesa_nao_direta` (sem vínculo; `canal_id` nullable)                                                                                                                                                                                                                          | 5                          |
| `0005_finance_views_rpcs.sql`           | VIEWs derivadas: `vw_venda_total`, `vw_pagamento_venda`, `vw_item_peso_entrega`, `vw_receita_entrega`, `vw_margem_entrega`, `vw_lucro_por_curso`, `vw_lucro_por_canal`, `vw_receita_consolidada`; RPC `previsao_faturamento()`. Zero campo persistido derivado (ADR-6 cumprido)                                          | 6, 7                       |
| `0006_storage_documentos_privados.sql`  | Bucket privado `documentos-privados` + policies; acesso via signed URL server-side                                                                                                                                                                                                                                       | 9                          |

- **RLS/LGPD (pontos 8, 10):** policies aplicadas conforme matriz §5.3; validadas nos QA gates dos Épicos 1–2.
- **Índices (ponto 12) e `seed.sql` (ponto 13):** implementados nas migrations correspondentes.
- ✅ **Cobertura de teste do ponto 6:** concluída na Story 3.5, com integração contra Supabase local limpo.

### 12.2 → @ux-design-expert (Uma) — Design

> **Estado (2026-07-06):** a UI dos Épicos 1–4 foi implementada e passou pelos QA gates. O protótipo standalone `rhub-frontend/` no root **não corresponde** ao escopo do PRD v2.0 e está flagado como órfão em §6.1. Os itens abaixo permanecem como referência do que foi pedido.

1. Wireframes das Core Screens (PRD §UI): **cadastro de venda** (espelhando a ficha real — cliente, oferta/entrega, canal, responsável, N participantes, pagamento, status, anexos) e **Painel Estratégico** (receita, lucro por curso/canal, previsão).
2. **Pipeline de vendas por status do empenho** como visão central (avanço de status como ação visível).
3. **Cronograma anual** derivado das entregas-turma (filtro por período/curso).
4. Web Responsive (desktop-first, uso interno), **WCAG AA**; branding sóbrio RH Cursos (guia de marca pendente do fundador — coordenar).
5. Estados visuais: status da venda (Proposta→…→Pago), distinção clara entre margem de contribuição e (futuro) lucro líquido rateado.

### 12.3 → @sm (River) — antes do draft do Epic 1 — ✅ EXECUTADO

- ~~Limpar `docs/stories/` de artefatos órfãos da visão v1~~ → artefatos v1 arquivados em `docs/stories/_v1-obsoleto/`; Epic 5 v2.0 draftado sem colisão de IDs.
- ~~Story 1.1 só inicia após este handoff~~ → handoff executado, núcleo local dos Épicos 1–4 validado e deploy remoto da 1.1 comprovado em 2026-08-25.
- ~~Story 1.2 (auth) com Dev Note de RLS + LGPD~~ → implementado (`0001` + middleware; §5, §7).

### 12.4 → @data-engineer (Dara) — Epic 6 — ✅ EXECUTADO (as-built)

O handoff foi executado e validado. O desenho e a implementação cobrem:

- migrations `0008`–`0013` para catálogo, versões, documentos, chunks, fatos, RPCs e hardening;
- catálogo mínimo de fatos por categoria e níveis de sensibilidade;
- `pgvector` 384d, HNSW cosine, chunking determinístico e adaptador local-only E5;
- RPCs `search_knowledge`, `get_knowledge_document`, `get_knowledge_original`, `search_warehouse_facts`, `get_ingestion_run` e `validate_warehouse_fact`;
- RLS forçada, Storage privado sem acesso direto ao client, checksum, purge e quota guard;
- integração/replay/RLS/semantic search/purge contra Supabase local.

**Estado vigente:** o modelo local E5 q8 foi provisionado e validado no piloto controlado. O próximo gate é a revisão do relatório, a medição real do plano Free e a decisão de expansão do corpus; nenhuma mutação automática do domínio operacional é permitida.

---

## 13. Riscos Técnicos e Mitigações (solo + R$200/mês)

| #   | Risco                                                                  | Prob.                  | Impacto    | Mitigação                                                                                                                                                                                                                                                                                                 |
| --- | ---------------------------------------------------------------------- | ---------------------- | ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1  | **Cálculo de margem errado** → decisão estratégica errada              | Média                  | Crítico    | Cálculo só em VIEW/RPC/service testada; testes de integração obrigatórios (§8.1, Story 3.3 AC3)                                                                                                                                                                                                           |
| R2  | **Schema de vendas congelado sobre fichas sintéticas** diverge do real | Média→Baixa (residual) | Alto→Médio | **RESOLVIDO PARCIALMENTE via waiver condicional NFR4 (2026-07-03):** núcleo turma aberta/pública validado com ficha real e liberado; risco residual isolado nos elementos de in company/mentoria sob **freeze cirúrgico** até revalidação com fichas reais (`docs/qa/waivers/NFR4-waiver-condicional.md`) |
| R3  | **RLS mal escrita / Storage público** vaza PII de órgão público (LGPD) | Média                  | Crítico    | RLS-first + bucket privado + signed URL; teste de acesso negado obrigatório (§5.4)                                                                                                                                                                                                                        |
| R4  | **Estouro de free tier** → custo > R$200                               | Baixa                  | Alto       | Sem serviços pagos; limite de tamanho de documento; monitorar uso                                                                                                                                                                                                                                         |
| R5  | **Escopo solo** estoura                                                | Média                  | Alto       | Fatiamento incremental por epic; e2e só smoke; recorrência/NFS-e fora do MVP                                                                                                                                                                                                                              |
| R6  | **Lock-in Supabase**                                                   | Certa                  | Médio      | Aceito (trade-off velocidade/custo); service layer isola acesso a dados                                                                                                                                                                                                                                   |
| R7  | **Drift de tipos FE/BE**                                               | Média                  | Médio      | `supabase gen types` + tipos só em `packages/shared`                                                                                                                                                                                                                                                      |
| R8  | **Recorrência/assinatura** vira retrofit doloroso                      | Média                  | Médio      | Pagamento 1:N e oferta `assinatura` já no schema (ADR-4); só a UI fica p/ Fase 2                                                                                                                                                                                                                          |
| R9  | **Cota Free insuficiente para binários/texto/índices do piloto**       | Alta                   | Alto       | HD permanece fonte autoritativa; quota guard antes do upload, pausa retomável e medição real antes de ampliar (§2.6.4)                                                                                                                                                                                    |
| R10 | **Extração/OCR ou embedding local gerar fato incorreto**               | Média                  | Alto       | Estados explícitos, confiança, localização, validação humana, versões de extrator e nenhuma promoção automática (§2.6.2/2.6.7)                                                                                                                                                                            |
| R11 | **RLS/Storage da nova camada divergir do domínio existente**           | Média                  | Crítico    | Fronteira isolada, bucket privado, RPC server-side e integração real contra Supabase local antes do gate @po (§2.6.6/2.6.8)                                                                                                                                                                               |

---

## 14. Pontos que precisam de esclarecimento (@po / @pm / fundador)

> Questões abertas do PRD que afetam arquitetura. Nenhuma bloqueia o Epic 1; algumas afetam o congelamento do schema (Epic 2) ou Fase 2.

1. ~~**GATE NFR4:** obter fichas reais antes de congelar o schema de vendas.~~ **RESOLVIDO via waiver condicional (2026-07-03)** — ver §0 e `docs/qa/waivers/NFR4-waiver-condicional.md`. **Pendência remanescente (não bloqueia produção do núcleo):** obter 1–2 fichas/contratos REAIS de in company e mentoria para revalidar e liberar os elementos sob freeze cirúrgico — pré-requisito da Story 5.6 (recorrência) e do uso de in company/mentoria em produção.
2. **Papéis/permissões internos:** MVP roda com `gestor_interno` único; quando o fundador definir papéis (ex.: separar quem vê valores financeiros), a matriz RLS ganha colunas (§5.2/5.3). Não bloqueia MVP.
3. **Quando ativar por padrão o rateio por receita** (FR16/Story 3.4) — a implementação opt-in já existe; somente a decisão de ativação padrão permanece aberta. Não bloqueia.
4. **Regras de recorrência/assinatura** (Story 5.6) — schema preparado (ADR-4); UI/regras são Fase 2.
5. **Definição de "Inovação"** — fora de escopo até definição (Artigo IV).
6. **Viabilidade de NFS-e** (Story 5.5) — pesquisa antes de prometer; Fase 2.

---

## 15. Checklist Results Report

> **Executado:** 2026-07-06 · @architect (Aria) · `architect-checklist` (`.aiox-core/product/checklists/architect-checklist.md`) · modo YOLO · contra a v2.1 as-built.
> **Evidências:** este documento, PRD v2.0 (FR1–20, NFR1–6), migrations `0000`–`0041` (núcleo, Epic 5 e EMAIL), `docs/design/frontend-design-guide.md`, gates das stories e estado atualizado do backlog. Os artefatos externos preservados em `docs/design/` estão arquivados e não são fonte de requisitos do RHub.

| #   | Seção                               | Itens   | ✅      | ⚠️     | ❌    | ➖     | Taxa    |
| --- | ----------------------------------- | ------- | ------- | ------ | ----- | ------ | ------- |
| 1   | Requirements Alignment              | 15      | 14      | 1      | 0     | 0      | 93%     |
| 2   | Architecture Fundamentals           | 20      | 19      | 1      | 0     | 0      | 95%     |
| 3   | Technical Stack & Decisions         | 20      | 17      | 2      | 1     | 0      | 85%     |
| 4   | Frontend Design & Implementation    | 30      | 22      | 8      | 0     | 0      | 73%     |
| 5   | Resilience & Operational Readiness  | 20      | 7       | 10     | 0     | 3      | 41%     |
| 6   | Security & Compliance               | 20      | 13      | 3      | 1     | 3      | 76%     |
| 7   | Implementation Guidance             | 25      | 17      | 7      | 0     | 1      | 71%     |
| 8   | Dependency & Integration Mgmt       | 15      | 8       | 3      | 0     | 4      | 73%     |
| 9   | AI Agent Implementation Suitability | 20      | 19      | 1      | 0     | 0      | 95%     |
| 10  | Accessibility Implementation        | 10      | 4       | 4      | 2     | 0      | 40%     |
|     | **Total**                           | **195** | **140** | **40** | **4** | **11** | **76%** |

**Veredicto histórico: NEEDS_WORK (76%)** — este score registra o snapshot de
2026-07-06 e não deve ser usado como inventário atual de FAILs. As remediações
foram registradas em ADRs e na §16; evidência operacional continua separada de
decisão/artefato arquitetural.

**FAILs do snapshot histórico (4), com estado vigente:**

1. ~~**Backup/recovery não definido (§3.4)**~~ — **RESOLVIDO no plano e no
   artefato versionado** por ADR-11, §16.1 e
   `.github/workflows/db-backup.yml`. Não há ainda evidência de ativação,
   secrets, primeiro artifact ou restore testado; os achados de revisão do
   workflow continuam débito operacional de @devops. Portanto não é FAIL de
   definição arquitetural nem PASS de operação.
2. ~~**Rate limiting ausente (§6.3)**~~ — **ACEITO/RESOLVIDO para o núcleo**
   por ADR-12; superfícies públicas, como EMAIL-6, possuem proteção específica
   (§16.4).
3. ~~**Ferramentas de lint a11y não identificadas (§10.2)**~~ — **RESOLVIDO
   parcialmente:** `eslint-plugin-jsx-a11y` está ativo e bloqueante; axe/RTL não
   estão instalados (§16.6).
4. **Teste automatizado de a11y ausente (§10.2)** — permanece melhoria futura
   explícita; não reabre os itens arquiteturais 1–2.

**Principais PARTIALs (temas):** resiliência/observabilidade descritas só no nível "plataforma gerenciada cuida" — sem métricas-chave, alerting ou runbook (§5); estratégia de erro de API sem formato de resposta padronizado (§3.3/§4.4); performance de frontend não documentada além dos defaults do Next (§4.6); fallback/licenciamento de dependências não discutidos (§8.1).

**Registro de contexto:** boa parte dos PARTIALs de §5 rastreia a decisões deliberadas de escopo (NFR1 solo + plataformas gerenciadas + sem IaC no MVP — §3) e não a omissões acidentais. Os débitos de teste financeiro e acessibilidade foram encerrados pelos gates de 2026-08-10.

> **Aplicação das recomendações (2026-08-10):** backup, aceite de rate limiting genérico no núcleo e observabilidade permanecem conforme ADRs aprovados; a exceção pública do EMAIL-6 possui proteção própria documentada em §16.4. A a11y foi corrigida com associação explícita de labels e `npm run lint` sem warnings. Formato de erro de API, política de dependências e tabela de rotas seguem os registros as-built.

---

## 16. Prontidão Operacional (v2.1.1 — aplicação das recomendações do checklist)

> Seção adicionada em 2026-07-06 em resposta ao Checklist Results Report (§15). Cada item rastreia a um FAIL/PARTIAL do checklist — nada aqui é requisito inventado (Artigo IV).

### 16.1 Backup e Recuperação (resolve FAIL §3.4 · ADR-11)

**Problema:** Supabase free tier não inclui backup automático nem PITR. O histórico de vendas é ativo comercial (NFR6) e os dados financeiros são insubstituíveis.

**Estratégia (custo R$0 — NFR1):**

- **O quê (as-built do workflow):** dump lógico diário de schema + dados com
  `pg_dump --format=custom`.
- **Como:** GitHub Actions agendado (03:00 BRT) — `.github/workflows/db-backup.yml`. Dump **criptografado com GPG simétrico AES-256** (o dump contém PII de participantes e CNPJ/CPF — LGPD), armazenado como artifact com **retenção de 30 dias**. O arquivo versionado comprova a implementação do mecanismo, não sua execução remota.
- **Ativação (pendente — @devops/Gage, autoridade exclusiva de CI/CD):** configurar secrets `SUPABASE_DB_URL` e `BACKUP_PASSPHRASE` no GitHub; guardar a passphrase fora do GitHub; fazer push do workflow; disparar manualmente e validar o primeiro artifact.
- **Débitos do workflow (pendentes — @devops):** revalidar o manuseio da
  passphrase no processo GPG, a consistência do snapshot e o runbook de restore
  antes de promover o mecanismo a gate operacional PASS.
- **Restore:** decriptar com a passphrase → `psql` no banco de destino (comando no header do workflow). **Testar restore semestralmente** — backup não testado não é backup.
- **RPO:** 24h (aceito para ferramenta interna de gestão; upgrade para PITR pago se o RPO apertar na Fase 2).

### 16.2 Observabilidade Mínima (endereça PARTIALs §5.2)

Sem infraestrutura nova (NFR1) — usar o que Vercel + Supabase + GitHub já dão:

| Métrica-chave                                  | Onde ver                         | Alerta                                                 |
| ---------------------------------------------- | -------------------------------- | ------------------------------------------------------ |
| Erros 5xx / falhas de função                   | Vercel → Logs/Observability      | E-mail nativo Vercel (falha de deploy/função)          |
| Erros de query / RLS negando indevidamente     | Supabase → Logs (Postgres/API)   | Verificação manual semanal                             |
| Falha do backup diário                         | GitHub Actions → aba Actions     | E-mail nativo do GitHub em run failure                 |
| Uso de free tier (DB size, storage, bandwidth) | Supabase → Usage; Vercel → Usage | Verificação manual mensal (risco R4 — estouro de tier) |
| Web Vitals                                     | Vercel Analytics                 | — (informativo)                                        |

**Runbook mínimo:** app fora do ar → Vercel status/logs de deploy → rollback instantâneo pela UI da Vercel (deploy anterior). Dados errados no Painel → conferir VIEWs `0005` contra `venda`/`custo_direto` (indicadores são derivados — a origem é a verdade). Suspeita de perda de dados → restore do último artifact (§16.1).

### 16.3 Formato Padrão de Erro de API (endereça PARTIALs §3.3/§4.4)

Contrato definido em **`packages/shared/src/api-error.ts`** (`ApiErrorResponse`, `apiError()`): envelope único `{ error: { code, message, fieldErrors? } }` com códigos enumerados (`validation_error` 422, `unauthorized` 401, `forbidden` 403, `not_found` 404, `conflict` 409, `internal_error` 500).

**Regras (para @dev):**

- Todo Route Handler/Server Action que falha responde com este envelope e o status HTTP correspondente.
- `message` é segura para o usuário (pt-BR); **nunca** vazar mensagem crua do Postgres/Supabase nem stack trace — detalhes vão para o log server-side.
- `validation_error` carrega `fieldErrors` mapeado do Zod (§9.1).
- Transição de status inválida (§4.4) responde `conflict`.
- **Adoção incremental:** código novo usa o contrato desde já; retrofit do código existente entra como débito técnico de baixa prioridade (não há bug — é padronização).

### 16.4 Rate Limiting — Núcleo Interno e Exceções Públicas (ADR-12)

**Decisão para o núcleo:** o MVP interno não possui rate limiting genérico no
middleware. A justificativa e o aceite formal permanecem válidos para as rotas
autenticadas: não há auto-cadastro (ADR-10), RLS nega acesso não autenticado e
os free tiers impõem limites implícitos de plataforma.

**Exceção já implementada:** o formulário público do EMAIL-6 é uma superfície
não autenticada deliberada. Ele usa allowlist/CORS, consentimento explícito,
owner scope e rate limit durável por fingerprint sem PII na migration
`0031_email_public_form_protection.sql`; a rota/serviço correspondente não
deve ser interpretada como coberta pela ausência genérica de ADR-12. Os
webhooks e endpoints transacionais do módulo EMAIL possuem guards próprios.

**Gatilhos de reavaliação:** qualquer endpoint público novo, webhook ou
integração externa fora dessas proteções (incluindo o Epic 5 — NFS-e) exige
limite e observabilidade específicos antes de exposição.

### 16.5 Política de Dependências (endereça PARTIALs §8.1)

- **Versões:** declaradas nos `package.json` do root, `apps/web` e workspaces (fonte de verdade as-built; este checkout deliberadamente não versiona `package-lock.json`, e a CI usa `npm install`; a tabela §3 registra a família/major).
- **Atualização:** mensal ou sob CVE — `npm audit` + `npm outdated`; majors só com changelog lido e testes verdes.
- **Licenças:** stack 100% OSS permissiva (MIT/Apache-2.0); Supabase/Vercel são serviços — sem obrigação de redistribuição. Sem copyleft forte no grafo de produção.
- **Fallback de dependência crítica:** Supabase indisponível = indisponibilidade aceita (R6 — lock-in aceito; ferramenta interna tolera janelas curtas). Vercel indisponível = idem. Mitigação de perda de dados é o backup (§16.1), não multi-cloud.

### 16.6 Acessibilidade — Tooling e Débito (endereça FAILs §10.2)

- **Lint (ativo):** `eslint-plugin-jsx-a11y` com preset `recommended` em `apps/web/.eslintrc.json` — roda em todo `npm run lint` (local, pre-commit Husky e CI). Novas violações **bloqueiam**.
- **Regra de labels:** `jsx-a11y/label-has-associated-control` está em `error`; a varredura vigente não encontrou ocorrências sem `htmlFor`/aninhamento.
- **Teste automatizado de acessibilidade:** `axe-core`/`vitest-axe` e React Testing Library não estão instalados. Os componentes atuais possuem testes Vitest locais; a auditoria automatizada WCAG permanece uma melhoria futura explícita, sem ser contada como cobertura entregue.
- **Alvo:** WCAG AA (PRD UI Goals; guia §9 de `docs/design/frontend-design-guide.md` — focus visível, formulários operáveis por teclado).

### 16.7 Tabela de Rotas (as-built — nice-to-have §4.5)

| Rota                                                         | Grupo    | Proteção                     | Propósito                                                     |
| ------------------------------------------------------------ | -------- | ---------------------------- | ------------------------------------------------------------- |
| `/login`                                                     | `(auth)` | Pública                      | Login interno (Supabase Auth)                                 |
| `/`                                                          | `(app)`  | Middleware + RLS             | Home autenticada                                              |
| `/catalogo` · `/catalogo/ofertas` · `/catalogo/ofertas/[id]` | `(app)`  | Middleware + RLS             | Catálogo de ofertas (FR10)                                    |
| `/catalogo/turmas` · `/catalogo/turmas/[id]`                 | `(app)`  | Middleware + RLS             | Turmas/entregas (FR11)                                        |
| `/cronograma`                                                | `(app)`  | Middleware + RLS             | Calendário derivado (FR12)                                    |
| `/vendas` · `/vendas/clientes`                               | `(app)`  | Middleware + RLS             | Pipeline de vendas (FR1–FR9) e clientes (FR2)                 |
| `/despesas`                                                  | `(app)`  | Middleware + RLS             | Despesas e custos (FR13–FR14)                                 |
| `/painel` · `/painel/roadmap`                                | `(app)`  | Middleware + RLS             | Painel Estratégico (FR17–FR20)                                |
| `/capacidade`                                                | `(app)`  | Middleware + RLS             | Planejamento de capacidade/contratação (Story 5.2)            |
| `/documentos`                                                | `(app)`  | Middleware + RLS             | Histórico observacional de propostas comerciais (Story 5.3.1) |
| `/email` · `/email/observability`                            | `(app)`  | Middleware + RLS             | Operação e observabilidade do módulo EMAIL                    |
| `/api/auth/logout`                                           | `api`    | Sessão                       | Encerramento de sessão                                        |
| `/api/email/*`                                               | `api`    | Sessão/`CRON_SECRET` por job | Templates, formulários, transacional, eventos e jobs EMAIL    |
| `/api/knowledge/*`                                           | `api`    | Sessão + RLS                 | Busca, fatos e originais privados da knowledge base           |
| `/api/public/email/forms/[formKey]`                          | `api`    | CORS + rate limit durável    | Captação pública de contatos (EMAIL-6)                        |
| `/health`                                                    | —        | Pública                      | Canário de deploy (Story 1.1 AC2)                             |
