# Runbook de onboarding Amazon SES — EMAIL-3

Este runbook é executado pelo operador antes do piloto. A aplicação não cria a
conta AWS, compra o domínio nem altera DNS automaticamente.

## Pré-requisitos

1. Conta AWS sob controle do operador e região escolhida para o SES.
2. Subdomínio dedicado de envio, separado do domínio principal quando possível.
3. Usuário/role IAM server-side com permissão mínima para `ses:SendEmail` e
   leitura das métricas/eventos necessários.
4. Segredos fornecidos via ambiente seguro/Vault; nunca em `.env` versionado,
   browser, migration ou log.

## Estado operacional — 2026-08-26

- Região SES: `sa-east-1`; conta saudável, envio habilitado e ainda em
  sandbox (`200` mensagens/24h, taxa de `1`/s).
- Identidade: `mail.rhcursos.com.br` verificada; DKIM `SUCCESS` com os três
  CNAMEs publicados no DNS Cloudflare. DMARC existente permanece em `p=none`
  durante o piloto; o SPF existente do domínio principal continua inalterado.
- Vercel produção: `https://rhub-lime.vercel.app`, com variáveis server-side
  sensíveis e usuário técnico IAM restrito a `ses:SendEmail` nessa identidade.
- Piloto sandbox: um envio controlado para destinatário verificado foi aceito
  pelo SES em 2026-08-26; o MessageId foi mantido fora da documentação pública.
- Service layer: o fluxo autenticado de `test audience` foi revalidado com
  transporte fake após a migration `0044`, registrando a auditoria owner-scoped;
  o piloto transacional real também foi executado pelo service layer com a
  configuration set ativa e o evento SES `Send` foi recebido pelo endpoint,
  correlacionado ao `email_delivery` e persistido uma única vez.
- Eventos SES: a configuration set `rhub-email-events` publica no tópico
  `arn:aws:sns:sa-east-1:620444453976:rhub-ses-events`, com política mínima para
  o principal SES. O receptor valida assinatura RSA e `TopicArn`; a assinatura
  HTTPS está confirmada no endpoint de produção; um evento real `Send` foi
  observado no Vercel e no Supabase em 2026-08-26.
- Scheduler: Vercel Hobby executa `due` às 03:00 UTC e retenção às 03:30 UTC;
  ambos os endpoints passaram nos testes autenticado (200) e não autenticado
  (401).

## Sequência operacional

1. Criar/verificar a identidade do subdomínio no SES.
2. Publicar os registros SPF e DKIM exibidos pelo SES.
3. Publicar DMARC com política inicial compatível com o piloto e endereço de
   relatório controlado pelo operador.
4. Confirmar no SES que a identidade está `verified` e registrar a evidência.
5. Configurar `AWS_REGION`, `EMAIL_FROM_ADDRESS`,
   `SES_IDENTITY_VERIFIED=true` e manter `SES_ENVIRONMENT=sandbox` durante a
   validação.
6. Gerar `EMAIL_SES_EVENT_WEBHOOK_SECRET` com ao menos 32 caracteres, mantê-lo
   no cofre server-side e configurar o publicador/forwarder de eventos para
   enviar `Authorization: Bearer <secret>` ao endpoint
   `POST /api/email/ses-events`. Para entrega direta, o endpoint aceita o
   evento SES; para SNS, valida a assinatura RSA, restringe o `TopicArn` a
   `EMAIL_SES_SNS_TOPIC_ARN` e confirma `SubscriptionConfirmation` somente por
   URL HTTPS oficial do SNS.
7. Rodar o fake transport e o sandbox SES; validar `MessageId`, entrega,
   bounce, complaint, unsubscribe e retry idempotente.
8. Solicitar/confirmar produção no SES, executar piloto de baixo volume e só
   então definir `SES_PRODUCTION_APPROVED=true`.

### Ativação do SNS após um deploy elegível

Somente depois de um deploy `Ready` que contenha o receiver assinado, registrar
a subscription HTTPS apontando para a URL desse deploy (nunca para um deploy
antigo):

```bash
export SNS_TOPIC_ARN='arn:aws:sns:sa-east-1:620444453976:rhub-ses-events'
export SNS_ENDPOINT='https://<deploy-ready>/api/email/ses-events'
aws sns subscribe --topic-arn "$SNS_TOPIC_ARN" --protocol https \
  --notification-endpoint "$SNS_ENDPOINT"
aws sns list-subscriptions-by-topic --topic-arn "$SNS_TOPIC_ARN"
```

O SNS enviará `SubscriptionConfirmation`; o endpoint valida a assinatura e
confirma a URL oficial automaticamente. Prosseguir para um piloto SES somente
após `SubscriptionArn` confirmado e um evento correlacionado no RHub.

## Primeiro envio controlado

Depois de aplicar as migrations no projeto Supabase e configurar as variáveis
server-side, o caminho mais simples é transacional:

```bash
export AWS_PROFILE=rhcursos
export AWS_REGION=sa-east-1
export RHUB_EMAIL_MARKETING_EMAIL='seu-usuario@exemplo.com'
export RHUB_EMAIL_MARKETING_PASSWORD='sua-senha'
npm run email:cli -- templates list
npm run email:cli -- transactional send \
  --event-type primeiro-teste \
  --recipient seu-email-verificado@exemplo.com \
  --template <TEMPLATE_VERSION_UUID_PUBLICADO> \
  --variables '{}' \
  --idempotency-key primeiro-teste-001
```

O comando cria o registro interno, envia pelo SES server-side e imprime o
resultado com `delivery_id`. Repetir a mesma `idempotency-key` deve retornar o
mesmo resultado sem enviar uma segunda mensagem. Em sandbox, o destinatário
também precisa estar verificado no SES.

## Guardas e rollback

- Sem região, remetente, identidade verificada ou aprovação de produção, o
  adapter falha fechado com `ses_not_ready:<pendências>`.
- Sem webhook secret forte ou com autenticação inválida, o receptor de eventos
  falha fechado; payloads rejeitados não são persistidos nem logados em bruto.
- Para bloquear novas chamadas ao transporte, definir
  `SES_IDENTITY_VERIFIED=false` no ambiente server-side usado pelo envio e
  publicar a configuração. O guard `assertSesReady` passa a rejeitar envios
  com `ses_not_ready:SES_IDENTITY_VERIFIED`. Confirmar o bloqueio com o guard
  local e a configuração do deploy, sem disparar uma mensagem de diagnóstico.
  Chamadas já aceitas pelo SES não são canceladas; preservar os registros de
  entrega e a recepção de eventos para acompanhar o resultado.
- Remover `SES_PRODUCTION_APPROVED` bloqueia apenas quando
  `SES_ENVIRONMENT=production`. Alterar essa variável para `sandbox` não
  interrompe o transporte nem modifica o sandbox real do projeto na AWS.
  Manter o ambiente coerente com o estado confirmado no SES; retomar o envio
  somente após revisar identidade e aprovação operacional.
- Credenciais comprometidas devem ser revogadas pelo operador na AWS; nenhum
  segredo é impresso pelo CLI ou armazenado nos eventos sanitizados.

## Checklist do gate @architect

- [x] Subdomínio dedicado confirmado.
- [x] SPF, DKIM e DMARC publicados e verificados (DMARC permanece `p=none`
  durante o piloto).
- [x] IAM/Secrets server-side revisados.
- [x] Sandbox/fake testados sem destinatários reais indevidos; um envio
  controlado para destinatário verificado foi aceito.
- [x] Correlação interna ↔ `MessageId` e persistência única do evento `Send`
  registradas no piloto de 2026-08-26, conforme EMAIL-3/9. Evidência histórica;
  a auditoria de 2026-09-07 não repetiu envios nem consultou eventos na AWS.
- [x] Publicador SES/SNS e subscription HTTPS autenticada registrados no piloto
  de 2026-08-26, conforme EMAIL-3/9.
- [ ] Reentrega real pelo SNS com idempotência comprovada operacionalmente;
  a cobertura local de replay não substitui esta evidência.
- [ ] Piloto pelo service layer e rollback aprovados antes de qualquer envio de
  produção (o piloto SES sandbox já foi aceito).
- [ ] Confirmar manualmente a entrega na caixa do destinatário real e registrar
  aprovação de produção; manter a pendência externa de EMAIL-3/9.
