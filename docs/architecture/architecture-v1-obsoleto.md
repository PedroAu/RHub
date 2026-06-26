# RH Cursos Hub — Documento de Arquitetura Fullstack (MVP)

> **Status:** Draft v1.0
> **Autor:** @architect (Aria)
> **Data:** 2026-06-23
> **Fonte:** `docs/prd.md` (v1.0, GO @po), `handoff-po-to-architect-20260623.yaml`
> **Preset técnico ativo:** `nextjs-react` (`.aiox-core/data/technical-preferences.md`)
> **Próximo passo:** Handoff → @data-engineer (DDL/RLS/índices) e @ux-design-expert (design); depois @sm drafta Epic 1.

---

## 0. Como ler este documento

Este é o documento unificado de arquitetura fullstack do **RH Cursos Hub**. Ele é a **fonte única de verdade técnica** para o desenvolvimento orientado a IA do MVP. Cobre frontend, backend, dados, segurança, testes e padrões.

**Regra constitucional aplicada (Artigo IV — No Invention):** toda decisão de arquitetura abaixo rastreia explicitamente para um FR/NFR do PRD ou para uma constraint do handoff do PO. Onde a decisão é uma escolha técnica de implementação sem requisito direto, está marcada como `[DECISÃO-TÉCNICA]` com justificativa. Onde precisei decidir autonomamente algo que o PRD deixou aberto, está marcado como `[AUTO-DECISION]`.

**O que NÃO está aqui (delegado):**
- DDL final, índices e o SQL das policies RLS → **@data-engineer (Dara)**. Este documento entrega o modelo **conceitual/lógico** e os **princípios** de RLS, não o SQL de produção.
- Wireframes, design system e tokens visuais → **@ux-design-expert (Uma)**.

---

## 1. Introdução

Este documento descreve a arquitetura fullstack completa do RH Cursos Hub: o backend gerenciado (Supabase), a aplicação Next.js (frontend + API), e a integração entre eles. A abordagem unificada reflete a realidade de um **monolito serverless** mantido por **um desenvolvedor solo** em **3 meses** com **teto de custo ~R$200/mês** — onde a separação tradicional entre "doc de backend" e "doc de frontend" só adicionaria atrito.

### 1.1 Starter Template / Projeto Existente

**N/A — Greenfield sobre repositório git existente.**

- Repositório `github.com/PedroAu/RHub` **já existe e já é repo git** (handoff). **Não inicializar do zero.** A app Next.js e a estrutura `packages/` são adicionadas ao repo atual (Story 1.1 AC1).
- Sem starter template formal (T3, Turborepo starter etc.). `[AUTO-DECISION]` Não adotar um meta-starter → razão: o conjunto Next.js (App Router) + Supabase é convencional o suficiente para `create-next-app` + bibliotecas oficiais Supabase, e um starter opinativo (ex.: T3 com tRPC/Prisma) entraria em conflito com a constraint de usar Supabase como backend gerenciado e RLS no servidor (NFR5). Menos camadas = mais solo-mantível (NFR6).
- A base é `create-next-app` (App Router, TypeScript) acrescido das bibliotecas `@supabase/ssr` + `@supabase/supabase-js`.

### 1.2 Change Log

| Date       | Version | Description                                            | Author          |
|------------|---------|--------------------------------------------------------|-----------------|
| 2026-06-23 | 1.0     | Arquitetura inicial do MVP a partir do PRD v1.0 (GO)   | @architect (Aria) |

---

## 2. Arquitetura de Alto Nível

### 2.1 Resumo Técnico

O RH Cursos Hub é um **monolito serverless Jamstack** construído em **Next.js (App Router)** e hospedado na **Vercel**, tendo o **Supabase** (Postgres + Auth + Storage) como backend totalmente gerenciado (Technical Assumptions; handoff `service`/`backend`). O frontend (React Server Components + Client Components) e a camada de API (Route Handlers + Server Actions) vivem no mesmo deploy, e a regra de negócio de acesso é empurrada para o **banco via RLS** — de modo que o controle de acesso por papel é aplicado **no servidor de dados** (NFR5), não apenas na UI. O modelo de dados central — perfis/papéis, cursos-projeto, etapas, matrículas, progresso, templates e downloads — materializa o diferencial "aprendizado que vira prova". Esta arquitetura atende às metas do PRD ao maximizar velocidade de um dev solo, manter o custo em tiers gratuitos (NFR1/NFR6) e deixar fronteiras de módulo (`packages/`) prontas para a evolução de Fase 2 (Portfólio, Jobs, Comunidade) sem retrabalho estrutural.

### 2.2 Plataforma e Infraestrutura

`[DECISÃO-TÉCNICA confirmada pela constraint]` A plataforma é determinada pelas Technical Assumptions e pelo handoff; mesmo assim registro as alternativas avaliadas para rastreabilidade:

| Opção | Prós | Contras | Veredito |
|-------|------|---------|----------|
| **Vercel + Supabase** (escolhida) | Auth/Storage/Postgres prontos; RLS nativa (NFR5); free tiers cabem em R$200 (NFR1); zero infra custom (NFR6); deploy Git nativo | Lock-in moderado no Supabase; cold start de funções serverless | **SELECIONADA** — única alinhada às constraints |
| AWS (Lambda+RDS+Cognito+S3) | Escala enterprise | Custo e complexidade de infra incompatíveis com solo/R$200 (viola NFR1/NFR6) | Rejeitada |
| Firebase | Rápido de iniciar | NoSQL dificulta o modelo relacional (matrículas/progresso/vínculos); RLS relacional inexistente | Rejeitada |

**Platform:** Vercel (hosting/edge/CI-CD) + Supabase (Postgres, Auth, Storage)
**Key Services:** Supabase Postgres, Supabase Auth (email/senha), Supabase Storage, Vercel Hobby (build + deploy + serverless functions)
**Deployment Host and Regions:** Vercel (edge global; região de função `gru1`/São Paulo quando disponível no Hobby, senão a mais próxima); Supabase projeto em região South America (São Paulo) para latência e aderência LGPD `[AUTO-DECISION]` (região SA → menor latência para público BR e dado pessoal de brasileiros mais próximo da jurisdição; razão: NFR2/NFR4).

### 2.3 Estrutura do Repositório

**Structure:** Monorepo (handoff `repo`; Technical Assumptions → Repository Structure: Monorepo).
**Monorepo Tool:** **npm workspaces** `[AUTO-DECISION]` → razão: é o tooling de monorepo mais leve e sem dependências extras, suficiente para 1 app + poucos `packages/` internos; Turborepo/Nx agregam cache/orquestração que um dev solo com um único app não precisa ainda (NFR6 — minimizar complexidade). Migração para Turborepo é trivial depois se Fase 2 trouxer múltiplos apps.
**Package Organization:** um app Next.js em `apps/web` e pacotes internos por função em `packages/` (LMS, templates, analytics, shared/auth). Detalhe em §6.

### 2.4 Diagrama de Arquitetura de Alto Nível

```mermaid
graph TD
    subgraph Cliente
        U1[Visitante / Aluno - browser mobile-first]
        U2[Interno - autoria]
        U3[Gestor - dashboard]
    end

    subgraph Vercel["Vercel (Next.js App Router - monolito serverless)"]
        RSC[React Server Components + Páginas]
        CC[Client Components / UI]
        MW[Middleware de sessão e proteção de rota]
        RH[Route Handlers + Server Actions / API]
    end

    subgraph Supabase["Supabase (backend gerenciado)"]
        AUTH[Supabase Auth - email/senha]
        DB[(Postgres + RLS por papel)]
        ST[Storage - templates: bucket público freemium + privado restrito]
    end

    U1 --> MW
    U2 --> MW
    U3 --> MW
    MW --> RSC
    RSC --> CC
    CC -->|ações| RH
    MW -->|valida sessão| AUTH
    RH -->|consultas com sessão do usuário| DB
    RSC -->|leitura server-side| DB
    RH -->|signed URLs / upload| ST
    AUTH -->|trigger cria perfil papel=aluno| DB
    DB -.RLS bloqueia acesso indevido.-> RH
```

### 2.5 Padrões Arquiteturais

- **Jamstack Serverless:** Next.js App Router (SSR/RSC + funções serverless) sobre backend gerenciado — _Rationale:_ velocidade de dev solo e custo mínimo (NFR1/NFR6).
- **Security-at-the-Data-Layer (RLS-first):** a autorização vive em policies Postgres, não só na aplicação — _Rationale:_ NFR5 exige controle de acesso no servidor; LGPD (NFR2) torna inaceitável depender só da UI. Mesmo que a UI tenha um bug, o banco nega.
- **Server-Side Data Access por padrão:** leituras sensíveis e mutações ocorrem em RSC/Route Handlers/Server Actions usando a sessão do usuário, nunca expondo a `service_role` ao browser — _Rationale:_ NFR7 (segredos no servidor) + RLS efetiva.
- **Repository / Service Layer por módulo:** cada `package` expõe funções de domínio (ex.: `enrollInCourse`, `markStepComplete`) que encapsulam o acesso ao Supabase — _Rationale:_ testabilidade dos caminhos críticos (NFR8) e fronteiras limpas para Fase 2.
- **Component-Based UI + mobile-first:** componentes React tipados, layout responsivo — _Rationale:_ NFR3 + WCAG AA (UI Design Goals).
- **Feature-by-package (modular monolith):** o monolito é internamente fatiado por função (LMS/templates/analytics) — _Rationale:_ permite extrair Portfólio/Jobs/Comunidade na Fase 2 sem refatorar o núcleo (Goal de base modular).

---

## 3. Tech Stack

> **Esta tabela é a fonte única de verdade.** Todo desenvolvimento usa exatamente estas escolhas. Versões "latest stable" são as vigentes em 2026-06; @dev fixa as versões exatas no `package.json` na Story 1.1.

| Categoria | Tecnologia | Versão | Propósito | Rationale (traço) |
|-----------|-----------|--------|-----------|-------------------|
| Linguagem (FE+BE) | TypeScript | 5.x | Tipagem fim a fim | Tipos compartilhados FE/BE; reduz erros — preset ativo |
| Framework Fullstack | Next.js (App Router) | 15.x | Frontend + API + SSR | Technical Assumptions / handoff `service` |
| UI runtime | React | 19.x | Componentes | Base do Next.js |
| Componentes UI | shadcn/ui + Radix | latest | Componentes acessíveis | WCAG AA (UI Goals); preset sugere shadcn |
| CSS | Tailwind CSS | 4.x | Estilo utilitário, mobile-first | NFR3; preset ativo |
| Estado cliente | Zustand | 5.x | Estado global leve (sessão UI, player) | Preset ativo; leve p/ solo |
| Data fetching/cache | TanStack Query | 5.x | Cache e mutações client-side | Estado de servidor no cliente (player/progresso) |
| Backend gerenciado | Supabase | cloud | Postgres+Auth+Storage | Handoff `backend` |
| Banco | PostgreSQL (Supabase) | 15+ | Dados relacionais + RLS | Modelo relacional do handoff |
| Estilo de API | Next Route Handlers + Server Actions | — | Mutações e endpoints | Monolito serverless; sem API externa separada |
| Cliente Supabase | @supabase/ssr + @supabase/supabase-js | latest | Sessão SSR + queries | Padrão oficial SSR cookies |
| Auth | Supabase Auth (email/senha) | cloud | Registro/login/sessão | FR1; handoff `auth` |
| Storage de arquivos | Supabase Storage | cloud | Templates (free/restrito) | FR8/FR10/FR11; handoff `storage` |
| Cache | (nenhum dedicado no MVP) | — | — | `[AUTO-DECISION]` Redis/Upstash fora do MVP — cache do Next/CDN + TanStack Query bastam; razão: NFR1 custo |
| Validação | Zod | 3.x | Validação de input servidor+cliente | NFR (input validation); tipos compartilhados |
| Testes unitários | Vitest | 1.x/2.x | Unit FE+BE | Rápido, nativo a Vite/TS; NFR8 |
| Testes de componente | React Testing Library | latest | Componentes React | NFR8 (UI crítica) |
| Testes de integração | Vitest + Supabase local (Docker) | — | Auth/matrícula/progresso/RLS | NFR8 — caminhos críticos contra Postgres real |
| E2E (mínimo) | Playwright (smoke apenas) | latest | 1-2 fluxos felizes pós-deploy | `[AUTO-DECISION]` E2E só smoke; razão: pirâmide e2e completa inviável p/ solo (Technical Assumptions) |
| Build/Deploy | Vercel | cloud | CI/CD via Git | Story 1.1 AC3 |
| Lint/Format | ESLint + Prettier | latest | Qualidade | Story 1.1 AC5 |
| CI checks | GitHub Actions ou Vercel CI | — | lint+typecheck+test | Story 1.1 AC5; @devops define |
| Monitoramento | Vercel Analytics + Supabase logs | cloud | Web Vitals + erros DB | NFR4; custo zero (NFR1) |
| Error tracking | Sentry (free tier) opcional | — | `[AUTO-DECISION]` opcional MVP | razão: free tier cabe; não bloqueante |

**Itens deliberadamente FORA do MVP (Artigo IV — não inventar):** gateway de pagamento (Fase 2), Redis/cache dedicado, GraphQL/tRPC, microsserviços, IaC (Terraform), app nativo.

---

## 4. Modelagem de Dados (Conceitual / Lógica)

> Modelo **lógico**. O **DDL final, tipos exatos, índices e constraints físicas** são responsabilidade de **@data-engineer**. Aqui defino entidades, atributos-chave, relacionamentos e as regras de negócio que viram constraints.

### 4.1 Diagrama Entidade-Relacionamento

```mermaid
erDiagram
    profiles ||--o{ enrollments : "se matricula"
    profiles ||--o{ step_progress : "progride"
    profiles ||--o{ template_downloads : "baixa"
    courses ||--o{ course_steps : "contém"
    courses ||--o{ enrollments : "recebe"
    course_steps ||--o{ step_progress : "é concluída em"
    course_steps ||--o{ step_templates : "vincula"
    templates ||--o{ step_templates : "é vinculado em"
    templates ||--o{ template_downloads : "é baixado em"
    enrollments ||--o{ step_progress : "agrupa progresso"

    profiles {
        uuid id PK "= auth.users.id"
        text role "aluno|interno|gestor"
        text full_name
        text professional_context
        text company
        bool onboarding_completed
        timestamptz consent_at
        timestamptz created_at
    }
    courses {
        uuid id PK
        text title
        text description
        text deliverable_goal
        text status "draft|published"
        uuid created_by FK
        timestamptz published_at
    }
    course_steps {
        uuid id PK
        uuid course_id FK
        int position "ordem sequencial"
        text title
        text content
        text step_deliverable_goal
    }
    enrollments {
        uuid id PK
        uuid student_id FK
        uuid course_id FK
        timestamptz enrolled_at
    }
    step_progress {
        uuid id PK
        uuid student_id FK
        uuid step_id FK
        uuid enrollment_id FK
        bool completed
        timestamptz completed_at
    }
    templates {
        uuid id PK
        text name
        text description
        text category
        text access_flag "gratuito|restrito"
        text storage_path
        bigint file_size
        text file_type
        uuid created_by FK
    }
    step_templates {
        uuid id PK
        uuid step_id FK
        uuid template_id FK
    }
    template_downloads {
        uuid id PK
        uuid template_id FK
        uuid user_id FK "nullable p/ download freemium anônimo"
        timestamptz downloaded_at
    }
```

### 4.2 Entidades e regras

| Entidade | Propósito | Atributos-chave | Regras de negócio → constraint | Traço |
|----------|-----------|-----------------|-------------------------------|-------|
| **profiles** | Identidade + papel do usuário, 1:1 com `auth.users` | `id`(=auth uid), `role`, dados de onboarding, `consent_at` | `role` default `aluno`; `role` NÃO auto-atribuível; `onboarding_completed` controla redirect | FR1/FR2/FR3, Story 1.3 AC1/3, Story 1.4 |
| **courses** | Curso-projeto guiado | `title`, `description`, `deliverable_goal`, `status` | `status ∈ {draft,published}`; só `published` aparece no catálogo | FR4, Story 2.1 |
| **course_steps** | Etapa sequencial do projeto | `course_id`, `position`, `content`, `step_deliverable_goal` | `(course_id, position)` único; ordem define navegação | FR5, Story 2.1/2.3 |
| **enrollments** | Matrícula aluno↔curso | `student_id`, `course_id` | **UNIQUE(student_id, course_id)** — matrícula única por par | FR6, Story 2.2 AC3 |
| **step_progress** | Progresso por aluno por etapa | `student_id`, `step_id`, `completed` | UNIQUE(student_id, step_id); % do curso = concluídas/total etapas | FR7, Story 2.4 |
| **templates** | Template acionável (arquivo+meta) | `category`, `access_flag`, `storage_path` | `access_flag ∈ {gratuito,restrito}`; limites de tipo/tamanho | FR8/FR9/FR10/FR11, Story 3.1 |
| **step_templates** | Vínculo template↔etapa (N:N) | `step_id`, `template_id` | UNIQUE(step_id, template_id) | FR8, Story 3.3 |
| **template_downloads** | Evento de download p/ métricas | `template_id`, `user_id?`, `downloaded_at` | `user_id` nullable (download freemium anônimo); append-only | FR10/FR12, Story 3.2 AC4, Epic 4 |

### 4.3 Tipos compartilhados (TypeScript) — esboço para `packages/shared`

```typescript
export type Role = 'aluno' | 'interno' | 'gestor';
export type CourseStatus = 'draft' | 'published';
export type TemplateAccess = 'gratuito' | 'restrito';

export interface Profile {
  id: string;            // = auth.users.id
  role: Role;
  fullName: string | null;
  professionalContext: string | null;
  company: string | null;
  onboardingCompleted: boolean;
  consentAt: string | null;
}
// Course, CourseStep, Enrollment, StepProgress, Template, StepTemplate, TemplateDownload
// seguem o ERD da §4.1. Tipos definitivos derivados do schema Supabase via `supabase gen types`.
```

`[DECISÃO-TÉCNICA]` Gerar tipos a partir do schema com `supabase gen types typescript` e reexportar de `packages/shared` → garante que FE/BE compartilham a verdade do banco (evita drift).

### 4.4 Métricas do Dashboard (Epic 4) — derivadas, não novas tabelas

`[AUTO-DECISION]` Não criar tabelas de métricas no MVP. As três métricas (alunos ativos, conclusões, downloads) são **consultas agregadas** sobre `enrollments`/`step_progress`/`template_downloads`, expostas via **uma VIEW ou RPC** (a definir por @data-engineer). Razão: FR12 pede números básicos; pré-agregar é over-engineering para o volume do MVP e adiciona custo de manutenção (NFR6). "Alunos ativos" = alunos com progresso nos últimos 30 dias (recorte temporal de Story 4.1 AC4). **Ponto para @data-engineer:** decidir VIEW vs. RPC `security definer` respeitando que só gestor lê (§5).

---

## 5. Estratégia de RLS por Papel (Conceitual)

> Princípios e matriz de acesso. **A escrita do SQL das policies é de @data-engineer.** O que segue é a especificação que ele implementa.

### 5.1 Princípios

1. **RLS ON em todas as tabelas de dados.** Nenhuma tabela exposta sem policy (NFR5).
2. **Papel lido do `profiles`, não do JWT editável pelo usuário.** Uma função `current_role()` (SQL, `security definer`) lê `profiles.role` do usuário autenticado. `[AUTO-DECISION]` razão: evita que o usuário forje papel via metadata do token (Story 1.3 AC3 — não auto-atribuível).
3. **Aluno só enxerga o que é seu ou público.** Matrículas, progresso e downloads são filtrados por `auth.uid()`.
4. **`service_role` nunca no browser** (NFR7). Operações administrativas que precisam furar RLS rodam server-side com chave de serviço, jamais expostas ao cliente.
5. **Storage espelha o banco:** dois buckets — `templates-public` (freemium) e `templates-restricted` (download via signed URL só após checagem de matrícula/login).

### 5.2 Matriz de acesso (papel × tabela)

| Tabela | aluno | interno | gestor |
|--------|-------|---------|--------|
| `profiles` | R/W **próprio** | R/W próprio; R de alunos (se necessário p/ operação) | R agregado |
| `courses` | R **somente published** | R/W (CRUD, draft+published) | R |
| `course_steps` | R de cursos published em que pode estar | R/W | R |
| `enrollments` | R/W **próprias** (insert p/ self) | R (operacional) | R agregado |
| `step_progress` | R/W **próprio** | R | R agregado |
| `templates` | R `gratuito` sempre; `restrito` só logado/matriculado | R/W (CRUD) | R |
| `step_templates` | R (conforme acesso ao curso) | R/W | R |
| `template_downloads` | Insert próprio (e anônimo p/ freemium) | R | R agregado |

Legenda: R=leitura, W=escrita. "agregado" = leitura para fins de dashboard (via VIEW/RPC §4.4), não navegação livre de PII de alunos (LGPD/NFR2).

### 5.3 Freemium vs. Restrito no Storage

- Bucket **`templates-public`**: arquivos de `templates.access_flag='gratuito'`. Leitura pública → download sem login (FR10, Story 3.2 AC2). Visitante anônimo gera `template_downloads` com `user_id=null`.
- Bucket **`templates-restricted`**: arquivos `restrito`. Acesso só via **signed URL** emitida por Route Handler server-side **após** verificar sessão + (quando aplicável) matrícula (Story 3.2 AC3/AC5, Story 3.3 AC5). Storage policies negam acesso direto ao objeto.

**Ponto para @data-engineer:** escrever as policies de cada tabela e as **Storage policies** dos dois buckets; definir a função `current_role()`; decidir se "gestor lê agregado" é via VIEW/RPC `security definer` (preferível) em vez de policy de SELECT ampla sobre PII.

### 5.4 Teste obrigatório de RLS (NFR8)

Story 1.3 AC5 e NFR8 exigem teste de integração provando que **um aluno não lê/escreve dados de outro papel**. Isso roda contra Supabase local (§8). É o teste de segurança mais crítico do MVP.

---

## 6. Estrutura de Monorepo

```plaintext
RHub/                                  # repo existente (NÃO reinicializar)
├── apps/
│   └── web/                           # app Next.js (App Router) — único app no MVP
│       ├── src/
│       │   ├── app/                   # rotas (App Router)
│       │   │   ├── (marketing)/       # landing "prova, não cursos", templates freemium
│       │   │   ├── (auth)/            # login, registro, consentimento LGPD
│       │   │   ├── onboarding/        # fluxo mínimo de primeiro acesso
│       │   │   ├── (aluno)/           # catálogo, player, meu progresso
│       │   │   ├── (interno)/         # autoria de cursos, upload de templates
│       │   │   ├── (gestor)/          # dashboard de analytics
│       │   │   ├── api/               # Route Handlers (signed URLs, etc.)
│       │   │   └── health/            # rota canário (Story 1.1 AC4)
│       │   ├── components/            # UI (shadcn/ui)
│       │   ├── lib/supabase/          # clients server/browser (@supabase/ssr)
│       │   └── middleware.ts          # sessão + proteção de rotas
│       ├── tests/                     # unit + integração + smoke e2e
│       └── package.json
├── packages/                          # módulos internos por função
│   ├── shared/                        # tipos (Profile, Course...), Zod schemas, constantes, utils
│   ├── auth/                          # helpers de sessão, guards de papel, current_role
│   ├── lms/                           # domínio: cursos, etapas, matrícula, progresso (service layer)
│   ├── templates/                     # domínio: upload, biblioteca, freemium, vínculos
│   ├── analytics/                     # consultas agregadas do dashboard (Epic 4)
│   └── config/                        # eslint/tsconfig/tailwind compartilhados
├── supabase/                          # migrations + policies RLS (de @data-engineer)
│   ├── migrations/
│   └── seed.sql
├── docs/                              # prd, architecture, stories...
├── .env.example
└── package.json                       # root (npm workspaces)
```

**Justificativa para dev solo (NFR6) e modularidade de Fase 2:**
- **Um app, vários packages:** mantém o deploy único (monolito serverless) mas cria fronteiras de domínio. Quando Portfólio/Jobs/Comunidade chegarem (Fase 2), cada um vira um novo `package` consumindo `shared`/`auth` sem mexer no núcleo (Goal de base modular).
- **`service layer` por package:** o app importa funções como `lms.enrollInCourse()` — testáveis isoladamente (NFR8) e desacopladas do React.
- `[AUTO-DECISION]` `supabase/` no root, fora de `packages/` → razão: é infra de banco compartilhada por todos os módulos; é onde @data-engineer trabalha (migrations/policies) e onde o CLI `supabase` espera encontrá-las.

---

## 7. Autenticação e Sessão

### 7.1 Fluxo (Supabase Auth, email/senha)

```mermaid
sequenceDiagram
    participant V as Visitante
    participant N as Next.js (Server Action)
    participant A as Supabase Auth
    participant D as Postgres (trigger + profiles)

    V->>N: registro (email, senha, consentimento LGPD)
    N->>A: signUp(email, senha)
    A-->>D: cria auth.users + trigger cria profiles(role='aluno')
    N->>D: grava consent_at (FR/LGPD)
    A-->>N: sessão (cookies httpOnly via @supabase/ssr)
    N-->>V: redirect → /onboarding (primeiro acesso)
    V->>N: login posterior
    N->>A: signInWithPassword
    A-->>N: sessão
    N->>D: lê profiles.onboarding_completed
    N-->>V: redirect por papel (aluno/interno/gestor)
```

### 7.2 Atribuição e promoção de papel

- **Default `aluno`** atribuído por **trigger no banco** ao criar o perfil — não pela aplicação cliente (Story 1.3 AC3). `[AUTO-DECISION]` via trigger `on auth.users insert` → razão: garante que todo usuário tem perfil+papel mesmo se a app falhar entre signup e criação de perfil (robustez para solo).
- **Promoção a `interno`/`gestor`:** **não auto-atribuível** (Story 1.3 AC3). No MVP, feita por operação administrativa server-side (Supabase Studio ou Server Action protegida que exige `service_role`). **Ponto para @data-engineer:** garantir via RLS que `profiles.role` **não é atualizável pelo próprio usuário** (policy de UPDATE não inclui a coluna `role`, ou trigger que rejeita mudança de `role` por não-admin).

### 7.3 Middleware de proteção de rotas

- `apps/web/src/middleware.ts` usa `@supabase/ssr` para revalidar a sessão a cada request e redirecionar não autenticados para `/login` (Story 1.2 AC5).
- **Guard de papel** em layouts dos route groups `(interno)`/`(gestor)`: checa `profiles.role` server-side e nega navegação (Story 1.3 AC4 — negação na UI). **A defesa real é a RLS** (§5); o guard de UI é UX, não segurança.
- **Onboarding gate:** se `onboarding_completed=false`, middleware força `/onboarding` (Story 1.4 AC1/AC2).
- **LGPD:** rota/ação de **exclusão de conta** disponível desde o início (Story 1.4 AC4, NFR2) — deleta `auth.users` em cascata para os dados do usuário. **Ponto para @data-engineer:** definir `ON DELETE CASCADE` nas FKs que apontam para o usuário.

---

## 8. Estratégia de Testes

> Escopo definido pelas Technical Assumptions e NFR8: **unit + integração nos caminhos críticos**. Pirâmide e2e completa é explicitamente fora de escopo (inviável solo/3 meses). Apenas **smoke e2e** dos fluxos felizes.

### 8.1 O que testar (prioridade por risco)

| Caminho crítico | Tipo | Por quê | Traço |
|-----------------|------|---------|-------|
| **RLS por papel** | Integração (Supabase local) | Segurança/LGPD; risco mais alto | NFR5/NFR8, Story 1.3 AC5 |
| **Auth** (registro, login, consentimento, redirect) | Integração + unit | Porta de entrada | NFR8, Story 1.2 |
| **Matrícula** (única por par, pertence ao aluno) | Integração | Constraint de unicidade (Story 2.2 AC3) | NFR8, FR6 |
| **Progresso** (marcar etapa, recalcular %, persistir entre sessões) | Integração | Coração do valor | NFR8, Story 2.4 AC5 |
| **Acesso a template restrito/freemium** | Integração | Furar Storage = vazamento/PII | Story 3.2 AC5 |
| Lógica pura (cálculo de %, validação Zod) | Unit | Rápido, barato | NFR8 |
| Componentes do player e dashboard | Componente (RTL) | UX crítica | Story 2.3/4.1 |
| 1-2 fluxos felizes (registro→matrícula→concluir etapa) | Smoke e2e (Playwright) | Sinal de regressão pós-deploy | Technical Assumptions |

### 8.2 Ferramentas e organização

- **Vitest** (unit + integração) — rápido, TS-nativo.
- **Supabase local via Docker** (`supabase start`) para testes de integração contra Postgres real **com as policies RLS aplicadas** — única forma fiel de testar RLS. `[AUTO-DECISION]` **não mockar o banco** nos testes de RLS/matrícula/progresso → razão: mock de RLS não prova RLS; o valor do teste está em rodar contra Postgres real.
- **React Testing Library** para componentes.
- **Playwright** só smoke, rodado pós-deploy (não bloqueia cada PR para não pesar no fluxo solo).
- Testes de integração rodam no CI (Story 1.1 AC5) usando o Supabase local em container.

---

## 9. Padrões e Convenções

### 9.1 Regras críticas (para @dev)

- **Imports absolutos (Constituição Artigo VI):** sempre `@/...` ou `@rhub/<package>`, nunca `../../..`. Configurado em `tsconfig` paths + workspaces.
- **Tipos compartilhados:** definir em `packages/shared` (gerados do schema Supabase) e importar de lá — nunca redeclarar tipos de entidade no app.
- **Acesso a dados só pela service layer:** o app chama `lms.*`/`templates.*`/`analytics.*`; nunca `supabase.from(...)` espalhado em componentes.
- **Nunca expor `service_role` ao cliente:** chaves de serviço só em código server-side; `.env` nunca versionado (NFR7, Story 1.1 AC2).
- **Validação na borda:** todo input de Server Action/Route Handler validado com Zod antes de tocar o banco.
- **RLS é a verdade de autorização:** guards de UI são complementares; nunca a única defesa.
- **Variáveis de ambiente via config tipado:** acessar por um módulo `config` validado (Zod), nunca `process.env.X` solto.

### 9.2 Tratamento de erros

```typescript
// Formato unificado de erro de API
interface ApiError {
  error: { code: string; message: string; details?: Record<string, unknown>; timestamp: string; };
}
```
- Erros de auth → mensagens claras e específicas (Story 1.2 AC4): email já usado, senha fraca, credenciais inválidas.
- Server Actions retornam resultado tipado `{ ok: true, data } | { ok: false, error }` em vez de lançar para o cliente.
- Log server-side (Supabase/Vercel logs) sem PII.

### 9.3 Convenções de nomenclatura

| Elemento | Frontend | Backend/DB | Exemplo |
|----------|----------|-----------|---------|
| Componentes | PascalCase | — | `StepPlayer.tsx` |
| Hooks | camelCase `use*` | — | `useEnrollment.ts` |
| Funções de service | — | camelCase verbo | `enrollInCourse()` |
| Tabelas/colunas | — | snake_case | `step_progress`, `access_flag` |
| Rotas de API | — | kebab-case | `/api/template-download` |

---

## 10. Mapeamento Epic → Componentes Arquiteturais

| Epic | Exercita | Componentes/arquitetura | Coerência do sequenciamento |
|------|----------|-------------------------|------------------------------|
| **Epic 1 — Fundação/Auth/Onboarding** | Stack ponta a ponta, Auth, papéis, RLS base, perfis | `apps/web` base, `packages/auth`, middleware, trigger de perfil, RLS de `profiles`, deploy Vercel, rota `/health`, CI | **Pré-requisito de tudo.** Sem profiles+RLS, nenhum outro epic é seguro. Ordem correta. |
| **Epic 2 — LMS Core** | CRUD de cursos/etapas, matrícula, player, progresso | `packages/lms`, tabelas `courses/course_steps/enrollments/step_progress` + RLS, route groups `(interno)`/`(aluno)` | Depende só do Epic 1 (papéis+RLS). Nenhuma dependência para frente. Correto. |
| **Epic 3 — Templates** | Storage, upload, biblioteca, freemium, vínculo a etapas | `packages/templates`, `templates/step_templates/template_downloads`, 2 buckets + Storage policies | Vínculo a etapas (3.3) depende de etapas existirem (Epic 2). Freemium (3.2) é autônomo. Ordem após Epic 2 está correta. |
| **Epic 4 — Dashboard Gestor** | Agregações de uso | `packages/analytics`, VIEW/RPC sobre dados de Epics 2 e 3, route group `(gestor)` | Depende de existirem dados de matrícula/progresso (Epic 2) e downloads (Epic 3). **Último epic = correto**, pois é puramente leitura agregada do que os anteriores produziram. |

**Conclusão de coerência técnica:** o sequenciamento do PRD é **tecnicamente sólido** — cada epic só depende de capacidades já entregues pelos anteriores; não há dependência para frente. Confirmo o GO do @po do ponto de vista de arquitetura.

---

## 11. Riscos Técnicos e Mitigações (solo + 3 meses + R$200/mês)

| # | Risco | Prob. | Impacto | Mitigação |
|---|-------|-------|---------|-----------|
| R1 | **RLS mal escrita vaza dados** (PII/LGPD) | Média | Crítico | RLS-first; teste de integração obrigatório (§5.4/8.1); @data-engineer revisa policies; default-deny |
| R2 | **Estouro de free tier** (Supabase/Vercel) → custo > R$200 | Baixa | Alto | Sem serviços pagos no MVP; Storage com limite de tamanho de arquivo (Story 3.1 AC5); monitorar uso; arquivos grandes de template = maior vetor → impor cota |
| R3 | **Escopo solo em 3 meses** estoura | Média | Alto | Fatiamento por epic já incremental; e2e reduzido a smoke; sem pagamento; service layer evita retrabalho |
| R4 | **Promoção de papel auto-atribuível** (furo de privilégio) | Média | Crítico | `role` imutável pelo usuário via RLS/trigger (§7.2); teste cobre |
| R5 | **Lock-in Supabase** | Certa | Médio | Aceito conscientemente (trade-off por velocidade/custo); service layer isola acesso → troca de provider afeta só `packages/*` data layer |
| R6 | **Cold start serverless** prejudica LCP (NFR4) | Baixa | Médio | RSC + cache do Next/CDN; páginas de curso mayormente estáticas; medir Web Vitals (Vercel Analytics) |
| R7 | **Drift de tipos FE/BE** | Média | Médio | `supabase gen types` + tipos só em `packages/shared` |
| R8 | **Exclusão de conta LGPD incompleta** deixa dados órfãos | Média | Alto | `ON DELETE CASCADE` nas FKs do usuário (§7.3); validar na Story 1.4 |

---

## 12. Handoffs Explícitos

### 12.1 → @data-engineer (Dara) — DDL, índices, RLS, Storage

1. **DDL final** das 8 entidades (§4) com tipos exatos, PKs/FKs, defaults e timestamps.
2. **Constraints:** `UNIQUE(student_id, course_id)` em `enrollments`; `UNIQUE(student_id, step_id)` em `step_progress`; `UNIQUE(course_id, position)` em `course_steps`; `UNIQUE(step_id, template_id)` em `step_templates`; CHECKs de enum (`role`, `status`, `access_flag`); `ON DELETE CASCADE` para exclusão LGPD.
3. **Índices** dos caminhos quentes (catálogo published, progresso por aluno, downloads por template/data para o dashboard).
4. **Policies RLS** de cada tabela conforme a **matriz §5.2**, com função `current_role()` (`security definer`) lendo `profiles.role`.
5. **`profiles.role` imutável pelo usuário** (policy/trigger) — §7.2.
6. **Storage policies** dos buckets `templates-public` e `templates-restricted` (§5.3), incluindo fluxo de signed URL.
7. **Trigger** `on auth.users insert` que cria `profiles` com `role='aluno'` (§7.2).
8. **Dashboard (Epic 4):** decidir VIEW vs. RPC `security definer` para as 3 métricas agregadas (alunos ativos 30d, conclusões, downloads) sem expor PII a gestor (§4.4/5.2).
9. **Migrations** em `supabase/migrations/` + `seed.sql`.

### 12.2 → @ux-design-expert (Uma) — Design

1. Wireframes das Core Screens (PRD §UI), priorizando **player de projeto guiado** e **biblioteca de templates** (telas do diferencial).
2. Mobile-first, **WCAG AA**, messaging "prova, não cursos".
3. Design system / tokens sobre **shadcn/ui + Tailwind** (tech stack §3) — alinhar componentes ao que @dev implementará.
4. Estados visuais de **progresso** (etapa concluída, % do curso, etapa de entregável destacada) e de **freemium vs. restrito** (preview + CTA de registro).
5. ⚠️ Guia de marca/tokens de cor pendente do fundador (PRD marca como `⚠️`) — coordenar.

---

## 13. Checklist Results Report

> Pendente. Após confirmação, executar `architect-checklist` (`.aiox-core/product/checklists/architect-checklist.md`) e popular esta seção. Validação preliminar (auto): todos os 13 FR e 8 NFR têm cobertura arquitetural rastreada acima; sem requisitos órfãos detectados.

---

## 14. Pontos que precisam de esclarecimento (@po / @pm)

1. **Volume esperado de alunos/templates no MVP** — confirma que free tiers (NFR1) bastam. Não bloqueante; assumi volume piloto baixo.
2. **"Alunos ativos" (Story 4.1):** assumi *com progresso nos últimos 30 dias*. Confirmar definição de negócio.
3. **Promoção de papel no MVP:** assumi operação manual via Supabase Studio (sem UI de admin). Confirmar se há necessidade de tela de admin já no MVP (impacta escopo).
4. **Tipos/limites de arquivo de template** (Story 3.1 AC5): definir lista de tipos permitidos e tamanho máximo (impacta R2/custo de Storage).
5. **Guia de marca** (⚠️ no PRD): bloqueia finalização visual de @ux — depende do fundador.
</content>
</invoke>
