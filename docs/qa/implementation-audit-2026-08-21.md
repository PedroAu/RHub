# Auditoria de implementação e documentação — 2026-08-21

> **Revisão incremental:** 2026-08-25 — CI, logs operacionais EMAIL, matriz de
> requisitos FR/NFR, stack, acessibilidade, links de design, prioridades P0/P1
> do EMAIL e configuração Vercel revalidados; o nome do
> artefato permanece canônico para a auditoria iniciada em 2026-08-21. A
> revalidação final desta continuação também inclui a timeline por contato do
> EMAIL-7, os File Lists do Epic 6 e os testes locais atualizados.
> A revisão seguinte dos checklists EMAIL-2–EMAIL-9 confirmou que as tarefas
> locais estão implementadas; a Story 6.5 foi implementada localmente com a
> migration `0043`, CLI, service layer, APIs, painel, replay e integração
> Supabase; a integração local foi reexecutada nesta sessão e
> os itens ainda abertos são carga de aceite, p95 em aceite, cadência externa
> e piloto. Os smokes autenticados do editor EMAIL-4 e do embed EMAIL-6, assim
> como o harness local fail-closed, foram concluídos nesta continuação.
> Lint, typecheck, testes e build foram repetidos em 2026-08-25 após essa
> revisão e permaneceram verdes. A rota `/health` também foi revalidada nesta
> continuação: query mínima, `no-store`, falha sanitizada e 3 regressões unitárias;
> o preview Vercel e o `/health` remoto continuam sem evidência.

## Veredito atual

O núcleo dos Epics 1–6 está implementado, com as lacunas de CRUD das Stories
1.4 e 3.1 e o pipeline da Story 2.4 corrigidos nesta rodada. O Epic 5 continua
deliberadamente misto: 5.2 e 5.3.1 estão concluídas; itens dependentes de dados,
homologação ou decisão de negócio permanecem Roadmap, sem funcionalidade
inventada.

O módulo EMAIL avançou materialmente, mas o MVP de e-mail ainda não pode ser
declarado concluído. Código, migrations/RLS locais, build e EMAIL-4 estão
verdes; ativação de cadência externa para os jobs (as rotas server-side locais
existem), carga de 15.000 em aceite, p95 no ambiente correspondente e gates
SES/DNS/piloto ainda precisam de evidência.

## Matriz — produto principal

| Área           | Estado comprovado                                                 | Pendência real                                                                                      |
| -------------- | ----------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Story 1.1      | Fundação, CI, `/health` sanitizado e gates locais                 | Preview Vercel e `/health` remoto não comprovados                                                   |
| Story 1.4      | CRUD de Turma/Entrega com exclusão fail-closed quando há vínculos | Nenhuma lacuna local conhecida                                                                      |
| Story 2.4      | Máquina de estados e pipeline visual nas seis etapas              | Nenhuma lacuna local conhecida                                                                      |
| Story 3.1      | CRUD web/domínio de custos diretos e despesas não diretas         | Nenhuma lacuna local conhecida                                                                      |
| Epics 3, 4 e 6 | Implementação, integrações locais e gates documentais coerentes; Story 6.5 Done/PASS local | Evidências externas específicas permanecem conforme as stories |
| Epic 5         | 5.2 e 5.3.1 Done; spike 5.5 concluiu NO-GO atual                  | 5.1 depende de amostra; 5.3/5.4 de decisões; 5.5 de homologação/certificado/fiscal; 5.6 está ADIADA |

## Matriz — EMAIL

| Story    | Estado     | Entregue nesta auditoria                                                                                                      | Gate restante                                          |
| -------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| EMAIL-2  | InProgress | Governança tipada, paginação 15k, auditoria, frequency cap, segmentos e harness fail-closed                                   | Carga 15k em ambiente de aceite                        |
| EMAIL-3  | InProgress | Receptor autenticado, correlação, hard/soft bounce, remetente estrito, estados terminais e replay por `event_key` preservados | DNS, sandbox, MessageId e piloto reais                 |
| EMAIL-4  | Done       | Editor e smoke 720/375, histórico publicado imutável, cascades controladas, APIs sanitizadas e gate QA PASS                   | Nenhuma lacuna local conhecida                         |
| EMAIL-5  | InProgress | Runner/preflight/quota/guards, test audience, retry, criação atômica, status terminal e smoke local do harness                | Ativar cadência externa e validar capacidade em aceite |
| EMAIL-6  | Done       | Snippet, submissão anônima estrita, CORS/rate limit, consentimento, owner scope, smoke real e gate arquitetural PASS          | Nenhuma lacuna local conhecida                         |
| EMAIL-7  | InProgress | CLI/lifecycle/timeline, três gatilhos, espera, claim/processing, replay, falha, variáveis, job due e guards                   | Ativar e observar a cadência externa                   |
| EMAIL-8  | InProgress | Variáveis, supressão/quota, erros seguros, lifecycle e métricas p50/p95/p99 no harness fake local                             | Relatório p95 em aceite e SES real                     |
| EMAIL-9  | InProgress | Filtros/tendências, joins owner-scoped, reengajamento, retenção auditável, alertas e descadastro CLI                          | Ativar cadência externa, SES/DNS e piloto              |
| EMAIL-10 | Draft/P1   | Backlog preservado                                                                                                            | Decisões FR-45–47 antes de implementação               |

## Documentação saneada

- README e contexto do framework agora descrevem a árvore e os comandos reais.
- O arquivo histórico `docs/architecture/project-analysis.md` foi preservado,
  mas marcado como obsoleto e apontando para as fontes canônicas.
- RUN-LOGs mantêm a cronologia e receberam um cabeçalho de estado atual; não
  foram apagadas evidências antigas.
- Claims incorretos de “EMAIL-2 a EMAIL-9 concluídas” e “GO para piloto” foram
  reabertos no parent e no parecer arquitetural.
- A arquitetura de e-mail diferencia alvo pesquisado de topologia as-built;
  pgmq/Cron/Edge não são tratados como provisionados.
- A mesma arquitetura agora distingue o spike pesquisado GrapesJS/MJML do
  editor por blocos local realmente entregue pela EMAIL-4.
- O inventário arquitetural foi corrigido para os nove workspaces atuais; o
  Painel/configuração ficam em `apps/web`/root e leituras server-side legadas
  diretas ao Supabase permanecem registradas como divergência conhecida.
- O relatório do piloto do Epic 6 agora escopa documentos, chunks, embeddings e
  modelos ativos aos artefatos da execução solicitada, evitando contaminação
  por runs anteriores.
- Stories receberam checklists, File Lists e Change Logs alinhados às mudanças.
- As stories 3.3 e 4.1–4.4 agora distinguem explicitamente os concerns
  históricos dos gates PASS emitidos após a Story 3.5, evitando que um parecer
  antigo seja lido como bloqueio atual.
- Os RUN-LOGs dos Epics 3 e 4 receberam uma seção de fechamento vigente; os
  carry-forwards das waves antigas continuam preservados como cronologia.
- A varredura de lifecycle não encontrou `CONCERNS` atuais em stories `Done`:
  as únicas ocorrências restantes estão explicitamente marcadas como históricas.
- Relatórios QA/PO anteriores sem contexto de supersessão receberam cabeçalhos
  históricos e links para os gates/revalidações vigentes, sem remoção de
  decisões ou evidências.
- A proposta LinkedIn WIS-15 foi marcada como arquivada/obsoleta, e o bloco
  inicial de NFR4 bloqueante do PRD agora aponta explicitamente para o waiver
  condicional vigente.
- Os brief/market-research B2C de 2026-06-23 também foram marcados como
  arquivados, preservando o contexto sem competir com o PRD interno vigente.
- A sessão de brainstorming B2C de 2026-06-23 foi marcada como arquivada e
  aponta para os resultados canônicos da redefinição interna de 2026-06-24.
- A política de dependências da arquitetura foi alinhada ao checkout real:
  manifests `package.json` são a fonte de verdade e não há `package-lock.json`
  versionado.
- A tabela de stack foi corrigida para refletir o as-built: Tailwind 3.4,
  Vitest 4.1, Radix UI Slot/componentes locais, estado React/URL e acesso
  server-side Supabase; Zustand, TanStack Query, React Testing Library e
  Playwright não são tratados como dependências ou cobertura instaladas.
- As notas técnicas das Stories 1.1, 1.3, 1.4 e 1.5 foram alinhadas a essa
  mesma stack; referências antigas foram mantidas apenas como contexto explícito,
  sem afirmar que componentes ou bibliotecas ausentes estão instalados.
- O roadmap do PRD EMAIL foi renumerado sem lacuna e a rastreabilidade P0/P1 de
  versionamento/duplicação foi corrigida para coincidir com as Stories EMAIL-4
  e EMAIL-5 vigentes.
- A Story 1.1 agora identifica o PASS de 2026-06-26 como gate histórico e
  separa a configuração CI versionada da evidência remota ainda ausente.
- O guia de frontend foi atualizado para o as-built: vendas, despesas, painel
  e editor/observabilidade de e-mail deixam de aparecer como telas futuras,
  sem ampliar o escopo aprovado.
- `vercel.json` foi corrigido para o schema suportado: `rootDirectory` e a
  lista `env` saíram do arquivo, o build da raiz mantém `apps/web/.next`, e
  Root Directory/variáveis ficaram explicitamente registrados como
  configurações externas do projeto Vercel.
- A referência de design canônica foi corrigida para
  `docs/design/frontend-design-guide.md`; a extração externa “Hugo
  Stawiarski” foi marcada como arquivada em `docs/design/README.md` sem remover
  nenhum artefato ou perder sua proveniência.
- O débito de labels da acessibilidade foi revalidado: não há ocorrências da
  regra `jsx-a11y/label-has-associated-control`, que agora bloqueia o lint;
  a ausência de `vitest-axe`/RTL permanece documentada como melhoria futura.
- O PRD foi sincronizado com o as-built da Story 3.4: o rateio de overhead
  existe como camada opt-in testada; somente a ativação por padrão permanece
  como decisão de produto aberta.
- A arquitetura foi sincronizada com esse mesmo estado: referências que diziam
  que a Story 3.4 estava apenas em backlog agora distinguem implementação
  opt-in da decisão de ativação padrão.
- O RUN-LOG do Epic 1 marca o carry-forward de migrations/CI/Auth como
  histórico encerrado, mantendo apenas o deploy Vercel e o `/health` remoto
  como evidências externas pendentes; o RUN-LOG do Epic 6 explicita que o
  registro PO NO-GO foi superseded pelo gate QA PASS 10/10 posterior.
- A varredura final de 113 documentos Markdown encontrou zero links relativos
  do RHub quebrados; as dez referências ausentes encontradas pertencem somente ao
  artefato bruto e arquivado `docs/design/inputs/page.md`, que usa links da
  fonte Hugo e não rotas do produto.
- A matriz JSON de requisitos da iniciativa EMAIL foi reconciliada com o PRD:
  o NFR-11 de preflight seguro (dry-run, checklist e confirmação explícita de
  test audience) e os FR-46/FR-47 de backlog P1 agora estão representados;
  a comparação automatizada fecha 60 identificadores PRD ↔ JSON sem faltas.
- A revisão dos 41 File Lists verificou 469 referências: 28 placeholders
  intencionais/globs pertencem a stories Roadmap ou listas agregadas, e nenhum
  caminho concreto está ausente no checkout.
- O artefato bruto de design externo continua explicitamente excluído dessa
  validação por usar links da fonte Hugo, não rotas do RHub.
- A revisão dos checklists encontrou itens abertos somente para gates de aceite
  ou externos (carga 15k, SES/DNS, Vercel, scheduler, p95 em aceite) ou para
  stories `Roadmap`/`Draft`; não há checkbox local de
  implementação pendente em story `Done`.
- O runner `scripts/run-email-integration.mjs` passou a preparar o banco
  efêmero e as chaves locais automaticamente; a evidência de integração local
  foi atualizada nesta revisão, sem transformar carga de aceite ou serviços
  externos em evidência local.
- O PRD principal deixou de tratar stack, plataforma web e Storage como
  hipóteses sem confirmação: o handoff arquitetural vigente é a fonte desses
  contratos; somente branding/UX e decisões de Fase 2 continuam abertas.
- A tabela de rotas da arquitetura foi completada com `/capacidade`,
  `/documentos`, `/email`, observabilidade, APIs EMAIL/knowledge e o formulário
  público protegido, que já existem no App Router as-built.
- O handoff de conhecimento deixou de apontar o provisionamento do E5 como
  próximo passo: o modelo ONNX q8 foi validado; permanecem apenas revisão do
  relatório, medição Free e decisão de expansão.
- O handoff histórico do schema base (migrations `0000`–`0006`) foi marcado
  como recorte de 2026-07-06, evitando que seja lido como inventário completo
  das migrations posteriores.
- Os blocos `BLOCKED` dos pre-push audits das Stories 1.3–1.5 foram
  reclassificados dentro das próprias stories como decisões históricas
  supersedidas; os gaps descritos continuam preservados como evidência, mas
  não aparecem mais como estado operacional vigente.
- O PRD deixou de registrar como pendentes o `prdSharded` e os checklists AIOX:
  `prdSharded: false` está vigente e os arquivos de checklist existem; a
  limitação registrada é somente a ausência do comando automatizado neste
  install.
- A arquitetura separa o aceite histórico de rate limiting genérico para o
  núcleo interno (ADR-12) da exceção pública já implementada no EMAIL-6, com
  allowlist/CORS e limite durável por fingerprint na migration `0031`.
- A lacuna documental/operacional do EMAIL-7 foi fechada localmente: o
  service layer e o CLI agora expõem a timeline agregada por contato com
  owner scope; a integração Supabase e a cadência externa continuam gates
  distintos.
- O EMAIL-9 agora referencia como entregue o runbook de onboarding SES, o
  checklist do piloto e o procedimento de rollback; DNS, sandbox, produção e
  piloto continuam evidências que somente o operador pode coletar.
- As revalidações PO R2/R3 do EMAIL receberam escopo temporal explícito:
  continuam como evidência válida de prontidão documental, mas não são usadas
  para afirmar implementação, integração, deploy ou piloto.
- Os changelogs das Stories 6.1–6.4 agora identificam as revalidações PO NO-GO
  como históricas/superseded pelo gate QA PASS 10/10; o File List resumido da
  Story 6.1 foi alinhado aos artefatos as-built, preservando a cronologia.
- Os guards server-side e o middleware de autenticação passaram a validar o
  usuário com `auth.getUser()`, preservando cookies em redirects e eliminando a
  confiança indevida em sessão não revalidada. A raiz também usa `getUser()`;
  o smoke autenticado redirecionou `/` para `/painel` sem o warning anterior.
- A EMAIL-4 recebeu gate QA PASS/score 100 e status Done após migrations
  incrementais `0040`/`0041`, regressões de imutabilidade publicada, cascades
  legítimas sem resíduos, teardown fail-closed e smoke autenticado desktop/mobile.
- Os Route Handlers EMAIL passaram a usar logger operacional com whitelist de
  códigos: exceções, mensagens, payloads, PII e segredos não são mais enviados
  ao console; regressões cobrem templates, jobs e receptor SES.
- O harness `npm run test:acceptance:email` foi implementado com confirmação
  explícita, transporte somente fake, isolamento de owners, limpeza verificada,
  relatório sanitizado e recusa de produção/SES. O smoke
  `local-smoke-20260825b` passou com 100 contatos, quota 500/500 em 150
  operações, 20 submissões fake (p95 418,22 ms) e zero resíduos, marcado como
  `local_readiness_only` e
  `acceptance_claim=false`; ele não substitui o aceite de 15.000.
- Em 2026-08-25, a integração Supabase foi reexecutada em banco limpo até a
  migration `0043`: Core 4 arquivos/23 testes, Capacity 1/4, Documents 1/4,
  Knowledge 2/3 e EMAIL 8/13 passaram; `supabase db lint --local` não encontrou
  erros.
- O PRD EMAIL agora registra as validações formais de PO e Arquitetura como
  concluídas documentalmente, sem converter essa aprovação em GO de MVP ou
  piloto; o parecer arquitetural foi sincronizado com as evidências locais.
- O smoke real da EMAIL-6 encontrou e fechou uma lacuna do middleware: a rota
  pública do formulário era redirecionada para `/login`. A allowlist agora
  libera somente `/api/public/email/forms/`; APIs vizinhas permanecem
  protegidas. A submissão no navegador retornou HTTP 200 e persistiu origem e
  consentimento no owner correto; o gate arquitetural passou e a story está Done.
- O workflow GitHub Actions agora executa explicitamente
  `npm run test:integration:email` após iniciar o Supabase local; a execução
  remota continua condicionada ao ambiente do repositório.
- A rota `/health` deixou de selecionar dados de perfil ou devolver mensagens
  internas do Supabase: responde somente `status`, `db` e timestamp, com
  `Cache-Control: no-store`; três testes cobrem conexão, erro do provider e
  exceção do cliente.
- As rotas da Knowledge (`facts`, busca híbrida e originais privados) deixaram
  de registrar `error.message`: uma whitelist de eventos operacionais cobre
  falhas e fallback de embedding, sem payload, caminho, texto documental ou
  PII; o logger tem regressão unitária.
- A EMAIL-7 agora cobre em integração `new_contact`, `tag_added` e
  `scheduled_date`, espera, claim atômico em `processing`, replay e falha
  persistida. O executor passou a aceitar corretamente a run reivindicada; a
  única pendência da story é a cadência externa observada.
- As coberturas locais adicionais das EMAIL-2/8/9 também foram fechadas e
  reexecutadas em banco limpo: recálculo determinístico de segmentos sem
  duplicidade, envio transacional autenticado com transporte fake/replay
  idempotente até `delivered`, e eventos/supressão/retenção/exclusão/alertas
  com isolamento por owner. Restam somente carga real de 15.000, p95 de
  aceite, SES/DNS, cadência externa e piloto.

## Gates executados nesta árvore

| Gate                                     | Resultado                                                                                                                                                                               |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `git diff --check`                       | PASS                                                                                                                                                                                    |
| `npm run lint`                           | PASS                                                                                                                                                                                    |
| `npm run typecheck`                      | PASS                                                                                                                                                                                    |
| `npm test`                               | PASS — web 233, knowledge 18, documents 6, email 58; testes condicionais permanecem ignorados conforme ambiente                                                                                  |
| `npm run build`                          | PASS — 30 páginas geradas; inclui `/analise-historica`, APIs de análise e jobs/templates EMAIL                                                                                                          |
| `npm audit --audit-level=high`           | PASS — 0 vulnerabilidades                                                                                                                                                               |
| `actionlint .github/workflows/ci.yml`    | PASS                                                                                                                                                                                    |
| Requirements PRD ↔ JSON                  | PASS — 60 identificadores FR/NFR comparados, sem ausências                                                                                                                              |
| `supabase db lint --local` + integrações | PASS — db lint sem erros; Core 4/23, Capacidade 1/4, Documentos 1/4, Knowledge 2 arquivos/3 testes e EMAIL 8/13; migration `0043` incluída                               |
| Acceptance local                         | PASS de prontidão — `local-smoke-20260825b`, 100 contatos, quota 500/500 em 150 operações, 20 submissões fake, p95 418,22 ms, isolamento e cleanup zero; não constitui aceite de 15.000 |
| Structure manual                         | PASS — 41 story files Markdown têm status/File List/evidência; as 13 stories do escopo desta auditoria e o backlog EMAIL-10 estão rastreados                                            |
| File List paths                          | PASS — os 41 File Lists das stories foram verificados contra o checkout; nenhum caminho de artefato inexistente foi encontrado                                                          |

## Gates não substituíveis localmente

1. O Docker/Supabase local foi iniciado e alinhado às migrations atuais em
   2026-08-25. `supabase db lint --local` passou sem erros e os runners
   reexecutaram Core, Capacidade, Documentos, Knowledge e EMAIL em banco limpo;
   o harness local passou em escala reduzida e fail-closed, mas a carga de
   15.000 contatos e a medição de capacidade em aceite continuam pendentes. A
   tentativa anterior que parou por ausência de credenciais fica
   preservada apenas como histórico; `npm run test:integration:email` agora
   prepara chaves efêmeras automaticamente quando não há ambiente externo.
2. O plano/cadência Vercel precisa ser confirmado antes de instalar o cron de
   alta frequência; o endpoint autenticado já existe.
3. Conta SES, subdomínio, SPF/DKIM/DMARC, saída do sandbox, aquecimento e piloto
   são ações externas do operador.
4. O p95 transacional precisa ser medido em ambiente de aceite, não inferido de
   unitários locais.
5. A CLI Vercel está autenticada como `pedro-2141`, mas a listagem read-only do
   time `rh-cursos-projects` não contém um projeto RHub nem um preview/`/health`
   correspondente; portanto nenhum deploy externo foi tratado como evidência.
   A rechecagem read-only de 2026-08-25 listou apenas `ester-lima-advocacia` e
   `ester-lima-cms-oauth` nesse time.
   O ambiente ainda não expõe credenciais/identificadores de Supabase remoto ou
   SES; as chaves usadas nesta sessão são exclusivamente efêmeras do Supabase
   local.

Até essas evidências existirem, o status correto é **implementação avançada com
gates operacionais abertos**, não “MVP concluído”.

## Decisão QA vigente

**CONCERNS** — a implementação local, RLS/migrations e os gates de regressão
estão verdes; a documentação não mantém claims de deploy/piloto sem
evidência. O goal não pode ser encerrado como totalmente concluído enquanto
carga de 15.000, cron externo, p95, DNS/SES, Vercel e piloto não forem
comprovados nos ambientes correspondentes.

A revisão automatizada cobriu o pacote EMAIL uma vez e gerou 30 achados. Os
críticos/altos confirmados foram corrigidos (identidade, consentimento, estados
terminais, owner scope, atomicidade, claim concorrente, test-send e persistência
de `MessageId`). Uma segunda iteração foi impedida pelo rate limit do plano; a
triagem final foi manual e os gates completos foram repetidos depois das
correções.
