# Validação — Core Quality Hardening

**Data:** 2026-08-11

**Revisor:** Quinn (Test Architect)
**Escopo:** concerns históricos dos gates das Epics 1–3

## Veredito

**PASS 10/10** para todas as stories implementadas revisadas neste ciclo. Não restam CRITICAL, HIGH, FAIL, CONCERNS ou gaps de AC no escopo técnico endurecido.

## Correções verificadas

- CI dedicada com lint, typecheck, unit, build, audit, integrações Supabase e db lint.
- Grants/RLS exercidos contra Postgres real; anônimo negado e elevação de papel bloqueada.
- Criação e edição de vendas atômicas por RPC transacional, com rollback comprovado.
- RPCs de venda executadas como invoker, mantendo RLS ativa dentro da transação.
- Histórico de status gravado uma única vez pelo trigger append-only.
- Upload de documentos com compensação de Storage em falha de metadados.
- Testes comportamentais financeiros e validação real de FK de entrega.
- Pipeline visual de vendas coberto por teste de componente.
- Limite diário de capacidade protegido contra inserts concorrentes.

## Evidência executada

| Gate | Origem | Resultado |
|---|---|---:|
| `npm run lint` | raiz do repositório | PASS |
| `npm run typecheck` | raiz do repositório | PASS |
| `npm test` | raiz do repositório | PASS — web 114, knowledge 12, documents 6; 32 integrações gated na suíte padrão |
| `npm run build` | raiz do repositório | PASS |
| `npm audit --audit-level=high` | raiz do repositório | PASS — 0 vulnerabilidades |
| `npm run test:integration:core` | raiz do repositório + Supabase local | PASS — 23/23 |
| `npm run test:integration:capacity` | raiz do repositório + Supabase local | PASS — 4/4, incluindo concorrência |
| `npm run test:integration:documents` | raiz do repositório + Supabase local | PASS — 4/4 |
| `npm run test:integration:knowledge` | raiz do repositório + Supabase local | PASS — 1/1 |
| `supabase db reset --local --no-seed` | raiz do repositório | PASS — migrations 0000–0019 |
| `supabase db lint --local` | raiz do repositório | PASS — nenhum erro de schema |
| `actionlint .github/workflows/ci.yml` | raiz do repositório | PASS |

## Traceabilidade de fechamento

| Finding histórico | Evidência de encerramento |
|---|---|
| CI ausente (1.1) | `.github/workflows/ci.yml`, runners locais e audit/db lint |
| RLS gated (2.1) | `rls.test.ts`, `cliente.test.ts`, runner core e job Supabase |
| Venda sem atomicidade (2.2) | migration 0018, RPCs transacionais e `venda-atomicidade.test.ts` |
| Pipeline sem teste de componente (2.4) | `lista-vendas.test.tsx` |
| Histórico com janela/duplicação (2.4) | trigger único + integração de cardinalidade exata |
| Storage sem compensação (2.6) | compensação e três cenários negativos unitários |
| Financeiro apenas por schema (3.1) | fake-client comportamental |
| FK de entrega não provada (3.2) | integração real com entrega inválida |
| Corrida no teto diário de capacidade (5.2) | row lock por colaborador + teste simultâneo |

## CodeRabbit

A primeira passada light encontrou cinco pontos acionáveis (dois major e três minor), todos corrigidos no mesmo ciclo:

- validação numérica explícita da RPC de venda;
- asserção do motivo de rejeição concorrente;
- asserção do código FK `23503`;
- verificação de cleanup/purge sem resíduos;
- asserção do código de privilégio `42501` na coluna `papel`.

A segunda passada encontrou cinco refinamentos adicionais, também corrigidos: códigos FK exatos nos rollbacks, `SECURITY INVOKER` nas RPCs, origem dos comandos documentada, papel alternativo no teste RLS e documento de fixture aleatório.

A terceira passada concluiu com **No findings**. Resultado final: nenhum CRITICAL, HIGH, major, minor ou suggestion pendente no diff.

## Limite do veredito

Este PASS cobre apenas stories já implementadas. Não converte em concluídas as pendências de produto/produção da Epic 5: ciclo comercial real para ROI (5.1), decisões de logística (5.4), integração fiscal NFS-e revalidada (5.5) e decisão sobre materiais/assinatura (5.6).
