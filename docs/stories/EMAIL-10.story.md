# Story EMAIL-10: Backlog P1 — experimentação e integrações

## Frontmatter Metadata

```yaml
story_id: "EMAIL-10"
epic_id: "EMAIL"
epic_title: "Plataforma particular de e-mail marketing"
title: "Backlog P1 — A/B testing, atribuição e integrações"
status: "Draft"
mvp_boundary: "PÓS-MVP — Roadmap P1; não bloqueia EMAIL-2–EMAIL-9"
story_type: "post-mvp-roadmap"
sizing: "L — a confirmar após uso do MVP"
created_at: "2026-08-20"
created_by: "@sm (River)"
prd_reference: "docs/prd-email-marketing-particular.md#P1-pós-MVP"
architecture_reference: "docs/architecture/architecture.md"
dependencies: ["EMAIL-2", "EMAIL-5", "EMAIL-9", "decisão de produto pós-MVP"]
executor: "@analyst"
quality_gate: "@pm"
quality_gate_tools: ["experiment-design", "attribution-contract", "webhook-review"]
```

## Status

**Draft / Roadmap P1 — registro de backlog, não autorizado para implementação
no MVP.**

## Story

**As a** operador,
**I want** experimentar conteúdo e conectar resultados a sistemas externos,
**so that** eu melhore conversão e integre o módulo após validar o MVP.

## Scope Boundary

### P1 — pós-MVP

- Testes A/B de assunto e conteúdo.
- Conversão/atribuição de campanhas e reengajamento.
- Webhooks e integrações externas.

### OUT do MVP

- Qualquer implementação de A/B, atribuição ou webhook em EMAIL-2–EMAIL-9.
- Alterar o limite, supressão, consentimento ou estados do MVP sem nova decisão.

## Acceptance Criteria de backlog

### AC1 — Definição de experimento

- **Given** o MVP operando com dados de campanha suficientes,
- **When** o backlog P1 for refinado,
- **Then** existe uma especificação aprovada para variantes de assunto/conteúdo,
  distribuição, métrica primária, duração e encerramento.

### AC2 — Conversão e atribuição

- **Given** um objetivo de conversão definido pelo operador,
- **When** o backlog for refinado,
- **Then** o contrato de evento, janela de atribuição, origem e cálculo são
  documentados sem assumir uma integração não aprovada.

### AC3 — Webhooks e integrações

- **Given** uma integração externa desejada,
- **When** o backlog for refinado,
- **Then** autenticação, eventos, retry, idempotência, privacidade e limites
  ficam especificados antes de qualquer endpoint ser implementado.

## Tasks / Subtasks

- [ ] Task 1 (AC1): elaborar decisão de produto para A/B de assunto/conteúdo e
  métrica de sucesso.
- [ ] Task 2 (AC2): elaborar contrato de conversão/atribuição e fontes de
  evento, incluindo limites de confiança do dado.
- [ ] Task 3 (AC3): pesquisar integrações/webhooks prioritários e documentar
  autenticação, retry, idempotência e privacidade.
- [ ] Task 4 (AC1–AC3): revalidar prioridade, sizing e dependências após dados
  reais do MVP; só então criar child stories de implementação.

## Dev Notes

- Esta story é backlog P1 e permanece `Draft`; não deve ser passada a @dev.
- As métricas atuais de entrega e engajamento de EMAIL-9 são pré-requisito para
  decidir A/B e atribuição; não inventar janela ou conversão padrão.
- Qualquer integração externa deve preservar CLI First, Auth/RLS, supressão,
  consentimento e idempotência do módulo.

## Testing

- Nesta story, testes significam validação de contratos/decisões e fixtures de
  experimento, não código de produção.
- Testes de implementação serão definidos somente nas child stories derivadas
  após a aprovação do design P1.

## 🤖 CodeRabbit Integration

> **CodeRabbit Integration**: Disabled
>
> Quality validation uses manual review; this Draft is not an implementation
> authorization.

## File List

- `docs/stories/EMAIL-10.story.md`
- Decisões/contratos P1 futuros (a criar após refinamento)

## Change Log

| Date | Version | Description | Author |
|---|---|---|---|
| 2026-08-20 | 0.1.0 | Backlog P1 criado para A/B testing, conversão/atribuição e webhooks/integrations; fora do MVP. | @sm (River) |

## Dev Agent Record

Não iniciado. Story permanece Roadmap/Draft.

## QA Results

Não aplicável enquanto a story estiver em Draft de backlog.
