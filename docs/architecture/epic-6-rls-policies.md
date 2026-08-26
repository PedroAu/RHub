# Epic 6 — Desenho de RLS, Storage e segurança

**Status:** as-built; policies/RPCs aplicadas nas migrations `0008`–`0013` e validadas no Supabase local.
**Responsável:** `@data-engineer` (Dara)
**Base:** `profiles`, `current_papel()` e `is_gestor_interno()` já existentes em `supabase/migrations/0001_foundation_profiles.sql`; adendo arquitetural §2.6/ADR-16; template `rls-policies-tmpl.yaml`.

## 1. Visão RLS

Toda tabela em `private_ingestion`, `knowledge` e `warehouse` nasce com RLS habilitada e forçada. Não existe leitura anônima. O único acesso de usuário é uma sessão Supabase Auth autenticada cujo `profiles.papel` é `gestor_interno`; isso cobre as duas contas internas (fundador e diretora) sem criar papel novo.

O predicado de autorização é o helper existente `public.is_gestor_interno()`, que consulta `profiles` e não claims editáveis do JWT. A policy não deve comparar email nem confiar em metadata do token. Índices em FKs/status sustentam as checagens e as RPCs sempre aplicam limite/paginação.

Modelo de escrita:

- **Leitura:** `gestor_interno` pode consultar somente linhas não expurgadas pelos RPCs e, para diagnóstico server-side, SELECT protegido pelas mesmas policies.
- **Ingestão/publicação:** sem INSERT/UPDATE/DELETE direto para usuário autenticado; CLI/backend controlado usa `service_role` ou rotina interna com escopo mínimo. `service_role` não é exposto no browser.
- **Validação humana:** usuário chama RPC específica `validate_warehouse_fact`; a função verifica `is_gestor_interno`, altera somente o status permitido e cria evento append-only. A tabela não recebe DML direto pela UI.
- **Expurgo:** somente operação administrativa controlada, com `purge_request` aprovado; usuário não apaga linha nem Storage diretamente.

`FORCE ROW LEVEL SECURITY` é obrigatório para evitar que o owner da tabela ignore policies em testes de sessão. O papel de banco usado pelo pipeline deve ser separado do client role; qualquer rotina `SECURITY DEFINER` fixa `search_path`, valida `auth.uid()` e não aceita SQL dinâmico.

## 2. Matriz por tabela

| Relação                                 | SELECT autenticado gestor               | INSERT                      | UPDATE                               | DELETE               | Observações                      |
| --------------------------------------- | --------------------------------------- | --------------------------- | ------------------------------------ | -------------------- | -------------------------------- |
| `private_ingestion.ingestion_run`       | permitido, erros sanitizados            | somente pipeline            | somente pipeline; término monotônico | negado ao usuário    | replay via novo run              |
| `private_ingestion.source_file`         | permitido                               | pipeline                    | pipeline/classificação               | negado; purge lógico | nunca expõe conteúdo             |
| `private_ingestion.source_file_version` | permitido                               | pipeline                    | somente lifecycle/storage controlado | negado               | SHA-256 imutável                 |
| `private_ingestion.extraction_attempt`  | permitido                               | pipeline                    | pipeline                             | negado               | `error_detail` sanitizado        |
| `private_ingestion.quota_snapshot`      | permitido                               | pipeline                    | negado após registro                 | negado               | append-only operacional          |
| `private_ingestion.purge_request`       | permitido aos gestores conforme status  | RPC/admin                   | RPC/admin                            | negado               | aprovação e auditoria            |
| `private_ingestion.purge_event`         | permitido sem conteúdo                  | somente purge runner        | negado                               | negado               | append-only                      |
| `knowledge.knowledge_document`          | permitido                               | pipeline                    | pipeline; soft-delete via purge      | negado               | filtra `deleted_at` nas RPCs     |
| `knowledge.knowledge_document_version`  | permitido                               | pipeline                    | apenas supersede/invalidar           | negado               | versão corrente única            |
| `knowledge.source_locator`              | permitido                               | pipeline                    | negado                               | negado               | sem texto bruto                  |
| `knowledge.knowledge_chunk`             | permitido se `ready` e não expurgado    | pipeline                    | pipeline para invalidar              | negado               | FTS e texto sensível             |
| `knowledge.embedding_model`             | permitido                               | pipeline/admin              | admin                                | negado               | sem segredo/model artifact       |
| `knowledge.chunk_embedding`             | permitido via busca                     | pipeline                    | negado                               | negado               | vetor é dado sensível            |
| `knowledge.document_entity_link`        | permitido                               | pipeline/RPC de confirmação | RPC controlada                       | negado               | IDs operacionais somente leitura |
| `warehouse.fact_type`                   | permitido                               | catálogo/admin              | catálogo/admin                       | negado               | código versionado                |
| `warehouse.fact_record`                 | permitido conforme status/sensibilidade | pipeline                    | RPC de validação/supersede           | negado               | não é indicador oficial          |
| `warehouse.fact_validation_event`       | permitido                               | RPC security-definer        | negado                               | negado               | append-only                      |

Para `anon`, não há policy concessiva em nenhuma tabela. Para `authenticated` sem `gestor_interno`, não há policy concessiva. A ausência de policy é intencional e deve ser verificada em testes negativos.

## 3. Padrões de policy

### Leitura interna

Toda policy de SELECT usa o papel SQL `authenticated` e o predicado `public.is_gestor_interno()`, acrescido do filtro de estado da relação (por exemplo, versão publicada/corrente e chunk não expurgado). O filtro de estado não substitui RLS: ambos são necessários.

### Escrita de pipeline

Não criar policy de INSERT/UPDATE/DELETE para o client `authenticated`. O pipeline roda fora do browser com segredo protegido e é auditado por `ingestion_run`. Se a implementação usar função `SECURITY DEFINER` em vez de service role, a função deve aceitar apenas parâmetros tipados, validar a execução e gravar `auth.uid()` quando houver sessão; nunca aceitar texto SQL ou caminho arbitrário.

### Validação

`validate_warehouse_fact` é a única operação de usuário que altera dado de fato: só `gestor_interno`, somente estados `pending → validated/rejected`, nota sanitizada e criação obrigatória de `fact_validation_event`. Não permite alterar valor, origem, confiança ou documento. Correção de valor ocorre por novo fato/reprocessamento, mantendo o anterior rejeitado.

### Expurgo

`request_lgpd_purge` cria pedido sem apagar conteúdo. Um executor administrativo verifica aprovação, aplica remoção/anonymização nas relações dependentes e registra `purge_event`; o request não concede acesso elevado. Nunca excluir a auditoria mínima ou transformar uma versão expurgada em corrente.

## 4. Storage privado dedicado

Bucket físico proposto: `knowledge-originals-private`, `public=false`, separado de `documentos-privados` (migration 0006). O path inclui IDs opacos (`source_file_id/source_version_id/object_name`) e não CPF, nome completo ou caminho do HD.

Políticas aplicadas em `storage.objects`:

- nenhuma policy para `anon`;
- nenhuma policy de escrita/leitura direta para `authenticated` no bucket de conhecimento;
- service role/backend controlado pode criar, verificar checksum, gerar signed URL e remover objeto não referenciado;
- a service layer autoriza a solicitação consultando RLS/`is_gestor_interno` antes de pedir signed URL;
- metadados do objeto não carregam conteúdo sensível.

Essa escolha impede que um client autenticado contorne a service layer usando o SDK de Storage. Não há policy direta para `authenticated`, inclusive em desenvolvimento local; a rota server-side de original só emite signed URL após autorização e o piloto mantém o original no HD (`storage_object_path` nulo).

## 5. Quota guard e superfície de ataque

Antes de upload/publicação, o pipeline grava `quota_snapshot`, estima delta de texto/índice/vetor/Storage e reserva margem. Ao atingir o guard, a execução passa a `paused`; se a medição já excede o limite, passa a `quota_blocked`. A retomada cria nova tentativa e não duplica objetos confirmados. O valor operacional de 80% é apenas proposta condicionada à medição do piloto.

Proteções adicionais:

- limites de `limit`/cursor nas RPCs e rejeição de filtros excessivos;
- erros devolvem códigos e IDs, nunca trecho de documento, CPF, token ou caminho completo;
- `path_display` e nomes de objeto não são interpolados em SQL;
- logging usa `run_id`, IDs, status, contagens e hashes;
- extensão/vector e HNSW estão habilitados no piloto local; qualquer expansão de corpus ou ativação ampla continua condicionada à revisão de tamanho no Free.

## 6. RPCs e autorização

| RPC física proposta                | Segurança                                | Regra                                                                        |
| ---------------------------------- | ---------------------------------------- | ---------------------------------------------------------------------------- |
| `public.search_knowledge`          | invoker + RLS                            | exige sessão gestor; só versões/chunks publicados e sensibilidade autorizada |
| `public.get_knowledge_document`    | invoker + RLS                            | exige gestor; versão histórica só quando explicitamente solicitada           |
| `public.search_warehouse_facts`    | invoker + RLS                            | exige gestor; filtros por status/sensibilidade; sem promoção operacional     |
| `public.get_ingestion_run`         | invoker + RLS                            | exige gestor; erros sanitizados                                              |
| `public.validate_warehouse_fact`   | security-definer restrita                | exige gestor; altera somente status e cria evento                            |
| rotina interna de publicação/purge | service role ou security-definer fechada | não exposta ao schema de API; auditada                                       |

As quatro RPCs do contrato lógico nunca recebem `service_role` do browser. A resposta sempre inclui origem/localização e indica se o original está no HD ou no Storage, sem retornar binário.

## 7. Testes positivos e negativos executados

### Positivos

1. fundador autenticado (`gestor_interno`) consulta busca, documento, fatos e execução;
2. diretora autenticada recebe o mesmo conjunto autorizado;
3. ambos validam fato `pending` e geram evento append-only;
4. pipeline publica versão, chunk, embedding e fato via credencial controlada;
5. signed URL é emitida somente após autorização e checksum verificado, quando houver objeto publicado;
6. replay e supersede mantêm histórico e retiram versão inválida da busca corrente.

### Negativos

1. sessão `anon` não lê nenhuma relação nem chama RPC com conteúdo;
2. usuário autenticado sem profile/papel `gestor_interno` não lê nem valida;
3. client autenticado não insere/edita/apaga ingestão, chunk, embedding ou fato diretamente;
4. validação não altera valor, confiança, origem ou estado de outro fato;
5. signed URL não é emitida para bucket/path de outra versão/documento;
6. fato `rejected`/documento `invalid` não aparece na consulta padrão;
7. expurgo remove conteúdo retornável, mas não permite apagar `purge_event` ou alterar SHA-256 histórico;
8. nenhuma policy permite acesso ao bucket `documentos-privados` por engano.

Os testes devem rodar contra Supabase local com sessões reais/impersonação controlada, e não apenas mocks. Incluir verificação de `EXPLAIN`/índices nas RPCs depois da carga do piloto.

## 8. LGPD, auditoria e retenção

CPF, participantes, valores financeiros, NFe, contratos e fichas são `restricted`; documentos bloqueados/segredos são `quarantined` e nunca entram em texto/chunk/embedding. A classificação acompanha documento, versão, chunk e fato. Logs e telemetria guardam apenas IDs técnicos, contagens, estados e hashes.

Não se inventa prazo de retenção. `retention_until` fica disponível para decisão do `@po`; quando houver pedido LGPD autorizado, remove-se/anonymiza-se o conteúdo e mantém-se apenas a trilha mínima necessária (`purge_request`, `purge_event`, IDs e digest). Legalidade de retenção de documentos fiscais/contratuais deve ser confirmada pelo responsável antes de um prazo destrutivo.

## 9. Migration/rollback e operação remanescente

## 10. RLS do bounded context de análise (Story 6.5)

`analytics.*` usa `ENABLE ROW LEVEL SECURITY` e `FORCE ROW LEVEL SECURITY`. O papel `authenticated` só recebe leitura de catálogo, execuções, snapshots, alertas, insights e cenários quando `public.is_gestor_interno()` é verdadeiro. Inserções de cenário e registro de decisão também exigem esse predicado; publicação de análise e escrita de snapshots/alertas/insights ocorre apenas via CLI/backend com `service_role`. Não existem policies de escrita para o browser e nenhum segredo chega à UI.

O RPC `public.list_decision_facts` aplica a mesma guarda e limite de paginação, retornando apenas campos tipados e proveniência sanitizada. O isolamento é verificado no reset local da migration 0043; as tabelas operacionais não são alvo de `INSERT`, `UPDATE` ou `DELETE` do pipeline.

As migrations `0008`–`0013` foram aplicadas em ordem e validadas com reset local, testes de RLS, replay, validação e purge. Rollback é lógico (`invalid`/`superseded` + retirada da busca), com remoção de Storage apenas se o objeto não tiver referência; restore físico usa o backup do projeto.

Próximas decisões operacionais:

- piloto com a raiz do HD montada para medir quota/cobertura real;
- revisão do `@architect` sobre parâmetros do índice vetorial e expansão do modelo local;
- aprovação do catálogo, sensibilidade, retenção e guard do Free pelo `@po`;
- ativação de Storage amplo somente após checksum e medição do piloto.

O desenho foi materializado nas migrations e rotas do Epic 6; não autoriza apagar o original no HD nem expor `service_role` no browser.
