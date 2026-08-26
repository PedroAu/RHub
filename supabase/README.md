# RHub v2.0 — Database (Supabase / Postgres)

> Owner: **@data-engineer (Dara)** · Source of truth: `docs/architecture/architecture.md` §4, §5, §12.1
> Created: 2026-06-24

This directory holds the detailed DDL, RLS policies, state machine, financial
VIEWs/RPCs, Storage config, and dev seed for RHub v2.0 — the RH Cursos internal
strategic-management platform.

## Migration convention

`[AUTO-DECISION]` Files are numbered `NNNN_descricao.sql` (zero-padded sequence)
rather than the Supabase CLI timestamp form (`<ts>_name.sql`). Reason: this is a
greenfield schema authored as one coherent set; a readable, dependency-ordered
sequence is clearer for review than timestamps. When the project starts using
`supabase migration new`, future migrations adopt the timestamp form and these
foundational files remain as the `0000`–`0006` baseline.

Apply order (each file is **idempotent** — safe to re-run):

| # | File | Domain | NFR4 gate |
|---|------|--------|-----------|
| 0000 | `init_extensions_helpers.sql` | extensions, `touch_updated_at()` | not gated |
| 0001 | `foundation_profiles.sql` | profiles, `current_papel()`, signup trigger, papel immutability, RLS | **not gated** (Epic 1 may apply) |
| 0002 | `catalog_oferta_entrega_canal.sql` | oferta, entrega, canal, RLS, índices | **not gated** (M2 / Epic 1) |
| 0003 | `sales_core.sql` | cliente, venda, item_venda, participante, pagamento, documento, **máquina de status**, índices, RLS | **GATED** |
| 0004 | `finance_costs.sql` | custo_direto, despesa_nao_direta, RLS, índices | **GATED** |
| 0005 | `finance_views_rpcs.sql` | margem, lucro curso/canal, receita, previsão (VIEW/RPC) | **GATED** |
| 0006 | `storage_documentos_privados.sql` | private bucket + Storage policies | infra (tied to gated `documento`) |
| — | `seed.sql` | canais + ofertas/entregas de exemplo (ungated only) | not gated |

## Desenvolvimento local: administrador

`supabase db reset` executa `seed.sql`, que cria de forma idempotente o usuário
administrador local abaixo. O trigger da migration `0001` cria o respectivo
perfil com `papel = 'gestor_interno'`.

```text
e-mail: admin@rhcursos.com.br
senha:  RHubLocal#2026
```

Essa credencial é exclusiva do banco local e não deve ser usada no Supabase
remoto. `supabase stop`/`supabase start` preservam o volume; `supabase db reset`
é destrutivo e recria o banco, mas repõe esse usuário automaticamente.

## ⚠️ NFR4 GATE — schema de vendas congelado sobre fichas SINTÉTICAS

Migrations **0003, 0004, 0005** (domínio de VENDAS + cálculo financeiro derivado)
foram validadas contra **fichas sintéticas** (1 ficha real de turma aberta + 2
exemplos sintéticos de in company e mentoria). As fichas sintéticas confirmam a
**forma/variabilidade** do modelo, **não os campos/valores exatos**.

**Antes de aplicar em produção (Epic 2):** revalidar com **1–2 fichas/contratos
REAIS** (in company, mentoria, venda pública). Ver `architecture.md` §12.1 (gate),
risco R2, e PRD NFR4.

**Fundação (0001) e catálogo (0002) NÃO estão sob o gate** e podem ser aplicados
agora (Epic 1).

## Máquina de status do empenho (ADR-5 / §4.4)

`[AUTO-DECISION]` Implementada como **tabela `transicao_permitida` (data-driven) +
trigger `enforce_status_transition()`**, e NÃO como CHECK hardcoded. Razão: o ciclo
do empenho é regra de negócio central; externalizar o grafo como dado permite
ajuste sem deploy e é diretamente testável. O trigger é a metade DB-side da
"defesa dupla" (a service layer é a outra metade). Transições inválidas são
bloqueadas no banco (`check_violation`); `transicao_status` é append-only
(UPDATE/DELETE bloqueados por trigger — auditoria NFR6).

- Público (`natureza='publico'`): Proposta→Empenhado→Realizado→NFEmitida→Liquidado→Pago
- Privado (`natureza='privado'`): Proposta→Pago (caminho curto)

## Cálculo financeiro (NFR2 / ADR-6) — derivado, nunca persistido

Tudo é VIEW/RPC; zero número pré-calculado:
- `vw_venda_total` — valor da venda = Σ itens (valor_total NÃO é coluna).
- `vw_margem_entrega` — margem de contribuição por entrega = receita paga − custos diretos (SEM overhead, NFR5).
- `vw_lucro_por_curso` (FR18), `vw_lucro_por_canal` (FR19), `vw_receita_consolidada`.
- `previsao_faturamento(dias_min,dias_max)` (FR20) — janela empenho→pagamento (default 15–30d).
- Receita por entrega é **rateada proporcionalmente ao valor de item** quando uma venda abrange várias entregas.
- Rateio de overhead (FR16) é camada **opcional isolada** (ADR-7) — **não** incluída; backlog até decisão do fundador. Nunca misturar com a margem.

## RLS / LGPD (§5)

- RLS **ENABLE + FORCE** em todas as 14 tabelas + `storage.objects` (escopo do bucket).
- Papel lido de `profiles` via `current_papel()` / `is_gestor_interno()` (SECURITY DEFINER, `search_path` fixado) — **não** do JWT editável.
- MVP: papel único `gestor_interno` (autenticado = R/W no domínio). Enum `papel_usuario` é o ponto de extensão para granularidade futura (ADR-8) — adicionar valor é ALTER não-disruptivo.
- `profiles`: usuário lê/edita só o próprio registro; `papel` imutável pelo próprio usuário (anti-escalonamento, §12.1.8).
- Bucket `documentos-privados` **privado**; acesso só por signed URL server-side (ADR-9).
- `ON DELETE CASCADE` a partir de `auth.users`/`cliente`/`venda` para expurgo LGPD.

## Validação estática realizada

As 7 migrations + seed foram **aplicadas e testadas** contra um Postgres local
descartável (com stubs de `auth`/`storage`/`extensions`), em 2026-06-24. Verificados:
idempotência (re-run limpo), máquina de status (caminho válido + bloqueio de salto
inválido + caminho privado curto), auditoria append-only, trigger de signup,
imutabilidade de papel (self bloqueado / admin permitido), cálculo de margem
(5000 − 2000 = 3000), previsão de faturamento, e cobertura RLS em todas as tabelas.
**Nenhuma migration foi aplicada a um banco Supabase real** (greenfield sem Supabase rodando).
