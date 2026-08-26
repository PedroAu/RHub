# Revisão arquitetural — Plataforma particular de e-mail

**Data:** 2026-08-21  
**Escopo:** EMAIL-2 a EMAIL-9 (MVP P0)  
**Revisor:** @architect (Aria)  
**Decisão atual:** CONCERNS — implementação em progresso; não liberar piloto

> **Correção de rastreabilidade (2026-08-21):** o GO original deste parecer foi
> reaberto depois que a auditoria comparou cada FR/NFR com código executável.
> As evidências abaixo descrevem a fundação existente, mas não comprovam todos
> os ACs nem os gates externos. O histórico foi preservado para auditoria.

## Evidências

- O domínio está isolado em `packages/email`, com rotas Next.js apenas como
  adaptadores; o editor importa o subpath browser-safe de templates e não
  expõe o SDK AWS nem credenciais ao cliente.
- PostgreSQL/Supabase contém as tabelas de contatos, templates versionados,
  transporte, campanhas, formulários, automações, transacionais, observabilidade
  e RLS por proprietário. Versões publicadas de templates são imutáveis.
- Envio usa adaptador SES server-side, estados por destinatário, eventos
  idempotentes e supressão automática para bounce, complaint e unsubscribe.
- Campanhas reservam a cota mensal por RPC atômica. A migração 0029 também
  rejeita `p_owner_id` diferente do usuário autenticado, mantendo a autorização
  no banco mesmo quando a função é chamada diretamente.
- O runner de automações avança uma ação por chamada, agenda `wait`, grava
  timeline e usa chave idempotente no contrato transacional para `send_email`.
- Formulários públicos têm resposta segura e CORS restrito ao contrato; nenhum
  segredo ou tabela administrativa é enviado ao browser.

## Resultado dos gates

| Verificação                                    | Resultado                                                                                                                                                    |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `npm run lint`                                 | passou                                                                                                                                                       |
| `npm run typecheck`                            | passou                                                                                                                                                       |
| `npm test`                                     | passou — 244 testes executados (web 183, knowledge 12, documentos 6, email 43); 40 condicionais ignorados                                                    |
| `npm run build`                                | passou — 27 páginas/rotas geradas, incluindo jobs, eventos e templates                                                                                       |
| `npm run test:integration:email`               | não executado; Supabase/Docker local está indisponível                                                                                                       |
| SQL smoke 0037–0039                            | 0037/0038 passaram em PostgreSQL temporário; 0039 validada estaticamente para replay por `event_key`; repetição final bloqueada por shared memory do sandbox |
| `npx supabase db lint --local --level warning` | não executado; Supabase/Docker local está indisponível                                                                                                       |

## Riscos operacionais aceitos para o piloto

1. O endpoint de formulário agora possui CORS por allowlist e rate limit
   persistente, mas a migration correspondente ainda precisa de integração
   local/remota e WAF continua decisão de implantação.
2. O transporte permanece fail-closed até o operador configurar região, remetente
   e credenciais SES no ambiente server-side.
3. Produção exige subdomínio dedicado com SPF, DKIM e DMARC, saída do sandbox,
   aquecimento gradual, monitoramento de bounces/complaints e procedimento de
   rollback descrito em `docs/guides/email-ses-onboarding.md`.

## Parecer

A arquitetura continua adequada para concluir o MVP P0, mas a implantação não
deve avançar ao piloto ainda. Permanecem necessários: integração Supabase das
migrations recentes, schedulers contínuos de campanha/automação/retenção,
wiring dos gatilhos de automação, test audience real, p95 transacional,
consentimento/campos auditáveis completos e os gates externos SES/DNS. EMAIL-10
permanece backlog P1 e não é pré-requisito.
