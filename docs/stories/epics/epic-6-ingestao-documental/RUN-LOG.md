# Epic 6 — Ingestão Documental, Warehouse de Fatos e Base de Conhecimento

> **Status:** `Done / QA PASS 10/10 — preflight Free de produção executado; expansão integral bloqueada por quota, sem publicação parcial`
> **Owner:** @pm (Morgan)
> **Created:** 2026-08-05
> **Product source:** requisitos confirmados pelo fundador nesta conversa e adendo do PRD v2.1.
> **Canonical story:** `docs/stories/6.1.ingestao-documental-e-base-conhecimento.story.md`

## Decisão de workflow

Este trabalho **não é um brownfield epic pequeno**: exige decisões de arquitetura, mudança de modelo de dados, pipeline de ingestão, segurança, operação e integração com a aplicação. Portanto, o fluxo correto foi o processo completo de produto/arquitetura, com adendo rastreável no PRD e stories sequenciadas. O contrato foi materializado nas migrations `0008`–`0015`, no pipeline local e nas rotas server-side. O dry-run integral, o piloto controlado/E5, o reset limpo e o gate QA foram executados. A medição Free remota continua condição de expansão, não de implementação local.

O Epic 6 está ratificado pelo @pm, implementado no ambiente local e encerrado pelo gate QA reproduzível **PASS 10/10**. Os relatórios arquitetural/PO anteriores são históricos e foram supersedidos pelo hardening das migrations 0013–0015 e pela integração em banco limpo. O piloto local não pretende substituir a medição Free de produção; essa é uma condição de expansão, não um concern de implementação.

## Objetivo do produto

Transformar o acervo administrativo e financeiro disponível nas raízes autorizadas do HD em uma camada pesquisável do RHub que ofereça, simultaneamente:

- busca documental e perguntas por significado (RAG);
- pesquisa por termos e metadados;
- fatos estratégicos e mensuráveis com proveniência, sem alterar os registros operacionais oficiais.

O resultado é uma fonte de consulta interna para o fundador e a diretora, processada somente localmente ou dentro do Supabase, preservando histórico e controles LGPD.

## Decisões de escopo ratificadas

| Tema | Decisão |
|---|---|
| Usuários | Somente fundador e diretora, ambos com acesso integral autenticado. |
| Fontes | `/Volumes/NO NAME/Backups/01_RH-CURSOS_ATUAL`, `/Volumes/NO NAME/Backups/02_RH-CURSOS_HISTORICO` e `/Volumes/NO NAME/Backups/05_FISCAL_NFE` autorizado em 2026-08-27. `03_PESSOAL` e `04_FOTOS` permanecem fora. |
| Primeira onda | Administrativo, Boletos, Contratos, Cursos, Declarações Optante Simples, Documentação, Documentos, Ficha de inscrições, Inscrições, Avaliações, Lista de presença, NFe (XML), Nota de Empenho, Propostas (PDF) e Relatórios Financeiros. |
| Prioridade posterior | Planilhas, Recibos, Agenda de Cursos, Cadastro, Justificativa de Preço e Professores; só entram após medição do piloto. |
| Processamento | Local ou Supabase; nenhum envio a API externa de OCR, LLM ou embeddings. |
| Versões | SHA-256 elimina duplicata exata; a versão mais recente é vigente; versões anteriores permanecem auditáveis. |
| Exclusões | Certificados, certificados digitais, chaves, credenciais, temporários e arquivos não classificados ficam bloqueados/quarentenados. |
| Escrita no RHub | A camada é somente pesquisável; fatos extraídos não promovem nem mutam automaticamente `cliente`, `venda`, `pagamento`, `despesa` ou demais tabelas operacionais. |
| Capacidade | O plano Free é somente para piloto com guarda de cota; o acervo integral não é compromisso deste epic. |

## Story map proposto

As quatro stories abaixo reduzem o risco da Story 6.1, que foi criada como um vertical slice XL. O @sm deve aplicar o refinamento final e preservar a rastreabilidade dos ACs já aprovados.

| Story | Entregável | Escopo principal | Dependências | Executor → gate |
|---|---|---|---|---|
| **6.1 — Fundação de ingestão e catálogo documental** | CLI/local control plane + inventário idempotente | dry-run, classificação, quarentena, SHA-256, versões vigentes, extração com estados explícitos e relatório de execução; sem fatos oficiais e sem UI | 1.2, 2.6; decisões iniciais de @architect | @data-engineer → @architect (`schema-review`, `replay`, `security-review`) |
| **6.2 — Warehouse de fatos e proveniência** | Modelo pesquisável de fatos | fatos de NFe, empenhos, propostas, contratos, boletos, inscrições, presença, avaliações e financeiro; confiança, localização, validação humana e links de origem | 6.1; catálogo de fatos definido por @data-engineer/@po | @data-engineer → @dev (`fact-lineage`, `integration-tests`, `validation-workflow`) |
| **6.3 — Knowledge base e busca híbrida** | Busca textual + vetorial com citações | chunks, full-text, embeddings locais/Supabase, filtros de categoria/período/sensibilidade/entidade e origem/página no resultado | 6.1; decisão de modelo/dimensão e contrato de consulta por @architect/@data-engineer | @data-engineer → @architect (`vector-review`, `query-contract`, `RLS-validation`) |
| **6.4 — Piloto, segurança e operação** | Piloto verificável e operável | RLS para os dois usuários, Storage privado ou referência no HD, guarda de cota Free, retomada, observabilidade, relatório de qualidade e perguntas reais | 6.1–6.3; 3.5 para integração; execução aprovada pelo @po | @dev → @architect (`quota-guard`, `RLS-integration`, `pilot-report`) |

### Refinamento executado pelo @sm (2026-08-05)

O sizing `XL` foi removido da 6.1 e o vertical slice foi reduzido à fundação de ingestão/catalogação. Os ACs de warehouse, knowledge search e operação foram redistribuídos sem alterar o contrato de produto:

| Story | Arquivo | Sizing | Entrega refinada | Status |
|---|---|---:|---|---|
| **6.1** | `docs/stories/6.1.ingestao-documental-e-base-conhecimento.story.md` | L (8) | CLI/control plane, dry-run, classificação/quarentena, SHA-256, versões, estados de extração, replay e relatório sanitizado | Done |
| **6.2** | `docs/stories/6.2.warehouse-de-fatos-e-proveniencia.story.md` | L (8) | catálogo de fatos, valores tipados, proveniência, confiança, validação humana e consulta sem mutação operacional | Done |
| **6.3** | `docs/stories/6.3.knowledge-base-e-busca-hibrida.story.md` | L (8) | documentos/chunks, FTS, embeddings registrados, busca text/semantic/hybrid, filtros e citações | Done |
| **6.4** | `docs/stories/6.4.piloto-seguranca-e-operacao.story.md` | M (5) | RLS, Storage privado/referência HD, quota guard, pausa/retomada, purge LGPD, relatório e decisão de expansão | Done |

Cada story contém ACs Given/When/Then, executor, quality gate, dependências, checklist, file list e referências aos requisitos/arquitetura. A 6.4 usa `@architect` como gate por tratar de RLS, Storage e operação; nenhum `@qa` é usado no frontmatter. ClickUp não está disponível neste ambiente; o backlog/story map permanece local e o aviso foi registrado aqui.

Os scores PO de 2026-08-08 (6/10, 5/10, 5/10 e 4/10) são registro histórico anterior ao hardening. O gate final exclusivo de qualidade do `@qa` confirmou **10/10 em todas as quatro stories** após reset limpo; o fechamento atual é `Done`.

### Story 6.5 — Inteligência de decisão e análise histórica (2026-08-25) — **PASS local; piloto Free priorizado em produção; aceite final pendente**

- Migration aditiva `0043_decision_intelligence.sql` validada em reset local, com schema `analytics`, catálogo inicial de seis indicadores, RLS/`FORCE RLS`, RPC de fatos e tabelas de snapshots, alertas, insights, cenários e decisões.
- CLI `npm run epic6:analysis` validado em dry-run com fixture sanitizada, incluindo fatos válidos e pendentes, relatório determinístico, tendência de +50%, alerta e insight rastreáveis.
- Publicação local com `--publish` validada e replay idempotente: repetição do mesmo fixture devolve o mesmo `run_id`, sem duplicar snapshots/alertas/insights.
- `npm run epic6:analysis -- catalog|resolve|report|trend|alert|scenario|decision` documenta a ordem CLI-first; API/painel são consumidores autenticados e não alteram o domínio operacional.
- Produção mantém a análise bloqueada até revisão humana: a página autenticada `/analise-historica` agora exibe a fila de fatos `pending` e usa exclusivamente o endpoint de validação com trilha append-only.
- A fila foi corrigida para agrupar por versão documental, usar `date_value`/data da NFe quando o fato financeiro não possui data própria, mostrar valores textuais e manter fatos já validados como contexto; as ações permanecem limitadas a `pending`.
- Foi corrigida a interpretação de valores decimais no XML NFe: o ponto decimal não é mais tratado como separador de milhar. O reparo de produção é auditável e idempotente: preserva o fato anterior como `rejected`, registra `warehouse.fact_correction_event` e cria o valor corrigido como `pending` para nova revisão humana.
- Unit/integration cobrem elegibilidade, cobertura, resolução, tendências, alertas, insights, replay, cenário, decisão humana e negação anon; falhas após criação de run são marcadas como `failed` com código sanitizado.
- Gates finais desta rodada: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `supabase db lint --local`, integrações core/capacity/documents/knowledge/email e acceptance local fake passaram.
- Acesso remoto/migration cloud permanece fora desta execução; aplicar em projeto remoto exige autorização explícita e sincronização das migrations anteriores.

#### Revalidação de produção — 2026-08-26/27

- A configuração versionada de `supabase/config.toml` foi sincronizada com o projeto `xgflyhqmossntnhrafuf`; a Data API passou a expor `private_ingestion`, `knowledge`, `warehouse` e `analytics`.
- A validação protegida confirmou anon negado no schema `analytics` e acesso técnico com service role ao catálogo. O healthcheck do Vercel respondeu `200` e `db=connected`.
- O projeto está no plano Supabase Free: 0,5 GB de banco incluído, 32,4 MB medidos após o piloto e Storage vazio. O preflight integral criou o run `728cf947-e1ab-49bd-8450-407beeb93910` com `status=quota_blocked`, `bytes_scanned=34.951.675.089` e `bytes_published=0`.
- A estratégia de capacidade foi implementada: `packages/knowledge/src/prioritization.ts` classifica fontes A/B/C, exclui extensões não suportadas, deduplica SHA-256 e aceita orçamento por bytes/arquivos/categoria; `scripts/epic6-prioritize.mjs` produz somente contagens sanitizadas.
- O modo curado por manifesto foi implementado: `npm run epic6:ingest -- --manifest=/caminho/bi-manifest.json` aceita uma lista fechada de `{rootKey, relativePath}` e SHA-256 opcional, rejeita duplicatas/traversal/digest divergente e não varre nem publica arquivos fora da lista. O exemplo versionado está em `docs/specs/epic6-bi-manifest.example.json`.
- O run `776fefb5-3907-4aa1-96c5-bfd77e669331` publicou 100 arquivos priorizados, 98 documentos, 3 fatos e 124 chunks, com 593.465 bytes; o run `1fab80dc-68ea-49b4-b264-c18858cd4254` publicou o lote `nfe_xml`, com 100 arquivos, 60 novos documentos, 472 fatos e 60 chunks, com 466.723 bytes. Ambos ficaram dentro da guarda de quota; o segundo terminou `completed`, sem falhas, e teve 40 replays idempotentes.
- Antes do reparo decimal, o estado consolidado era 158 documentos, 184 chunks e 475 fatos `pending`. Nenhuma análise histórica deve ser publicada antes da validação humana dos fatos; a tela ainda precisa de uma sessão autenticada do aplicativo RHub para o aceite como `gestor_interno`.
- A origem `05_FISCAL_NFE` foi integrada pela migration `0045_epic6_fiscal_source_root.sql`. A varredura recursiva foi evitada porque a origem contém um banco Derby; o manifesto curado publicou somente 1 XML fiscal no run `c0a8704f-e594-4f97-b608-a6286d3f097c`, gerando 8 fatos e 1 chunk, sem incluir arquivos internos do banco.
- O deployment de produção está `READY`, porém o registro de deployment informa `gitSource=null`; a conexão Git ou um workflow de deploy versionado é necessária para eliminar o caminho manual.
- O reparo `8ade16e6-18e7-47f0-83cd-ca2c1a60cbf1` corrigiu 120 fatos fiscais em 60 documentos. A verificação consolidada registrou 120 eventos de correção; os novos fatos permanecem `pending` e a análise continua sem publicação até a validação humana.

## Critérios de sucesso do Epic

O Epic só poderá ser considerado concluído quando houver evidência de que:

1. um dry-run identifica os candidatos das raízes autorizadas, bloqueia segredos/certificados e não publica conteúdo proibido;
2. repetir a mesma execução é idempotente e a regra de versão vigente é auditável;
3. o piloto extrai texto/dados com estados explícitos de sucesso, OCR necessário, formato não suportado e falha;
4. fatos mensuráveis têm documento, versão, localização, extrator, confiança e validação humana, sem mutar o domínio operacional;
5. consultas textuais e semânticas retornam resultado com origem e página/seção, respeitando filtros e versão vigente;
6. RLS nega acesso anônimo e limita o domínio aos dois usuários, sem `service_role` no browser;
7. a guarda do plano Free interrompe antes de exceder a cota e permite retomada sem duplicação;
8. o relatório do piloto mede cobertura, qualidade, erros, pendências, consumo e perguntas reais de verificação.

## Dependências e handoffs obrigatórios

- **@architect:** atualizar `docs/architecture/architecture.md` com a extensão conceitual para ingestão, warehouse, busca híbrida, política de binários e fronteiras de serviço. Decidir o contrato de consulta e os limites de arquitetura; não delegar DDL final.
- **@data-engineer:** ~~definir DDL, extensão vetorial, dimensão/modelo de embedding, índices, catálogo mínimo de fatos, níveis de sensibilidade e SQL/RLS somente após o handoff do @architect.~~ **Handoff documental concluído em 2026-08-05:** desenho físico e RLS registrados em `docs/architecture/epic-6-schema-design.md` e `docs/architecture/epic-6-rls-policies.md`; nenhuma migration/SQL/seed/código foi criado.
- **@sm:** refinar a Story 6.1 para o novo limite e criar 6.2–6.4 com ACs Given/When/Then, sizing, file list e dependências.
- **@po:** revalidação histórica de 2026-08-08 supersedida pelo gate QA final de 2026-08-08 e pela conclusão documental de 2026-08-10.
- **@dev:** corrigir os findings A-01–A-04 e M-01/M-02 por stories, sem ampliar o corpus.
- **@qa:** executar gate reproduzível em Supabase local sobre migrations limpas `0008`–`0012`; o gate arquitetural não substitui qualidade.

Dependências herdadas: Story 1.2 (autenticação), Story 2.6 (anexos/Storage) e Story 3.5 (testes de integração financeira). As tabelas operacionais e os indicadores existentes permanecem compatíveis e sem mutação automática.

## Blockers históricos para aceite do PO (superseded)

> Este bloco preserva a decisão do PO de 2026-08-08. Os findings técnicos A-01–A-04
> e M-01/M-02 foram encerrados pelo hardening das migrations 0013–0015 e pelo
> gate QA reproduzível PASS 10/10 de 2026-08-08. A única condição ainda aberta
> é a medição real do plano Free antes de expandir o corpus; ela não bloqueia a
> implementação local nem o encerramento do Epic.

1. **A-01 — publicação/versão/replay:** implementar publicação staged/atômica, troca segura de versão e replay reparador; provar nova versão e falha parcial em integração.
2. **A-02 — auditoria append-only:** impedir `UPDATE`/`DELETE` de `fact_validation_event` e `purge_event` inclusive via service role, com teste negativo.
3. **A-03 — quota:** reservar, revalidar e compensar por lote/Storage; até lá, o corpus permanece limitado ao piloto controlado.
4. **A-04 — expurgo:** cobrir documento, versão, fato, chunk e objeto de Storage, ou reduzir formalmente o AC/escopo antes de nova implementação.
5. **M-01/M-02 — busca/proveniência:** corrigir cursor/ranking textual e locator real de fatos, com testes reproduzíveis.
6. **Gate `@qa`:** reexecutar integração em Supabase local sobre migrations limpas, cobrindo RLS, service role, falha/replay, quota, purge, Storage e paginação.
7. **Decisões de produto:** aceitar catálogo/sensibilidades, manter `retention_until = null` até orientação e registrar `maintain/adjust/expand` somente com relatório por-run, avaliação de citações e consumo Free real.
8. **Carga integral:** os 14.194 arquivos/~34,95 GB e upload amplo de originais permanecem fora do escopo autorizado.

O relatório corrente é `docs/qa/validation-reports/VALIDATION-EPIC6-REVIEW-2026-08-08.md`. Os gates gerais atuais (`lint`, `typecheck`, `test`, `build`) passaram; a integração Epic 6 não foi reexecutada nesta revalidação porque o Supabase local estava inativo.

## Change Log

| Date | Version | Description | Author |
|---|---|---|---|
| 2026-08-05 | 0.1 | Epic 6 estruturado pelo @pm a partir dos requisitos confirmados pelo fundador; decidido o fluxo completo de produto/arquitetura, decomposição em 4 stories e critérios de sucesso. | @pm (Morgan) |
| 2026-08-05 | 0.2 | Status `Proposed / PM-Ratified — PO revalidation pending`; Story 6.1 deliberadamente permanece `Draft` até os handoffs técnicos e nova validação do @po. | @pm (Morgan) |
| 2026-08-05 | 0.3 | **Handoff @architect concluído:** arquitetura atualizada com fronteiras CLI/extração/Postgres/Storage/knowledge/app, fluxo CLI-first, contrato lógico de consulta/RPC, política de binários no Free, processamento local/Supabase, RLS/LGPD, observabilidade/replay/idempotência/rollback e compatibilidade operacional. DDL, SQL/RLS final, índices, catálogo físico e embedding permanecem com @data-engineer. | @architect (Aria) |
| 2026-08-05 | 0.4 | **Handoff @data-engineer concluído:** desenho físico de schemas/tabelas/estados/constraints, catálogo mínimo de fatos, proveniência/versionamento SHA-256, FTS/pgvector/chunking propostos, RPCs físicas, bucket privado, quota guard, retenção/expurgo LGPD, RLS, testes/replay e estratégia de migration/rollback registrados nos dois documentos de arquitetura. Sem SQL/migration/seed/código e sem conexão remota. | @data-engineer (Dara) |
| 2026-08-05 | 0.5 | **Refinamento @sm concluído:** 6.1 reduzida a fundação/catalogação (L/8), e criadas 6.2 warehouse/proveniência (L/8), 6.3 knowledge/busca híbrida (L/8) e 6.4 piloto/segurança/operação (M/5), todas Draft com ACs testáveis, dependências e gates. ClickUp indisponível; rastreabilidade local preservada. | @sm (River) |
| 2026-08-05 | 0.6 | Quality gate alinhado: 6.4 usa `@dev` → `@architect`; todas as stories têm CodeRabbit disabled notice e referências técnicas. | @sm (River) |
| 2026-08-05 | 0.7 | **Validação @po executada:** Story 6.1 permanece `Draft` com `NO-GO (6/10)` por decisões físicas/governança ainda não fechadas; relatório persistido em `docs/qa/validation-reports/VALIDATION-EPIC6-STORY6.1-2026-08-05.md`. | @po (Pax) |
| 2026-08-07 | 1.0 | **Implementação Epic 6 concluída:** migrations 0008–0012, ingestão idempotente com versionamento/extração, warehouse com validação e filtros, busca text/semantic/hybrid com E5 local opcional, RLS/Storage endurecidos, purge aprovado e integração Supabase local. Próximo gate: piloto com HD montado e medição do Free. | @data-engineer/@dev |
| 2026-08-08 | 1.1 | **Hardening pós-dry-run:** o volume apresentou AppleDouble `._*` com `ENXIO`; o scanner agora ignora metadados Finder e quarentena falhas de stat/open, reconhece aliases observados no acervo, verifica estabilidade do arquivo e registra replay por `parent_run_id`. O piloto integral aguarda nova montagem do HD. | @dev (Dex) |
| 2026-08-08 | 1.2 | **Relatório operacional implementado:** `npm run epic6:pilot-report -- --run-id=<uuid>` gera evidência sanitizada de cobertura, extração, fatos, artefatos, quota, perguntas e decisão PO, sem conteúdo documental. | @dev (Dex) |
| 2026-08-08 | 1.3 | **Dry-run real executado no HD:** 14.194 arquivos, 6.963 elegíveis, 116 quarentenados, 7.115 excluídos e 34.951.675.089 bytes; evidência sanitizada em `docs/research/epic-6-dry-run-2026-08-07.json`. Carga integral não publicada no Free. | @dev (Dex) |
| 2026-08-08 | 1.4 | **Piloto controlado corrigido (estado anterior à 1.8):** aliases canônicos cobrem todas as 14 categorias amostradas; 7 extrações bem-sucedidas e 7 falhas agora resultam em `completed_with_errors`, com `error_summary` no relatório sanitizado. Naquele momento, os embeddings aguardavam o provisionamento do E5 local, concluído posteriormente na entrada 1.8. | @dev (Dex) |
| 2026-08-08 | 1.5 | **Gate de qualidade ampliado:** quota `pause` agora permanece `paused` no relatório/run, diagnósticos de extrator não persistem caminhos/conteúdo, checksum de embedding usa SHA-256 completo e `npm test` inclui os testes unitários da knowledge; integração local ampliada passou. | @dev (Dex) |
| 2026-08-08 | 1.6 | **Build de produção verificado (estado anterior ao hardening de a11y):** `npm run build` passou e publicou as rotas server-side de busca, fatos e originais privados; os warnings de a11y registrados naquela execução foram encerrados pelo lint limpo de 2026-08-10. | @dev (Dex) |
| 2026-08-08 | 1.7 | **Pré-validação de publicação corrigida:** `scripts/epic6-ingest.mjs` agora verifica HD, quota e conectividade do Supabase antes de iniciar qualquer escrita; erros de DNS/credencial são falhos-fechados e sanitizados. | @dev (Dex) |
| 2026-08-08 | 1.8 | **Embedding E5 local provisionado e validado:** artefato ONNX q8 com manifesto/checksums, provider offline usando `dtype: q8`, Poppler instalado para extração PDF e piloto local confirmou 8 embeddings 384d, busca semântica/híbrida e quota `allow`. | @dev (Dex) |
| 2026-08-08 | 1.9 | **Saída operacional sanitizada:** stderr de `pdftotext` não contamina mais o JSON da CLI; PDFs inválidos continuam em `failed`/`needs_ocr` com códigos estáveis. | @dev (Dex) |
| 2026-08-05 | 0.6 | Gate da 6.4 alinhado para `@architect` (segurança/operação), mantendo `@dev` como executor; story map e nota de governança sincronizados. | @sm (River) |
| 2026-08-08 | 1.9.1 | **Registro histórico de revalidação do PO:** scores 6.1=6/10, 6.2=5/10, 6.3=5/10 e 6.4=4/10, todos NO-GO antes do hardening final; o piloto controlado foi reconhecido e a expansão ficou bloqueada. | @po (Pax) |
| 2026-08-10 | 2.0 | **Fechamento QA vigente:** migrations 0013–0015 e o gate `docs/qa/gates/EPIC6-QA-GATE-2026-08-08.md` encerraram os findings históricos com PASS 10/10. A revalidação PO 1.9.1 permanece preservada como histórico; só a medição Free real continua aberta para expansão do corpus. | @qa/@dev |
