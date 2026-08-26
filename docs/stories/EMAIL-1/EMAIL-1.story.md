# Story EMAIL-1: Plataforma particular de e-mail marketing — baseline e decomposição

---

## Frontmatter Metadata

```yaml
story_id: "EMAIL-1"
epic_id: "EMAIL"
epic_title: "Plataforma particular de e-mail marketing"
title: "Baseline e decomposição da plataforma particular de e-mail"
status: "Ready"
story_type: "epic-decomposition"
sizing: "XL — MVP decomposto em EMAIL-2 a EMAIL-9; backlog P1 em EMAIL-10"
created_at: "2026-08-20"
created_by: "@sm (River)"
requirements_source: "Confirmação do solicitante nesta iniciativa, 2026-08-20"
prd_reference: "docs/prd-email-marketing-particular.md"
architecture_reference: "docs/architecture/architecture.md; docs/architecture/email-marketing-particular.md"
executor: "@architect"
quality_gate: "@pm"
quality_gate_tools: ["epic-review", "dependency-review", "scope-review"]
```

## Status

**Ready — baseline de produto aprovado; implementação P0 somente pelas child
stories EMAIL-2 a EMAIL-9. EMAIL-10 permanece Draft/Roadmap P1.**

Esta story pai não é uma unidade de código. Ela consolida as decisões do
solicitante, o limite do MVP, a rastreabilidade e a decomposição. Cada child
story possui executor, quality gate, ACs, tarefas e testes próprios.

## Story

**As a** único operador do RHub,
**I want** uma capacidade particular de contatos, conteúdo e envio de e-mails,
**so that** eu opere campanhas, automações e transacionais em um único módulo.

## Decisões confirmadas

| ID     | Decisão                                                                                                                                                               | Fonte                   |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------- |
| REQ-01 | A iniciativa será módulo do RHub existente, single-user, sem equipes, organizações, multi-tenant, planos ou cobrança.                                                 | Solicitante, 2026-08-20 |
| REQ-02 | A base suportará 15.000 contatos.                                                                                                                                     | Solicitante, 2026-08-20 |
| REQ-03 | O volume será de 15.000 envios/mês agregado entre campanhas, automações e transacionais. Ao atingir o limite, alertar e bloquear novos envios até confirmação manual. | Solicitante, 2026-08-20 |
| REQ-04 | Amazon SES é o transporte do MVP; um subdomínio dedicado será configurado antes do piloto.                                                                            | Solicitante, 2026-08-20 |
| REQ-05 | Entradas: CSV, cadastro manual e formulário próprio incorporável.                                                                                                     | Solicitante, 2026-08-20 |
| REQ-06 | Editor mínimo: texto, imagem, botão, colunas, divisor, espaçamento, links sociais, preview desktop/mobile e variáveis de contato; sem HTML direto.                    | Solicitante, 2026-08-20 |
| REQ-07 | Automações v1: novo contato, tag adicionada e data programada; ações: enviar e-mail, esperar e encerrar.                                                              | Solicitante, 2026-08-20 |
| REQ-08 | Transacional via endpoint/CLI autenticado com `event_type`, `recipient`, `template`, `variables`, `idempotency_key`; p95 de aceite ≤ 2 min.                           | Solicitante, 2026-08-20 |
| REQ-09 | Duplicidade por e-mail normalizado; inválidos rejeitados com relatório; existentes somente atualizados por opção explícita.                                           | Solicitante, 2026-08-20 |
| REQ-10 | Segmentação por lista, tags, status e origem; campanhas agendadas.                                                                                                    | Solicitante, 2026-08-20 |
| REQ-11 | Estados mínimos: `queued`, `sent`, `delivered`, `bounced`, `complaint`, `unsubscribed`, `failed`.                                                                     | Solicitante, 2026-08-20 |
| REQ-12 | Consentimento/proveniência, descadastro, supressão automática de hard bounce/complaint, retenção de 24 meses, exportação e exclusão.                                  | Solicitante, 2026-08-20 |

## Scope Boundary

### IN

- Módulo do RHub existente, operado por um único usuário autenticado.
- Base de até 15.000 contatos com consentimento/proveniência, listas, tags,
  status e origem.
- CSV, cadastro manual e formulário próprio incorporável.
- Editor visual mínimo e templates reutilizáveis.
- Campanhas imediatas/agendadas, automações v1 e transacionais autenticados.
- Amazon SES atrás de adapter, subdomínio dedicado e piloto controlado.
- Limite mensal agregado, estados por destinatário, observabilidade,
  supressão, descadastro, retenção, exportação e exclusão.

### P0 operacional — refinamentos aprovados sem alterar as fronteiras do MVP

- EMAIL-2: campos personalizados, preferências por categoria, frequency cap e
  segmentos dinâmicos.
- EMAIL-4/EMAIL-5: preflight/checklist, dry-run, test audience, versionamento e
  duplicação de template/campanha.
- EMAIL-7: lifecycle `draft/active/paused/ended`, objetivo, saída, reentrada e
  timeline por contato.
- EMAIL-9: painel de entregabilidade/engajamento e segmento de inativos com
  reengajamento respeitando supressão, descadastro e limite.

Esses refinamentos permanecem dentro do plano operacional P0 documentado no
PRD/epic; não ampliam canais, multiusuário ou o contrato de envio.

### OUT

- SaaS comercial, equipes, billing, multi-tenant e revenda.
- SMS, WhatsApp, push, multicanal, A/B testing e analytics comercial avançado
  no MVP inicial.
- Servidor SMTP próprio, provedor diferente do SES no MVP e microserviços.
- Catálogos de automação além dos três gatilhos e três ações confirmados.
- Operação de conta AWS/domínio pelo agente sem ação do operador.

### P1 pós-MVP — EMAIL-10

- A/B testing de assunto e conteúdo.
- Conversão/atribuição de campanhas e reengajamento.
- Webhooks e integrações externas.

EMAIL-10 é backlog `Draft/Roadmap`, não participa do gate de implementação do
MVP e só será refinada após aceite operacional do MVP.

## Acceptance Criteria do baseline

### AC1 — Contexto e fronteiras

- **Given** o RHub existente,
- **When** o módulo é planejado,
- **Then** ele reutiliza o monólito, Auth/RLS, service layer e padrões de teste
  existentes, sem criar SaaS ou dependência de equipe.

### AC2 — Capacidade e audiência

- **Given** até 15.000 contatos únicos e válidos,
- **When** a base é carregada por qualquer entrada aprovada,
- **Then** contatos permanecem consultáveis/selecionáveis e deduplicados por
  e-mail normalizado.

### AC3 — Conteúdo

- **Given** o editor visual mínimo confirmado,
- **When** o operador cria, salva, reabre e visualiza um template,
- **Then** blocos, variáveis e preview desktop/mobile são preservados sem HTML
  direto.

### AC4 — Envio e estados

- **Given** template, audiência ou evento válido,
- **When** o processamento ocorre pelo adapter SES,
- **Then** cada destinatário possui resultado em um dos sete estados mínimos.

### AC5 — Limite mensal

- **Given** a soma dos três modos no mês,
- **When** o contador chega a 15.000,
- **Then** o sistema alerta e bloqueia novos envios até confirmação manual.

### AC6 — Automações e transacional

- **Given** os catálogos e contrato ratificados,
- **When** um gatilho v1 ou submissão transacional autenticada ocorre,
- **Then** o processamento é idempotente, verificável e, no transacional,
  atende p95 de aceite ≤ 2 minutos no ambiente de aceite.

### AC7 — Privacidade e entrega

- **Given** consentimento/proveniência, descadastro, bounce, complaint e
  retenção configurados,
- **When** o operador consulta ou expurga a audiência,
- **Then** supressão, exportação, exclusão e retenção de 24 meses são aplicadas
  conforme as regras ratificadas.

### AC8 — Decomposição implementável

- **Given** a story XL,
- **When** o baseline é aprovado,
- **Then** EMAIL-2 a EMAIL-9 possuem escopo, dependências, executor, gate,
  ACs, tarefas e testes próprios, sem implementação direta da story pai, e
  EMAIL-10 permanece identificada como backlog P1.

## Decomposição e rastreabilidade

| Child story | Escopo                                                        | Requisitos                             | Executor → gate          |
| ----------- | ------------------------------------------------------------- | -------------------------------------- | ------------------------ |
| EMAIL-2     | Contatos, audiência, CSV/manual, consentimento/proveniência   | REQ-01, REQ-02, REQ-05, REQ-09, REQ-12 | @data-engineer → @dev    |
| EMAIL-3     | Subdomínio, SES adapter, eventos e estados                    | REQ-04, REQ-11                         | @devops → @architect     |
| EMAIL-4     | Templates/editor visual/renderização                          | REQ-06                                 | @ux-design-expert → @dev |
| EMAIL-5     | Campanhas, segmentação, agendamento e limite                  | REQ-03, REQ-10, REQ-11                 | @dev → @architect        |
| EMAIL-6     | Formulário próprio incorporável                               | REQ-05, REQ-09, REQ-12                 | @dev → @architect        |
| EMAIL-7     | Automações v1                                                 | REQ-07, REQ-11                         | @dev → @architect        |
| EMAIL-8     | API/CLI transacional, idempotência e p95                      | REQ-08, REQ-11                         | @dev → @architect        |
| EMAIL-9     | Observabilidade, supressão, retenção, exclusão e piloto       | REQ-03, REQ-04, REQ-11, REQ-12         | @dev → @architect        |
| EMAIL-10    | Backlog P1: A/B, conversão/atribuição e webhooks/integrations | Pós-MVP                                | @analyst → @pm           |

## Dependências e sequência

1. EMAIL-2 — fundação de contatos e audiência.
2. EMAIL-3 — transporte e onboarding SES/subdomínio.
3. EMAIL-4 — templates e editor visual.
4. EMAIL-5 — campanhas e limite mensal.
5. EMAIL-6 — formulário incorporável.
6. EMAIL-7 — automações v1.
7. EMAIL-8 — transacional.
8. EMAIL-9 — operação, compliance e piloto.
9. EMAIL-10 — backlog P1, somente após aceite do MVP.

As dependências estão declaradas nos arquivos das child stories. Nenhuma
child story depende de uma story posterior.

## Tasks / Subtasks do baseline

- [x] Consolidar decisões do solicitante de 2026-08-20.
- [x] Criar e aprovar o parent epic em `docs/stories/epics/epic-email-marketing-particular/EPIC.md`.
- [x] Decompor EMAIL-1 em EMAIL-2 a EMAIL-9.
- [x] Registrar EMAIL-10 como backlog P1/Draft, fora do gate do MVP.
- [x] Atribuir executor, quality gate e ferramentas válidos por child story.
- [x] Mapear ACs, dependências e testes de cada child story.
- [x] Registrar nenhuma implementação direta no parent.

## Dev Notes

- O módulo seguirá a arquitetura existente do RHub: Next.js/App Router,
  Supabase Postgres/Auth/Storage e Vercel, com packages de domínio,
  migrations/RLS e testes Supabase local (`docs/architecture/architecture.md`).
- `CLI First → Observability Second → UI Third` é obrigatório. EMAIL-4 e
  EMAIL-6 não podem tornar a operação dependente exclusivamente da UI.
- SES é o transporte aprovado do MVP, mas conta, DNS, identidade e acesso de
  produção são ações externas do operador e gate de EMAIL-3/EMAIL-9.
- Escolhas físicas de fila/runner permanecem dentro do monólito e devem ser
  revisadas pelo @architect na child story que as introduzir; não há invenção
  de microserviço ou provedor alternativo.

## Testing

- Cada child story contém unitários, integração e validações manuais adequadas.
- Gates globais do repositório para implementação: `npm run lint`,
  `npm run typecheck`, `npm test` e, para o piloto, `npm run build`.
- As child stories P0 estão em implementação incremental. O parecer
  arquitetural de 2026-08-21 foi reaberto após auditoria de rastreabilidade;
  gates verdes de unit/typecheck/build não substituem os ACs, integrações e
  evidências externas ainda pendentes.

## 🤖 CodeRabbit Integration

> **CodeRabbit Integration**: Disabled
>
> CodeRabbit CLI is not enabled in `core-config.yaml`; manual review and the
> assigned quality gates apply.

## Story Checklist Result

| Categoria                         | Status | Observação                                                                                              |
| --------------------------------- | ------ | ------------------------------------------------------------------------------------------------------- |
| Goal & Context Clarity            | PASS   | Single-user, módulo RHub e benefício definidos.                                                         |
| Technical Implementation Guidance | PASS   | Decomposição, refinamentos P0, backlog P1, stack rastreada, sequência e contratos funcionais definidos. |
| Reference Effectiveness           | PASS   | Parent epic, arquitetura existente e decisões do solicitante referenciados.                             |
| Self-Containment Assessment       | PASS   | Cada child story possui contexto, ACs, tarefas e testes.                                                |
| Testing Guidance                  | PASS   | Unit, integração, CLI, segurança, performance e piloto distribuídos.                                    |
| CodeRabbit Integration            | N/A    | Desabilitado no `core-config.yaml`.                                                                     |

**Final Assessment:** baseline documental **GO / Ready**. Implementação somente
pelas child stories, respeitando os quality gates atribuídos.

## File List

- `docs/stories/epics/epic-email-marketing-particular/EPIC.md`
- `docs/stories/EMAIL-2.story.md`
- `docs/stories/EMAIL-3.story.md`
- `docs/stories/EMAIL-4.story.md`
- `docs/stories/EMAIL-5.story.md`
- `docs/stories/EMAIL-6.story.md`
- `docs/stories/EMAIL-7.story.md`
- `docs/stories/EMAIL-8.story.md`
- `docs/stories/EMAIL-9.story.md`
- `docs/stories/EMAIL-10.story.md` (P1/Draft)
- `docs/stories/EMAIL-1/spec/spec.md`
- `docs/stories/EMAIL-1/spec/requirements.json`
- `docs/stories/EMAIL-1/spec/complexity.json`
- `docs/stories/EMAIL-1/spec/research.json`
- `docs/architecture/architecture.md`
- `docs/architecture/email-marketing-particular.md`
- `docs/qa/architecture-review-email-2026-08-21.md`

## Change Log

| Date       | Version | Description                                                                                                                                                         | Author          |
| ---------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- |
| 2026-08-20 | 0.1.0   | Draft inicial criado somente com requisitos confirmados.                                                                                                            | @sm (River)     |
| 2026-08-20 | 0.1.1   | Validation NO-GO; faltavam decisões, decomposição e atribuições.                                                                                                    | @po (Pax)       |
| 2026-08-20 | 0.2.0   | Decisões do solicitante consolidadas; parent epic e child stories criados.                                                                                          | @sm (River)     |
| 2026-08-20 | 0.3.0   | Validação PO GO (10/10 documental); status Draft → Ready.                                                                                                           | @po (Pax)       |
| 2026-08-20 | 0.4.0   | Refinamentos P0 operacionais distribuídos; EMAIL-10 criado como backlog P1/Draft fora do MVP.                                                                       | @po (Pax)       |
| 2026-08-21 | 0.5.0   | EMAIL-2 a EMAIL-9 implementadas e aprovadas para piloto condicionado ao gate operacional.                                                                           | @dev/@architect |
| 2026-08-21 | 0.6.0   | Auditoria de rastreabilidade reabriu o parecer 0.5.0: child stories permanecem InProgress onde há scheduler, integração, performance ou evidência externa pendente. | @architect/@qa  |
| 2026-08-25 | 0.7.0   | Matriz de requisitos reconciliada com o PRD: FR-46/FR-47 e NFR-11 adicionados ao JSON e à tabela de rastreabilidade; implementação P1 continua fora do MVP.         | @aiox-master    |

## Dev Agent Record

Baseline e decomposição concluídos. A implementação das child stories avançou,
mas não está integralmente concluída: EMAIL-3/5/6/7/8/9 mantêm pendências
explícitas e EMAIL-10 permanece backlog P1. Parecer arquitetural reaberto:
`docs/qa/architecture-review-email-2026-08-21.md`.

## QA Results

Gates globais de código aprovados na última execução; integração Supabase das
migrations recentes, performance p95, schedulers e piloto SES/DNS ainda não
foram comprovados. O parent continua Ready apenas como baseline documental, não
como aceite do MVP implementado.
