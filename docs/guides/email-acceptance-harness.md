# Harness de aceite EMAIL-2, EMAIL-5 e EMAIL-8

Este runner gera evidência parametrizada de capacidade de contatos, concorrência
da quota e latência transacional. Ele é exclusivo para ambientes de teste ou
aceite, usa transporte fake e não provisiona Supabase, scheduler, AWS, SES ou
DNS.

Um resultado local é somente evidência de prontidão. Mesmo em ambiente remoto
marcado como `acceptance`, o relatório não concede aceite de QA/produto e não
substitui os gates separados de SES/DNS/piloto.

## Guardas obrigatórias

O comando falha antes de acessar o banco quando qualquer guarda não é satisfeita:

- `EMAIL_ACCEPTANCE_CONFIRM=EMAIL_ACCEPTANCE_ONLY`;
- `EMAIL_ACCEPTANCE_TARGET=test` ou `acceptance`;
- `EMAIL_ACCEPTANCE_TRANSPORT=fake`;
- `SUPABASE_URL`, `SUPABASE_ANON_KEY` e `SUPABASE_SERVICE_ROLE_KEY` explícitos;
- `EMAIL_ACCEPTANCE_RUN_ID` em minúsculas, números e hífens;
- caminho JSON relativo dentro de `output/email-acceptance/`;
- ausência de `NODE_ENV=production`, `VERCEL_ENV=production`, host com rótulo
  `prod`/`production` e variáveis de credencial/configuração AWS/SES.

O runner nunca descobre credenciais via CLI, nunca reseta o banco e nunca cria
um adapter SES. Ele cria dois usuários efêmeros isolados e aceita como prova de
isolamento somente zero linhas sob RLS ou negação explícita 401/403/`42501`. No
`finally`, remove primeiro os dados owner-scoped na ordem de dependências e
depois os usuários; a ausência de resíduos nas tabelas principais e no Auth é
verificada antes de emitir `pass`.

## Execução de smoke local

Use valores obtidos do ambiente local sem registrá-los em arquivo versionado:

```bash
EMAIL_ACCEPTANCE_CONFIRM=EMAIL_ACCEPTANCE_ONLY \
EMAIL_ACCEPTANCE_TARGET=test \
EMAIL_ACCEPTANCE_TRANSPORT=fake \
EMAIL_ACCEPTANCE_RUN_ID=local-smoke-001 \
EMAIL_ACCEPTANCE_CONTACTS=100 \
EMAIL_ACCEPTANCE_QUOTA_TOTAL=500 \
EMAIL_ACCEPTANCE_TRANSACTIONAL_SAMPLES=20 \
EMAIL_ACCEPTANCE_REPORT_PATH=output/email-acceptance/local-smoke-001.json \
SUPABASE_URL="$SUPABASE_URL" \
SUPABASE_ANON_KEY="$SUPABASE_ANON_KEY" \
SUPABASE_SERVICE_ROLE_KEY="$SUPABASE_SERVICE_ROLE_KEY" \
npm run test:acceptance:email
```

O smoke não cobre os tetos das stories e será rotulado
`local_readiness_only`.

## Execução no ambiente de aceite

`acceptance` exige exatamente 15.000 contatos e 15.000 unidades de quota. Os
demais parâmetros continuam ajustáveis para o ambiente aprovado:

```bash
EMAIL_ACCEPTANCE_CONFIRM=EMAIL_ACCEPTANCE_ONLY \
EMAIL_ACCEPTANCE_TARGET=acceptance \
EMAIL_ACCEPTANCE_TRANSPORT=fake \
EMAIL_ACCEPTANCE_RUN_ID=acceptance-001 \
EMAIL_ACCEPTANCE_CONTACTS=15000 \
EMAIL_ACCEPTANCE_CONTACT_BATCH_SIZE=500 \
EMAIL_ACCEPTANCE_QUOTA_TOTAL=15000 \
EMAIL_ACCEPTANCE_QUOTA_OPERATIONS=150 \
EMAIL_ACCEPTANCE_CONCURRENCY=10 \
EMAIL_ACCEPTANCE_TRANSACTIONAL_SAMPLES=100 \
EMAIL_ACCEPTANCE_FAKE_LATENCY_MS=5 \
EMAIL_ACCEPTANCE_REPORT_PATH=output/email-acceptance/acceptance-001.json \
SUPABASE_URL="$SUPABASE_URL" \
SUPABASE_ANON_KEY="$SUPABASE_ANON_KEY" \
SUPABASE_SERVICE_ROLE_KEY="$SUPABASE_SERVICE_ROLE_KEY" \
npm run test:acceptance:email
```

Use um `RUN_ID` novo por tentativa. Para substituir deliberadamente um arquivo
de relatório já existente, adicione `EMAIL_ACCEPTANCE_OVERWRITE=1`.

## Contrato do relatório

O JSON inclui configuração não sensível, contagens, falhas sanitizadas, escopo
da evidência e p50/p95/p99 pelo método nearest-rank. A métrica transacional é o
tempo conservador entre o início da submissão autenticada e a disponibilização
do primeiro resultado `sent` pelo transporte fake; o limite de EMAIL-8 é
120.000 ms no p95.

Não são emitidos URL do alvo, e-mails, owner/template/delivery IDs, chaves,
tokens, payloads ou mensagens de erro brutas. O arquivo é criado com permissão
`0600`, e a própria emissão falha se o sanitizador encontrar material proibido.

## Evidência de aceite — 2026-08-26

O run `acceptance-20260826a` passou no Supabase de aceite com 15.000 contatos
persistidos em 30 lotes, 15.000/15.000 unidades de quota, overflow bloqueado,
isolamento owner/anônimo e cleanup sem resíduos. Foram executadas 100 submissões
transacionais com transporte fake; p50 foi 1.537,10 ms, p95 1.779,15 ms e p99
1.848,14 ms, abaixo do limite de 120.000 ms. O relatório sanitizado está em
`output/email-acceptance/acceptance-20260826a.json`; ele não substitui o piloto
SES real nem a confirmação de eventos/entrega.

O run subsequente `acceptance-20260826b` repetiu a carga integral e adicionou a
validação de segmento dinâmico: 7.500 contatos elegíveis antes da alteração e
7.499 depois, sem duplicidade. O p95 transacional foi 1.635,07 ms (p50
1.394,82 ms; p99 1.785,94 ms), com quota, isolamento e cleanup aprovados. O
relatório está em `output/email-acceptance/acceptance-20260826b.json`.
