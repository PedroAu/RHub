# Revalidação PO — EMAIL-1 / Baseline e child stories

> **Escopo temporal:** validação documental de 2026-08-20. Este GO comprova
> prontidão do baseline e do handoff, não implementação, integração, deploy ou
> piloto. O estado técnico vigente está no relatório de auditoria de 2026-08-21.

**Data:** 2026-08-20  
**Validador:** @po (Pax)  
**Entrada:** `*validate-story-draft` + PO Master Checklist  
**Escopo:** parent EMAIL-1, PRD, epic, arquitetura referenciada, spec e child stories EMAIL-2–EMAIL-9  
**Veredito:** **GO — baseline documental 10/10; pronto para implementação child-by-child**  
**Confiança:** alta

## Limite do veredito

EMAIL-1 é um parent de produto/decomposição, não uma unidade de código. O GO
autoriza o handoff documental das child stories, cada uma com seu executor e
quality gate. Não autoriza implementar o parent diretamente, nem cria
`implementation.yaml`, código, conta AWS, domínio ou configuração SES.

## Evidências avaliadas

- `docs/stories/EMAIL-1/EMAIL-1.story.md` — status `Ready`, ACs de baseline,
  rastreabilidade e decomposição.
- `docs/prd-email-marketing-particular.md` — PRD aprovado para decomposição,
  requisitos FR/NFR, métricas e escopo.
- `docs/stories/epics/epic-email-marketing-particular/EPIC.md` — epic aprovado,
  sequência, dependências, riscos e gates.
- `docs/stories/EMAIL-1/spec/spec.md` — spec `Approved`, sem perguntas de
  produto bloqueantes e com implementação limitada às child stories.
- `docs/stories/EMAIL-1/spec/requirements.json` — JSON válido, decisões D-01 a
  D-12 e `openQuestions: []`.
- `docs/stories/EMAIL-1/spec/complexity.json` — `COMPLEX` 24/25, decomposição
  completa e status `approved-for-decomposition`.
- `docs/stories/EMAIL-1/spec/research.json` — fontes técnicas e claims de
  produto resolvidos; gates técnicos residuais explicitados.
- `docs/architecture/architecture.md` — stack RHub, service layer, Auth/RLS,
  Supabase local, CLI First e padrão de packages/migrations.
- `docs/stories/EMAIL-2.story.md` até `docs/stories/EMAIL-9.story.md` — arquivos
  canônicos em `docs/stories/`, todos com status `Ready`.

Validações executadas: `jq empty` passou para os três JSON da spec; inventário
confirmou as oito child stories no diretório canônico. Não foram executados
lint, typecheck, testes ou build porque nenhuma child story possui implementação
nesta rodada.

## Checklist de lifecycle (10/10)

| Critério                        | Resultado | Evidência                                                                          |
| ------------------------------- | --------- | ---------------------------------------------------------------------------------- |
| Título e objetivo               | PASS      | Parent delimita módulo particular e benefício do operador.                         |
| Descrição completa              | PASS      | Story, PRD e epic cobrem problema, valor e resultado esperado.                     |
| Acceptance criteria             | PASS      | Parent possui ACs de baseline; cada child possui Given/When/Then verificável.      |
| Escopo IN/OUT                   | PASS      | SaaS, SMTP próprio, canais extras e features não ratificadas estão fora.           |
| Dependências                    | PASS      | EMAIL-2–EMAIL-9 têm dependências explícitas e sem dependência para frente.         |
| Complexidade                    | PASS      | 24/25 continua válido; o risco é tratado pela decomposição.                        |
| Valor de produto                | PASS      | Single-user/RHub e metas de contatos/envios estão ratificados.                     |
| Riscos                          | PASS      | Entregabilidade, limite, duplicidade, privacidade e piloto possuem mitigação/gate. |
| Definition of Done              | PASS      | Epic e child stories definem tarefas, testes, gates e evidências requeridas.       |
| PRD/Epic/Architecture alignment | PASS      | Referências disponíveis e coerentes com os contratos das child stories.            |

## Checklist PO Master

| Categoria                 | Resultado | Evidência                                                                                            |
| ------------------------- | --------- | ---------------------------------------------------------------------------------------------------- |
| 1. Setup greenfield       | PASS      | PRD/epic, módulo no RHub, parent e mapa canônico disponíveis.                                        |
| 2. Infra/deploy           | PASS      | SES/subdomínio/piloto são sequenciados como gate antes de produção; stack existente referenciada.    |
| 3. Dependências externas  | PASS      | Conta AWS, DNS, identidade e eventos SES estão explicitados como ações do operador/gates do @devops. |
| 4. UI/UX                  | PASS      | Editor mínimo e formulário incorporável têm child stories, ACs, preview, acessibilidade e testes.    |
| 5. Responsabilidades      | PASS      | Cada child tem executor conhecido, quality gate diferente e `quality_gate_tools` não vazio.          |
| 6. Sequenciamento         | PASS      | EMAIL-2→EMAIL-9 ordenadas por dependência; CLI/service layer precede UI.                             |
| 7. Risco brownfield       | N/A       | Projeto classificado como greenfield; integração ao RHub está documentada.                           |
| 8. MVP scope              | PASS      | 15.000 contatos/envios, três entradas, três modos e limites estão fechados.                          |
| 9. Handoff                | PASS      | Files, tarefas, testes, fontes e agentes constam em cada child.                                      |
| 10. Pós-MVP/monitoramento | PASS      | Estados, métricas básicas, alertas, supressão, retenção e piloto estão definidos.                    |

## Matriz de child stories

| Story                        | Status | Executor → gate          | Prontidão documental                                                           |
| ---------------------------- | ------ | ------------------------ | ------------------------------------------------------------------------------ |
| EMAIL-2 — contatos/audiência | Ready  | @data-engineer → @dev    | PASS: CSV, manual, dedupe, inválidos, RLS, capacidade e testes.                |
| EMAIL-3 — SES/subdomínio     | Ready  | @devops → @architect     | PASS: onboarding, adapter, eventos, estados, sandbox e piloto.                 |
| EMAIL-4 — editor/templates   | Ready  | @ux-design-expert → @dev | PASS: blocos, variáveis, preview, persistência e spike.                        |
| EMAIL-5 — campanhas/limite   | Ready  | @dev → @architect        | PASS: filtros, agenda, estados, contador, alerta/bloqueio e idempotência.      |
| EMAIL-6 — formulário embed   | Ready  | @dev → @architect        | PASS: snippet, endpoint, origem, consentimento e validação.                    |
| EMAIL-7 — automações v1      | Ready  | @dev → @architect        | PASS: gatilhos/ações fechados, espera, runner e replay.                        |
| EMAIL-8 — transacional       | Ready  | @dev → @architect        | PASS: contrato, autenticação, idempotência, p95 e resultados.                  |
| EMAIL-9 — operação/piloto    | Ready  | @dev → @architect        | PASS: estados, supressão, descadastro, retenção, exportação/exclusão e piloto. |

## Rastreabilidade de decisões

As decisões D-01 a D-12 em `requirements.json`, o PRD e o parent convergem
para as child stories: RHub/single-user; capacidade e limite agregado;
Amazon SES/subdomínio; entradas; editor; automações; transacional; dedupe;
segmentação; estados; consentimento/proveniência; supressão, retenção,
exportação e exclusão. Não restam open questions de produto bloqueantes.

## Aderência constitucional

- **CLI First:** contratos/serviços/CLI aparecem antes da UI nas child stories.
- **Story-Driven:** todo incremento possui story própria, ACs e testes.
- **No Invention:** decisões de produto são do solicitante; escolhas físicas
  residuais estão delegadas ao executor/gate sem ampliar o contrato.
- **Quality First:** gates globais e gates específicos estão declarados; a
  execução de código ocorrerá somente nas child stories.

## Gates residuais não bloqueantes do baseline

- @architect deve revisar contratos físicos, runner/scheduler e idempotência
  antes da implementação das child stories correspondentes.
- @data-engineer define DDL/RLS sem ampliar os requisitos ratificados.
- @ux-design-expert valida o spike do editor e seu formato autoritativo.
- @devops executa conta AWS, DNS, identidade SES e piloto quando o operador
  fornecer acesso e subdomínio.
- @qa executa a validação de código após implementação.

Esses itens são gates normais das child stories e não invalidam a prontidão
documental do epic; não foram tratados como decisões de produto ausentes.

## Decisão de lifecycle

- Parent EMAIL-1: **Ready** como baseline/decomposição; não é unidade direta de
  implementação.
- Epic EMAIL: **Approved**.
- Child stories EMAIL-2–EMAIL-9: **Ready**, com handoff individual para os
  executores e quality gates declarados.
- `implementation.yaml`: não criado por escopo desta rodada.

## Arquivos criados/atualizados na correção

- `docs/prd-email-marketing-particular.md`
- `docs/stories/epics/epic-email-marketing-particular/EPIC.md`
- `docs/stories/EMAIL-1/EMAIL-1.story.md`
- `docs/stories/EMAIL-1/spec/spec.md`
- `docs/stories/EMAIL-1/spec/requirements.json`
- `docs/stories/EMAIL-1/spec/complexity.json`
- `docs/stories/EMAIL-1/spec/research.json`
- `docs/stories/EMAIL-2.story.md` até `docs/stories/EMAIL-9.story.md`
- Este relatório R2.

— Pax, equilibrando prioridades 🎯
