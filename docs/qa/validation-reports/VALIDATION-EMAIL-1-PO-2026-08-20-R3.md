# Revalidação PO R3 — EMAIL-1 / baseline, P0 operacional e backlog P1

> **Escopo temporal:** validação documental de 2026-08-20. Este GO comprova
> prontidão do baseline e do handoff, não implementação, integração, deploy ou
> piloto. O estado técnico vigente está no relatório de auditoria de 2026-08-21.

**Data:** 2026-08-20  
**Validador:** @po (Pax)  
**Entrada:** `*validate-story-draft` + PO Master Checklist  
**Escopo:** PRD, epic, parent EMAIL-1, spec, arquitetura referenciada e
stories canônicas EMAIL-2–EMAIL-10  
**Veredito:** **GO — 10/10 documental; pronto para implementação pelas child
stories P0**  
**Confiança:** alta

## Limite do veredito

EMAIL-1 é uma story pai de produto/decomposição, não uma unidade de código.
Seu status `Ready` significa que o baseline e o plano estão aprovados. A
implementação autorizada nesta rodada é somente child-by-child em EMAIL-2 a
EMAIL-9, respeitando o executor e o quality gate de cada story. EMAIL-10 é
`Draft/Roadmap` P1 e não participa do gate do MVP. Nenhum código ou
`implementation.yaml` foi criado.

## Evidências avaliadas

- `docs/prd-email-marketing-particular.md` — PRD aprovado para decomposição,
  requisitos FR/NFR, métricas, P0 operacional e P1 separado.
- `docs/stories/epics/epic-email-marketing-particular/EPIC.md` — epic aprovado,
  sequência, dependências, P0/P1, critérios e gates.
- `docs/stories/EMAIL-1/EMAIL-1.story.md` — parent `Ready`, decisões do
  solicitante, IN/OUT, P0 operacional, EMAIL-10 P1 e decomposição.
- `docs/stories/EMAIL-1/spec/spec.md` — spec encerrada para produto, com
  implementação limitada às child stories.
- `docs/stories/EMAIL-1/spec/requirements.json` — JSON válido, decisões D-01 a
  D-12 e sem open questions de produto bloqueantes.
- `docs/stories/EMAIL-1/spec/complexity.json` — `COMPLEX` 24/25,
  `approved-for-decomposition`, com risco tratado pela decomposição.
- `docs/stories/EMAIL-1/spec/research.json` — fontes e evidências do adendo de
  mercado registradas.
- `docs/architecture/architecture.md` e
  `docs/architecture/email-marketing-particular.md` — RHub, Auth/RLS, service
  layer, CLI First, observabilidade, SES e testes referenciados.
- `docs/stories/EMAIL-2.story.md` até `docs/stories/EMAIL-9.story.md` — child
  stories canônicas em `docs/stories/`, todas `Ready`.
- `docs/stories/EMAIL-10.story.md` — backlog P1 canônico, `Draft`, sem
  autorização de implementação no MVP.

Validações executadas: `jq empty docs/stories/EMAIL-1/spec/*.json` passou;
inventário confirmou os nove arquivos canônicos EMAIL-2–EMAIL-10 e a presença
dos arquivos de arquitetura referenciados. Não foram executados lint,
typecheck, testes ou build, pois não há implementação desta iniciativa nesta
rodada.

## Checklist PO — 10/10

| Critério                 | Resultado | Evidência                                                                                                                                                                    |
| ------------------------ | --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Objetivo e contexto      | PASS      | Módulo do RHub, single-user, operador e resultado esperado definidos.                                                                                                        |
| Decisões do solicitante  | PASS      | 15.000 contatos, 15.000 envios/mês, SES, subdomínio, entradas, editor, automações, transacional, dedupe e compliance registrados.                                            |
| IN/OUT do MVP            | PASS      | Parent, PRD e epic mantêm canais, multiusuário, SMTP próprio e recursos não ratificados fora do MVP.                                                                         |
| P0 operacional           | PASS      | Campos/preferências/frequency cap/segmentos dinâmicos; preflight/dry-run/test audience; lifecycle/objetivo/saída/reentrada/timeline; painel/inativos/reengajamento cobertos. |
| P1 separado              | PASS      | EMAIL-10 concentra A/B, conversão/atribuição e webhooks/integrations como `Draft/Roadmap`, fora do gate do MVP.                                                              |
| Acceptance criteria      | PASS      | Parent possui ACs de baseline; cada child possui Given/When/Then verificável, tarefas e testes.                                                                              |
| Dependências e sequência | PASS      | EMAIL-2 → EMAIL-9 seguem dependências explícitas; EMAIL-10 depende do aceite do MVP.                                                                                         |
| Executores e gates       | PASS      | Cada child possui executor, `quality_gate` e `quality_gate_tools` não vazios e coerentes com o fluxo.                                                                        |
| Rastreabilidade          | PASS      | PRD ↔ epic ↔ parent ↔ spec ↔ child stories ↔ arquitetura, com referências e file lists.                                                                                      |
| CLI First e qualidade    | PASS      | Operações de domínio precedem UI; observabilidade, Auth/RLS, idempotência e gates globais estão declarados.                                                                  |

**Score final: 10/10.** Não há bloqueio documental para iniciar a
implementação das child stories P0.

## Matriz de prontidão das child stories

| Story    | Status           | Executor → gate          | Escopo validado                                                                                                    |
| -------- | ---------------- | ------------------------ | ------------------------------------------------------------------------------------------------------------------ |
| EMAIL-2  | Ready            | @data-engineer → @dev    | Contatos, consentimento, CSV/manual, dedupe, campos, preferências, frequency cap e segmentos dinâmicos.            |
| EMAIL-3  | Ready            | @devops → @architect     | SES, subdomínio, adapter, eventos e estados.                                                                       |
| EMAIL-4  | Ready            | @ux-design-expert → @dev | Editor visual mínimo, variáveis, preview, persistência e versionamento/duplicação.                                 |
| EMAIL-5  | Ready            | @dev → @architect        | Campanhas/agendamento, segmentação, limite, preflight, dry-run, test audience e snapshots.                         |
| EMAIL-6  | Ready            | @dev → @architect        | Formulário incorporável, origem, consentimento e validação.                                                        |
| EMAIL-7  | Ready            | @dev → @architect        | Gatilhos/ações v1, idempotência, lifecycle, objetivo, saída, reentrada e timeline.                                 |
| EMAIL-8  | Ready            | @dev → @architect        | Endpoint/CLI autenticado, contrato, idempotência e p95 ≤ 2 min.                                                    |
| EMAIL-9  | Ready            | @dev → @architect        | Estados, supressão, retenção, exportação/exclusão, piloto, entregabilidade, engajamento, inativos e reengajamento. |
| EMAIL-10 | Draft/Roadmap P1 | @analyst → @pm           | A/B, conversão/atribuição e webhooks/integrations; refinamento antes de implementação.                             |

## P0/P1 e fronteiras de implementação

O conjunto avaliado mantém o MVP operacional em EMAIL-2–EMAIL-9. Os
refinamentos aprovados não alteram o contrato base de transporte, limite,
supressão, consentimento ou estados. EMAIL-10 permanece deliberadamente fora
do MVP inicial e não deve ser passada a @dev nesta rodada.

Os gates técnicos ainda normais — e não bloqueantes da prontidão documental —
são: revisão física do @architect, DDL/RLS do @data-engineer, spike do editor
com @ux-design-expert, onboarding SES/DNS pelo @devops quando o operador
fornecer acesso e subdomínio, e validação de código pelo @qa após implementação.

## Observações de consistência

As tabelas normativas de escopo, FRs, child stories e parent convergem para o
P0/P1 acima. Há duas marcas editoriais históricas nas tabelas de rastreabilidade
(a referência de versionamento de template como P1 e um rótulo P1 em um Given
de EMAIL-7) que não alteram o contrato: os títulos e critérios P0 das stories,
o PRD e o parent prevalecem e não criam qualquer bloqueio de implementação.

## Decisão de lifecycle

- Parent EMAIL-1: **Ready**, baseline/decomposição; não é unidade direta de
  implementação.
- Epic EMAIL: **Approved**.
- EMAIL-2–EMAIL-9: **Ready**, aptas ao handoff individual, na sequência de
  dependências.
- EMAIL-10: **Draft/Roadmap P1**, sem implementação no MVP.
- `implementation.yaml`: não criado por escopo desta validação.

## Arquivo produzido

- `docs/qa/validation-reports/VALIDATION-EMAIL-1-PO-2026-08-20-R3.md`

— Pax, Product Owner
