# Epic 2 — Cadastro de Vendas & Ciclo do Empenho (M1) | RUN-LOG

**Epic Context:** FR1–FR9. Clientes, Venda/Inscrição com participantes, Pagamento, máquina de status do ciclo do empenho, Nota Fiscal, anexos de documento.
**Status:** ✅ Done (todas as 6 stories, com gates QA retroativos aplicados na Wave 2)
**Created:** 2026-07-03 (Wave 2 / Closure C2)

---

## Wave 1: Implementação do core de vendas (2.1–2.6)

**Period:** até 2026-06-29
**Goal:** Implementar o slice completo de vendas — cadastro de clientes, venda/inscrição com participantes, pagamento, máquina de status do empenho, nota fiscal e anexos — sobre o baseline de schema da migration `0003_sales_core.sql`.
**Status:** ✅ DONE em código; **sem gate QA formal nem RUN-LOG até esta wave** — débito de processo identificado na auditoria `epic-2-5-execution-plan.md` v2 (2026-07-03) e fechado na Wave 2.

### Delivered

- `packages/vendas/` — service layer completo: `cliente.service.ts`, `venda.service.ts`, `pagamento.service.ts`, `status.service.ts`, `nota-fiscal.service.ts`, `documento.service.ts`.
- `apps/web/src/app/(app)/vendas/` — UI autenticada para clientes, vendas, pagamentos, ciclo de status, NF e anexos.
- Migration `0003_sales_core.sql` (schema base) + migration `0006` (bucket privado de Storage para anexos, NFR3).
- Story 2.1 (Cadastro de Clientes): CRUD com dados fiscais/endereço, classificação público/privado, busca por nome/CNPJ normalizado, bloqueio de exclusão com vendas vinculadas.
- Story 2.2 (Registro de Venda/Inscrição): vínculo Cliente/Turma(entrega)/Canal, Responsável separado de N Participantes, contrato exige item + participante.
- Story 2.3 (Pagamento da Venda): forma/vencimento/status restritos a depósito/boleto/empenho/cartão, alimenta a receita consolidada de M3/M4.
- Story 2.4 (Máquina de status do ciclo do empenho): fluxo público completo + caminho privado curto Proposta→Pago, transições inválidas bloqueadas.
- Story 2.5 (Registro de Nota Fiscal): número/data/valor/status vinculados à venda, emissão manual explicitada (fora do MVP a automação).
- Story 2.6 (Anexar documentos à venda): tipos restritos ao domínio do PRD (empenho/contrato/nf), upload em bucket privado + download por URL assinada.

### Decisions

- **Bloqueio de exclusão de cliente:** `ON DELETE CASCADE` do schema é adequado para expurgo LGPD deliberado, mas perigoso como fluxo comum — aplicação passou a checar vendas vinculadas antes de permitir exclusão (Story 2.1).
- **Persistência de venda com múltiplos participantes:** `criarVenda`/`editarVenda` tratam itens/participantes com delete+insert coerente por edição (Story 2.2).
- **Storage de anexos:** bucket privado (migration 0006) com download por URL assinada, aderente ao NFR3, em vez de bucket público (Story 2.6).

### Blockers Resolved

- Nenhum blocker de implementação registrado nesta wave; o único "bloqueio" real era de processo (ausência de gate QA), fechado na Wave 2.

### Carry-forward to Wave 2

- Gerar gates QA retroativos para as 6 stories (responsabilidade @qa, Wave 2/C1).
- Adicionar entradas de Change Log citando os gates (responsabilidade @sm, Wave 2/C2 — este documento).

---

## Wave 2: Closure — Gates Retroativos + Change Log (C1 → C2)

**Period:** 2026-07-03
**Goal:** Fechar o débito de processo da Wave 1 (ausência de gate QA) sem alterar código.
**Status:** ✅ DONE

### Delivered

- **@qa (C1):** 6 gates retroativos gerados, todos **PASS**:
  - `docs/qa/gates/2.1-cadastro-clientes.yml` — score 88
  - `docs/qa/gates/2.2-registro-venda.yml` — score 90
  - `docs/qa/gates/2.3-pagamento-venda.yml` — score 90
  - `docs/qa/gates/2.4-maquina-status.yml` — score 92
  - `docs/qa/gates/2.5-registro-nota-fiscal.yml` — score 90
  - `docs/qa/gates/2.6-anexar-documentos.yml` — score 90
  - Checks globais desta wave: `npm run lint` limpo, `npm run typecheck` limpo, `npm test` 43 passed / 9 skipped (suítes de integração Supabase gated), `npm run build` sucesso.
- **@sm (C2):** Change Log de cada story (2.1–2.6) atualizado citando o gate correspondente e o verdict/score. Status das 6 stories **permanece `Done`** (já estava correto) — nenhuma mudança de status necessária.

### Decisions

- Nenhuma mudança de status necessária para Epic 2: as 6 stories já estavam corretamente marcadas `Done`; o gap era exclusivamente ausência de evidência formal de QA.

### Blockers Resolved

- Débito de processo (ausência de gate QA para 2.1–2.6) fechado.

### Carry-forward

- **Débito de teste (baixo, não bloqueante):** os testes de integração RLS (`tests/integration/cliente.test.ts`, `rls.test.ts`) exigem `RUN_SUPABASE_INTEGRATION` e ficam `skipped` na suíte padrão — a enforcement real de RLS/acesso anônimo não é exercida em CI. Nenhum follow-up formal aberto para Epic 2 especificamente (o débito equivalente para as views/RPC financeiras do Epic 3/4 está rastreado na Story `3.5`).
- CodeRabbit CLI segue falhando por autenticação neste ambiente em todos os 6 gates — mesma limitação já registrada no Epic 1; todos os pareceres foram concluídos por inspeção manual + checks locais.

### Original handoffs

Nenhum handoff formal foi gerado para Epic 2 (Wave 1 usou dispatch direto de subagente por escopo, conforme `epic-2-5-execution-plan.md` §"Subagent Map", não o protocolo de handoff padrão). Nada a arquivar.

---

**Consolidated by:** River (@sm) — 2026-07-03, Wave 2 / Closure C2.
