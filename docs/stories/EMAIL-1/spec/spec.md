# Spec: Plataforma particular de e-mail marketing

> Este arquivo preserva o baseline documental aprovado em 2026-08-20. A
> implementação posterior e os gates atuais estão registrados em
> `docs/qa/implementation-audit-2026-08-21.md`; não use as notas históricas
> desta spec para inferir que as child stories ainda não existem.

> **Story ID:** EMAIL-1  
> **Complexity:** COMPLEX (24/25) — P0 decomposto em EMAIL-2–EMAIL-9; P1 em EMAIL-10
> **Generated:** 2026-08-20  
> **Status:** Approved for decomposition / Ready  
> **Product source:** `docs/prd-email-marketing-particular.md`  
> **Epic source:** `docs/stories/epics/epic-email-marketing-particular/EPIC.md`

## 1. Baseline aprovado

O módulo será incorporado ao RHub existente para um único operador. O MVP
suporta 15.000 contatos e 15.000 envios mensais agregados entre campanhas,
automações e transacionais. Ao atingir o limite, registra alerta e bloqueia
novos envios até confirmação manual.

O transporte é Amazon SES, com subdomínio dedicado autenticado antes do piloto.
As entradas são CSV, cadastro manual e formulário próprio incorporável. O
editor visual mínimo oferece texto, imagem, botão, colunas, divisor,
espaçamento, links sociais, variáveis e preview desktop/mobile, sem HTML direto.

Automações v1: gatilhos novo contato, tag adicionada e data programada; ações
enviar, esperar e encerrar. Transacional: endpoint/CLI autenticado com
`event_type`, `recipient`, `template`, `variables` e `idempotency_key`, com p95
de aceite ≤ 2 minutos no ambiente de aceite.

Regras confirmadas: deduplicação por e-mail normalizado; inválidos com
relatório; atualização de existente somente por opção explícita; segmentação
por lista, tags, status e origem; campanhas agendadas; estados
`queued/sent/delivered/bounced/complaint/unsubscribed/failed`; consentimento e
proveniência; descadastro; supressão automática de hard bounce/complaint;
retenção de 24 meses; exportação e exclusão.

Fonte de todas as decisões: confirmação do solicitante em 2026-08-20.

### Aprimoramentos operacionais incorporados ao plano

O P0 também inclui campos personalizados, preferências por categoria,
frequency cap e segmentos dinâmicos; preflight/checklist, dry-run e test
audience antes de confirmar campanhas; versionamento/duplicação de snapshots;
lifecycle de automações (`draft/active/paused/ended`) com objetivo, saída,
reentrada e timeline; e painel de entregabilidade/engajamento com segmento de
inativos e reengajamento controlado. A/B testing, conversão/atribuição e
webhooks/integrations ficam no backlog P1 `EMAIL-10`, fora do gate do MVP.

## 2. Rastreabilidade

| Requisito                                                     | Fonte                          | Child story                                 |
| ------------------------------------------------------------- | ------------------------------ | ------------------------------------------- |
| Single-user/RHub                                              | PRD §3; Constituição CLI/Story | EMAIL-1, EMAIL-2                            |
| 15.000 contatos; CSV/manual; dedupe; inválidos                | PRD FR-01–FR-08; NFR-01        | EMAIL-2                                     |
| Formulário incorporável                                       | PRD FR-05                      | EMAIL-6                                     |
| Editor visual e preview                                       | PRD FR-14–FR-17                | EMAIL-4                                     |
| Campanhas, filtros e agendamento                              | PRD FR-09–FR-13                | EMAIL-5                                     |
| Automações v1                                                 | PRD FR-18–FR-22                | EMAIL-7                                     |
| Transacional, contrato, idempotência, p95                     | PRD FR-23–FR-26; NFR-03/04     | EMAIL-8                                     |
| SES, limite, estados, supressão, privacidade                  | PRD FR-27–FR-33; NFR-02/05–10  | EMAIL-3, EMAIL-5, EMAIL-9                   |
| Refinamentos P0 de audiência, pré-envio, automação e operação | PRD FR-34–FR-44; NFR-11–13     | EMAIL-2, EMAIL-4, EMAIL-5, EMAIL-7, EMAIL-9 |
| Backlog P1 de experimentação e integrações                    | PRD FR-45–FR-47; EMAIL-10      | EMAIL-10                                    |

## 3. Arquitetura e constraints

- Reutilizar Next.js App Router, Supabase Postgres/Auth/Storage e Vercel,
  conforme `docs/architecture/architecture.md` e
  `docs/architecture/email-marketing-particular.md`.
- Isolar o domínio em `packages/email`, com service layer, CLI e tipos
  compartilhados antes da UI; migrations/RLS em `supabase/migrations` e
  integração em `tests/integration`.
- Auth/RLS server-side são obrigatórios. `service_role` e credenciais SES nunca
  chegam ao browser ou a logs.
- Amazon SES fica atrás de transport adapter. Conta AWS, subdomínio, DNS,
  identidade, sandbox/produção e canal de eventos são ações/gates de EMAIL-3 e
  EMAIL-9, não decisões a serem inventadas pelo agente.
- Fila/runner/scheduler devem permanecer dentro do monólito e ser aprovados
  pelo @architect na story que os introduzir; não há microserviço ou provedor de
  fila externo presumido.
- `CLI First → Observability Second → UI Third` é regra constitucional. Editor
  e embed são UI necessária, mas não podem ser o único caminho operacional.

## 4. Decomposição aprovada

| Ordem | Story    | Entrega                                                            | Executor → gate          | Dependências        |
| ----: | -------- | ------------------------------------------------------------------ | ------------------------ | ------------------- |
|     1 | EMAIL-2  | Contatos, audiência, CSV/manual, consentimento/proveniência        | @data-engineer → @dev    | Auth/RLS            |
|     2 | EMAIL-3  | Subdomínio, SES adapter, eventos e estados                         | @devops → @architect     | EMAIL-2 + conta/DNS |
|     3 | EMAIL-4  | Templates/editor visual/renderização                               | @ux-design-expert → @dev | EMAIL-2             |
|     4 | EMAIL-5  | Campanhas, segmentação, agendamento e limite                       | @dev → @architect        | EMAIL-2/3/4         |
|     5 | EMAIL-6  | Formulário próprio incorporável                                    | @dev → @architect        | EMAIL-2             |
|     6 | EMAIL-7  | Automações v1                                                      | @dev → @architect        | EMAIL-2/4/5         |
|     7 | EMAIL-8  | API/CLI transacional e p95                                         | @dev → @architect        | EMAIL-3/4           |
|     8 | EMAIL-9  | Observabilidade, privacidade e piloto                              | @dev → @architect        | EMAIL-2–8           |
|    P1 | EMAIL-10 | A/B, conversão/atribuição e webhooks/integrations; somente backlog | @analyst → @pm           | MVP aceito          |

Os arquivos canônicos estão em `docs/stories/EMAIL-2.story.md` até
`docs/stories/EMAIL-10.story.md`, descobertos diretamente pelo
`devStoryLocation: docs/stories`. O parent epic e o contexto de produto estão
em `docs/stories/epics/epic-email-marketing-particular/EPIC.md` e
`docs/prd-email-marketing-particular.md`.

## 5. Contratos funcionais consolidados

### 5.1 Entrada de contatos

- CSV e manual entram pelo domínio/CLI de EMAIL-2.
- Formulário próprio incorporável entra pelo contrato de EMAIL-6.
- Todas as entradas normalizam e-mail, registram origem/proveniência e aplicam
  a regra de atualização explícita.

### 5.2 Campanha

- Segmento: lista, tags, status e origem.
- Operação: imediato ou agendado; snapshot e template usados ficam associados
  ao disparo.
- Resultado: um estado mínimo por destinatário, sem duplicidade.
- Preflight bloqueia remetente, assunto, links, variáveis, supressão,
  audiência e limite inválidos; dry-run não envia; test audience é explícita;
  cópia/versionamento preserva o snapshot de origem.

### 5.3 Automação

- Gatilhos permitidos: novo contato, tag adicionada, data programada.
- Ações permitidas: enviar e-mail, esperar, encerrar.
- Execuções são idempotentes por contato/gatilho/ação e observáveis.
- Lifecycle, objetivo, saída, reentrada e timeline por contato são auditáveis.

### 5.4 Transacional

```json
{
  "event_type": "string",
  "recipient": "email válido",
  "template": "template aprovado",
  "variables": "objeto",
  "idempotency_key": "string obrigatória"
}
```

Endpoint e CLI exigem autenticação. A mesma chave não produz segundo
processamento aceito; o resultado existente é retornado/referenciado.

## 6. Operação, segurança e privacidade

- O contador agrega campanhas, automações e transacionais na mesma janela
  mensal. O bloqueio ocorre antes de aceitar novos envios acima do teto e a
  confirmação manual é auditável.
- Hard bounce e complaint inserem o contato na supressão automaticamente;
  descadastro impede novo envio promocional.
- Resultados, alertas e logs não registram conteúdo sensível ou PII bruta.
- Retenção é de 24 meses. Exportação e exclusão abrangem os dados autorizados,
  preservando apenas auditoria mínima definida no domínio.
- O piloto só é liberado após subdomínio dedicado autenticado, SES configurado,
  testes locais verdes, evidência de eventos e rollback/runbook.

## 7. Estratégia de testes

- **Unit:** normalização, schemas, estados, deduplicação, segmentação,
  idempotência, variáveis, supressão e limite.
- **Integração Supabase local:** migrations, RLS anônima, carga de 15.000,
  campanhas, automações, transacional, exportação/exclusão e retenção.
- **Fake/SES sandbox:** adapter, correlação de `MessageId`, entrega, bounce,
  complaint, unsubscribe e falhas.
- **Performance:** p95 transacional ≤ 2 min e contador concorrente no teto.
- **Visual/manual:** editor desktop/mobile, blocos mínimos, formulário embed,
  DNS/SES, preflight/dry-run/test audience e piloto controlado.
- Gates globais: `npm run lint`, `npm run typecheck`, `npm test` e
  `npm run build` no piloto. **Nota histórica:** na revisão documental de
  2026-08-20 nenhum gate de código havia sido executado porque as child stories
  ainda não tinham sido implementadas. A execução vigente está consolidada na
  auditoria de 2026-08-21.

### Evidência de implementação posterior

Na leitura vigente de 2026-08-21, os gates locais passaram: lint, typecheck,
244 testes executados (web 183, knowledge 12, documentos 6, email 43) e build
com 27 rotas. O smoke PostgreSQL das migrations 0037/0038 passou; a 0039 foi
validada estaticamente (transação e índice único). A
integração Supabase completa, carga de 15.000 contatos, p95, SES/DNS, cadência
externa e piloto continuam gates operacionais abertos.

## 8. Perguntas de produto

**Nenhuma pergunta bloqueante permanece.** Decisões físicas de implementação
(nomes de tabelas, scheduler/runner concreto, formato autoritativo do editor,
topologia de eventos e mecanismo exato de autenticação server-side) são
responsabilidade dos agentes indicados nas child stories e devem ser aprovadas
no quality gate correspondente, sem alterar o contrato de produto.

## 9. Checklist de prontidão documental

| Item                                            | Resultado |
| ----------------------------------------------- | --------- |
| PRD e epic disponíveis e rastreáveis            | PASS      |
| Decisões do solicitante registradas com data    | PASS      |
| Escopo IN/OUT e critérios de sucesso            | PASS      |
| Child stories descobertas no diretório canônico | PASS      |
| Executor/gate/ferramentas válidos e distintos   | PASS      |
| ACs/tarefas/testes por child story              | PASS      |
| CLI First e ordem de entrega                    | PASS      |
| Dependências externas e ações do operador       | PASS      |
| Segurança, privacidade, limite e piloto         | PASS      |
| P0 operacional e backlog P1 rastreáveis         | PASS      |
| `implementation.yaml` ausente por decisão       | PASS      |

**Resultado:** **10/10 documental — Ready para implementação child-by-child**.

## Metadata

```yaml
spec:
  version: "0.3.0"
  generatedBy: "@pm; revisado por @po via validate-story-draft"
  generatedAt: "2026-08-20"
  status: Approved
  iteration: 3
  implementationAuthorized: false # valor histórico na geração do baseline

inputs:
  story: docs/stories/EMAIL-1/EMAIL-1.story.md
  prd: docs/prd-email-marketing-particular.md
  epic: docs/stories/epics/epic-email-marketing-particular/EPIC.md
  architecture: docs/architecture/architecture.md; docs/architecture/email-marketing-particular.md
  requirements: docs/stories/EMAIL-1/spec/requirements.json
  complexity: docs/stories/EMAIL-1/spec/complexity.json
  research: docs/stories/EMAIL-1/spec/research.json

nextGate:
  owner: "@architect"
  command: "*review-architecture EMAIL-2..EMAIL-9"
  condition: "Review child-story contracts before implementation"
```

Nenhum código ou `implementation.yaml` é autorizado por esta spec pai.
