# Epic EMAIL — Plataforma particular de e-mail marketing

> **Status:** Approved baseline + P0/P1 addendum — melhorias documentais adicionadas para revalidação do @po
> **Epic ID:** EMAIL
> **Story-pai:** `EMAIL-1`
> **Produto:** módulo do RHub existente
> **Escopo:** single-user, uso particular
> **Fonte de requisitos:** `docs/prd-email-marketing-particular.md`
> **Criado:** 2026-08-20

> **Estado vigente (2026-08-21):** implementação local avançada e gates de
> regressão verdes; o aceite operacional permanece aberto por Supabase/RLS,
> capacidade, cron externo, p95, SES/DNS e piloto. A matriz detalhada está em
> `docs/qa/implementation-audit-2026-08-21.md`.

## Objetivo

Entregar no RHub um módulo particular capaz de operar até 15.000 contatos e 15.000 envios mensais agregados por meio de campanhas manuais, automações v1 e mensagens transacionais. O operador deverá controlar entrada, consentimento, proveniência, edição visual, segmentação, agendamento, estados de entrega, supressões e governança de limite em uma única solução.

O MVP usará Amazon SES e só poderá entrar em piloto após a criação de conta AWS, configuração de subdomínio dedicado e autenticação do domínio. Ao exceder o limite mensal agregado, novos envios serão alertados e bloqueados até confirmação manual.

## Resultado esperado

Ao final do epic, o operador consegue:

- importar CSV, cadastrar manualmente e captar por formulário incorporável;
- deduplicar por e-mail normalizado, revisar inválidos e controlar atualização de existentes;
- registrar consentimento e proveniência, exportar e excluir contatos;
- segmentar por lista, tags, status e origem;
- usar campos personalizados, preferências por categoria, frequency cap e segmentos dinâmicos por atributos/eventos;
- criar mensagens no editor visual mínimo com variáveis e preview desktop/mobile;
- executar preflight, dry-run e test audience antes de confirmar campanhas; duplicar/versionar sem mutar a origem;
- enviar/agendar campanhas e consultar estados por destinatário;
- executar automações v1 de novo contato, tag e data programada com enviar/esperar/encerrar;
- acompanhar lifecycle, objetivo, saída, reentrada e timeline das automações;
- submeter transacionais pelo endpoint/CLI autenticados com idempotência;
- operar SES com supressão de hard bounce/complaint, descadastro e limite mensal seguro;
- consultar entregabilidade/engajamento e reengajar inativos com segurança.

## Limites do epic

### Dentro

- Um operador e o RHub existente.
- Até 15.000 contatos.
- Até 15.000 envios mensais, somando campanhas, automações e transacionais.
- CSV, cadastro manual e formulário próprio incorporável.
- Editor com texto, imagem, botão, colunas, divisor, espaçamento, links sociais, variáveis e preview desktop/mobile.
- Campanhas agendadas.
- Automações v1: novo contato, tag e data programada; ações enviar, esperar e encerrar.
- Transacional por endpoint/CLI autenticados com `event_type`, `recipient`, `template`, `variables` e `idempotency_key`.
- Estados `queued`, `sent`, `delivered`, `bounced`, `complaint`, `unsubscribed` e `failed`.
- Consentimento/proveniência, descadastro, supressão, retenção 24 meses, exportação e exclusão.
- P0 operacional: preflight/checklist, dry-run/test audience, campos personalizados, preferências, frequency cap, segmentos dinâmicos, lifecycle/objetivo/saída/reentrada/timeline e painel de entregabilidade/engajamento com inativos/reengajamento.

### Fora

- Multiusuário, multi-tenant, planos, billing ou revenda.
- SMTP próprio ou transporte alternativo no MVP.
- Canais SMS/WhatsApp/push, IA, scoring, landing pages e automações fora do catálogo v1.
- A/B testing, conversão/atribuição e webhooks/integrations ficam fora do MVP inicial, como backlog P1 em EMAIL-10.

### P1 pós-MVP

- A/B testing de assunto e conteúdo.
- Conversão/atribuição de campanhas e reengajamento.
- Webhooks e integrações externas.

Os itens P1 só serão refinados e implementados após aceite do MVP; não alteram os contratos P0 nem criam autorização de código nesta rodada.

## Sequência de stories proposta

As stories abaixo são o mapa de decomposição. Os arquivos canônicos ficam
diretamente em `docs/stories/` para descoberta pelo `devStoryLocation`; não há
cópias concorrentes neste diretório. Nenhuma linha de código é autorizada pelo
parent epic isoladamente: a implementação ocorre child story por child story,
com o quality gate atribuído.

|    Ordem | Story proposta                            | Entrega vertical                                                                                                                                                                           | Pré-requisitos                  | Executor          | Quality gate |
| -------: | ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------- | ----------------- | ------------ |
|  EMAIL-2 | Contatos, consentimento e ingestão        | cadastro manual, CSV, dedupe, inválidos, update opcional, consentimento/proveniência, exportação/exclusão, CLI e base P0/P1 para campos, preferências, frequency cap e segmentos dinâmicos | RHub existente                  | @data-engineer    | @dev         |
|  EMAIL-3 | Domínio e transporte Amazon SES           | subdomínio dedicado, autenticação, adapter, eventos e estados                                                                                                                              | EMAIL-2 + conta/DNS do operador | @devops           | @architect   |
|  EMAIL-4 | Templates e editor visual                 | blocos mínimos, variáveis, persistência e preview desktop/mobile; versionamento/duplicação P0                                                                                              | EMAIL-2                         | @ux-design-expert | @dev         |
|  EMAIL-5 | Campanhas manuais e agendamento           | segmentação, snapshot, envio imediato/agendado, estados, limite; preflight/dry-run/test audience e duplicação/versionamento                                                                | EMAIL-2, EMAIL-3, EMAIL-4       | @dev              | @architect   |
|  EMAIL-6 | Formulário incorporável                   | formulário próprio, captura e vínculo à origem/consentimento                                                                                                                               | EMAIL-2                         | @dev              | @architect   |
|  EMAIL-7 | Automações v1                             | gatilhos novo contato/tag/data; enviar/esperar/encerrar; idempotência; lifecycle, objetivo, saída, reentrada e timeline                                                                    | EMAIL-2, EMAIL-4, EMAIL-5       | @dev              | @architect   |
|  EMAIL-8 | API/CLI transacional                      | contrato autenticado, idempotência e p95 <=2 min                                                                                                                                           | EMAIL-3, EMAIL-4                | @dev              | @architect   |
|  EMAIL-9 | Aceite operacional e privacidade          | regressão, retenção, exportação/exclusão, métricas, painel de entregabilidade/engajamento, inativos/reengajamento e relatório de piloto                                                    | EMAIL-2–EMAIL-8                 | @dev              | @architect   |
| EMAIL-10 | Backlog P1 — experimentação e integrações | A/B de assunto/conteúdo, conversão/atribuição e webhooks/integrations; sem implementação no MVP                                                                                            | MVP aceito; decisão pós-MVP     | @analyst          | @pm          |

## Critérios de aceite do epic

1. A base suporta 15.000 contatos únicos, com entradas CSV/manual/formulário e relatório de inválidos.
2. Duplicidade é resolvida por e-mail normalizado; update de existente é uma opção explícita.
3. Consentimento e proveniência são mantidos e podem ser exportados/excluídos.
4. O editor visual mínimo funciona sem HTML e preserva variáveis e preview desktop/mobile.
5. Campanhas podem ser segmentadas por lista/tags/status/origem e agendadas.
6. Automações v1 executam os três gatilhos e três ações definidos sem duplicação.
7. Endpoint e CLI transacionais exigem autenticação, os cinco campos do contrato e idempotency key.
8. O p95 transacional é <=2 minutos em teste representativo.
9. Os sete estados de envio são consultáveis e rastreáveis.
10. Hard bounce, complaint e descadastro atualizam a supressão.
11. O contador agrega todas as origens; acima de 15.000 há alerta e bloqueio até confirmação manual.
12. O piloto usa SES com subdomínio dedicado autenticado e possui evidência de entrega, bounce, complaint e descadastro.
13. Campos personalizados, preferências, frequency cap e segmentos dinâmicos são avaliados de forma determinística.
14. Preflight lista falhas/avisos, dry-run não envia e test audience só envia após confirmação explícita.
15. Duplicação cria nova identidade/snapshot e preserva a origem imutável.
16. Automações registram lifecycle, objetivo, saída, reentrada e timeline sem duplicar ações.
17. O painel de entregabilidade/engajamento e o segmento de inativos respeitam supressão, descadastro e limite no reengajamento.
18. EMAIL-10 mantém A/B, conversão/atribuição e webhooks/integrations como backlog P1, sem implementação no MVP.

## Dependências externas

- Conta AWS do operador.
- Domínio/subdomínio sob controle do operador.
- Aprovação do SES para o uso previsto.
- Registros DNS de autenticação do subdomínio.
- Canal de eventos do SES para estados de entrega e supressões.

## Handoffs e gates

- **@po:** validou PRD, epic, prioridades, critérios de aceite e decomposição em 2026-08-20.
- **@architect:** revisar fronteiras, contratos, idempotência, p95, eventos SES e compatibilidade com RHub.
- **@data-engineer:** definir modelo de contatos, consentimento, eventos, supressões e retenção, sem ampliar requisitos.
- **@ux-design-expert:** especificar editor e formulário incorporável conforme blocos e fluxos aprovados.
- **@dev:** implementar stories com CLI-first, testes e integração ao RHub.
- **@devops:** provisionar AWS/SES, DNS e piloto; somente este agente executa push/release conforme Constitution.
- **@qa:** validar critérios, privacidade, limite, supressão, idempotência, p95 e regressão.

## Riscos principais

- **Reputação do domínio:** mitigada por subdomínio dedicado, piloto, supressão e limite.
- **Complexidade do editor:** mitigada por blocos fechados e escopo mínimo.
- **Duplicidade de automações/transacionais:** mitigada por idempotência e estados auditáveis.
- **Excesso de envio:** mitigado por contador agregado, alerta e bloqueio pré-aceite.
- **Conformidade de contatos:** mitigada por consentimento, proveniência, descadastro, retenção, exportação e exclusão.
- **Fadiga de contato:** mitigada por preferências, frequency cap e reengajamento controlado.
- **Disparo incorreto:** mitigado por preflight, dry-run, test audience e snapshots/versionamento.

## Definition of Done do epic

- [x] Todas as stories derivadas têm acceptance criteria, dependências, executor, quality gate e file list.
- [x] PRD validado pelo @po e arquitetura revisada pelo @architect; o parecer vigente registra CONCERNS operacionais.
- [x] CLI dos fluxos de domínio disponível e testada antes da UI correspondente.
- [x] Campanhas, automações e transacionais cobertos por testes de idempotência e estados; integração Supabase segue opt-in.
- [x] P0 de preflight/dry-run/test audience, preferências/frequency cap, segmentos dinâmicos, lifecycle de automação e painel/reengajamento coberto por testes locais.
- [x] Limite agregado, alerta, bloqueio e confirmação manual comprovados.
- [x] SES e subdomínio dedicado autenticados antes do piloto.
- [ ] Hard bounce, complaint, descadastro, retenção, exportação e exclusão comprovados.
- [x] `npm run lint`, `npm run typecheck`, `npm test` e `npm run build` verdes quando houver implementação.
- [ ] Gate final do @qa e aceite do @po registrados para o piloto; permanecem
      pendentes entrega manual e cenários reais de bounce/complaint/unsubscribe.

## Rastreabilidade

- Story-pai: `docs/stories/EMAIL-1/EMAIL-1.story.md`
- PRD: `docs/prd-email-marketing-particular.md`
- Spec consolidada: `docs/stories/EMAIL-1/spec/spec.md`
- PRD: seção `Aprimoramentos de mercado — P0 operacional e P1 pós-MVP`
- Child stories P0: `EMAIL-2`, `EMAIL-4`, `EMAIL-5`, `EMAIL-7` e `EMAIL-9`
- Backlog P1: `docs/stories/EMAIL-10.story.md`

## Change Log

| Data       | Versão | Alteração                                                                                                                                                                                                                                                    | Autor        |
| ---------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------ |
| 2026-08-20 | 0.1.0  | Epic pai criado a partir das decisões fechadas da iniciativa EMAIL-1; roadmap e gates previstos, sem código.                                                                                                                                                 | @pm (Morgan) |
| 2026-08-20 | 0.2.0  | @po validou o PRD, a decomposição EMAIL-2–EMAIL-9 e a prontidão documental; status PM Draft → Approved.                                                                                                                                                      | @po (Pax)    |
| 2026-08-20 | 0.3.0  | Adicionados aprimoramentos P0/P1 alinhados às child stories: preflight/dry-run/test audience, audiência avançada, lifecycle de automações, entregabilidade/reengajamento e EMAIL-10 para A/B/atribuição/webhooks; A/B removido do OUT absoluto e marcado P1. | @pm (Morgan) |
| 2026-08-21 | 0.4.0  | Implementação local e auditoria sincronizadas; DoD separa evidência local verde dos gates externos de Supabase, capacidade, SES/DNS, p95 e piloto.                                                                                                           | @dev (Dex)   |
| 2026-08-21 | 0.5.0  | Correção de rastreabilidade: versionamento/duplicação de templates passam a constar como P0, alinhados à Story EMAIL-4 e ao PRD vigente.                                                                                                                     | @dev (Dex)   |
