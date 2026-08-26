# Validação PO — Story EMAIL-1

> **Registro histórico supersedido (2026-08-20):** este foi o primeiro NO-GO
> documental do parent EMAIL-1. A revalidação R3 em
> `VALIDATION-EMAIL-1-PO-2026-08-20-R3.md` registrou GO para o baseline, e a
> decomposição atual está em `docs/stories/EMAIL-1/` e EMAIL-2–EMAIL-9; este
> relatório permanece apenas para preservar a decisão inicial.

**Data:** 2026-08-20  
**Validador:** @po (Pax)  
**Workflow:** `*validate-story-draft` / `validate-next-story.md` + PO Master Checklist  
**Escopo:** story e todos os artefatos em `docs/stories/EMAIL-1/spec/`  
**Veredito:** **NO-GO — não aprovada para implementação**  
**Implementation Readiness:** **4/10**  
**Confiança:** alta

## Resumo executivo

EMAIL-1 é um bom registro inicial do problema e dos requisitos confirmados,
mas permanece corretamente em `Draft`. A story é `XL`, reúne contatos,
editor, campanhas, automações e transacional, não possui épico/PRD/arquitetura
específicos aprovados e ainda contém **12 perguntas marcadas como bloqueantes**.
Os critérios AC1–AC5 têm rastreabilidade útil; AC6–AC8 dependem de catálogos,
contratos e uma premissa de volume ainda não decididos.

A documentação avaliada não autoriza código, `implementation.yaml` ou
handoff para @dev. O status permanece `Draft`; foi registrada apenas a entrada
de NO-GO no Change Log da story, conforme o workflow.

## Evidências avaliadas

- `docs/stories/EMAIL-1/EMAIL-1.story.md`
- `docs/stories/EMAIL-1/spec/spec.md`
- `docs/stories/EMAIL-1/spec/requirements.json`
- `docs/stories/EMAIL-1/spec/complexity.json`
- `docs/stories/EMAIL-1/spec/research.json`
- `.aiox-core/development/tasks/validate-next-story.md`
- `.aiox-core/product/checklists/po-master-checklist.md`
- `.aiox-core/product/templates/story-tmpl.yaml`
- `.aiox-core/constitution.md`
- `.claude/rules/story-lifecycle.md`
- `.aiox-core/core-config.yaml`

Os três JSON da spec passaram por validação sintática (`jq empty`). Não foram
executados lint, typecheck, testes ou build, pois não há implementação desta
story para validar.

## Checklist de lifecycle (10 pontos)

| Critério              | Resultado         | Evidência                                                                                                |
| --------------------- | ----------------- | -------------------------------------------------------------------------------------------------------- |
| Título objetivo       | PASS              | Identifica a capacidade e o contexto particular.                                                         |
| Descrição/valor       | PASS              | Story formatada com operador, ação e benefício.                                                          |
| Acceptance Criteria   | PARTIAL           | AC1–AC5 são verificáveis; AC6/AC7 referenciam futuros contratos; AC8 depende de premissa não confirmada. |
| Escopo IN/OUT         | PASS              | Fronteiras explícitas, inclusive exclusão de SaaS e decisões técnicas.                                   |
| Dependências          | FAIL              | Dependências são listadas, mas os pré-requisitos externos e o parent epic ainda não existem/aprovados.   |
| Complexidade          | PASS (provisório) | `XL`, `COMPLEX 24/25`; exige decomposição e revisão arquitetural.                                        |
| Valor de negócio      | PASS              | Benefício do operador único está claro.                                                                  |
| Riscos                | PASS              | R-01–R-09 documentam impactos relevantes.                                                                |
| DoD/tarefas           | FAIL              | `Tasks / Subtasks` não elaboradas; testes e contratos técnicos ainda condicionais.                       |
| Alinhamento PRD/épico | FAIL              | `prd_reference` e `architecture_reference` estão “Não disponível”; não foi encontrado parent epic EMAIL. |

## PO Master Checklist

| Categoria                 | Status  | Achado principal                                                                                                          |
| ------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------- |
| 1. Setup greenfield       | FAIL    | Não há contexto de produto/épico específico nem passos de scaffolding para esta capacidade.                               |
| 2. Infra/deploy           | FAIL    | Domínio, transporte, schema, fila, worker e estratégia de deploy não foram aprovados.                                     |
| 3. Dependências externas  | FAIL    | OQ-12/OQ-13 bloqueiam RHub/SES/domínio; a conta AWS ainda não existe.                                                     |
| 4. UI/UX                  | PARTIAL | Editor visual é requisito, mas blocos, preview, responsividade e persistência autoritativa estão em OQ-6.                 |
| 5. Responsabilidades      | FAIL    | `executor` é `TBD`; `quality_gate` é `@po`, fora dos gates válidos do task; decisões do usuário continuam abertas.        |
| 6. Sequenciamento         | FAIL    | Uma story XL contém pelo menos seis incrementos independentes e não há child stories aprovadas.                           |
| 7. Risco brownfield       | N/A     | Projeto está configurado como greenfield; riscos operacionais continuam cobertos em R-01–R-09.                            |
| 8. MVP                    | PARTIAL | Single-user e limites de SaaS estão claros, mas os três modos e as entradas ainda não têm profundidade funcional fechada. |
| 9. Documentação/handoff   | PARTIAL | A spec é rastreável e prudente, porém não fornece contexto técnico aprovado/autossuficiente para @dev.                    |
| 10. Pós-MVP/monitoramento | PARTIAL | Riscos e piloto são citados; métricas, estados, SLOs e runbook ainda não estão aprovados.                                 |

## Rastreabilidade dos critérios

| AC  | Rastreabilidade | Prontidão                                                                            |
| --- | --------------- | ------------------------------------------------------------------------------------ |
| AC1 | REQ-01          | Definido em produto; implementação depende de contexto autenticado aprovado.         |
| AC2 | REQ-02          | Definido como capacidade, mas sem schema/estratégia de carga aprovada.               |
| AC3 | REQ-05          | CSV/manual definidos; mecanismo de formulário permanece OQ-5.                        |
| AC4 | REQ-06          | Requisito confirmado; escopo mínimo e formato autoritativo permanecem OQ-6.          |
| AC5 | REQ-03/REQ-06   | Fluxo confirmado, mas segmentação, estados e transporte permanecem abertos.          |
| AC6 | REQ-03          | Bloqueado por catálogo de gatilhos, ações e elegibilidade (OQ-3).                    |
| AC7 | REQ-03          | Bloqueado por eventos, origem, payload, autenticação e idempotência (OQ-4).          |
| AC8 | PREM-01         | Bloqueado por confirmação do limite agregado e comportamento acima dele (OQ-1/OQ-2). |

## Findings bloqueantes

### B-01 — Falta de contexto de produto e arquitetura aprovados

O frontmatter declara `prd_reference: "Nao disponivel"` e
`architecture_reference: "Nao disponivel"`. O `epic_id` EMAIL não possui
parent epic correspondente em `docs/stories/epics/`, e o PRD/arquitetura atuais
do RHub não definem esta plataforma. O spec também classifica a incorporação
ao RHub como assumption sujeita a OQ-12.

**Correção obrigatória:** criar/aprovar o contexto de produto/épico e obter a
decisão arquitetural sobre implantação no RHub antes de derivar stories de
código.

### B-02 — Story XL não decomposta

`complexity.json` registra `COMPLEX`, score 24/25, e exige decomposição. A
story ainda concentra base de contatos, editor, campanhas, automações,
transacional, formulários, transporte e operação. `Tasks / Subtasks` está
explicitamente vazio.

**Correção obrigatória:** decompor em unidades com objetivo, ACs, dependências,
executor, gate e entregável próprios; só essas unidades poderão ser avaliadas
para Ready.

### B-03 — Doze perguntas bloqueantes permanecem sem resposta

`requirements.json` e `spec.md` marcam como bloqueantes OQ-1–OQ-8, OQ-10 e
OQ-12–OQ-14. Isso cobre volume/limite, automação, transacional, formulários,
editor, duplicidade, segmentação, governança de contatos, integração/provider,
domínio e SLO transacional. Não há respostas aprovadas nos artefatos.

**Correção obrigatória:** obter as decisões do solicitante e registrar a
origem/decisor sem preencher lacunas por inferência. OQ-9 e OQ-11 estão
marcadas não bloqueantes, mas devem ser fechadas antes das stories que as
consumirem.

### B-04 — Atribuição de executor/gate inválida para o workflow

O template requer executor, quality gate e ferramentas não vazias. Embora as
ferramentas estejam presentes, `executor` é `TBD` e `quality_gate` é `@po`.
Pelas regras de `validate-next-story.md`, o executor deve ser um agente
conhecido e o quality gate deve ser um agente de gate válido, além de serem
diferentes. A atribuição só pode ser definida depois da decomposição.

**Correção obrigatória:** atribuir executor e quality gate válidos a cada story
decomposta; não converter `TBD` em uma decisão não autorizada.

### B-05 — Prontidão técnica insuficiente

Não há modelo de dados, contratos de CLI/API, estados, política de retry,
idempotência operacional, source tree final ou plano de testes executável
aprovados. A estratégia do spec é explicitamente condicional e afirma que
todos os passos permanecem pendentes.

**Correção obrigatória:** após produto e arquitetura, produzir stories
autossuficientes, com tarefas concretas, contratos, critérios negativos e
testes associados. Não criar esses detalhes por suposição.

### B-06 — Transporte, domínio e prontidão operacional não existem

REQ-04 confirma que não há domínio nem conta AWS. SES, fila, cron, worker,
GrapesJS e MJML aparecem apenas como candidatos pesquisados. A pesquisa marca
essas escolhas como não verificadas/condicionais.

**Correção obrigatória:** aprovar transporte e domínio, definir onboarding,
credenciais, sandbox/piloto, autenticação e limites antes de uma story de envio
real.

### B-07 — Segurança e operação de contatos ainda não decididas

Consentimento, descadastro, supressão, retenção, exclusão e auditoria estão em
OQ-10 e R-08. Estados/métricas estão parcialmente em aberto (OQ-9), e SLOs de
transacional em OQ-14. Sem essas decisões não há critério completo para envio,
bloqueio e operação segura.

**Correção obrigatória:** aprovar as regras de ciclo de vida dos contatos,
estados, métricas mínimas, SLOs e runbook/piloto nas stories correspondentes.

## Aderência à Constitution

| Princípio                | Resultado                                                                                                                              |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| CLI First                | **Conforme como intenção:** story/spec registram CLI antes de UI. **Não pronto para execução:** faltam comandos e contratos concretos. |
| Story-Driven Development | **Conforme no bloqueio:** a story existe e tem ACs; a própria story impede código antes de aprovação/decomposição.                     |
| No Invention             | **Conforme:** candidatos são rotulados como condicionais e as perguntas não foram inventadas/resolvidas.                               |
| Quality First            | **Ainda não aplicável a código:** nenhum gate de lint/typecheck/test/build foi executado para esta iniciativa.                         |

## Plano e handoff

Existe apenas uma estratégia condicional em `spec.md`, não um plano executável.
`spec.md` registra `implementationAuthorized: false` e o próximo gate como
crítica do @qa. Não existe `implementation.yaml`, e sua criação está fora do
escopo desta validação. O handoff para `@dev *develop EMAIL-1` **não é
autorizado**.

## Correções necessárias antes de nova validação

1. Resolver as perguntas bloqueantes, mantendo as decisões rastreáveis ao
   solicitante e aos agentes responsáveis.
2. Criar/aprovar PRD/épico e decidir se a iniciativa pertence ao RHub.
3. Obter revisão arquitetural sobre transporte, domínio, fila/worker,
   persistência, editor/renderização, segurança e observabilidade.
4. Decompor EMAIL-1 em stories implementáveis e sequenciadas.
5. Atribuir executor/gate válidos e não iguais em cada story.
6. Reescrever ACs condicionais para contratos concretos nas stories que os
   implementarem e adicionar tarefas/testes executáveis.
7. Rodar novamente a validação PO; somente após GO aplicar Draft → Ready na
   story apropriada.

## Decisão de lifecycle

- **Status atual:** `Draft` (mantido).
- **Transição:** nenhuma; um resultado NO-GO não autoriza Draft → Ready.
- **Change Log:** adicionada entrada `0.1.1` em
  `docs/stories/EMAIL-1/EMAIL-1.story.md` registrando o NO-GO.

## Arquivos modificados/criados nesta validação

- Modificado: `docs/stories/EMAIL-1/EMAIL-1.story.md` — somente Change Log; o
  status continua `Draft`.
- Criado: `docs/qa/validation-reports/VALIDATION-EMAIL-1-PO-2026-08-20.md`.
- Nenhum código, migration, configuração de envio ou `implementation.yaml` foi
  criado.

— Pax, equilibrando prioridades 🎯
