# Arquitetura — Plataforma Particular de E-mail Marketing

> **Iniciativa:** EMAIL-1  
> **Status:** Aprovada para decomposição e implementação por stories filhas  
> **Data:** 2026-08-20  
> **Responsável:** @architect (Aria)

> **Estado as-built (revalidado em 2026-08-26):** domínio, tabelas duráveis,
> CLI/API e runners em lote existem; migrations `0020`–`0041`, RLS, integração
> Supabase local e `supabase db lint` estão comprovados; o CI versionado também
> executa `npm run test:integration:email`. Os handlers EMAIL emitem eventos
> operacionais tipados e sanitizados, sem registrar exceções cruas. EMAIL-4 e
> EMAIL-6 estão `Done`, respectivamente com gate QA e gate arquitetural PASS;
> editor e embed possuem smoke real. A integração EMAIL cobre integralmente os
> três gatilhos da EMAIL-7, espera, claim, replay e falha. O harness parametrizado
> de aceite passou nos runs `acceptance-20260826a/b` com 15.000 contatos, quota
> integral, recálculo de segmento dinâmico sob carga, isolamento, cleanup e
> p50/p95/p99 transacionais dentro do limite;
> o relatório usa transporte fake e não concede aceite de SES/piloto. Não há
> Supabase Queue/Cron/Edge Function provisionados; o scheduler externo ativo é
> Vercel Cron diário.
> SES sandbox, DNS DKIM, credenciais server-side, cron diário Vercel e um piloto
> controlado por SES já foram ativados em 2026-08-26; a confirmação de entrega,
> eventos correlacionados ao service layer e aprovação de produção permanecem
> gates operacionais. As linhas abaixo
> distinguem o alvo aprovado do mecanismo atualmente implementado.

## 1. Decisão

A capacidade será implantada como um módulo single-user do RHub existente. O
produto suportará até 15.000 contatos e até 15.000 envios mensais agregados
entre campanhas, automações e mensagens transacionais. Ao atingir o limite, a
plataforma alerta o operador e bloqueia novos envios até confirmação manual.

O transporte aprovado para o MVP é Amazon SES, usando um subdomínio dedicado
de envio configurado antes do piloto. A aplicação não implementará um MTA/SMTP
próprio.

## 2. Princípios e limites

- Single-user: reutilizar a autenticação interna existente; não criar
  multi-tenant, equipes, billing ou planos.
- CLI First: cada operação de domínio deve funcionar por CLI/API antes de
  depender do painel visual.
- Observabilidade antes da UI: estados e eventos de processamento são fonte
  de verdade; o painel apenas os consulta.
- Dados de contatos ficam protegidos por autenticação e RLS. Segredos nunca
  chegam ao browser.
- O editor visual é uma interface de autoria; o domínio de envio não depende
  dele para executar campanhas, automações ou transacionais.

## 3. Componentes

| Componente      | Decisão                                                                                                                                                                 |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Aplicação       | `apps/web` (Next.js/React) do RHub existente                                                                                                                            |
| Domínio         | Novo pacote modular `packages/email`                                                                                                                                    |
| Persistência    | Supabase/PostgreSQL, schema e RLS próprios do módulo                                                                                                                    |
| Fila            | Alvo aprovado: Supabase Queues/pgmq. As-built: campaign recipients, automation runs e transactional requests formam o backlog durável; pgmq ainda não foi provisionado. |
| Agendamento     | As-built: runners CLI e endpoint autenticado `GET /api/email/jobs/due`; Vercel Hobby agenda `due` diariamente às 03:00 UTC e retenção às 03:30 UTC.       |
| Worker          | As-built: services server-side processam lotes e retries correlacionados. Edge Function não existe no repositório e não deve ser tratada como entregue.                 |
| Transporte      | Amazon SES API v2 via adaptador server-side                                                                                                                             |
| Editor          | Alvo pesquisado: GrapesJS + MJML; as-built: editor por blocos local da EMAIL-4, com formato persistido e versionado próprio                                             |
| Arquivos        | Supabase Storage privado para imagens/templates quando necessário                                                                                                       |
| Observabilidade | Eventos por destinatário, logs sanitizados, métricas de fila, falhas, bounces, reclamações e supressões                                                                 |

## 4. Fluxos principais

### 4.1 Campanha e automação

```text
CLI/API → valida destinatários e supressões → cria snapshot/run durável
       → runner em lote aplica idempotência/limites → SES → eventos
       → receptor correlaciona eventos → estado consultável no RHub
```

Campanhas respeitam `scheduled_at` e o runner processa somente vencidas. Os
gatilhos `new_contact` e `tag_added` possuem wiring por trigger de banco;
`scheduled_date` é materializado pelo runner a partir de data e segmento
opcional. A ativação da cadência periódica no ambiente continua aberta.

### 4.2 Transacional

O endpoint/CLI autenticado recebe `event_type`, `recipient`, `template`,
`variables` e `idempotency_key`. Uma chave já processada não cria novo envio.
O objetivo operacional é aceitar a solicitação em p95 de até dois minutos,
sem prometer entrega na caixa de entrada.

### 4.3 Eventos de transporte

Eventos de envio, entrega, bounce, reclamação, descadastro e falha são
correlacionados ao identificador interno do destinatário. Hard bounces e
reclamações entram automaticamente na supressão; descadastro impede novos
envios promocionais.

## 5. Contratos de produto congelados

- Entradas de contatos: CSV, cadastro manual e formulário próprio incorporável.
- Deduplicação por e-mail normalizado; inválidos retornam relatório; atualização
  de existente exige opção explícita.
- Segmentação: lista, tags, status e origem.
- Editor mínimo: texto, imagem, botão, colunas, divisor, espaçamento, links
  sociais, variáveis de contato e preview desktop/mobile, sem HTML obrigatório.
- Estados mínimos: `queued`, `sent`, `delivered`, `bounced`, `complaint`,
  `unsubscribed`, `failed`.
- Governança: registrar consentimento/proveniência; retenção de 24 meses;
  exportação e exclusão; supressão automática de hard bounce/reclamação.

## 6. Segurança e entregabilidade

- Configurar SPF, DKIM e DMARC no subdomínio dedicado antes do piloto.
- Manter marketing e transacional separados por tipo de stream/remetente.
- Credenciais SES somente em ambiente server-side/Vault.
- Validar e limitar endpoints de formulário e transacional contra abuso.
- Não enviar para contatos suprimidos, descadastrados ou inválidos.
- Rodar sandbox, piloto de baixo volume e aquecimento antes de liberar o limite
  mensal.

## 7. Sequenciamento obrigatório

1. Fundação do domínio, schema, RLS, CLI e estados.
2. Contatos, importação, formulário e governança.
3. Editor visual e renderização.
4. Backlog durável/runner, adaptador SES e eventos; pgmq/Edge somente se a
   implantação aprovar e provisionar essa topologia.
5. Campanhas e agendamento.
6. Transacional e idempotência.
7. Automações v1.
8. Observabilidade, piloto e runbook operacional.

Cada etapa é uma story filha com executor, quality gate, ACs, testes e file list
próprios. A story guarda-chuva EMAIL-1 não será executada diretamente.

## 8. Gates

Antes de qualquer story filha sair de `InReview`, executar `npm run lint`,
`npm run typecheck`, `npm test` e `npm run build`, além dos testes de integração
Supabase aplicáveis. Envio de produção exige também domínio autenticado,
ambiente SES fora do sandbox, piloto aprovado e runbook de rollback.

## 9. Rastreabilidade

As decisões acima foram confirmadas pelo solicitante na solicitação de correção
de 2026-08-20 e detalhadas no PRD/épico da iniciativa. A pesquisa de SES,
Supabase Queues/Cron/Edge Functions, Gmail sender requirements e GrapesJS/MJML
permanece como referência de decisão em
`docs/stories/EMAIL-1/spec/research.json`; referência não é evidência de
provisionamento.
