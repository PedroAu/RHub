# Revalidação arquitetural — Plataforma particular de e-mail

**Data:** 2026-08-24; revalidado em 2026-08-25  
**Escopo:** PRD EMAIL-1, arquitetura, EMAIL-2 a EMAIL-10 e as-built atual  
**Revisor:** @architect (Aria)  
**Decisão:** **CONCERNS — revisão formal comprovada; arquitetura local aceita, piloto bloqueado**

Este parecer é a leitura arquitetural vigente e substitui somente as afirmações
de estado operacional de
`docs/qa/architecture-review-email-2026-08-21.md`. O relatório anterior
permanece como histórico. Esta revalidação não altera PRD, stories, lifecycle ou
veredito de QA/PO.

## Veredito objetivo

1. A revisão arquitetural formal está comprovada: existe arquitetura canônica
   assinada por `@architect`, parecer histórico e esta revalidação contra PRD,
   stories, código, migrations e gates atuais. Isso fecha a atividade documental
   de revisão, mas não equivale a `GO` para piloto.
2. A fronteira arquitetural permanece adequada: `packages/email` concentra o
   domínio; Next.js expõe adaptadores server-side; Supabase/PostgreSQL mantém o
   backlog durável e RLS; SES fica isolado atrás de adapter; CLI/API precedem as
   UIs de autoria e observabilidade.
3. Migrations `0020`–`0041`, RLS e integrações EMAIL locais estão comprovadas.
   As notas de 21/08 que ainda tratavam toda integração Supabase como pendente
   estão superadas.
4. EMAIL-4 recebeu gate QA `PASS` e EMAIL-6 recebeu gate arquitetural `PASS`;
   ambas estão `Done`. As migrations `0040`–`0041` preservam o histórico
   publicado imutável e permitem apenas cascades legítimos do agregado/owner. As
   demais stories do MVP mantêm seus lifecycles enquanto faltarem as evidências
   abaixo. EMAIL-10 continua `Draft/P1` e não bloqueia o MVP.

## Revalidação incremental — 2026-08-25

- Os logs operacionais EMAIL agora passam pelo contrato tipado
  `EmailOperationalEvent`, em
  `apps/web/src/lib/email-operational-log.ts`. Os adaptadores HTTP registram
  identificadores estáveis de evento sem repassar exceções cruas, payloads ou
  mensagens internas ao console; os testes das rotas verificam explicitamente
  que as mensagens das exceções simuladas não aparecem nos logs.
- O workflow versionado `.github/workflows/ci.yml` executa
  `npm run test:integration:email` após as integrações core/capacity/documents/
  knowledge e antes do lint do banco. A integração EMAIL deixa, portanto, de
  depender somente de execução local como gate contínuo do checkout.
- As contagens globais vigentes permanecem web 227, knowledge 12, documents 6 e
  email 58, totalizando 303 testes executados e 45 condicionais ignorados. Esta
  revalidação não amplia o aceite operacional: os gates externos descritos
  abaixo permanecem inalterados.

## Evidência as-built e gates restantes

| Story    | Evidência comprovada no checkout                                                                                                                                                                         | Evidência ainda necessária                                                                                                                            |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| EMAIL-2  | Contatos, CSV, RLS, auditoria, preferências, frequency cap e segmentos passam em integração local; o harness persistiu 100 contatos com isolamento e cleanup sem resíduos no smoke local.                | Carga reprodutível de 15.000 contatos no ambiente de aceite.                                                                                          |
| EMAIL-3  | Adapter SES fail-closed, receptor autenticado, correlação/idempotência e runbook existem.                                                                                                                | Projeto AWS/SES, subdomínio, SPF/DKIM/DMARC, sandbox, `MessageId`/eventos reais e piloto.                                                             |
| EMAIL-4  | **Done / QA PASS:** editor, smoke autenticado desktop/mobile, versões publicadas imutáveis, current version, cascades e teardown passam com migrations `0040`–`0041`.                                    | Nenhuma pendência no escopo da story; gates transversais do MVP não reabrem EMAIL-4.                                                                  |
| EMAIL-5  | Campanhas, snapshot, preflight, test audience, quota atômica e job `due` passam localmente; o harness reservou quota 500 em 150 operações concorrentes sem falha.                                        | Capacidade de 15.000 sob carga no ambiente de aceite e cadência externa implantada/observada.                                                         |
| EMAIL-6  | **Done / Architecture Gate PASS:** snippet sem segredo, middleware público estrito, POST anônimo HTTP 200, owner scope, origem/consentimento `embed`, CORS/rate limit e console limpo estão comprovados. | Nenhuma pendência no escopo da story; gates transversais do MVP não reabrem EMAIL-6.                                                                  |
| EMAIL-7  | Catálogo fechado, lifecycle/timeline, `new_contact`, `tag_added`, `scheduled_date`, espera, claim `processing`, replay e falha passam em integração local completa.                                      | Ativação e observação da cadência externa.                                                                                                            |
| EMAIL-8  | Contrato autenticado, idempotência, quota, supressão e estados passam; o smoke local mediu 20 submissões com transporte fake (`p95=503,02 ms`) sem falhas.                                               | Execução/relatório p50/p95/p99 no ambiente de aceite com capacidade integral; p95 deve ser `<= 2 min`. SES real é gate separado de transporte/piloto. |
| EMAIL-9  | Observabilidade, retenção auditável, supressão, alertas e reengajamento passam localmente.                                                                                                               | Cadência externa de retenção, SES/DNS e piloto controlado.                                                                                            |
| EMAIL-10 | Backlog P1 preservado, sem código autorizado.                                                                                                                                                            | Refinamento/decisão de produto somente após dados do MVP.                                                                                             |

## Decisão sobre tooling de aceite

O runner explícito foi implementado em `scripts/run-email-acceptance.mjs`, com
contratos de segurança em
`packages/email/tests/support/acceptance-harness.ts`, teste de integração
dedicado e comando `npm run test:acceptance:email`.

Um harness parametrizado e seguro é **evidência de implementação necessária e
rastreável**, não infraestrutura nova nem requisito inventado:

- EMAIL-2 AC1, Task 6 e Testing exigem persistência/consulta de 15.000 contatos;
- EMAIL-5 AC4, Task 5 e Testing exigem capacidade/concorrência no teto agregado;
- EMAIL-8 AC4, Tasks 4–5 e Testing exigem fixture representativa e relatório
  p50/p95/p99 em ambiente de aceite.

A forma concreta do runner não foi prescrita pelas stories. O mecanismo atual
materializa a decisão arquitetural mínima como runner parametrizado que:

- opera apenas contra ambiente explicitamente marcado como teste/aceite;
- falha fechado se detectar transporte SES real ou configuração de produção;
- usa fixtures determinísticas, proprietário isolado e limpeza controlada;
- mede a carga de contatos/quota e a latência autenticada com
  transporte fake, sem inventar Queue/Cron/Edge Function;
- produz evidência sanitizada e repetível, incluindo contagens, falhas e
  percentis p50/p95/p99.

O smoke `output/email-acceptance/local-smoke-20260825b.json` passou com 100
contatos, quota 500/150 operações, 20 submissões fake, p95 de 418,22 ms,
isolamento entre owners e cleanup com zero resíduos. O artefato declara corretamente
`evidence_scope=local_readiness_only`, `acceptance_claim=false` e capacidade
integral não coberta. Portanto o runner demonstra prontidão local, mas o PASS
autoritativo de 15.000 contatos/quota e p95 continua sendo a execução integral
no ambiente de aceite definido pelas stories. SES/DNS/piloto reais permanecem
gates operacionais separados.

## Gates e evidências vigentes

| Gate                                       | Resultado vigente em 2026-08-25                                                                                  |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------- |
| `npm run lint`                             | PASS, sem warnings/erros ESLint.                                                                                 |
| `npm run typecheck`                        | PASS para web e `packages/email`.                                                                                |
| `npm test`                                 | PASS global final: web 227, knowledge 12, documents 6, email 58; 303 executados e 45 condicionais ignorados.     |
| `npm run build`                            | PASS: 27 páginas/rotas geradas, incluindo EMAIL.                                                                 |
| `npm run test:integration:email`           | PASS vigente: 8 arquivos, 13 testes, banco local recriado até a migration `0041`; comando incluído no CI.        |
| Gate focado EMAIL-6                        | PASS reexecutado: 3 arquivos/13 testes, lint e typecheck verdes.                                                 |
| Smoke do acceptance harness                | PASS local: 100 contatos, quota 500, 20 transacionais fake, isolamento e cleanup zero; `acceptance_claim=false`. |
| `supabase db lint --local --level warning` | PASS: nenhum erro de schema.                                                                                     |

Esses gates comprovam o checkout local e os smokes da EMAIL-4/EMAIL-6, não a
carga integral, o ambiente de aceite, deploy/cadência, serviços AWS/SES, DNS ou
piloto.

## Gates operacionais externos e gaps de evidência local

**Externos:** confirmação do plano/cadência e deploy do scheduler; projeto
AWS/SES na Região selecionada; domínio/subdomínio e DNS; saída do sandbox;
eventos SES reais; aquecimento, piloto e rollback observado; execução de carga e
latência no ambiente de aceite.

**Gaps locais anteriormente abertos:** o smoke autenticado do editor, o smoke
do embed e a cobertura completa dos três gatilhos/espera/replay/falha estão
comprovados. O runner seguro já está implementado; sua execução reduzida local
não substitui a execução integral em aceite. A cadência da EMAIL-7 continua
externa ao checkout.

## Obsolescência documental do PRD

O checklist e os próximos passos do PRD estão parcialmente obsoletos diante das
evidências posteriores, embora o contrato FR/NFR continue vigente:

- `Validação formal do @po` já é comprovada pela revalidação PO R3, com GO
  documental 10/10.
- `Revisão arquitetural do @architect` já é comprovada pela arquitetura, pelo
  parecer histórico e por esta revalidação; o resultado técnico continua
  `CONCERNS`, não `GO` de piloto.
- próximos passos 1–3 (PO, arquitetura e decomposição) já foram executados;
- o passo 4 (AWS/SES/domínio) permanece externo e aberto;
- o passo 5 está substancialmente implementado, mas continua aberto até os
  gates de aceite, cadência e piloto acima.

A correção desses checkboxes/next steps pertence às autoridades de produto e de
story. Este parecer não edita o PRD nem as stories.

## Parecer final

**Arquitetura local aceita com concerns operacionais.** Não foi encontrado
desvio estrutural que exija redesenho ou nova infraestrutura. Não liberar o
piloto nem declarar o MVP concluído até existir evidência dos gates rastreáveis.
O próximo trabalho elegível é executar o harness com 15.000 contatos/quota e
amostragem p50/p95/p99 no ambiente de aceite. Scheduler/cadência,
provisionamento AWS/SES/DNS e piloto dependem do operador/ambiente.

— Aria, arquitetando o futuro 🏗️
