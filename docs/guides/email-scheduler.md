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

## Ativação pendente de decisão operacional

O repositório não fixa uma expressão cron para o job `due`: a cadência precisa
ser compatível com a precisão prometida para campanhas e com o plano Vercel do
projeto. Segundo a documentação oficial consultada em 2026-08-21, o Vercel
injeta `CRON_SECRET` no header Authorization; o plano Hobby permite somente uma
execução diária e precisão horária, enquanto Pro/Enterprise permitem cadência
por minuto.

- [Gerenciar Cron Jobs e `CRON_SECRET`](https://vercel.com/docs/cron-jobs/manage-cron-jobs)
- [Limites e precisão por plano](https://vercel.com/docs/cron-jobs/usage-and-pricing)

Uma execução diária não satisfaz a expectativa de campanha no momento correto.
Por isso, adicionar `crons` ao `vercel.json` antes de confirmar o plano/cadência
seria uma configuração potencialmente inválida. Após a decisão, configurar o
paths `/api/email/jobs/due` (cadência operacional) e
`/api/email/jobs/retention` (diária), fazer deploy de produção e registrar uma
execução observada.

## Validação controlada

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
