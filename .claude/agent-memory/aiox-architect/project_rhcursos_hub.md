---
name: project-rhcursos-hub
description: RHub v2.0 — plataforma INTERNA de gestão estratégica da RH Cursos; stack, modelo de dados de vendas/empenho e decisões arquiteturais (doc de arquitetura v2.0)
metadata:
  type: project
---

RHub **v2.0** é uma **plataforma INTERNA de gestão estratégica** da RH Cursos (uso interno, NÃO produto vendido) — consolida Vendas/Financeiro/Fiscal/Marketing para responder "qual curso/canal mais LUCRA". Diferencial: **margem de contribuição por entrega** → lucro por curso/canal. Dev solo, teto ~R$200/mês. 90% das vendas são setor público (via empenho).

**IMPORTANTE — pivô v1→v2:** a visão v1.0 (LMS B2C/EdTech "aprendizado que vira prova", cursos/alunos/templates) foi **DESCARTADA**. PRD v1 → `docs/prd-v1-obsoleto.md`; arquitetura v1 → `docs/architecture/architecture-v1-obsoleto.md`. Canônicos vigentes: `docs/prd.md` (v2.0, GO 9/10 @po) e `docs/architecture/architecture.md` (v2.0, @architect 2026-06-24).

**Stack CONFIRMADA (não contestada) na arquitetura v2.0:** Next.js 15 App Router + Supabase (Postgres/Auth/Storage) + Vercel; monorepo npm workspaces (`apps/web` + `packages/` shared/auth/catalogo/vendas/financeiro/painel/config); RLS-first; testes Vitest unit+integração contra Supabase local, com ênfase em **cálculo de margem** e **policies RLS**; e2e só smoke. Postgres é mandatório pelo domínio fortemente relacional (NoSQL rejeitado).

**Modelo de dados de alto nível (validado contra fichas SINTÉTICAS):** Cliente polimórfico (PJ/PF) → Venda (entidade central, máquina de status do empenho: Proposta→Empenhado→Realizado→NFEmitida→Liquidado→Pago; privado curto: Proposta→Pago) → ItemVenda → Oferta (tipo: turma_aberta|in_company|mentoria|consultoria|material|assinatura + modelo_preco) → Entrega (turma c/ datas OU projeto c/ sessões; cronograma = consulta derivada). Venda tem: Participantes N (≠responsável), Pagamentos 1:N (parcelas), Documentos anexos (bucket privado), TransicaoStatus (auditoria). CustoDireto vinculado à Entrega (base da margem); DespesaNaoDireta (overhead/proporcional) sem vínculo. **Margem MVP = contribuição (sem rateio); rateio = camada opcional isolada (FR16/Story 3.4 backlog).**

**Why:** constraints das Technical Assumptions do PRD (LEI) + validação do modelo de dados (`docs/research/validacao-modelo-dados-vendas.md`); recorrência/NFS-e/geração de docs/ROI/capacidade são Fase 2 (Epic 5).
**How to apply:** RLS-first + teto de custo; sem Redis/microsserviços/IaC no MVP. Indicadores do Painel = VIEW/RPC derivada (NFR2, zero campo persistido). Schema preparado p/ recorrência (Pagamento 1:N, oferta assinatura) mas UI fica p/ Fase 2.

**GATE NFR4 (bloqueia migrations de produção do Epic 2):** schema de vendas validado só contra fichas sintéticas; **revalidar com 1–2 fichas/contratos REAIS antes das migrations**. Epic 1 (fundação+catálogo) pode prosseguir.

**Pendente de @data-engineer (Dara):** DDL/enums, máquina de status (CHECK/trigger vs tabela transicao_permitida), VIEW/RPC de margem/lucro/previsão, RLS (MVP=autenticado tem acesso; coluna `profiles.papel` preparada p/ granularidade futura), Storage privado + signed URL, trigger profile `papel=gestor_interno`, ON DELETE CASCADE LGPD, índices, migrations.

**Pendente de @sm (River):** limpar `docs/stories/` dos órfãos v1 (`epic-5-social-sharing-distribution.md`, `5.1.linkedin-share-service.md`) antes do draft do Epic 1 (colisão de IDs com Epic 5 v2.0). Repo git já existe (não reinicializar).
