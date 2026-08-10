# Revisão Arquitetural Formal — Epic 6

> **Registro histórico supersedido (2026-08-10):** os findings deste review foram
> corrigidos pela migration `0013_epic6_integrity_guards.sql` e pelo hardening do
> pacote `@rhub/knowledge`. O gate final reproduzível em
> `docs/qa/gates/EPIC6-QA-GATE-2026-08-08.md` confirmou **PASS 10/10**, sem findings
> CRITICAL/HIGH. Este documento é mantido somente para preservar a auditoria da
> revisão inicial.

**Data:** 2026-08-08
**Revisor:** @architect (Aria)
**Escopo:** Stories 6.1–6.4; adendo do PRD e arquitetura; `RUN-LOG`; migrations `0008`–`0012`; `packages/knowledge`; CLIs, rotas server-side, testes e evidências do piloto.
**Tipo de gate:** arquitetura, segurança e prontidão operacional; não substitui o veredito exclusivo de qualidade do `@qa`.
**Veredito:** **CONCERNS**
**Decisão:** arquitetura-base aceita somente de forma condicional. Não promover as Stories 6.1–6.4 para `Done`, não aprovar expansão do corpus e não publicar a carga integral enquanto os findings HIGH e as condições de aceite deste relatório permanecerem abertos.

## 1. Resumo executivo

O Epic 6 preserva corretamente as decisões estruturais centrais: é CLI-first, adiciona bounded contexts separados (`private_ingestion`, `knowledge`, `warehouse`), não grava no domínio operacional, mantém processamento documental/embedding offline, aplica RLS/FORCE RLS, usa bucket privado e registra proveniência, estados explícitos, quota e expurgo.

O desenho, entretanto, ainda não fecha suas invariantes mais críticas no caminho de falha. A publicação promove versões antes da conclusão de chunks, embeddings e fatos; uma nova versão do mesmo documento pode colidir com o índice de versão corrente; e o replay interrompe cedo ao encontrar uma versão marcada como publicada, mesmo que a publicação anterior tenha sido parcial. Isso contraria a garantia arquitetural de que a versão vigente só avança após verificação.

Também há lacunas entre contrato e implementação em auditoria append-only, guarda de cota por lote, expurgo por alvo/Storage, paginação estável, ordenação textual, localização de fatos e evidência do piloto. O piloto controlado comprova o vertical slice e a execução offline, mas não comprova ainda a capacidade real do plano Free nem a qualidade das citações exigida para decidir expansão.

## 2. Matriz de conformidade

| Dimensão | Resultado | Evidência principal |
|---|---|---|
| CLI First | PASS | Fluxo iniciado pelo CLI e independente de UI em `architecture.md:145-163`; `scripts/epic6-ingest.mjs:45-72`. |
| Isolamento do domínio operacional | PASS | Novos schemas em `0008:12-16`; busca estática não encontrou DML nas tabelas operacionais; fronteira explícita em `architecture.md:216-220`. |
| Classificação/quarentena antes de conteúdo | PASS | `ingestion.ts:40-87`; `classifier.ts:57-101`; symlinks ignorados e arquivo aberto com `O_NOFOLLOW`. |
| Processamento offline | PASS | Remotos desabilitados em `embeddings.ts:29-39`; extratores locais em `extraction.ts:19-56`; nenhuma API externa de conteúdo observada. |
| RLS e fronteira server-side | PASS com ressalvas | FORCE RLS e policy gestor em `0008:454-470`; Storage direto removido em `0012:20-26`; rotas usam sessão server-side. Auditoria DB ainda não é imutável (A-02). |
| Idempotência/replay | CONCERNS | Constraints de dedupe existem, mas publicação parcial e rotação de versão não são recuperáveis de forma determinística (A-01). |
| Quota Free | CONCERNS | Decisão fail-closed existe, porém ocorre uma única vez antes de todo o loop e sem reserva/revalidação por lote (A-03). |
| Busca e citações | CONCERNS | FTS/vetor/filtros existem; cursor, ranking textual e locator de fatos não cumprem integralmente o contrato (M-01/M-02). |
| Expurgo LGPD | CONCERNS | Documento deixa de aparecer na busca, mas os demais alvos e remoção de objeto Storage não estão implementados (A-04). |
| Evidência de piloto/aceite | CONCERNS | Dry-run e piloto controlado existem; falta medição Free real e evidência verificável de qualidade/citações (M-04). |

## 3. Findings HIGH

### A-01 — Publicação e promoção de versão não são atômicas; replay pode perpetuar estado parcial

**Impacto:** integridade e disponibilidade da knowledge base; bloqueia aceite das Stories 6.1 e 6.3.

**Evidências:**

- A versão de origem é marcada `current` e versões irmãs são rebaixadas antes da extração/publicação (`packages/knowledge/src/publisher.ts:131-158`).
- `knowledge_document_version` é inserida como `published/is_current=true` antes de publicar chunks, embeddings e fatos (`publisher.ts:196-204` versus `206-239`).
- Em uma nova versão do mesmo documento, a inserção `is_current=true` acontece antes de desativar a versão corrente anterior. Isso pode violar o índice parcial único `knowledge_document_current_uq` (`0008:425`) e impedir a atualização.
- Uma falha depois da criação da versão é capturada no nível do arquivo (`publisher.ts:266-282`), sem transação ou compensação.
- No replay, a simples existência de uma versão `published` faz o pipeline retornar como `replayed`; apenas embeddings existentes são backfilled, enquanto chunks/fatos ausentes não são reconstruídos (`publisher.ts:168-172`).
- A arquitetura exige que a versão vigente avance somente após verificação e que replay não duplique nem perca evidência (`architecture.md:208-214`; `epic-6-schema-design.md:424-425`).

**Cenários de falha:**

1. atualização de conteúdo no mesmo caminho lógico falha no índice de versão corrente e deixa `source_file_version` e `knowledge_document_version` desalinhadas;
2. erro no embedding ou fato após o primeiro chunk deixa uma versão publicada incompleta;
3. replay posterior considera essa versão concluída e não repõe artefatos faltantes;
4. falha de extração de uma versão mais nova pode retirar a versão anterior da busca antes de uma substituta verificável estar pronta.

**Correção exigida:** implementar publicação staged/atômica por documento (transação/RPC controlada ou estados `candidate/processing/verified`), publicar artefatos antes da troca de ponteiros correntes, fazer a troca de versão em uma única operação e tornar o replay capaz de reconciliar/continuar artefatos pendentes. Adicionar testes de nova versão no mesmo root, falha injetada em chunk/embedding/fato e replay reparador.

### A-02 — Eventos declarados append-only não têm proteção de banco contra UPDATE/DELETE

**Impacto:** quebra da trilha de auditoria de validação e LGPD; bloqueia aceite das Stories 6.2 e 6.4.

**Evidências:**

- O contrato exige `fact_validation_event` e `purge_event` append-only e afirma que alterações são rejeitadas (`epic-6-schema-design.md:73`, `194-203`, `355-357`; `epic-6-rls-policies.md:30-42`).
- A migration apenas exclui essas tabelas do trigger de `updated_at` (`0008:383-400`); não cria trigger de imutabilidade.
- O `service_role` recebe `SELECT, INSERT, UPDATE, DELETE` em todas as tabelas dos três schemas (`0010:5-13`) e bypassa RLS.
- Já existe no projeto um padrão de guard append-only por trigger para `transicao_status` (`0003_sales_core.sql:256-270`), mas ele não foi aplicado ao Epic 6.

**Correção exigida:** adicionar guard DB-side que rejeite UPDATE/DELETE em `fact_validation_event` e `purge_event` (e avaliar `quota_snapshot`), inclusive sob credencial de pipeline, com exceção somente se houver fluxo LGPD formal e transacional equivalente ao padrão da migration `0007`. Cobrir tentativa de adulteração via service role em teste de integração.

### A-03 — Guarda de cota não é transacional por lote nem revalidada durante a publicação

**Impacto:** risco de exceder o guard do plano Free; bloqueia qualquer expansão além do piloto controlado.

**Evidências:**

- O contrato requer estimativa, reserva, revalidação antes de upload, liberação em falha e pausa por lote (`epic-6-schema-design.md:177-192`; Story 6.4 AC3 em `6.4...story.md:68-72`).
- O CLI exige cinco medições e falha fechado quando ausentes (`scripts/epic6-ingest.mjs:55-68`).
- A implementação decide quota uma única vez antes de processar todos os arquivos (`publisher.ts:243-265`) e depois percorre o corpus sem nova medição (`266-286`).
- Não existe reserva persistida/liberação; `quota_snapshot` registra apenas uma estimativa. O delta DB padrão usa `bytesScanned` e o delta Storage padrão é zero (`publisher.ts:249-263`), sem medir overhead real de linhas, FTS, vetores e HNSW.

**Correção exigida:** definir lote limitado, persistir reserva/consumo, revalidar antes de cada lote e antes de Storage, liberar/compensar em falha e pausar sem promover publicação parcial. Até isso existir, manter o piloto pequeno e impedir a carga integral.

### A-04 — Expurgo implementado cobre apenas documento e não remove objeto do Storage

**Impacto:** não cumpre o procedimento por alvo descrito na Story 6.4; risco residual de retenção de binário após expurgo.

**Evidências:**

- O modelo aceita `document`, `version`, `fact`, `chunk` e `storage_object` (`0008:47-54`; `purge.ts:8-9`).
- Só existe executor para documento (`packages/knowledge/src/purge.ts:30-73`). Não há executor de versão, fato, chunk ou objeto.
- `executeDocumentPurge` invalida texto/chunks/fatos, mas não remove `storage_object_path` nem chama Storage; registra apenas `deleted_content` (`purge.ts:41-70`).
- A Story 6.4 AC4 exige expurgo conforme o alvo e que conteúdo/referências deixem de ser retornados (`6.4...story.md:74-78`). O desenho prevê `storage_removed` e remoção de objeto não sujeito a retenção (`epic-6-schema-design.md:194-203`, `411-418`).

**Correção exigida:** implementar runners autorizados e idempotentes por alvo, incluindo remoção/verificação do objeto Storage quando aplicável, eventos por ação e testes de replay que provem não ressurreição. Alternativamente, o PO deve reduzir formalmente o AC/escopo antes do aceite; não é válido considerar os alvos não implementados como concluídos.

## 4. Findings MEDIUM

### M-01 — Contrato de paginação e ranking de busca não é estável em todos os modos

- O cursor contém apenas `published_at`, enquanto a ordenação desempata também por `chunk_id` (`0012:126-131`). Chunks da mesma versão compartilham timestamp; a página seguinte usa `< published_at` e pode pular os demais resultados daquele documento.
- Em modo `text`, o segundo termo de ordenação é zero porque o CASE só ranqueia texto para `semantic/hybrid` (`0012:127-130`). O filtro textual funciona, mas o modo textual não ordena por `text_score`.
- A API propaga um cursor string simples e não possui cursor composto (`repository.ts:30-35`; rota de busca `:39-42`).

**Ação:** usar cursor composto compatível com toda a ordenação (scores normalizados + timestamp + id, ou estratégia documentada) e ordenar text mode por `text_score`. Testar múltiplos chunks com mesmo `published_at`, limites pequenos e continuidade sem perda/duplicação.

### M-02 — Proveniência de fatos aponta sempre para o primeiro locator do documento

- A extração de fatos não retorna offset/localização (`facts.ts:31-77`).
- Ao persistir cada fato, o publisher seleciona o primeiro `source_locator` da versão, independentemente de onde o valor foi encontrado (`publisher.ts:220-237`).

Isso pode produzir uma citação formalmente válida, mas materialmente incorreta para fatos encontrados em chunks posteriores. **Ação:** carregar offset/locator no resultado da extração e persistir o locator correspondente; até lá, declarar localização como indisponível em vez de apontar para o início do documento.

### M-03 — HNSW foi criado antes do gate de medição previsto pela arquitetura

- A migration cria HNSW incondicionalmente (`0008:429`).
- O desenho e a própria story dizem que HNSW só deve ser ativado após medir o piloto/Free (`epic-6-schema-design.md:288`, `401`, `444`; `epic-6-rls-policies.md:88`; Story 6.3 `:105`).

**Ação:** registrar decisão arquitetural explícita baseada em bytes/planos de execução ou mover a criação para migration posterior condicionada. Não assumir que o índice cabe no corpus integral.

### M-04 — Evidência atual não sustenta ainda decisão de expansão do corpus

- O dry-run real prova inventário somente leitura de 14.194 arquivos e 34,95 GB (`epic-6-dry-run-2026-08-07.json:3-16`).
- O piloto E5 prova 15 elegíveis, 8 extrações, 8 embeddings e estado `completed_with_errors`, mas o snapshot informa uso DB/Storage igual a zero e execução no Supabase local (`epic-6-pilot-report-e5-2026-08-07.json:160-195`; smoke `:5`). Isso não mede capacidade real do projeto Free.
- O smoke registra apenas quantidade e categoria do topo; não registra, mesmo sanitizada, presença/correção de origem, página/seção ou avaliação das perguntas (`epic-6-search-smoke-e5-2026-08-07.json:9-19`).
- `buildPilotReport` conta documentos/chunks/embeddings globalmente, não por run (`pilot-report.ts:73-77`), o que pode contaminar relatórios após múltiplas execuções.

**Ação:** executar amostra aprovada com uso real medido do projeto Free (ou fornecer decisão formal de permanecer apenas local), escopar todos os artefatos ao `run_id` e registrar avaliação sanitizada de cada pergunta/citação. O estado `pending_po_review` deve permanecer.

### M-05 — Cobertura de integração não testa os caminhos arquiteturalmente mais arriscados

O teste existente cobre publicação feliz, replay idêntico, rotação de embedding, negativa anon/não gestor, validação e purge de documento (`integration.test.ts:15-125`). Não cobre:

- nova versão diferente no mesmo caminho/root;
- falha injetada após promoção e replay reparador;
- UPDATE/DELETE dos eventos append-only via service role;
- cursor/paginação com timestamps empatados;
- correção do locator do fato;
- signed URL positivo com checksum/objeto realmente publicado;
- expurgo de versão/fato/chunk/storage object;
- revalidação de quota durante múltiplos lotes.

Além disso, `npm test` padrão executa apenas o teste unitário knowledge; a integração depende de `EPIC6_INTEGRATION=1` e Supabase local (`package.json`; `integration.test.ts:12-15`). **Ação:** transformar os cenários acima em gate reproduzível e registrar a execução na revisão de QA.

## 5. Findings LOW / higiene documental

### L-01 — Estado do RUN-LOG está desatualizado em relação às próprias evidências

O cabeçalho e a decisão de workflow dizem que o piloto aguarda HD montado (`RUN-LOG.md:3`, `11`), mas o changelog registra dry-run real, piloto controlado e piloto E5 (`RUN-LOG.md:111-117`). Distinguir claramente: inventário integral concluído, piloto controlado concluído, medição real do Free/decisão de expansão pendente.

### L-02 — Gates e executor documental não estão sincronizados

`architecture.md:645` aponta gate `@qa` para 6.4, enquanto a story usa `@architect` (`6.4...story.md:25-27`). O `RUN-LOG:61` enfatiza ausência de `@qa`. A revisão arquitetural é válida, mas o veredito de qualidade continua exclusivo do `@qa` pela Constituição. Sincronizar o fluxo sem substituir autoridades.

### L-03 — Relatos de teste excedem o que está demonstrado no teste versionado

`epic-6-rls-policies.md:103-123` declara, entre outros, dois gestores, signed URL com checksum e impossibilidade de apagar `purge_event`; o teste de integração versionado não exerce todos esses casos. Ajustar a redação para “planejado” ou adicionar evidência automatizada reproduzível.

## 6. Pontos arquiteturais aprovados

1. **Bounded contexts:** os três schemas separam ingestão, conhecimento e fatos sem alterar tabelas operacionais.
2. **CLI-first:** scan/dry-run/publicação e relatório são operáveis sem UI.
3. **Quarentena:** certificados/chaves/temporários são classificados antes da abertura; symlinks não são seguidos.
4. **Offline:** extração e E5 usam ferramentas/artefatos locais; modelos remotos estão desabilitados em runtime.
5. **RLS:** relações têm RLS/FORCE RLS; anônimo e sessão sem perfil são negados nas evidências existentes.
6. **Storage:** bucket é privado; as policies diretas de `authenticated` foram removidas e a assinatura ocorre server-side após RPC autorizada.
7. **Fronteira operacional:** fatos permanecem pendentes/validados apenas na camada warehouse e não promovem dados ao RHub oficial.
8. **Dedupe básico:** hashes, uniques de fonte/chunk/fato e identificação de modelo dão boa base para idempotência após corrigir o caminho de falha.

## 7. Condições para aceite do PO

### Condições bloqueantes

1. Resolver A-01 com publicação staged/atômica, troca segura de versão e replay reparador; anexar integração de nova versão e falha parcial.
2. Resolver A-02 com guard DB append-only e teste negativo via service role.
3. Resolver A-03 ou manter formalmente o corpus limitado ao piloto sem autorização de expansão; qualquer expansão exige quota por lote e medição real.
4. Resolver A-04 para todos os alvos declarados ou reduzir formalmente o AC/escopo por decisão de produto antes do aceite.
5. Corrigir M-01 e M-02 para que busca/paginação/citações cumpram o contrato da Story 6.3 e a proveniência da Story 6.2.
6. Executar gate `@qa` reproduzível com Supabase local sobre migrations limpas `0008`–`0012`, incluindo RLS positivo/negativo, replay/falha parcial, append-only, quota, purge e busca.

### Condições de decisão de produto

7. O PO deve aprovar explicitamente catálogo mínimo de fatos, sensibilidades, guard operacional e manutenção de `retention_until = null` até orientação jurídica/produto.
8. O PO deve registrar `maintain/adjust/expand` usando relatório por-run, perguntas/citações avaliadas e consumo real; enquanto isso, manter `pending_po_review`.
9. A carga integral de ~34,95 GB e upload amplo de originais permanecem fora do escopo autorizado.

### Higiene antes de `Done`

10. Sincronizar cabeçalho/changelog do `RUN-LOG`, gate de 6.4 e afirmações de testes/RLS.
11. Atualizar as stories e file lists somente pelos agentes autorizados após as correções; este relatório deliberadamente não alterou stories nem `RUN-LOG`.

## 8. Verificações executadas nesta revisão

| Verificação | Resultado |
|---|---|
| Leitura estática de PRD, arquitetura, schema/RLS, stories e `RUN-LOG` | PASS |
| Revisão das migrations `0008`–`0012` | CONCERNS — findings A-01/A-02/A-03/A-04 e M-03 |
| Revisão de `packages/knowledge`, CLIs e rotas server-side | CONCERNS — findings A-01/A-03/A-04 e M-01/M-02/M-04 |
| Busca de DML no domínio operacional pelo Epic 6 | PASS — nenhuma escrita encontrada |
| `npm run test:knowledge` | PASS — 1 arquivo, 9 testes |
| `npm run typecheck` | PASS |
| Integração Supabase local nesta sessão | NÃO REEXECUTADA — instância local não estava ativa; foram revisados o teste e as evidências versionadas |
| CodeRabbit | N/A — desabilitado nas stories/configuração; revisão manual aplicada |

## 9. Veredito final

**CONCERNS.** A direção arquitetural é adequada e o vertical slice é tecnicamente promissor, mas o estado atual não sustenta aprovação incondicional nem expansão. O PO pode reconhecer o piloto como **executado de forma controlada**, mantendo todas as Stories 6.1–6.4 em `Ready for Review`; o aceite final requer o fechamento das condições bloqueantes e novo gate de integração/QA.

— Aria, arquitetando o futuro 🏗️
