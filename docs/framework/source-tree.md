# Árvore de Código do RHub

> **Status:** As-built revalidado em 2026-08-24.
> **Fonte canônica:** estrutura atual do repositório e `docs/architecture/architecture.md` § 6.

```text
RHub/
├── apps/
│   └── web/
│       └── src/
│           ├── app/              # App Router, páginas e Route Handlers
│           ├── components/       # Componentes por domínio
│           └── lib/              # Clientes Supabase e utilitários web
├── packages/
│   ├── auth/
│   ├── capacidade/
│   ├── catalogo/
│   ├── documentos/
│   ├── email/
│   ├── financeiro/
│   ├── knowledge/
│   ├── shared/
│   └── vendas/
├── scripts/                      # Entrypoints CLI e runners locais
├── supabase/
│   ├── migrations/               # Schema, RLS, RPCs e hardening incrementais
│   └── seed.sql
├── tests/
│   └── integration/              # Cenários contra Supabase/Postgres real
├── docs/
│   ├── architecture/             # Arquitetura canônica e decisões especializadas
│   ├── framework/                # Contexto operacional carregado pelos agentes
│   ├── guides/                   # Runbooks e onboarding
│   ├── qa/                       # Gates, assessments e validações
│   ├── stories/                  # Unidade de desenvolvimento e rastreabilidade
│   ├── prd.md                    # PRD principal
│   └── prd-email-marketing-particular.md
├── .aiox/                        # Estado e handoffs do projeto
└── .aiox-core/                   # Framework Synkra AIOX
```

## Regras de colocação

- Regra de negócio reutilizável pertence ao pacote de domínio correspondente.
- Código específico de HTTP, sessão ou renderização pertence a `apps/web`.
- SQL versionado pertence a uma nova migration em `supabase/migrations`.
- Testes unitários ficam próximos ao pacote/aplicativo; integração real fica em `tests/integration`.
- Requisitos e aceite pertencem às stories; decisões transversais pertencem à arquitetura; instruções operacionais pertencem a `docs/guides`.
- Novos diretórios devem representar uma responsabilidade real do produto, não uma estrutura prevista sem implementação.
