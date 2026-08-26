# Stack Técnica do RHub

> **Status:** As-built revalidado em 2026-08-24.
> **Fonte canônica de versões:** `package.json`, `apps/web/package.json` e os `package.json` dos workspaces.

## Aplicação

| Camada               | Tecnologia                  | Uso                                               |
| -------------------- | --------------------------- | ------------------------------------------------- |
| Web full-stack       | Next.js 15 / React 19       | App Router, páginas autenticadas e Route Handlers |
| Linguagem            | TypeScript 5                | Aplicação, pacotes de domínio, CLIs e testes      |
| Estilos              | Tailwind CSS 3              | Interface web responsiva                          |
| Validação            | Zod                         | Contratos de entrada e domínio                    |
| Dados e autenticação | Supabase / PostgreSQL       | Auth, banco, RLS, RPCs, pgvector e Storage        |
| Transporte de e-mail | Amazon SES                  | Campanhas, automações e mensagens transacionais   |
| Testes               | Vitest 4                    | Testes unitários, de componentes e integração     |
| Qualidade            | ESLint, jsx-a11y e Prettier | Análise estática e formatação                     |
| CI/CD                | GitHub Actions e Vercel     | Gates, integrações e deploy da aplicação web      |

## Organização dos domínios

- `apps/web`: aplicação Next.js e adaptadores HTTP/UI.
- `packages/auth`: guards e contratos de autenticação.
- `packages/catalogo`: ofertas, turmas, cronograma e logística.
- `packages/vendas`: clientes, vendas, pagamentos, notas e documentos anexados.
- `packages/financeiro`: despesas e indicadores financeiros.
- `packages/capacidade`: planejamento de capacidade e contratação.
- `packages/documentos`: propostas comerciais automáticas implementadas; demais tipos de documento permanecem roadmap.
- `packages/knowledge`: ingestão documental, fatos, embeddings e busca.
- `packages/email`: contatos, templates, campanhas, automações, transporte e observabilidade.
- `packages/shared`: contratos transversais e erros de API.

## Gestão de dependências

O repositório usa npm workspaces e, deliberadamente, não versiona `package-lock.json`. Os manifests `package.json` são a declaração de dependências; a CI usa Node.js 24 e `npm install`. Mudanças de dependência devem ser validadas pelos quatro quality gates e por `npm audit` quando aplicável.

Serviços gerenciados continuam sujeitos às decisões de custo e operação registradas em `docs/architecture/architecture.md`. O módulo de e-mail possui limites adicionais em `docs/architecture/email-marketing-particular.md`.
