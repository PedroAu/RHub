# Operação do scheduler de e-mail

## Estado atual

O RHub expõe dois endpoints protegidos por `CRON_SECRET` (mínimo de 32
caracteres):

- `GET /api/email/jobs/due`, que processa em lotes limitados:
  - campanhas `scheduled` cujo `scheduled_at` já venceu;
  - runs de automação `running` ou `waiting` elegíveis;
  - somente após os mesmos guards de consentimento, supressão, preferência,
    frequency cap, test audience e quota usados pelo CLI.
- `GET /api/email/jobs/retention`, que remove eventos e deliveries anteriores
  a 24 meses e grava contagens imutáveis por proprietário em
  `email_retention_audit`.

O endpoint não contém PII na resposta nem aceita chamadas sem
`Authorization: Bearer <CRON_SECRET>`. O transporte continua fail-closed se a
configuração SES não estiver pronta.

## Configuração operacional — 2026-08-26

- Produção: `https://rhub-lime.vercel.app` (deploy `READY`).
- Cron `due`: diariamente às 03:00 UTC (`/api/email/jobs/due`).
- Cron `retention`: diariamente às 03:30 UTC (`/api/email/jobs/retention`).
- O projeto está no plano Vercel Hobby; por isso a cadência permanece diária.
- `CRON_SECRET` está configurado como variável sensível. Sem bearer, ambos os
  endpoints respondem HTTP 401; com bearer, responderam HTTP 200 em 2026-08-26.

## Auditoria por contato

Para investigar a execução de automações sem depender da UI, o CLI expõe a
timeline agregada de todas as runs de um contato, já filtrada pelo proprietário
autenticado:

```bash
npm run email:cli -- automations timeline --contact-id <UUID>
```

Cada run preserva seu `status`, passo atual e eventos append-only (gatilho,
espera, envio, falha, saída ou encerramento). A integração Supabase continua
sendo o gate que comprova a consulta em ambiente real.

## Cadência configurada e limite operacional

O `vercel.json` fixa `0 3 * * *` para `due` e `30 3 * * *` para
`retention`. São execuções diárias às 03:00 e 03:30 UTC, respectivamente.
O registro operacional de 2026-08-26 associa essa decisão ao plano Hobby.
Uma campanha que vence após o job aguarda a próxima execução; o agendamento
não garante envio no minuto escolhido. Maior precisão permanece uma decisão
operacional de plano/cadência, conforme EMAIL-5/7.

- [Gerenciar Cron Jobs e `CRON_SECRET`](https://vercel.com/docs/cron-jobs/manage-cron-jobs)
- [Limites e precisão por plano](https://vercel.com/docs/cron-jobs/usage-and-pricing)

Antes de aumentar a frequência, confirmar o plano atual e a precisão oferecida
na documentação do provedor, ajustar a configuração e registrar uma execução
observada após o deploy.

### Auditoria somente leitura — 2026-09-07

- `vercel inspect https://rhub-lime.vercel.app` confirmou o deploy de produção
  `dpl_GfpvQPxNhWhED7i7p3U4vE1MLDZM` como `Ready`, criado em 2026-08-28.
- Consultas sem bearer aos dois endpoints retornaram HTTP 401.
- Esta auditoria não executou jobs autenticados, não verificou uma execução
  automática recente e não revalidou o plano. Os HTTP 200 de 2026-08-26 são
  evidências históricas, não prova de processamento atual.

## Validação controlada

As chamadas autenticadas abaixo executam trabalho: `due` pode enviar mensagens
e `retention` pode remover dados expirados. Usá-las somente como execução
operacional controlada; para verificar autenticação sem processar trabalho,
consultar os endpoints sem bearer e esperar HTTP 401.

```bash
curl --fail --silent --show-error \
  -H "Authorization: Bearer $CRON_SECRET" \
  https://SEU_HOST/api/email/jobs/due

curl --fail --silent --show-error \
  -H "Authorization: Bearer $CRON_SECRET" \
  https://SEU_HOST/api/email/jobs/retention
```

Não imprimir o secret em CI/log. A mesma retenção auditável também pode ser
executada manualmente por
`npm run email:cli -- observability retention`; a agenda externa precisa ser
instalada e comprovada no ambiente escolhido.
