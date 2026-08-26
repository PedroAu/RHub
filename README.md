# RHub

Plataforma interna de gestão estratégica da RH Cursos. O sistema consolida catálogo e turmas, vendas, ciclo de empenho, despesas, indicadores financeiros, geração de documentos, planejamento de capacidade, base de conhecimento e o módulo particular de e-mail.

O repositório é um monorepo npm construído com Next.js, TypeScript e Supabase, seguindo o fluxo orientado por stories do Synkra AIOX v5.2.9.

## Pré-requisitos

- Node.js 24
- npm
- Docker e Supabase CLI para os testes de integração locais

## Início rápido

```bash
npm install
cp .env.example .env.local
npx supabase start
npm run dev
```

O aplicativo web é iniciado pelo workspace `@rhub/web`. As variáveis disponíveis e seus limites de exposição estão documentados em `.env.example`.

Para recriar o banco local, use `npx supabase db reset` (isso é destrutivo e
reaplica migrations + seed). O seed cria automaticamente o administrador local:
`admin@rhcursos.com.br` / `RHubLocal#2026`. Parar e iniciar o Supabase com
`npx supabase stop` e `npx supabase start` preserva o volume; não é necessário
criar o usuário manualmente a cada reinício.

## Quality gates

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

O comando `npm test` executa a suíte unitária do aplicativo e dos pacotes `knowledge`, `documentos` e `email`. Os testes que dependem do Postgres/Supabase local são executados separadamente:

```bash
npm run test:integration:core
npm run test:integration:capacity
npm run test:integration:documents
npm run test:integration:knowledge
npm run test:integration:email
```

Os runners locais reiniciam o banco efêmero do Docker com as migrations atuais
e carregam as chaves emitidas por `supabase status`; não é necessário copiar
credenciais para `.env.local`. Para validar um projeto externo, exporte
`SUPABASE_URL`, `SUPABASE_ANON_KEY` e `SUPABASE_SERVICE_ROLE_KEY`; nesse modo o
runner não reinicia o banco remoto.

## CLI

Os fluxos de domínio devem funcionar por CLI antes de depender da interface web.

```bash
npm run epic5:capacidade -- --help
npm run epic5:documentos -- --help
npm run epic6:ingest -- --help
npm run epic6:pilot-report -- --help
npm run email:cli -- --help
```

## Documentação vigente

- [PRD principal](docs/prd.md) — baseline dos Epics 1–6
- [Arquitetura as-built](docs/architecture/architecture.md) — arquitetura canônica do produto
- [Stories](docs/stories/) — critérios de aceite, progresso, registros de desenvolvimento e QA
- [PRD de e-mail](docs/prd-email-marketing-particular.md) — requisitos do módulo particular de e-mail
- [Arquitetura de e-mail](docs/architecture/email-marketing-particular.md) — limites e contratos do módulo
- [Guia de onboarding do Amazon SES](docs/guides/email-ses-onboarding.md) — preparação do transporte de produção
- [Guia do scheduler de e-mail](docs/guides/email-scheduler.md) — endpoint, autenticação e gate de cadência
- [Auditoria de implementação 2026-08-21](docs/qa/implementation-audit-2026-08-21.md) — matriz atual de código, documentação e gates abertos
- [Relatórios e gates de QA](docs/qa/) — evidências e decisões de qualidade
- [Constituição AIOX](.aiox-core/constitution.md) — regras de governança do projeto

Documentos com o marcador `obsoleto` são registros históricos preservados deliberadamente. Eles não substituem os caminhos canônicos indicados acima.

## Estrutura do projeto

```text
RHub/
├── apps/web/              # Aplicação Next.js, Route Handlers e interface autenticada
├── packages/              # Domínios compartilhados e CLIs
│   ├── auth/
│   ├── capacidade/
│   ├── catalogo/
│   ├── documentos/
│   ├── email/
│   ├── financeiro/
│   ├── knowledge/
│   ├── shared/
│   └── vendas/
├── scripts/               # Entrypoints CLI e runners de integração
├── supabase/migrations/   # Schema, RLS, RPCs e hardening
├── tests/integration/     # Testes contra Supabase/Postgres real
├── docs/                  # PRDs, arquitetura, stories, decisões, guias e QA
├── .aiox/                 # Estado e configuração operacional do projeto
└── .aiox-core/            # Framework Synkra AIOX
```

## Fluxo de desenvolvimento

1. `@sm` cria ou refina a story.
2. `@po` valida os critérios e promove a story para `Ready`.
3. `@dev` implementa, testa e mantém checklist e File List atualizados.
4. `@qa` executa a revisão e registra o gate.
5. `@devops` executa as operações remotas de Git, CI/CD e release.

Prioridade constitucional: `CLI First → Observability Second → UI Third`.
