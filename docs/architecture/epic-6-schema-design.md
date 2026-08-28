# Epic 6 — Desenho físico de dados: ingestão, knowledge e warehouse

**Status:** as-built; migrations `0008`–`0013` aplicadas localmente; pronto para revisão do piloto
**Responsável:** `@data-engineer` (Dara)
**Escopo:** contrato físico implementado para o piloto local/Supabase; expansão do corpus e retenção permanecem condicionadas à medição do Free.
**Fontes:** `docs/prd.md` Epic 6, `docs/architecture/architecture.md` §2.6, §10.2, ADR-13–17 e §12.4, Story 6.1, RUN-LOG do Epic 6.

## 1. Visão e limites

O desenho adiciona três schemas isolados ao Postgres do Supabase:

- `private_ingestion`: control plane, inventário, versões, execução, extração, quota e expurgo;
- `knowledge`: documentos pesquisáveis, localizadores, chunks, FTS e embeddings;
- `warehouse`: fatos mensuráveis e validação humana.

As tabelas operacionais existentes (`cliente`, `venda`, `entrega`, `pagamento`, `despesa`, `participante`, `documento` e views/RPCs financeiras) permanecem fora do desenho e não recebem escrita automática. O vínculo com o domínio existente é opcional, somente leitura e feito por uma tabela de links candidatos.

O HD continua sendo a fonte autoritativa dos binários não publicados. O banco armazena inventário, texto/fatos necessários à pesquisa e referência de origem; o Storage recebe somente objetos do piloto aprovados pela guarda de cota.

### Capacidade e padrão operacional

O projeto Free é tratado como ambiente de piloto. O tamanho efetivo de texto, índices e vetores será medido antes de aumentar o corpus. O desenho evita materialização de binário e usa paginação/cursor nas consultas. A expectativa é baixa frequência de consulta e baixa taxa de escrita, porém com lotes potencialmente grandes durante ingestão; ingestão deve ser retomável e não bloquear a aplicação.

## 2. Contextos e relações

```mermaid
erDiagram
  ingestion_run ||--o{ source_file : scans
  source_file ||--o{ source_file_version : has
  source_file_version ||--o{ extraction_attempt : processed_by
  source_file_version ||--o| knowledge_document_version : yields
  knowledge_document ||--o{ knowledge_document_version : versions
  knowledge_document_version ||--o{ source_locator : cites
  knowledge_document_version ||--o{ knowledge_chunk : chunks
  knowledge_chunk ||--o{ chunk_embedding : represents
  fact_type ||--o{ fact_record : classifies
  source_locator ||--o{ fact_record : proves
  fact_record ||--o{ fact_validation_event : reviewed
  knowledge_document_version ||--o{ fact_record : supports
  knowledge_document ||--o{ document_entity_link : links
```

### Bounded contexts

| Contexto            | Responsabilidade                                       | Escrita permitida                           | Relação com o RHub existente     |
| ------------------- | ------------------------------------------------------ | ------------------------------------------- | -------------------------------- |
| `private_ingestion` | descoberta, classificação, hash, versões e estados     | CLI/control plane e service role controlado | nenhuma mutação operacional      |
| `knowledge`         | texto, citações, chunks, FTS e representação semântica | pipeline de publicação                      | consulta pela service layer/RPC  |
| `warehouse`         | fatos extraídos, confiança e validação                 | pipeline + RPC de validação                 | links opcionais, somente leitura |

## 3. Estados e invariantes do ciclo de vida

### Execução

`planned → dry_run → running → completed | completed_with_errors | paused | quota_blocked | failed | cancelled`.

Estados de término são imutáveis, exceto uma nova execução/replay. `quota_blocked` é retomável por uma nova tentativa que referencia a execução anterior.

### Arquivo e versão

`discovered → classified → eligible | quarantined | excluded`. Uma versão elegível segue `candidate → current → superseded | invalid`. Apenas uma versão `current` pode existir por identidade lógica; uma versão com SHA-256 igual à já conhecida é deduplicada, sem nova versão lógica.

### Extração

`pending → running → succeeded | needs_ocr | unsupported | failed | quarantined`. Nenhum estado de erro é convertido silenciosamente em sucesso.

### Publicação e validação

Documento/chunk publicado pode ser `published`, `superseded` ou `invalid`. Fato é sempre `pending`, `validated` ou `rejected`; revisão humana é append-only em `fact_validation_event`.

## 4. Modelo físico proposto

Todos os IDs são UUID gerados no banco; todas as tabelas possuem `created_at` e `updated_at` como baseline. Relações append-only (`fact_validation_event`, `purge_event`) mantêm `updated_at = created_at` e rejeitam alteração; relações imutáveis de conteúdo só atualizam estado por transição explícita. As colunas de conteúdo podem ser nulas quando o original permanece no HD. Tipos abaixo são nomes PostgreSQL/Supabase, não DDL.

### 4.1 `private_ingestion`

#### `category_catalog`

Catálogo controlado para mapear nomes de pastas do HD a filtros e políticas, sem depender do texto livre do caminho.

| Coluna                     | Tipo        | Regras                                                            |
| -------------------------- | ----------- | ----------------------------------------------------------------- |
| `id`                       | uuid        | PK                                                                |
| `code`                     | text        | unique, estável, minúsculo                                        |
| `label`                    | text        | nome apresentado                                                  |
| `priority_wave`            | integer     | 1 para primeira onda, 2 para posterior                            |
| `default_sensitivity`      | enum        | `internal`, `restricted` ou `quarantined`                         |
| `extraction_policy`        | enum        | `structured`, `text`, `ocr_candidate`, `metadata_only`, `blocked` |
| `active`                   | boolean     | permite descontinuar mapeamento sem apagar histórico              |
| `created_at`, `updated_at` | timestamptz | baseline                                                          |

Valores iniciais de onda 1: `administrativo`, `boletos`, `contratos`, `cursos`, `declaracoes_optante_simples`, `documentacao`, `documentos`, `ficha_inscricoes`, `inscricoes`, `avaliacoes`, `lista_presenca`, `nfe_xml`, `nota_empenho`, `propostas_pdf`, `relatorios_financeiros`. Onda 2: `planilhas`, `recibos`, `agenda_cursos`, `cadastro`, `justificativa_preco`, `professores`. A inclusão de categorias adicionais exige decisão de produto; arquivos sem categoria ficam `excluded` ou `quarantined`.

`source_file.category_code`, `knowledge_document.category_code` e `fact_type.category_code` devem referenciar este catálogo.

#### `ingestion_run`

Controla uma execução/replay e fornece o relatório sanitizado.

| Coluna                             | Tipo        | Regras                                       |
| ---------------------------------- | ----------- | -------------------------------------------- |
| `id`                               | uuid        | PK                                           |
| `mode`                             | enum        | `dry_run` ou `publish`                       |
| `status`                           | enum        | estados da seção 3                           |
| `source_roots`                     | jsonb       | somente raízes permitidas e nomes relativos  |
| `pipeline_version`                 | text        | obrigatório; versão do control plane         |
| `extractor_manifest`               | jsonb       | nomes/versões de extratores, sem segredo     |
| `started_at`, `finished_at`        | timestamptz | início/fim; fim nulo enquanto ativo          |
| `parent_run_id`                    | uuid        | FK para replay/retry, `SET NULL`             |
| `counters`                         | jsonb       | contagens por estado/categoria, sem conteúdo |
| `bytes_scanned`, `bytes_published` | bigint      | não negativos                                |
| `error_summary`                    | jsonb       | códigos sanitizados, sem texto bruto/PII     |

Índices: status/início para observabilidade; `parent_run_id` para replay. Execuções não são apagadas junto com objetos.

#### `source_file`

Identidade lógica de um caminho relativo dentro de uma raiz.

| Coluna                  | Tipo        | Regras                                                            |
| ----------------------- | ----------- | ----------------------------------------------------------------- |
| `id`                    | uuid        | PK                                                                |
| `root_key`              | text        | enum lógico das raízes autorizadas (`01`, `02` e fiscal `05`)     |
| `relative_path`         | text        | obrigatório, normalizado, sem traversal                           |
| `path_display`          | text        | caminho original para auditoria local                             |
| `category_code`         | text        | catálogo de categorias; nulo até classificar                      |
| `classification_status` | enum        | `discovered`, `classified`, `eligible`, `quarantined`, `excluded` |
| `quarantine_reason`     | text        | código, nunca conteúdo do arquivo                                 |
| `latest_version_id`     | uuid        | FK diferida para versão vigente, nulo quando inexistente          |
| timestamps              | timestamptz | baseline                                                          |

Restrição única `(root_key, relative_path)`. Índices por categoria/status e caminho. `path_display` não é usado para autorização nem para SQL dinâmico.

#### `source_file_version`

Registro imutável do conteúdo identificado por SHA-256.

| Coluna                  | Tipo        | Regras                                                            |
| ----------------------- | ----------- | ----------------------------------------------------------------- |
| `id`                    | uuid        | PK                                                                |
| `source_file_id`        | uuid        | FK `source_file`, `CASCADE` apenas dentro da camada               |
| `sha256`                | char(64)    | obrigatório, hexadecimal minúsculo                                |
| `size_bytes`            | bigint      | `>= 0`                                                            |
| `mime_type`             | text        | normalizado                                                       |
| `modified_at`           | timestamptz | timestamp do filesystem                                           |
| `discovered_at`         | timestamptz | momento do inventário                                             |
| `version_rank`          | integer     | ordem calculada por data; empate resolvido pela raiz atual        |
| `lifecycle_status`      | enum        | `candidate`, `current`, `superseded`, `invalid`                   |
| `storage_state`         | enum        | `on_hd`, `upload_reserved`, `uploaded`, `upload_failed`, `purged` |
| `storage_object_path`   | text        | somente quando objeto verificado                                  |
| `supersedes_version_id` | uuid        | FK para a versão anterior, `SET NULL`                             |
| `quarantine_reason`     | text        | nulo para versões elegíveis                                       |
| timestamps              | timestamptz | baseline                                                          |

Restrição única `(source_file_id, sha256)`. Índice parcial único de `lifecycle_status = current` por `source_file_id`; índices por SHA-256 e `(source_file_id, modified_at DESC)`. Nunca atualizar o SHA-256 ou o tamanho de uma versão existente.

#### `extraction_attempt`

Uma tentativa por arquivo/versão/run/extrator; permite replay sem overwrite.

| Coluna                                | Tipo        | Regras                                      |
| ------------------------------------- | ----------- | ------------------------------------------- |
| `id`                                  | uuid        | PK                                          |
| `run_id`                              | uuid        | FK `ingestion_run`, `CASCADE` lógico apenas |
| `source_version_id`                   | uuid        | FK `source_file_version`                    |
| `extractor_name`, `extractor_version` | text        | obrigatórios                                |
| `status`                              | enum        | estados de extração                         |
| `started_at`, `finished_at`           | timestamptz | coerentes com estado                        |
| `text_bytes`, `table_bytes`           | bigint      | não negativos                               |
| `output_digest`                       | char(64)    | hash do resultado normalizado, se houver    |
| `error_code`                          | text        | catálogo sanitizado                         |
| `error_detail`                        | text        | diagnóstico sem PII/conteúdo                |
| timestamps                            | timestamptz | baseline                                    |

Restrição única `(run_id, source_version_id, extractor_name, extractor_version)`. Índices por status e versão.

#### `quota_snapshot`

Mede quota antes/depois da publicação e registra a decisão de guarda.

| Coluna                                          | Tipo         | Regras                                        |
| ----------------------------------------------- | ------------ | --------------------------------------------- |
| `id`                                            | uuid         | PK                                            |
| `run_id`                                        | uuid         | FK `ingestion_run`                            |
| `measured_at`                                   | timestamptz  | obrigatório                                   |
| `db_bytes_used`, `storage_bytes_used`           | bigint       | medidos no projeto                            |
| `estimated_db_delta`, `estimated_storage_delta` | bigint       | estimativa do lote                            |
| `guard_ratio`                                   | numeric(5,4) | faixa `(0,1]`; valor operacional configurável |
| `decision`                                      | enum         | `allow`, `pause`, `quota_blocked`, `unknown`  |
| `provider_payload`                              | jsonb        | métricas sanitizadas, sem token               |

O guard é transacional por lote: reserva estimada, revalida antes do upload, libera reserva em falha e não marca objeto como publicado sem checksum verificado. Proposta inicial de margem: bloquear ao atingir 80% da cota medida; esse número é **pendente de validação de `@po/@architect` após o piloto**.

#### `purge_request` e `purge_event`

`purge_request` registra solicitação LGPD autorizada, alvo (documento/versão/fato/chunk), motivo, solicitante, aprovador e status `requested → approved → executing → completed | rejected | failed`.

| Relação         | Colunas essenciais                                                                                                                                                                   | Constraints                                                                                                                        |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------- |
| `purge_request` | `id`, `target_type`, `target_id`, `reason_code`, `requested_by`, `approved_by`, `status`, `requested_at`, `approved_at`, `completed_at`, `result_digest`, `created_at`, `updated_at` | target/status obrigatórios; aprovador distinto do solicitante quando houver aprovação; sem exclusão física pelo client             |
| `purge_event`   | `id`, `request_id`, `target_type`, `target_id`, `action`, `affected_counts`, `run_digest`, `created_at`, `updated_at`                                                                | append-only; `updated_at = created_at`; `action` controlada (`anonymized`, `deleted_content`, `storage_removed`, `audit_retained`) |

`purge_event` registra somente IDs, contagens, hashes de execução e timestamps. O expurgo remove/anonymiza texto, fatos, chunks, embeddings e objetos não sujeitos a retenção; mantém o mínimo de auditoria (ID técnico, SHA-256, categoria, execução e evento de expurgo). Não há restauração automática da versão expurgada.

### 4.2 `knowledge`

#### `knowledge_document`

Identidade estável do documento lógico, uma por `source_file` elegível.

| Coluna               | Tipo        | Regras                                                    |
| -------------------- | ----------- | --------------------------------------------------------- |
| `id`                 | uuid        | PK                                                        |
| `source_file_id`     | uuid        | FK única para `private_ingestion.source_file`             |
| `title`              | text        | derivado do nome/metadata; pode ser corrigido manualmente |
| `category_code`      | text        | obrigatório após classificação                            |
| `sensitivity`        | enum        | `internal`, `restricted`, `quarantined`                   |
| `current_version_id` | uuid        | FK para `knowledge_document_version`, única vigente       |
| `retention_until`    | timestamptz | nulo enquanto não houver prazo definido                   |
| `deleted_at`         | timestamptz | soft-delete lógico                                        |
| timestamps           | timestamptz | baseline                                                  |

Índices por categoria/sensibilidade e parcial por `deleted_at IS NULL`.

#### `knowledge_document_version`

Representa a versão pesquisável derivada de uma versão de arquivo.

| Coluna                  | Tipo        | Regras                                                          |
| ----------------------- | ----------- | --------------------------------------------------------------- |
| `id`                    | uuid        | PK                                                              |
| `document_id`           | uuid        | FK `knowledge_document`, `CASCADE` interno                      |
| `source_version_id`     | uuid        | FK `private_ingestion.source_file_version`, único por documento |
| `extraction_attempt_id` | uuid        | FK `private_ingestion.extraction_attempt`                       |
| `normalized_text`       | text        | texto normalizado; nulo para formatos apenas tabulares          |
| `content_digest`        | char(64)    | hash do texto/tabelas publicados                                |
| `publication_status`    | enum        | `published`, `superseded`, `invalid`                            |
| `is_current`            | boolean     | somente uma por documento; alinhado ao arquivo vigente          |
| `sensitivity`           | enum        | replica a classificação efetiva                                 |
| `published_at`          | timestamptz | nulo antes da publicação                                        |
| timestamps              | timestamptz | baseline                                                        |

Índice parcial único por `(document_id) WHERE is_current`. Índices por status e source version. A busca padrão filtra `is_current` e `publication_status = published`.

#### `source_locator`

Localização citável compartilhada por chunks e fatos.

| Coluna                   | Tipo     | Regras                                |
| ------------------------ | -------- | ------------------------------------- |
| `id`                     | uuid     | PK                                    |
| `document_version_id`    | uuid     | FK `knowledge_document_version`       |
| `page_start`, `page_end` | integer  | positivos quando presentes            |
| `section`                | text     | título/seção normalizado              |
| `sheet`                  | text     | nome de planilha, quando aplicável    |
| `row_start`, `row_end`   | integer  | positivos para tabelas                |
| `char_start`, `char_end` | integer  | intervalo do texto, quando disponível |
| `locator_digest`         | char(64) | evita duplicata de localização        |

Índice por `(document_version_id, page_start, row_start)` e única `(document_version_id, locator_digest)`.

#### `knowledge_chunk`

Unidade de recuperação textual e referência de RAG.

| Coluna                            | Tipo        | Regras                                                           |
| --------------------------------- | ----------- | ---------------------------------------------------------------- |
| `id`                              | uuid        | PK                                                               |
| `document_version_id`             | uuid        | FK `knowledge_document_version`                                  |
| `locator_id`                      | uuid        | FK `source_locator`, obrigatório                                 |
| `ordinal`                         | integer     | `>= 0`; ordem dentro da versão                                   |
| `text`                            | text        | trecho normalizado, sem segredo/quarentena                       |
| `search_vector`                   | tsvector    | derivado em português, com fallback simples para identificadores |
| `chunker_name`, `chunker_version` | text        | reprocessamento determinístico                                   |
| `token_count`                     | integer     | `> 0`                                                            |
| `status`                          | enum        | `ready`, `invalid`, `purged`                                     |
| `sensitivity`                     | enum        | herdada da versão                                                |
| timestamps                        | timestamptz | baseline                                                         |

Única `(document_version_id, ordinal, chunker_version)`. GIN em `search_vector`; B-tree em versão/status/sensibilidade e localização. Estratégia proposta: respeitar páginas/seções, alvo de 800–1.200 tokens com sobreposição aproximada de 100–150; tabelas não quebram uma linha. **Tamanho/overlap são proposta para revisão de `@architect` após amostra de qualidade.**

#### `embedding_model` e `chunk_embedding`

`embedding_model` possui `id`, `model_name`, `model_revision`, `execution_location` (`local` ou `supabase`), `dimension`, `distance_metric`, `normalized`, `artifact_digest`, `active`, `created_at` e `updated_at`; nome/revisão/dimensão formam chave única. `chunk_embedding` possui `id`, `chunk_id`, `model_id`, `embedding` em `vector(384)` no piloto, `vector_digest`, `created_at` e `updated_at`; a combinação `(chunk_id, model_id)` é única.

**Decisão proposta, condicionada:** `intfloat/multilingual-e5-small`, dimensão 384, executado localmente (ou componente Supabase aprovado), por suportar português e reduzir custo de Storage/índice no Free. Alternativa `bge-m3`/1024 fica explicitamente fora do piloto até medição de qualidade, memória e aprovação de `@architect/@po`; mudar dimensão exige nova tabela/índice ou migration planejada, nunca alteração in-place. O modelo e revisão real usados devem ser gravados em `embedding_model` para replay.

No estado as-built do piloto local, a migration `0008` já cria o índice HNSW cosine em `chunk_embedding.embedding` com `m=16` e `ef_construction=64`, e a busca semântica o utiliza quando disponível. Isso não autoriza a carga integral nem comprova que o índice cabe no plano Free: antes de expandir o corpus, medir bytes e planos reais e, se necessário, substituir por busca exata/IVFFlat em migration própria. A extensão `vector` e a dimensão 384 permanecem congeladas para o piloto.

#### `document_entity_link`

Vínculo candidato/confirmado entre documento e entidade operacional, sem FK que permita escrita no domínio existente.

| Coluna                | Tipo         | Regras                                                                              |
| --------------------- | ------------ | ----------------------------------------------------------------------------------- |
| `id`                  | uuid         | PK                                                                                  |
| `document_id`         | uuid         | FK `knowledge_document`                                                             |
| `entity_type`         | enum         | conjunto fechado (`cliente`, `venda`, `oferta`, `entrega`, `participante`, `outro`) |
| `entity_id`           | uuid         | ID somente leitura do domínio operacional                                           |
| `match_status`        | enum         | `candidate`, `confirmed`, `rejected`                                                |
| `confidence`          | numeric(5,4) | 0–1                                                                                 |
| `evidence_locator_id` | uuid         | FK opcional                                                                         |
| timestamps            | timestamptz  | baseline                                                                            |

Única `(document_id, entity_type, entity_id)`, índice por entidade/status. Promoção automática para as tabelas existentes é proibida.

### 4.3 `warehouse`

#### `fact_type`

Catálogo versionado do mínimo de fatos aceito; código estável para filtros e RPCs.

Colunas: `id` UUID PK, `code` text unique, `category_code` FK para `private_ingestion.category_catalog`, `label`, `description`, `allowed_value_kind`, `default_unit`, `default_sensitivity`, `requires_human_validation`, `active`, `created_at`, `updated_at`. A combinação `(category_code, code)` é única; desativar um tipo não remove fatos históricos.

| Categoria             | Códigos mínimos propostos                                                                                         |
| --------------------- | ----------------------------------------------------------------------------------------------------------------- |
| NFe/XML               | `invoice_number`, `issue_date`, `issuer`, `recipient`, `gross_amount`, `tax_amount`, `net_amount`, `service_code` |
| Nota de empenho       | `commitment_number`, `issuing_body`, `issue_date`, `validity_start`, `validity_end`, `committed_amount`, `object` |
| Propostas PDF         | `proposal_number`, `proposal_date`, `customer`, `course`, `workload_hours`, `proposed_amount`, `valid_until`      |
| Contratos             | `contract_number`, `party`, `start_date`, `end_date`, `contract_amount`, `obligation`                             |
| Boletos/recibos       | `billing_reference`, `issue_date`, `due_date`, `paid_date`, `amount`, `payment_status`                            |
| Inscrições/fichas     | `course`, `enrollment_date`, `organization`, `participant_count`, `enrollment_status`                             |
| Presença              | `session_date`, `course`, `present_count`, `absent_count`, `attendance_rate`                                      |
| Avaliações            | `evaluation_date`, `course`, `score`, `response_count`, `theme`                                                   |
| Financeiro            | `period_start`, `period_end`, `revenue`, `expense`, `cash_balance`, `result`                                      |
| Cursos/administrativo | `course_name`, `workload_hours`, `capacity`, `scheduled_date`, `document_valid_until`, `tax_regime`               |

Cada tipo registra `value_kind` permitido, unidade/currency, sensibilidade padrão e se requer validação humana. CPF, dados pessoais completos e segredos não são valores de catálogo; se aparecerem, ficam restritos/quarentenados e não entram em embedding automaticamente.

#### `fact_record`

Fato atômico, pesquisável e sempre comprovado por uma versão/localização.

| Coluna                                                                     | Tipo                  | Regras                                           |
| -------------------------------------------------------------------------- | --------------------- | ------------------------------------------------ |
| `id`                                                                       | uuid                  | PK                                               |
| `fact_type_id`                                                             | uuid                  | FK `fact_type`                                   |
| `document_version_id`                                                      | uuid                  | FK `knowledge_document_version`                  |
| `locator_id`                                                               | uuid                  | FK `source_locator`                              |
| `extraction_attempt_id`                                                    | uuid                  | FK `private_ingestion.extraction_attempt`        |
| `entity_label`, `entity_key`                                               | text                  | chave normalizada, sem substituir FK operacional |
| `observed_at`                                                              | date                  | data do fato, se disponível                      |
| `period_start`, `period_end`                                               | date                  | intervalo opcional                               |
| `value_kind`                                                               | enum                  | `numeric`, `text`, `date`, `boolean`, `json`     |
| `numeric_value`, `text_value`, `date_value`, `boolean_value`, `json_value` | tipos correspondentes | exatamente um conforme `value_kind`              |
| `unit`, `currency`                                                         | text/char(3)          | unidade/currency quando aplicável                |
| `confidence`                                                               | numeric(5,4)          | 0–1                                              |
| `validation_status`                                                        | enum                  | `pending`, `validated`, `rejected`               |
| `extractor_name`, `extractor_version`                                      | text                  | obrigatórios                                     |
| `dedupe_key`                                                               | char(64)              | hash determinístico do fato + origem             |
| timestamps                                                                 | timestamptz           | baseline                                         |

Única `(dedupe_key, extraction_attempt_id)`; índice por tipo/status/período, documento/localização e entidade. `validated` não significa indicador oficial: é fato validado nesta camada.

#### `fact_validation_event`

Histórico append-only de revisão.

| Coluna                          | Tipo        | Regras                                        |
| ------------------------------- | ----------- | --------------------------------------------- |
| `id`                            | uuid        | PK                                            |
| `fact_id`                       | uuid        | FK `fact_record`                              |
| `previous_status`, `new_status` | enum        | somente transições permitidas                 |
| `reviewer_id`                   | uuid        | FK lógica para `profiles`, gestor autenticado |
| `note`                          | text        | sanitizada, sem duplicar PII                  |
| `source_digest`                 | char(64)    | digest da decisão/entrada                     |
| `created_at`, `updated_at`      | timestamptz | `updated_at = created_at`                     |

Não permite apagar ou editar evento; correção cria novo evento.

## 5. Views e contratos físicos de consulta

Views somente leitura podem simplificar o service layer, mas não são fonte materializada de indicadores. Nomes físicos propostos (expostos no schema `public` para RPC do Supabase) mantêm o contrato lógico da arquitetura:

| Contrato lógico                        | Função física proposta          | Parâmetros essenciais                                                           | Retorno mínimo                                                                                           |
| -------------------------------------- | ------------------------------- | ------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `search_knowledge(query)`              | `public.search_knowledge`       | query, mode (`text/semantic/hybrid`), filtros JSON, current_only, limit, cursor | doc/version, trecho, scores, categoria, sensibilidade, confiança, origem/localização, estado do original |
| `get_knowledge_document(id, version?)` | `public.get_knowledge_document` | documento, versão opcional                                                      | metadata, trechos autorizados, citações e referência HD/Storage                                          |
| `search_warehouse_facts(filters)`      | `public.search_warehouse_facts` | tipo/categoria, período, entidade, status, sensibilidade, limit/cursor          | fato, unidade/valor, confiança, validação, documento/version/localização                                 |
| `get_ingestion_run(id)`                | `public.get_ingestion_run`      | run_id                                                                          | estado, contagens, erros sanitizados, bytes, quota e parent run                                          |

As funções são server-side pela service layer, paginadas, sem devolver binário. Preferência: funções invoker que dependem de RLS; operações que exigem privilégio de ingestão ficam fora do contrato público e são executadas por CLI/service role controlado. `validate_warehouse_fact` pode ser uma RPC adicional security-definer estritamente autenticada, com auditoria append-only.

## 6. Índices e manutenção

| Área           | Índice                                                | Tipo                                                       | Uso                                |
| -------------- | ----------------------------------------------------- | ---------------------------------------------------------- | ---------------------------------- |
| Inventário     | `(root_key, relative_path)`                           | unique B-tree                                              | idempotência por identidade lógica |
| Versões        | `(source_file_id, sha256)`                            | unique B-tree                                              | dedupe                             |
| Versão vigente | `source_file_id WHERE lifecycle_status=current`       | partial unique                                             | uma vigente                        |
| Extração       | `(source_version_id, status)`                         | B-tree                                                     | retomada/observabilidade           |
| Documentos     | `(category_code, sensitivity, is_current)`            | B-tree                                                     | filtros                            |
| Localização    | `(document_version_id, page_start, row_start)`        | B-tree                                                     | citações                           |
| FTS            | `knowledge_chunk.search_vector`                       | GIN                                                        | termos e nomes                     |
| Chunks         | `(document_version_id, ordinal)`                      | B-tree                                                     | paginação de documento             |
| Embeddings     | `chunk_embedding.embedding`                           | HNSW cosine no piloto local; expansão condicionada à quota | similaridade                       |
| Fatos          | `(fact_type_id, validation_status, observed_at DESC)` | B-tree                                                     | métricas/validação                 |
| Fatos          | `(document_version_id, locator_id)`                   | B-tree                                                     | proveniência                       |
| Links          | `(entity_type, entity_id, match_status)`              | B-tree                                                     | filtros por entidade               |

Revisar índices não utilizados após o piloto; reindexar somente com evidência. O HNSW existente é uma decisão do piloto local, não uma afirmação de capacidade do Free para o corpus integral; a expansão exige medição de bytes reais e revisão do índice.

## 7. Normalização, constraints e versionamento

O modelo busca 3NF para identidade, execução, documentos e fatos. `jsonb` fica restrito a metadados variáveis, contadores sanitizados e campos específicos de parser; valores mensuráveis usam colunas tipadas para evitar ambiguidade. Não há campos derivado-oficiais persistidos.

Constraints obrigatórias: UUID/FK, `NOT NULL` em proveniência/estado/hash, ranges 0–1 para confiança, exatamente um valor tipado por fato, datas coerentes, status enumerado, SHA-256 hexadecimal, caminho relativo seguro e sensibilidade não nula em documento/chunk/fato. FKs internas usam `RESTRICT` por padrão; expurgo é explícito e auditado; `CASCADE` fica limitado a artefatos dependentes de uma versão já invalidada.

A seleção “mais recente” usa `modified_at`, depois a precedência da raiz `01_RH-CURSOS_ATUAL`, da raiz fiscal `05_FISCAL_NFE` e de `02_RH-CURSOS_HISTORICO`, e por fim `discovered_at`; empate residual na mesma raiz fica `candidate` para revisão. O banco guarda todas as versões e a origem do desempate. As raízes pessoais/visuais não fazem parte do contrato.

## 8. Retenção, LGPD e Storage

- Bucket dedicado: `knowledge-originals-private`, `public=false`, separado de `documentos-privados`.
- Path recomendado: `source_file_id/source_version_id/nome-seguro`; metadata contém SHA-256, MIME e versão, não CPF/conteúdo.
- O cliente não recebe acesso direto; signed URL é emitida server-side após autorização. Service role fica somente no CLI/backend controlado.
- Texto, chunks, embeddings e fatos têm sensibilidade herdada e são elimináveis/anonymizáveis por `purge_request`; `purge_event` conserva trilha mínima.
- Arquivo no HD pode ser apagado apenas por procedimento externo autorizado; o banco não declara sucesso de expurgo até confirmar a ação correspondente.
- Não há retenção temporal inventada: `retention_until` suporta decisão futura de `@po`; até lá, versões e auditoria permanecem.

## 9. Testes e replay obrigatórios

1. Inventário: SHA-256 igual não duplica; caminho inseguro, `.pfx/.pem/.key`, certificados e temporários nunca são abertos.
2. Estados: cada falha fica em `needs_ocr`, `unsupported`, `failed` ou `quota_blocked`; transições inválidas são rejeitadas.
3. Versão: mais recente torna-se vigente; histórico continua citável; empate gera candidato.
4. Replay: repetir o mesmo run/arquivo produz o mesmo conjunto lógico de versões, chunks e fatos, sem duplicação.
5. Proveniência: todo chunk/fato retorna documento, versão, localização, extrator e digest.
6. Busca: text/semantic/hybrid respeitam `current_only`, filtros e paginação; resultado não inclui binário.
7. Quota: reserva, pausa e retomada não excedem o guard e não duplicam publicação.
8. RLS: anônimo não lê; gestor interno lê via RPC; acesso direto de papel não autorizado falha; service role não aparece no browser.
9. Validação: mudança de status cria evento append-only; fato rejeitado não aparece em consulta padrão de fatos validados.
10. Purge: conteúdo autorizado deixa de ser retornado; hash/run/auditoria mínima permanecem; replay não ressuscita versão expurgada sem ação explícita.

## 10. Migrations aplicadas e rollback

### 10.1 Extensão de análise histórica (Story 6.5)

A migration aditiva `0043_decision_intelligence.sql` cria o schema `analytics` separado do warehouse e do domínio operacional. As tabelas `indicator_definition`, `analysis_run`, `indicator_snapshot`, `alert`, `insight`, `scenario` e `decision_record` preservam contrato, versão, premissas, evidência, cobertura, confiança e ciclo de decisão. Definições e snapshots são append-only por trigger; um replay idêntico é reconhecido por `source_digest + catalog_digest + pipeline_version` e retorna o `run_id` existente.

`public.list_decision_facts` é uma RPC limitada a 10.000 linhas, com filtros de período e leitura somente de fatos/proveniência. Ela não altera nenhuma tabela de vendas, clientes, despesas, documentos ou indicadores oficiais. O relatório do CLI e o painel exibem estados `ready`, `closed` e `insufficient_data` para distinguir valor calculável, ausência de sinal e lacuna.

A correção de parsing decimal da NFe usa `warehouse.fact_correction_event`: o fato incorreto é preservado e marcado como `rejected`, enquanto um novo fato com a extração corrigida é criado como `pending`. A função de reparo é exclusiva do `service_role`, idempotente por fato antigo e não publica análise automaticamente; a decisão final continua sendo da revisão humana.

As migrations `0008_epic6_ingestion_knowledge_warehouse.sql` até `0013_epic6_integrity_guards.sql` implementam o contrato no Supabase local, incluindo schemas, catálogo, RPCs, RLS, dedupe/replay, quota, pgvector, HNSW e endurecimento de Storage/validação. Embeddings semânticos usam E5 local de 384 dimensões; o piloto validado usa o artefato ONNX quantizado q8 registrado em `docs/research/epic-6-e5-model-manifest-2026-08-07.json`. O provider determinístico permanece somente como fallback de testes.

Operação do piloto:

1. snapshot do schema atual e teste no Supabase local;
2. migration aditiva para extensões, enums, schemas e tabelas, sem tocar `0000–0006` além de referências somente leitura;
3. backfill em lotes idempotentes, com quota guard e índices após carga;
4. validação de constraints, RLS, RPCs e replay;
5. publicação por feature flag/service layer; nenhum acesso direto da UI;
6. ativação de Storage amplo e expansão do HNSW somente após medir o piloto; o HNSW restrito do piloto local já está presente no schema as-built.

Rollback é lógico: marcar publicação/chunks/fatos como `invalid` ou `superseded`, retirar da busca e remover apenas objeto não referenciado. Em falha de migration, usar rollback transacional/arquivo de reversão da mesma migration e restore do backup existente; não reescrever tabelas operacionais nem apagar evidência de inventário.

## 11. Decisões pendentes e handoff

- `@architect`: revisar no piloto a capacidade do Free, parâmetros do índice vetorial e expansão do modelo local.
- `@po`: aceitar catálogo mínimo de fatos, sensibilidade, retenção e guard de 80% após observar o piloto.
- `@dev/@qa`: executar o piloto com a raiz do HD montada, registrar cobertura/qualidade e decidir expansão.

O contrato está implementado em migrations, CLI e módulos locais; este documento permanece a referência de desenho e não autoriza apagar o original no HD.
