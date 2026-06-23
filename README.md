# RHub

> Synkra AIOX Greenfield Project

Projeto scaffolded com **Synkra AIOX v5.2.9** — Meta-framework para orquestração de agentes IA em desenvolvimento full-stack.

## Quick Start

```bash
# Instalar dependências
npm install

# Desenvolvimento local
npm run dev

# Testes
npm test

# Lint e type-check
npm run lint
npm run typecheck
```

## Documentação

- **[PRD](docs/prd.md)** — Product Requirements Document
- **[Arquitetura](docs/architecture.md)** — System Architecture
- **[Stories](docs/stories/)** — User Stories & Tasks
- **[AIOX Guides](.aiox-core/README.md)** — Framework Documentation

## Estrutura de Projeto

```
RHub/
├── .aiox/                 # AIOX configuração local
├── .aiox-core/            # Framework Synkra AIOX
├── docs/                  # Documentação
│   ├── prd.md
│   ├── architecture.md
│   ├── stories/          # User stories
│   ├── guides/           # Developer guides
│   └── qa/               # QA reports
├── src/                  # Source code (será criado)
├── tests/                # Test files (será criado)
├── packages/             # Monorepo packages (será criado)
├── package.json
├── README.md
└── .gitignore
```

## Development Workflow

Este projeto segue o **Story Development Cycle** do AIOX:

1. **Create** (@sm) — Criar story
2. **Validate** (@po) — Validar story
3. **Implement** (@dev) — Implementar
4. **QA Gate** (@qa) — Quality assurance

## Agentes AIOX

- **@aiox-master** (Orion) — Orquestrador mestre
- **@pm** (Morgan) — Product Manager
- **@sm** (River) — Scrum Master
- **@po** (Pax) — Product Owner
- **@dev** (Dex) — Developer
- **@qa** (Quinn) — QA Lead
- **@architect** (Aria) — Arquitetura
- **@data-engineer** (Dara) — Database
- **@ux-design-expert** (Uma) — UX/UI
- **@analyst** (Alex) — Analista
- **@devops** (Gage) — DevOps

## Resources

- [Synkra AIOX Documentation](https://synkra.ai/aiox)
- [GitHub CLI Docs](https://cli.github.com/manual/)
- [AIOX Constitution](.aiox-core/constitution.md)

---

**Criado com Synkra AIOX Environment Bootstrap** 🚀

Generated: 2026-06-23
