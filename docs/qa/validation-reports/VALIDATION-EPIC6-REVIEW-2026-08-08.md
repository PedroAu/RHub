# Revalidação formal do PO — Epic 6

> **Registro histórico supersedido (2026-08-10):** este relatório foi emitido antes
> da migration `0013_epic6_integrity_guards.sql` e dos hardenings subsequentes. O
> gate QA reproduzível posterior em `docs/qa/gates/EPIC6-QA-GATE-2026-08-08.md`
> encerrou os findings e registrou **PASS 10/10** após reset limpo, integração verde,
> lint, typecheck, build e db lint. As conclusões NO-GO abaixo permanecem apenas como
> trilha histórica, não como estado atual de aceite.

**Data:** 2026-08-08

**Validador:** @po (Pax)

**Escopo:** Stories 6.1–6.4, adendo do PRD, arquitetura do Epic 6, evidências do piloto e gate arquitetural de 2026-08-08.

**Entrada mandatória:** `docs/qa/validation-reports/ARCHITECTURE-REVIEW-EPIC6-2026-08-08.md`

**Modo:** abrangente, com aplicação do `validate-next-story` e do PO Master Checklist às condições atuais de aceite.

**Veredito geral:** **NO-GO para aceite/Done e para expansão do corpus**

**Status de lifecycle:** Stories 6.1–6.4 permanecem **Ready for Review**. Nenhuma transição para `Done` ou `Approved` foi autorizada.

## 1. Resumo executivo

O Epic 6 está coerente com o objetivo de produto e preserva as fronteiras centrais: CLI-first, processamento local/Supabase, três bounded contexts isolados, nenhuma mutação automática do domínio operacional, RLS/FORCE RLS, Storage privado e rastreabilidade de execução.

O gate arquitetural `CONCERNS`, porém, demonstra que critérios de aceitação já marcados como implementados não estão integralmente satisfeitos nos caminhos críticos de falha. A publicação pode promover versões antes da verificação completa; eventos declarados append-only ainda podem ser alterados pela credencial de pipeline; a quota não é reservada/revalidada por lote; o expurgo cobre apenas documento e não remove objeto do Storage; busca/paginação e localização de fatos divergem do contrato; e a evidência atual do piloto não mede o projeto Free real nem valida a qualidade das citações.

Esta revalidação não substitui o veredito exclusivo de qualidade do `@qa`. Como as stories já estão em `Ready for Review`, o pre-check do fluxo `validate-next-story` impede aplicar a transição `Draft → Ready`; o resultado correto é registrar o NO-GO de aceite e manter o status atual até correção e nova revisão reproduzível.

## 2. Fontes e evidências avaliadas

- `docs/prd.md`, Epic 6 — objetivo, fronteira do piloto e critérios de sucesso.
- `docs/architecture/architecture.md`, especialmente §§2.6, 8, 10.2 e 12.4.
- `docs/architecture/epic-6-schema-design.md` e `docs/architecture/epic-6-rls-policies.md`.
- Stories `6.1`–`6.4` e `docs/stories/epics/epic-6-ingestao-documental/RUN-LOG.md`.
- Gate `ARCHITECTURE-REVIEW-EPIC6-2026-08-08.md`, incluindo findings A-01–A-04, M-01–M-05 e L-01–L-03.
- Evidências `epic-6-dry-run-2026-08-07.json`, `epic-6-pilot-report-e5-2026-08-07.json`, `epic-6-search-smoke-e5-2026-08-07.json` e `epic-6-pilot-report.md`.
- Relatório histórico `VALIDATION-EPIC6-STORY6.1-2026-08-05.md`, agora supersedido para fins de decisão corrente por esta revalidação; permanece como registro histórico do gate de draft.

## 3. Resultado por story

| Story | Score | Veredito de aceite | Bloqueadores principais | Lifecycle |
|---|---:|---|---|---|
| **6.1 — Fundação de ingestão** | **6/10** | **NO-GO** | A-01 viola AC2/AC4: promoção não atômica, colisão de versão corrente e replay incapaz de reparar publicação parcial; falta integração de falha parcial/nova versão. | Manter `Ready for Review` |
| **6.2 — Warehouse e proveniência** | **5/10** | **NO-GO** | A-02 viola AC4: eventos não são imutáveis no banco; M-02 viola AC2 ao apontar fatos para o primeiro locator; catálogo/sensibilidades ainda requerem aceite explícito do PO. | Manter `Ready for Review` |
| **6.3 — Knowledge base e busca** | **5/10** | **NO-GO** | A-01 afeta publicação/versionamento dos artefatos; M-01 viola AC4 por paginação instável e ranking textual incorreto; falta gate de integração dos cenários críticos. | Manter `Ready for Review` |
| **6.4 — Piloto, segurança e operação** | **4/10** | **NO-GO** | A-02/A-03/A-04 violam AC3/AC4; M-04 impede AC5/AC6; não há decisão `maintain/adjust/expand` sustentada por consumo Free real e avaliação de citações. | Manter `Ready for Review` |

### 3.1 Story 6.1 — avaliação detalhada

**Pontos conformes:** escopo CLI-first; classificação/quarentena; hashing e catálogo isolado; estados explícitos; relatório sanitizado; executor/gate coerentes; nenhuma mutação operacional encontrada.

**Bloqueadores:**

1. Implementar publicação staged/atômica por documento e trocar ponteiros correntes somente após chunks, embeddings e fatos estarem verificados.
2. Tornar a rotação de versão segura no mesmo caminho/root, sem violar o índice único de versão corrente.
3. Tornar replay reconciliador, capaz de completar ou invalidar artefatos parciais em vez de considerar toda versão `published` como concluída.
4. Anexar integração reproduzível para nova versão, falha injetada em chunk/embedding/fato e replay reparador.

**Condição objetiva de revalidação:** A-01 fechado em código/migration com testes de integração verdes sobre schema limpo; `@architect` sem HIGH aberto para o fluxo de publicação e `@qa` com gate reproduzível.

### 3.2 Story 6.2 — avaliação detalhada

**Pontos conformes:** fatos tipados; dedupe básico; separação do domínio operacional; confiança/estado de validação; consulta restrita; nenhuma promoção automática observada.

**Bloqueadores:**

1. Adicionar guard DB-side que rejeite `UPDATE`/`DELETE` de `fact_validation_event` inclusive via service role, com teste negativo.
2. Persistir o locator real do fato (página/seção/linha/offset quando disponível); não apontar todos os fatos para o primeiro locator do documento.
3. Registrar aceite explícito do PO para o catálogo mínimo de fatos e sensibilidades antes do aceite funcional.

**Condição objetiva de revalidação:** A-02 e M-02 fechados, teste de adulteração via service role verde, proveniência de fatos validada em múltiplas localizações e decisão de produto registrada.

### 3.3 Story 6.3 — avaliação detalhada

**Pontos conformes:** FTS e vetores locais 384d; execução offline; RLS; modos text/semantic/hybrid; filtros; nenhum binário retornado; modelo/revisão registrados.

**Bloqueadores:**

1. Fechar A-01 para impedir que versão/chunks/embeddings parciais sejam publicados ou tratados como vigentes.
2. Usar cursor composto compatível com toda a ordenação e provar continuidade sem perda/duplicação quando timestamps empatam.
3. Corrigir o modo `text` para ordenar por `text_score`.
4. Executar integração com limites pequenos, múltiplos chunks do mesmo `published_at`, rotação de modelo e falha/replay.

**Condição objetiva de revalidação:** A-01 e M-01 fechados, paginação/ranking cobertos por integração verde e `@qa` confirmando AC1–AC6 em Supabase local limpo.

### 3.4 Story 6.4 — avaliação detalhada

**Pontos conformes:** RLS/FORCE RLS; negação de anon/sessão sem perfil nas evidências existentes; bucket privado e assinatura server-side; dry-run real de 14.194 arquivos/34,95 GB; piloto controlado offline com E5; estados de erro explícitos.

**Bloqueadores:**

1. Implementar reserva, revalidação e compensação de quota por lote, inclusive antes de Storage; a medição deve refletir DB/Storage/índices reais.
2. Implementar expurgo idempotente para `document`, `version`, `fact`, `chunk` e `storage_object`, incluindo remoção/verificação do objeto e teste de não ressurreição.
3. Proteger `purge_event` contra alteração/remoção inclusive pelo pipeline.
4. Gerar relatório estritamente por `run_id` e comprovar consumo real do projeto Free, não apenas Supabase local com uso zero.
5. Registrar avaliação sanitizada das perguntas e da correção de origem/página/seção de cada citação.
6. Registrar decisão PO `maintain`, `adjust` ou `expand`; até lá, manter `pending_po_review`, corpus controlado e carga integral proibida.

**Condição objetiva de revalidação:** A-02, A-03, A-04 e M-04 fechados; integração/QA cobre RLS positivo/negativo, quota multi-lote, signed URL/checksum, todos os alvos de purge e não ressurreição; relatório Free por-run e decisão de produto anexados.

## 4. Requisitos bloqueadores consolidados

1. **Atomicidade e replay:** fechar A-01 com publicação staged/atômica, promoção segura e replay reparador.
2. **Auditoria append-only:** fechar A-02 em `fact_validation_event` e `purge_event` (avaliar também `quota_snapshot`) com proteção DB-side e teste via service role.
3. **Quota por lote:** fechar A-03 antes de qualquer expansão; fail-closed inicial não substitui reserva/revalidação/compensação.
4. **Expurgo por alvo:** fechar A-04 ou promover uma redução formal de escopo/AC pelo fluxo de produto antes de reimplementar; o estado atual não satisfaz AC4.
5. **Busca e proveniência:** fechar M-01 e M-02 com testes de paginação/ranking/localização.
6. **Gate de QA:** executar Supabase local sobre migrations limpas `0008`–`0012`, incluindo os cenários M-05; revisão arquitetural não substitui qualidade.
7. **Decisões de produto:** aceitar catálogo mínimo/sensibilidades; manter `retention_until = null` até orientação jurídica/produto; decidir guard e expansão somente com evidência real.
8. **Piloto:** relatório por-run, perguntas/citações avaliadas e consumo Free real; manter `pending_po_review` até isso existir.

## 5. Débitos não bloqueantes

- **M-03/HNSW:** registrar decisão arquitetural baseada em bytes/`EXPLAIN` ou mover a criação do índice para migration posterior condicionada. É bloqueador de expansão, mas não invalida sozinho o vertical slice local já controlado.
- **Higiene de evidência:** alinhar `epic-6-rls-policies.md` ao que os testes versionados realmente demonstram; não declarar como executados cenários apenas planejados.
- **Template:** as stories ainda não possuem seção `QA Results`; ela deve ser populada pelo `@qa`, sem o PO assumir essa autoridade.
- **CodeRabbit:** as stories registram integração desabilitada e a revisão manual foi aplicada. O `core-config.yaml` não possui chave explícita `coderabbit_integration.enabled`; alinhar a configuração futuramente para remover ambiguidade, sem bloquear este gate manual.
- **Operação:** completar os `Completion Notes` das Stories 6.2–6.4 quando o executor fechar as correções.

## 6. PO Master Checklist — síntese aplicável

O projeto nasceu greenfield, mas o Epic 6 é uma extensão brownfield sobre sistema e schema existentes, sem nova UI. Itens de scaffolding greenfield e UI/UX foram tratados como N/A; riscos de integração brownfield foram aplicados.

| Categoria | Resultado | Observação |
|---|---|---|
| Project setup / ambiente | PASS | CLI, dependências e fontes estão documentados; Poppler/E5 possuem instruções locais. |
| Infraestrutura / dados | CONCERNS | Sequência existe, mas atomicidade, append-only, quota e purge não fecham as invariantes. |
| Dependências externas | PASS | Processamento offline; nenhuma API externa de conteúdo autorizada. |
| UI/UX | N/A | Epic sem UI nova. |
| Responsabilidades | PASS com ressalva | Executor/gates técnicos definidos; `@qa` ainda precisa emitir o veredito de qualidade. |
| Sequenciamento | PASS | 6.1 → 6.2/6.3 → 6.4 é coerente; expansão permanece posterior ao piloto. |
| Risco brownfield | NO-GO | Rollback lógico existe no desenho, mas publicação parcial e purge incompleto elevam risco de integridade/retenção. |
| Alinhamento MVP | PASS | Corpus integral segue explicitamente fora do compromisso. |
| Documentação/handoff | CONCERNS | RUN-LOG e afirmações de testes exigiam sincronização; QA Results pendente. |
| Pós-MVP/monitoramento | PARTIAL | Observabilidade existe; medição real do Free e decisão de expansão faltam. |

**Prontidão geral para aceite:** **50% (NO-GO)**. O valor é uma síntese de readiness, não percentual de implementação concluída.

## 7. Gates atuais

| Gate | Estado registrado | Observação |
|---|---|---|
| `npm run lint` | PASS | 34 warnings conhecidos de acessibilidade; sem erro bloqueante. |
| `npm run typecheck` | PASS | Sem erro registrado. |
| `npm test` | PASS | 75 testes aprovados; 15 ignorados. |
| `npm run build` | PASS | Build de produção concluído. |
| Integração Epic 6 / Supabase local | **NÃO REEXECUTADA nesta revalidação** | Instância local inativa; evidências anteriores foram revisadas, mas não substituem o novo gate requerido. |
| CodeRabbit | N/A | Fluxo tratado como desabilitado; revisão manual aplicada. |

Os quatro gates gerais reduzem risco de regressão estática, mas não fecham os findings dependentes de transações, RLS/service role, Storage, quota, paginação e replay em banco real.

## 8. Condição objetiva para nova validação

Solicitar nova validação somente quando existir um pacote único de evidência contendo:

1. correções A-01–A-04 e M-01/M-02 rastreadas nas stories/file lists;
2. migrations limpas e integração Epic 6 executada em Supabase local ativo;
3. testes de nova versão, falha parcial/replay reparador, append-only via service role, quota multi-lote, paginação empatada, locator de fato, signed URL/checksum e todos os alvos de purge;
4. relatório de piloto escopado por `run_id`, uso real do Free e avaliação sanitizada das perguntas/citações;
5. decisão de produto sobre catálogo/sensibilidades, retenção nula, guard e `maintain/adjust/expand`;
6. gate `@architect` sem HIGH aberto e veredito formal do `@qa`.

Até esse pacote existir: **não promover stories, não ampliar corpus, não publicar a carga integral e não habilitar upload amplo de originais**.

## 9. Decisão final

**NO-GO para aceite do Epic 6.** A implementação permanece em `Ready for Review`, com o piloto controlado reconhecido como executado e a expansão explicitamente bloqueada. Esta decisão supersede o NO-GO histórico da Story 6.1 apenas como avaliação corrente; não apaga seu valor como registro do gate inicial de draft.

— Pax, equilibrando prioridades 🎯
