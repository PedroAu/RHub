# Architecture Review — Story 5.3.1

**Data:** 2026-08-11
**Revisor:** Aria (@architect)
**Veredito:** **PASS — 10/10**
**Escopo:** proposta comercial automática (full-stack, CLI-first)

## Resumo executivo

O incremento está aderente à arquitetura brownfield do RHub e não introduz
dependência externa ou acoplamento indevido. O domínio foi isolado em
`packages/documentos`, a operação primária permanece no CLI e a rota web é
autenticada e somente leitura. Não há achados críticos, altos ou médios.

## Validação arquitetural

| Dimensão | Evidência | Resultado |
|---|---|---|
| Requisitos | Story 5.3.1 e decisão 5.3 delimitam um único incremento e oito ACs testáveis | PASS |
| Separação de responsabilidades | service layer, gerador PDF, CLI, migration e componente web separados | PASS |
| CLI-first | configuração, geração, histórico, liberação e download independem da UI | PASS |
| Dados | snapshot versionado, hash, sequência/revisão e índices específicos | PASS |
| Consistência | advisory lock por venda, estados controlados e compensação de Storage | PASS |
| Segurança | autenticação, papel gestor, RLS/FORCE RLS, menor privilégio e RPCs `SECURITY DEFINER` com validação explícita | PASS |
| Imutabilidade | proposta liberada, template e eventos protegidos por triggers; mudança exige nova revisão | PASS |
| Privacidade/LGPD | sem nomes de participantes; bucket privado; cascade autorizado apenas no expurgo controlado | PASS |
| Evolução | template `code/version`, aposentadoria controlada e package coeso permitem novos tipos sem alterar anexos manuais | PASS |
| Operação e testes | CLI sanitizada, erros estáveis, unitários, integração Supabase real, render visual e gates globais | PASS |

## Riscos residuais avaliados

- A geração envolve banco e Storage, que não compartilham transação; o desenho
  reduz o risco com estado `generating/failed`, caminho determinístico, upload
  sem sobrescrita e compensação explícita.
- A tela cria URLs assinadas para até 100 registros; o limite é adequado ao
  primeiro incremento e não afeta a operação CLI.
- O PDF usa fontes internas WinAnsi; o normalizador cobre o conteúdo português
  aprovado e o teste de paginação impede corte de textos extensos.

## Evidências

- Migration limpa 0000–0017 e `supabase db lint --local`: PASS.
- Integração de documentos: 4/4 PASS.
- Testes globais: 124 PASS no fluxo `npm test`.
- Build, lint, typecheck e auditoria de dependências: PASS.
- PDF A4 final renderizado e inspecionado sem sobreposição ou corte.

## Decisão

Arquitetura aprovada para o gate QA. O incremento preserva as fronteiras do
monorepo, os requisitos de segurança e a regra constitucional CLI-first.
