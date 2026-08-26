# Epic 6 — QA Gate Final

**Data:** 2026-08-08
**Revisor:** Quinn (Test Architect & Quality Advisor)
**Escopo:** Stories 6.1, 6.2, 6.3 e 6.4
**Veredito:** **PASS — 10/10**

## Resumo

O gate final foi executado sobre a working tree atual e as migrations limpas. Não foram encontrados achados CRITICAL ou HIGH. As correções de integridade (publicação staged/atômica, replay/rotação, quota transacional por lote, guards append-only e expurgo por alvo) estão implementadas e cobertas por integração Supabase local.

## Evidências executadas

| Verificação | Resultado |
|---|---|
| `supabase db reset --local --no-seed` | PASS — migrations 0000–0013 aplicadas em banco limpo |
| `npm run test:integration:knowledge` | PASS — 1/1 teste, incluindo RLS, replay/rotação, quota, purge e append-only |
| `npm test` | PASS — web 69 passed, knowledge 12 passed; 15 testes web skipped pré-existentes |
| `npm run lint` | PASS — na execução de 2026-08-08, somente avisos de acessibilidade já existentes; esses avisos foram encerrados por lint limpo em 2026-08-10 |
| `npm run typecheck` | PASS |
| `npm run build` | PASS |
| `supabase db lint --local` | PASS — sem schema errors |

## Rastreabilidade AC → evidência

| Story | Acceptance criteria cobertos | Evidência principal |
|---|---|---|
| 6.1 | AC1–AC6 | Testes de classificação/quarentena, hashing e caminhos; integração de dedupe, versão vigente, promoção atômica, replay, RLS e relatório sanitizado |
| 6.2 | AC1–AC6 | Catálogo/valor tipado, locator de faixa, dedupe de fatos, validação autenticada, filtro de consulta, RLS e bloqueio de adulteração do evento append-only |
| 6.3 | AC1–AC6 | Publicação current, chunking/digest determinístico, E5 384d/checksum, busca text/semantic/hybrid, ranking/cursor composto, RLS e rotação de modelo |
| 6.4 | AC1–AC6 | RLS/Storage privado, quota pause/reserve/revalidate/compensate, purge document/fact/chunk, trilha append-only, relatório e perguntas do piloto |

## NFR e segurança

- **Segurança:** RLS `FORCE`, papéis internos, bucket privado, ausência de `service_role` no browser, logs sanitizados e quarentena de segredos verificados.
- **Confiabilidade:** transições de versão protegidas por RPC, replay idempotente, dedupe determinístico e migrations aplicáveis do zero verificados.
- **LGPD/auditoria:** purge remove referências pesquisáveis e mantém somente digest/contagens sanitizados; eventos e snapshots são append-only no banco.
- **Observabilidade:** runs, snapshots, estados, contagens, erros codificados e relatório por `run_id` presentes e testados.

## Achados e recomendações

`top_issues: []` para o gate. Os avisos de acessibilidade registrados na execução histórica eram anteriores ao Epic 6 e não alteravam o veredito; a rodada posterior de lint limpo os encerrou. A medição de capacidade Free em produção e a decisão de expansão do corpus continuam decisões de produto/ambiente, não bloqueios de qualidade do código do piloto.

As seções `QA Results` das quatro stories foram atualizadas com este veredito; status, ACs, tasks, Dev Agent Record, Change Log e File List permaneceram inalterados.

## Revalidação de segurança e repetibilidade — 2026-08-10

- Dependências transitivas do runtime local foram endurecidas para
  `onnxruntime-node@1.27.0`, `sharp@0.35.3` e `adm-zip@0.6.0`.
- `npm audit --omit=dev` e `npm audit` passaram com **0 vulnerabilidades**.
- Smoke real do `LocalE5EmbeddingProvider` contra o modelo ONNX provisionado:
  **PASS**, vetor finito com 384 dimensões.
- A integração passou a usar arquivo/token únicos e consultas restritas ao
  documento da própria execução, removendo a dependência de banco vazio.
- `npm run test:integration:knowledge` foi executado duas vezes consecutivas no
  mesmo banco local: **PASS 1/1 nas duas execuções**.

O veredito permanece **PASS — 10/10**, agora sem o concern de estado residual
registrado na primeira execução histórica do gate.
