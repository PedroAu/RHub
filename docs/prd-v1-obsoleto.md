# RH Cursos Hub Product Requirements Document (PRD)

> ⚠️ **OBSOLETO — NÃO USAR.** Este PRD v1.0 descreve a visão antiga (SaaS de cursos B2C/EdTech). O produto RHub foi **completamente redefinido** na sessão de brainstorming de 2026-06-24 para uma **plataforma interna de gestão estratégica** (uso interno da RH Cursos, não produto vendido). O PRD vigente é `docs/prd.md` (v2.0). Este arquivo é mantido apenas como registro histórico.

> **Status:** Draft v1.0 — ARQUIVADO/OBSOLETO em 2026-06-24
> **Autor:** @pm (Morgan)
> **Data:** 2026-06-23
> **Fonte:** `docs/brief.md`, `docs/market-research.md`, `docs/brainstorming-session.md`, handoff @analyst
> **Substituído por:** `docs/prd.md` (PRD v2.0 — RHub plataforma interna de gestão estratégica)

---

## Goals and Background Context

### Goals

- Lançar um **MVP funcional em 3 meses**, construível por **um desenvolvedor solo**, que substitua a dependência exclusiva do site institucional atual.
- Entregar o diferencial central **"aprendizado que vira prova"**: cursos estruturados como **projetos guiados** que produzem **entregáveis reais** via **templates acionáveis**.
- Posicionar o Hub não como "mais um LMS", mas como ferramenta de **transformação de identidade** (RH operacional → estratégico).
- Validar a tese de valor com alunos reais consumindo projetos guiados e gerando entregáveis aplicáveis no trabalho imediatamente.
- Dar à liderança visibilidade básica de dados (alunos ativos, conclusões) dentro do Hub.
- Manter custo de operação dentro de tiers gratuitos/baixos (teto ~R$200/mês).
- Estabelecer base técnica modular que permita evoluir para Portfólio, Jobs e Comunidade (Fases 2+) sem retrabalho estrutural.

### Background Context

A RH Cursos opera hoje apenas com um site institucional, sem ambiente que conecte aprendizado, carreira e dados. O Market Research dimensionou um mercado grande (EdTech BR ~USD 6,0B; SAM ~R$240–380M) porém com gigantes capitalizados (Sólides, Gupy) e barreira tecnológica baixa — logo, a defesa não pode ser tecnologia, e sim **autoridade + diferenciação de produto**.

A sessão de brainstorming revelou o insight central: a dor do profissional de RH **não é falta de conhecimento, é crise de identidade** ("faço trabalho operacional e ninguém me vê como estratégico"). Concorrentes vendem cursos (resolvem o funcional); ninguém vende transformação de identidade — território aberto. O conceito de produto que ataca isso é **"aprendizado que vira prova"**: cada curso é um projeto guiado que produz um entregável real, usável no trabalho na segunda-feira e acumulável como evidência de valor estratégico. Este PRD fatia as 6 funções do brief em fases para caber em 3 meses, concentrando o MVP no núcleo defensável (LMS de projetos guiados + biblioteca de templates) e adiando Portfólio, Jobs e Comunidade.

### Change Log

| Date       | Version | Description                          | Author        |
|------------|---------|--------------------------------------|---------------|
| 2026-06-23 | 1.0     | Draft inicial do PRD a partir do brief e discovery | @pm (Morgan) |

---

## Requirements

### Functional

- **FR1:** Visitantes podem se registrar e autenticar (e-mail/senha via Supabase Auth), recebendo um papel atribuído.
- **FR2:** O sistema suporta três papéis com acessos distintos: **aluno** (externo), **interno** (equipe de conteúdo/operação) e **gestor** (liderança).
- **FR3:** Novos usuários completam um **fluxo de onboarding mínimo** no primeiro acesso, capturando dados básicos de perfil (nome, contexto profissional/empresa).
- **FR4:** Usuários internos podem criar e publicar cursos estruturados como **projetos guiados** (título, descrição, objetivo do entregável, etapas ordenadas).
- **FR5:** Cada curso-projeto é composto por **etapas sequenciais**, cada uma com conteúdo instrucional e um objetivo de entregável associado.
- **FR6:** Alunos podem se matricular em cursos-projeto publicados e consumir as etapas em sequência.
- **FR7:** O sistema rastreia e persiste o **progresso por aluno** (etapas concluídas, % de conclusão do curso).
- **FR8:** Cada etapa pode vincular um ou mais **templates acionáveis** que o aluno acessa/baixa para produzir o entregável real.
- **FR9:** O sistema oferece uma **biblioteca de templates** navegável independentemente dos cursos, organizada por categorias.
- **FR10:** Pelo menos 1–2 templates ficam **disponíveis gratuitamente (freemium)** sem matrícula, como isca de topo de funil; os demais exigem login/matrícula.
- **FR11:** Usuários internos podem **fazer upload e gerenciar templates** (arquivo + metadados) e associá-los a cursos/etapas.
- **FR12:** Gestores acessam um **dashboard de analytics básico**: alunos ativos, conclusões de cursos e downloads de templates.
- **FR13:** Alunos visualizam um **resumo do próprio progresso** (cursos matriculados, status de conclusão, templates acessados).
- **FR14 [Phase 2]:** Alunos podem compartilhar conclusões de cursos no LinkedIn com badge profissional pré-preenchido (nome do curso, objetivo, link de validação).
- **FR15 [Phase 2]:** Página pública de validação permite visualizar curso completado, data de conclusão e call-to-action para inscrição, sem exposição de dados sensíveis do aluno.

### Non Functional

- **NFR1:** O uso de infraestrutura deve permanecer em tiers gratuitos/baixos (Supabase free, Vercel hobby), com teto orçamentário ~R$200/mês.
- **NFR2:** Conformidade com **LGPD** para dados de alunos e colaboradores: consentimento, minimização de dados e caminho de exclusão de conta.
- **NFR3:** Interface **web responsiva, mobile-first**, suportando navegadores modernos.
- **NFR4:** Consumo de conteúdo rápido — páginas de curso com carregamento ágil (alvo LCP < 2,5s em banda larga).
- **NFR5:** Controle de acesso por papel **aplicado no servidor (Supabase RLS)** — alunos não acessam dados internos/gestor.
- **NFR6:** Solo-mantível — favorecer serviços gerenciados e padrões convencionais Next.js + Supabase, minimizando infraestrutura custom.
- **NFR7:** Segurança de autenticação/sessão conforme boas práticas Supabase; segredos em variáveis de ambiente, nunca versionados.
- **NFR8:** Cobertura de testes de **unidade + integração nos caminhos críticos** (auth, matrícula, progresso, RLS).

---

## User Interface Design Goals

> Pré-preenchido com suposições do contexto. Itens marcados ⚠️ precisam de confirmação.

### Overall UX Vision

Uma experiência **orientada a resultado**, não a consumo passivo. O aluno nunca "só assiste" — cada curso é um projeto com um entregável visível no fim. A UX comunica progresso e prova: "o que você já produziu". Tom de produto: profissional, confiante, focado em transformação de carreira ("prova, não cursos").

### Key Interaction Paradigms

- **Player de projeto guiado:** navegação etapa a etapa com estado de progresso sempre visível e a etapa de entregável destacada.
- **Templates como ação:** botão de acesso/download do template diretamente na etapa que o utiliza.
- **Dashboard pessoal:** o aluno vê seus cursos e o que produziu; o gestor vê números agregados.

### Core Screens and Views

- Landing/marketing ("prova, não cursos" — top de funil + templates gratuitos)
- Registro / Login
- Onboarding mínimo (primeiro acesso)
- Catálogo de cursos-projeto
- Player do projeto guiado (visão de etapa + entregável)
- Biblioteca de templates
- Dashboard do aluno (meu progresso / meus entregáveis)
- Dashboard de analytics do gestor
- Área interna de autoria (criar curso, etapas, upload de templates)

### Accessibility: WCAG AA

### Branding

Marca proprietária **RH Cursos** como ativo estratégico. Messaging central: **"tenha evidências de que você é estratégico"** (reposicionamento de "aprenda RH" para "prove valor"). ⚠️ Guia de marca/tokens de cor a fornecer pelo fundador.

### Target Device and Platforms: Web Responsive

Mobile-first, responsivo para todos os tamanhos; sem app nativo no MVP.

---

## Technical Assumptions

> Notas que viram restrições para @architect. Decisão arquitetural final é de @architect.

### Repository Structure: Monorepo

Estrutura `packages/` prevista no AIOX, facilitando evolução modular por função (LMS, templates, analytics) sem fragmentar repositórios — adequado a um dev solo.

### Service Architecture

**Monolito serverless:** Next.js (App Router) servindo frontend + API routes, com **Supabase** (Postgres + Auth + Storage) como backend gerenciado. Deploy na **Vercel**. Racional: minimiza infraestrutura custom e custo, maximiza velocidade de um desenvolvedor solo, e os módulos por função permitem evolução em fases.

### Testing Requirements

**Unit + Integration nos caminhos críticos** (auth, matrícula, rastreamento de progresso, políticas RLS). Pirâmide completa de testes (e2e abrangente) é inviável para solo em 3 meses; priorizar testes que protegem regras de acesso (LGPD/RLS) e o fluxo de valor.

### Additional Technical Assumptions and Requests

- **Storage de templates:** Supabase Storage para arquivos de template (controle de acesso por RLS para distinguir freemium vs. matriculado).
- **Auth:** Supabase Auth (e-mail/senha no MVP); papéis via claim/coluna de perfil + RLS.
- **Pagamento:** **fora do MVP** (Fase 2) — nenhuma integração de gateway agora.
- **Conteúdo parcial:** o conteúdo de cursos existe em rascunho; a área de autoria (FR4/FR5/FR11) deve permitir publicar cursos incrementalmente conforme o conteúdo é finalizado.
- **LGPD:** consentimento no registro e caminho de exclusão de conta desde o início (não retroativo).

---

## Epic List

1. **Epic 1 — Fundação, Autenticação & Onboarding:** Estabelece a infraestrutura do projeto (Next.js + Supabase + Vercel + CI/CD), autenticação com 3 papéis, perfis e onboarding mínimo — entregando um app implantado e funcional de ponta a ponta.
2. **Epic 2 — LMS Core: Projetos Guiados:** Permite criar/publicar cursos como projetos guiados em etapas e que alunos se matriculem, consumam etapas e tenham progresso rastreado — o coração do diferencial.
3. **Epic 3 — Biblioteca de Templates Acionáveis:** Entrega a biblioteca de templates (upload interno, categorias, vínculo a etapas) com hook freemium — o quick win de alto valor e topo de funil.
4. **Epic 4 — Dashboard de Analytics do Gestor:** Fornece à liderança visão básica de alunos ativos, conclusões e downloads de templates dentro do Hub.

> **Racional de fatiamento:** ordem estritamente sequencial e incremental. Epic 1 entrega um app implantável com valor inicial (login + onboarding). Epics 2 e 3 juntos compõem o diferencial defensável ("projeto guiado → entregável via template"). Epic 4 fecha o loop de dados para a liderança. **Portfólio Estratégico, Jobs/Carreiras e Comunidade ficam para Fase 2** (vantagem não-copiável de longo prazo, conforme brainstorming).

---

## Epic 1 — Fundação, Autenticação & Onboarding

**Objetivo expandido:** Estabelecer toda a base técnica (repositório, Next.js, Supabase, deploy contínuo na Vercel) e entregar, já implantado, o fluxo de entrada do usuário: registro, login, atribuição de papel e onboarding mínimo. Ao final deste epic, qualquer pessoa consegue criar conta, ser reconhecida como aluno/interno/gestor e ver uma área inicial — provando que a stack ponta-a-ponta funciona.

### Story 1.1 Setup do projeto e deploy inicial

As a desenvolvedor solo,
I want um projeto Next.js inicial conectado ao Supabase e implantado na Vercel via CI/CD,
so that eu tenha uma base implantável funcionando antes de construir qualquer feature.

#### Acceptance Criteria

1: Monorepo inicializado com app Next.js (App Router) e estrutura `packages/` conforme convenção AIOX.
2: Projeto Supabase provisionado; variáveis de ambiente (URL, anon key, service key) configuradas via `.env` (nunca versionadas).
3: Deploy contínuo na Vercel a partir do repositório GitHub, com build passando.
4: Uma rota canário (`/health` ou página simples) acessível na URL de produção confirma o pipeline ponta-a-ponta.
5: Lint e typecheck configurados e passando no CI.

### Story 1.2 Autenticação de usuários (registro e login)

As a visitante,
I want me registrar e fazer login com e-mail e senha,
so that eu possa acessar a plataforma com uma conta própria.

#### Acceptance Criteria

1: Visitante registra conta com e-mail e senha via Supabase Auth.
2: Usuário registrado faz login e logout; sessão persiste conforme boas práticas Supabase.
3: Consentimento LGPD é apresentado e registrado no momento do registro.
4: Erros (e-mail já usado, senha fraca, credenciais inválidas) exibem mensagens claras.
5: Rotas autenticadas redirecionam visitantes não logados para login.

### Story 1.3 Papéis de usuário e controle de acesso (RLS)

As a plataforma,
I want distinguir alunos, internos e gestores com acesso controlado no servidor,
so that cada papel veja apenas o que lhe compete e dados sensíveis fiquem protegidos (LGPD).

#### Acceptance Criteria

1: Cada usuário possui um papel (`aluno`, `interno`, `gestor`) persistido no perfil.
2: Políticas RLS no Supabase impedem que alunos acessem dados internos/gestor.
3: Papel padrão no auto-registro é `aluno`; promoção a `interno`/`gestor` é controlada (não auto-atribuível pelo usuário).
4: Acesso a áreas internas/gestor é negado a alunos tanto no servidor (RLS) quanto na navegação (UI).
5: Teste de integração cobre que um aluno não consegue ler/escrever dados de outro papel.

### Story 1.4 Onboarding mínimo e perfil

As a novo usuário,
I want completar um onboarding rápido no primeiro acesso,
so that meu perfil básico esteja pronto e a plataforma me reconheça.

#### Acceptance Criteria

1: No primeiro login, o usuário é direcionado a um fluxo de onboarding mínimo (nome, contexto profissional/empresa).
2: Dados do onboarding são salvos no perfil e o fluxo não se repete em logins seguintes.
3: Usuário pode visualizar e editar seus dados de perfil posteriormente.
4: Caminho de exclusão de conta/dados disponível (LGPD).
5: Após onboarding, o usuário chega a uma área inicial coerente com seu papel.

---

## Epic 2 — LMS Core: Projetos Guiados

**Objetivo expandido:** Entregar o núcleo de valor: usuários internos criam cursos estruturados como projetos guiados (etapas sequenciais com objetivo de entregável), e alunos se matriculam, consomem as etapas em ordem e têm o progresso rastreado. Ao final, a plataforma já cumpre a promessa de "aprendizado que vira prova" no nível de fluxo (o template em si vem no Epic 3).

### Story 2.1 Autoria de curso-projeto (interno)

As a usuário interno,
I want criar e publicar um curso estruturado como projeto guiado com etapas ordenadas,
so that alunos possam consumir um projeto que termina em um entregável real.

#### Acceptance Criteria

1: Usuário interno cria curso com título, descrição e objetivo do entregável.
2: Curso recebe etapas ordenadas, cada uma com título e conteúdo instrucional.
3: Curso pode ser salvo como rascunho e publicado quando pronto (suporta conteúdo incremental).
4: Apenas usuários internos/gestor acessam a área de autoria (validado por RLS).
5: Curso publicado fica visível no catálogo; rascunho não.

### Story 2.2 Catálogo e matrícula

As a aluno,
I want navegar pelos cursos-projeto publicados e me matricular,
so that eu possa iniciar um projeto que gera valor para o meu trabalho.

#### Acceptance Criteria

1: Aluno vê catálogo de cursos publicados com título, descrição e objetivo do entregável.
2: Aluno se matricula em um curso; a matrícula é persistida e associada ao seu perfil.
3: Aluno não consegue se matricular duas vezes no mesmo curso.
4: Cursos matriculados aparecem na área do aluno.
5: RLS garante que matrículas pertencem ao próprio aluno.

### Story 2.3 Player de etapas e consumo sequencial

As a aluno matriculado,
I want consumir as etapas do projeto em sequência,
so that eu avance no projeto de forma guiada até o entregável.

#### Acceptance Criteria

1: Aluno matriculado abre o player e vê a etapa atual com seu conteúdo.
2: Navegação respeita a ordem das etapas (próxima/anterior), com a etapa de entregável destacada.
3: Conteúdo da etapa carrega rapidamente (NFR4).
4: Aluno não matriculado é impedido de acessar o player do curso.
5: Layout responsivo/mobile-first no player.

### Story 2.4 Rastreamento de progresso

As a aluno,
I want que meu progresso seja salvo automaticamente,
so that eu retome de onde parei e veja quanto já avancei.

#### Acceptance Criteria

1: Conclusão de uma etapa é registrada por aluno e persistida.
2: O curso exibe % de conclusão baseado nas etapas concluídas.
3: Ao reabrir o curso, o aluno retoma na etapa correta.
4: A área do aluno mostra status de conclusão por curso matriculado (atende FR13 no nível de progresso).
5: Teste de integração cobre marcar etapa, recalcular % e persistência entre sessões.

---

## Epic 3 — Biblioteca de Templates Acionáveis

**Objetivo expandido:** Materializar o entregável: usuários internos sobem templates editáveis, organizados por categoria e vinculados às etapas dos projetos guiados. Alunos acessam o template direto na etapa para produzir o entregável real, e 1–2 templates ficam livres como isca freemium de topo de funil. Com este epic, o diferencial "aprendizado que vira prova" fica completo no MVP.

### Story 3.1 Upload e gestão de templates (interno)

As a usuário interno,
I want subir e gerenciar templates editáveis com metadados e categorias,
so that os alunos tenham artefatos acionáveis de alto valor.

#### Acceptance Criteria

1: Usuário interno faz upload de template (arquivo) para o Supabase Storage com metadados (nome, descrição, categoria).
2: Interno pode editar metadados e substituir/remover o arquivo.
3: Cada template tem um flag de acesso (`gratuito` / `restrito`).
4: Apenas internos/gestor acessam a gestão de templates (RLS).
5: Limites de tipo e tamanho de arquivo validados.

### Story 3.2 Biblioteca de templates e acesso freemium

As a visitante ou aluno,
I want navegar pela biblioteca de templates por categoria,
so that eu encontre artefatos úteis — alguns acessíveis gratuitamente.

#### Acceptance Criteria

1: Biblioteca lista templates por categoria com nome e descrição (atende FR9).
2: Templates `gratuitos` são acessíveis/baixáveis sem login (1–2 itens como isca — FR10).
3: Templates `restritos` exigem login/matrícula para download; visitante vê preview com chamada para registro.
4: Download de template é registrado para métricas (alimenta Epic 4).
5: RLS/Storage policies impedem acesso direto a arquivos restritos sem autorização.

### Story 3.3 Vínculo de templates a etapas do projeto

As a aluno em um projeto guiado,
I want acessar o template certo na etapa que o utiliza,
so that eu produza o entregável real daquela etapa.

#### Acceptance Criteria

1: Usuário interno associa um ou mais templates a etapas específicas de um curso (FR8/FR11).
2: No player, a etapa exibe o(s) template(s) vinculado(s) com botão de acesso/download.
3: Aluno matriculado baixa o template vinculado direto da etapa.
4: A área do aluno lista templates acessados (atende FR13 quanto a "templates acessados").
5: Acesso ao template vinculado respeita o flag freemium/restrito e a matrícula.

---

## Epic 4 — Dashboard de Analytics do Gestor

**Objetivo expandido:** Fechar o loop de dados para a liderança com um dashboard básico, dentro do Hub, mostrando alunos ativos, conclusões de cursos e downloads de templates. É a versão mínima da função de Analytics do brief — suficiente para decisão, sem BI complexo.

### Story 4.1 Dashboard básico do gestor

As a gestor,
I want ver métricas básicas de uso da plataforma em um painel,
so that eu acompanhe adoção e resultados para decidir com dados.

#### Acceptance Criteria

1: Gestor acessa um dashboard com: nº de alunos ativos, nº de conclusões de cursos e nº de downloads de templates (FR12).
2: As métricas refletem dados reais de matrículas, progresso (Epic 2) e downloads (Epic 3).
3: O dashboard é acessível apenas a gestores (RLS + navegação).
4: Métricas têm um recorte temporal básico (ex.: total e últimos 30 dias).
5: Layout responsivo; carregamento dentro do alvo de performance (NFR4).

---

## Checklist Results Report

> Pendente. Após aprovação do PRD, executar `pm-checklist` e popular esta seção. (@pm)

---

## PO Validation & Decisions (2026-06-23 — @po Pax)

> Resultado da validação do PRD pelo Product Owner e decisões que resolvem open items. Esta seção é o registro de validação; o conteúdo dos epics/stories acima permanece de autoria do @pm.

### Veredito: ✅ GO

13/13 FRs rastreados às stories, sequenciamento estritamente incremental sem dependências para frente, NFRs de RLS/LGPD bem distribuídos. Validação manual (po-master-checklist ausente neste install greenfield).

### Decisões resolvidas

- **Promoção de papel (aluno → interno/gestor):** será feita via **tela de admin dentro do Hub** (decisão do fundador, 2026-06-23). Adiciona **Story 1.5 — Administração de papéis** ao Epic 1. Traça a FR2 + Story 1.3-AC3. Implicação para @data-engineer: RLS deve permitir que `gestor` altere o papel de outros usuários por caminho controlado (RPC/policy), preservando a imutabilidade da auto-edição.
- **"Alunos ativos" (Epic 4):** definido como alunos com progresso registrado nos últimos 30 dias.
- **Tipos/tamanho de template (Story 3.1-AC5):** default PDF/DOCX/XLSX/PPTX, ≤ 25 MB por arquivo (ajustável).

### Ajustes recomendados para @sm absorver no *draft

1. Adicionar AC de teste (unit+integração) em **Story 1.2 (auth)** e **Story 2.2 (matrícula)** — exigidas pela NFR8, hoje ausentes.
2. Esclarecer escopo da **landing/marketing** ("prova, não cursos"): está em Core Screens mas sem story dona — confirmar se é dev no MVP ou fora.
3. **Story 1.1-AC1:** ajustar redação para "configurar monorepo no repositório existente" (repo git já existe).
4. Aplicar **NFR3 (mobile-first)** como critério transversal nas demais telas (catálogo, biblioteca, onboarding).

### Open items (input do fundador, não bloqueiam Epic 1)

- Volume piloto esperado (confirma aderência ao free tier — NFR1).
- Guia de marca / tokens de cor (⚠️ — bloqueia finalização visual da UX).
- Executar `pm-checklist` para popular o Checklist Results Report (@pm).

---

## Phase 2 — Social Sharing & Distribution (Roadmap)

> Status: Planned post-MVP. Features to validate user retention and social proof amplification after MVP core stabilizes.

### Epic 5 — Social Sharing & Professional Proof

**Objetivo:** Amplify impact of completed courses by enabling students to share achievements on LinkedIn and other platforms, creating social proof and attracting new users through peer validation.

#### FR-SHARE-1: LinkedIn Share on Course Completion

As a student who completes a guided project course,
I want to share my achievement on LinkedIn with a professional badge,
so that I can broadcast my strategic transformation to my professional network and increase my credibility.

**Acceptance Criteria:**

1. Upon marking the final step as complete, student sees "Share on LinkedIn" button
2. Click opens LinkedIn OAuth flow (or pre-fills LinkedIn post composer via deeplink for non-OAuth fallback)
3. Pre-populated message includes: course name + objective + link to course validation page (no sensitive data)
4. Shared post includes OpenGraph metadata: title, description, Hub logo/thumbnail
5. Validation link allows viewer to see: course name, completion date, student name (if public profile enabled)
6. Student can customize the message before posting
7. Share action is logged for analytics (Epic 4 future extension: "courses shared" metric)

#### FR-SHARE-2: Course Validation Page (Public Profile)

As a LinkedIn visitor viewing a student's shared course completion,
I want to verify the achievement and see the course details,
so that I can validate the authenticity of the credential.

**Acceptance Criteria:**

1. Public URL (shareable link from FR-SHARE-1) displays course name, objective, completion date
2. Page is publicly accessible (no login required) but does not expose student's sensitive data
3. Page includes call-to-action: "Start this course" linking back to Hub
4. Page is mobile-responsive and branded with Hub logo
5. Validation link is time-sealed (e.g., remains valid indefinitely, but shows completion date clearly)

---

## Next Steps

### UX Expert Prompt

@ux-design-expert (Uma): use este PRD como entrada para iniciar o modo de design de UX/UI do RH Cursos Hub. Priorize o **player de projeto guiado** e a **biblioteca de templates** (telas do diferencial), com foco mobile-first, WCAG AA e messaging "prova, não cursos". Entregue wireframes conceituais das Core Screens e o esqueleto do design system.

### Architect Prompt

@architect (Aria): use este PRD como entrada para o modo de arquitetura. Defina a arquitetura serverless Next.js (App Router) + Supabase (Postgres/Auth/Storage) em monorepo, com modelagem de dados para cursos-projeto/etapas/matrículas/progresso/templates, **políticas RLS por papel (LGPD)** e estratégia de testes unit+integração nos caminhos críticos. Respeite as Technical Assumptions e o teto de custo (~R$200/mês). Delegue DDL detalhado a @data-engineer.
