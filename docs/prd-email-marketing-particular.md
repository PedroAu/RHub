# PRD — Plataforma Particular de E-mail Marketing

> **Status:** Baseline aprovado; implementação local substancialmente concluída; AWS/SES sandbox, DNS DKIM, scheduler Vercel e capacidade de aceite (15.000 contatos/quota e p95 fake) comprovados em 2026-08-26. Permanecem abertos a confirmação de eventos/entrega, piloto pelo service layer e aprovação de produção.
> **Iniciativa:** EMAIL-1
> **Produto:** módulo do RHub existente
> **Público:** operador único, uso particular
> **Autor:** @pm (Morgan); validação documental: @po (Pax)
> **Data:** 2026-08-20
> **Fonte canônica:** decisões confirmadas pelo solicitante para a iniciativa EMAIL-1

## 1. Resumo executivo

O RHub ganhará um módulo particular de e-mail marketing para um único operador manter uma base de até 15.000 contatos e operar campanhas manuais, automações e mensagens transacionais. O módulo deverá oferecer entrada de contatos por CSV, cadastro manual e formulário próprio incorporável, além de editor visual que permita criar e-mails sem editar HTML.

O MVP usa Amazon SES como transporte. O subdomínio dedicado `mail.rhcursos.com.br` está verificado em sandbox, com DKIM publicado, e um primeiro envio controlado foi aceito. O produto será dimensionado para até 15.000 envios mensais agregados; ao exceder o limite, deve alertar o operador e bloquear novos envios até confirmação manual.

Este documento define o que será entregue e os critérios de aceite. Decisões de arquitetura física, stack adicional, modelo de dados detalhado e contratos internos permanecem com os agentes responsáveis, respeitando a Constitution e a story EMAIL-1.

## 2. Objetivos e resultados esperados

### Objetivos

- Centralizar contatos, consentimento, proveniência, segmentação e supressões no RHub.
- Permitir criar e operar campanhas manuais com editor visual e agendamento.
- Permitir automações v1 baseadas em novo contato, aplicação de tag e data programada.
- Permitir envio transacional autenticado por endpoint e CLI com idempotência.
- Operar envios com rastreabilidade de estados, descadastro, hard bounce e reclamação.
- Proteger a reputação do domínio por limite agregado, bloqueio de excesso e piloto controlado.
- Reduzir erros de disparo com preflight, dry-run e test audience antes da confirmação.
- Controlar preferências, frequência de contato e segmentos dinâmicos com base em atributos e eventos.
- Dar visibilidade de entregabilidade/engajamento e permitir reengajamento seguro de inativos.

### Resultado mínimo para considerar o MVP bem-sucedido

Um único operador consegue importar, cadastrar e captar contatos; criar uma mensagem visual; segmentar destinatários; enviar/agendar uma campanha; configurar uma automação v1; enviar uma mensagem transacional pelo contrato definido; consultar estados e métricas; e excluir ou exportar os dados dentro das regras de retenção.

## 3. Contexto do projeto existente

- A entrega é um módulo do RHub já existente, não um SaaS independente.
- O produto é para uso particular e não terá organizações, equipes, planos, cobrança ou multi-tenant.
- A operação seguirá a ordem constitucional **CLI → observabilidade → UI**. A UI é necessária para o editor visual e o formulário incorporável, mas as operações de domínio não podem depender exclusivamente dela.
- Não existe atualmente domínio dedicado nem conta AWS provisionada para este módulo.
- Amazon SES está aprovado como transporte do MVP; a autenticação de domínio e a preparação operacional são pré-condições do piloto.

## 4. Escopo

### Incluído no MVP

1. **Contatos e consentimento**
   - Base de até 15.000 contatos.
   - Cadastro manual, importação CSV e formulário próprio incorporável.
   - E-mail normalizado como chave de deduplicação.
   - Relatório de linhas inválidas na importação.
   - Contato existente só é atualizado quando o operador escolher explicitamente essa opção.
   - Registro de consentimento e proveniência.
   - Descadastro explícito por operação autenticada (`contacts unsubscribe`),
     além da atualização automática por eventos SES.
   - Exportação e exclusão de dados.

2. **Segmentação**
   - Seleção por lista, tags, status e origem no MVP.
   - Campos personalizados, preferências por categoria e frequency cap por contato (P0 operacional pós-baseline).
   - Segmentos dinâmicos recalculados por atributos e eventos (P0 operacional pós-baseline).
   - Campanhas com snapshot do público no momento da preparação/envio, para que o resultado seja auditável.

3. **Editor visual**
   - Blocos de texto, imagem, botão, colunas, divisor, espaçamento e links sociais.
   - Variáveis de personalização.
   - Preview desktop e mobile.
   - Fluxo básico concluível sem edição direta de HTML.

4. **Campanhas**
   - Campanhas manuais para segmento selecionado.
   - Envio imediato e agendamento.
   - Estados de processamento por destinatário.
   - Descadastro visível e respeito à lista de supressão.
   - Preflight/checklist, dry-run sem envio e test audience antes da confirmação (P0 operacional).
   - Versionamento e duplicação de campanhas/snapshots sem mutar a origem (P0 operacional).

5. **Automações v1**
   - Gatilhos: novo contato, aplicação de tag e data programada.
   - Ações: enviar, esperar e encerrar.
   - Execução idempotente e rastreável por contato.
   - Lifecycle `draft`, `active`, `paused` e `ended`, objetivo, critérios de saída, política de reentrada e timeline por contato (P0 operacional).

6. **Transacional**
   - Endpoint e CLI autenticados.
   - Contrato com `event_type`, `recipient`, `template`, `variables` e `idempotency_key`.
   - Meta de p95 de até 2 minutos entre submissão aceita e processamento do envio.

7. **Entrega e governança operacional**
   - Amazon SES no MVP.
   - Subdomínio dedicado autenticado antes do piloto.
   - Limite agregado de 15.000 envios/mês.
   - Alerta e bloqueio de novos envios quando o limite for excedido, até confirmação manual.
   - Processamento de entrega, bounce, reclamação, descadastro e falha.
   - Supressão automática de hard bounce e complaint.
   - Retenção de dados por 24 meses, com exportação e exclusão.
   - Painel de entregabilidade/engajamento e segmento de inativos com fluxo de reengajamento (P0 operacional).

### Aprimoramentos de mercado — P0 operacional e P1 pós-MVP

Os itens abaixo foram adicionados a partir de padrões documentados em [Mailchimp](https://mailchimp.com/help/requirements-best-practices-audiences/), [Brevo](https://help.brevo.com/hc/en-us/articles/4741964626066-Preview-and-test-your-email) e [Customer.io](https://docs.customer.io/messaging/send/campaigns/statuses/). As fontes servem como evidência de práticas de produto; não impõem stack, cópia de UX ou requisitos além dos itens explicitamente aprovados.

#### P0 — prioridade do plano operacional após o baseline

- Preflight/checklist de pré-envio, dry-run e test audience isolada.
- Campos personalizados, preferências por categoria e frequency cap por contato.
- Segmentos dinâmicos por atributos e eventos.
- Lifecycle de automação (`draft`, `active`, `paused`, `ended`), objetivo, critérios de saída, reentrada e timeline.
- Painel de entregabilidade/engajamento e segmento de inativos com reengajamento.

#### P1 — pós-MVP, fora do MVP inicial

- Testes A/B de assunto e conteúdo.
- Conversão e atribuição de campanhas/reengajamento.
- Webhooks e integrações externas, conforme backlog `EMAIL-10`.

### Fora do escopo do MVP

- Multiusuário, equipes, organizações, multi-tenant, cobrança ou planos.
- Servidor SMTP próprio ou segundo provedor de envio.
- WhatsApp, SMS, push, landing page builder e canais não relacionados a e-mail.
- IA para criação de conteúdo.
- Editor com código HTML arbitrário.
- Automação visual além dos três gatilhos e três ações definidos em v1.
- IA, multicanal, scoring avançado, multi-provider, multiusuário e billing.
- A/B testing, conversão/atribuição e webhooks/integrations permanecem P1 e fora do MVP inicial.

## 5. Requisitos funcionais

### Contatos e entrada

- **FR-01:** O módulo deve operar para um único operador autenticado do RHub.
- **FR-02:** A base deve suportar até 15.000 contatos únicos.
- **FR-03:** O operador deve conseguir criar um contato manualmente com, no mínimo, e-mail e os dados disponíveis para personalização/segmentação.
- **FR-04:** O operador deve conseguir importar contatos por CSV e receber relatório das linhas aceitas e inválidas.
- **FR-05:** O módulo deve disponibilizar formulário próprio incorporável para captação de contatos.
- **FR-06:** O e-mail deve ser normalizado antes da deduplicação; registros com o mesmo e-mail normalizado devem ser tratados como o mesmo contato.
- **FR-07:** Na importação, o contato existente só deve ser atualizado quando o operador selecionar explicitamente essa opção; caso contrário, o registro existente deve ser preservado.
- **FR-08:** O módulo deve registrar consentimento e proveniência do contato, incluindo a origem da entrada quando disponível.
- **FR-34 (P0):** O operador deve conseguir definir campos personalizados e preferências por categoria para cada contato.
- **FR-35 (P0):** O módulo deve aplicar frequency cap por contato e informar quando um envio elegível for impedido por essa regra.
- **FR-36 (P0):** O operador deve conseguir salvar segmentos dinâmicos baseados em atributos e eventos; a audiência deve ser recalculada sem duplicar contatos.

### Segmentação e campanhas

- **FR-09:** O operador deve conseguir segmentar por lista, tags, status e origem.
- **FR-10:** O operador deve conseguir criar campanha manual, selecionar seu público e iniciar imediatamente ou agendar o envio.
- **FR-11:** O público selecionado e a versão do conteúdo da campanha devem permanecer rastreáveis para o disparo executado.
- **FR-12:** Cada destinatário deve possuir estado de processamento entre `queued`, `sent`, `delivered`, `bounced`, `complaint`, `unsubscribed` e `failed`.
- **FR-13:** O módulo deve fornecer descadastro para campanhas e impedir novo envio promocional ao contato descadastrado.
- **FR-37 (P0):** Antes da confirmação de uma campanha, o módulo deve executar preflight/checklist com validações de remetente, assunto, links, variáveis, supressão, audiência e limite.
- **FR-38 (P0):** O operador deve conseguir executar dry-run sem envio real e enviar somente para uma test audience explicitamente confirmada.
- **FR-39 (P0):** O operador deve conseguir duplicar uma campanha; a cópia deve receber novo identificador e snapshot, preservando a origem imutável.

### Editor visual

- **FR-14:** O editor deve permitir blocos de texto, imagem, botão, colunas, divisor, espaçamento e links sociais.
- **FR-15:** O editor deve permitir variáveis de personalização sem exigir HTML para o fluxo básico.
- **FR-16:** O editor deve oferecer preview desktop e mobile antes do envio/agendamento.
- **FR-17:** Um rascunho salvo deve reabrir preservando conteúdo, ordem dos blocos, estilos suportados e variáveis.

### Automações

- **FR-18:** O operador deve conseguir configurar automação acionada por novo contato.
- **FR-19:** O operador deve conseguir configurar automação acionada pela aplicação de uma tag.
- **FR-20:** O operador deve conseguir configurar automação acionada por data programada.
- **FR-21:** Cada automação v1 deve suportar as ações enviar, esperar e encerrar, em sequência configurável dentro do catálogo aprovado.
- **FR-22:** A execução de uma automação deve ser rastreável por contato, gatilho, ação e resultado, e não deve duplicar uma ação já aceita.
- **FR-40 (P0):** Automações devem suportar lifecycle `draft`, `active`, `paused` e `ended`, com transições válidas e auditáveis.
- **FR-41 (P0):** O operador deve conseguir declarar objetivo, critérios de saída, política de reentrada e timeline da automação.
- **FR-42 (P0):** A execução deve registrar passo atual, objetivo, saída, reentrada e timeline por contato sem duplicar ações.

### Transacional

- **FR-23:** O módulo deve aceitar mensagens transacionais por endpoint autenticado e por CLI autenticada.
- **FR-24:** O contrato transacional deve exigir `event_type`, `recipient`, `template`, `variables` e `idempotency_key`.
- **FR-25:** Uma mesma `idempotency_key` não deve gerar duplicidade de processamento para o mesmo evento aceito.
- **FR-26:** O remetente deve conseguir consultar o resultado do processamento transacional e seus estados de entrega.

### Transporte, limite e conformidade operacional

- **FR-27:** O MVP deve usar Amazon SES como transporte de e-mail.
- **FR-28:** O envio só pode entrar em piloto após subdomínio dedicado autenticado e checklist operacional aprovado.
- **FR-29:** O sistema deve contabilizar campanhas, automações e transacionais em um limite agregado de 15.000 envios por mês.
- **FR-30:** Ao exceder o limite agregado, o sistema deve alertar o operador e bloquear novos envios até confirmação manual explícita.
- **FR-31:** Hard bounce e complaint devem inserir o contato em supressão e impedir novos envios incompatíveis com essa supressão.
- **FR-32:** O operador deve conseguir consultar estados, falhas, bounces, complaints, descadastros e métricas básicas por campanha e período.
- **FR-33:** O módulo deve permitir exportação e exclusão dos dados de contato conforme solicitação do operador.
- **FR-43 (P0):** O operador deve consultar painel de entregabilidade e engajamento por período, campanha e segmento, usando os eventos disponíveis do transporte.
- **FR-44 (P0):** O operador deve conseguir formar segmento determinístico de contatos inativos e iniciar reengajamento por campanha, respeitando supressão, descadastro e limite.

### P1 pós-MVP

- **FR-45 (P1):** O backlog deve especificar testes A/B de assunto e conteúdo antes de qualquer implementação.
- **FR-46 (P1):** O backlog deve especificar conversão e atribuição de campanhas e reengajamento, incluindo contrato de eventos e janela, antes de qualquer implementação.
- **FR-47 (P1):** O backlog deve especificar webhooks e integrações externas, incluindo autenticação, retry, idempotência e privacidade, antes de qualquer implementação.

## 6. Requisitos não funcionais e constraints

- **NFR-01 — Capacidade:** suportar 15.000 contatos e 15.000 envios mensais agregados no escopo do MVP.
- **NFR-02 — Limite seguro:** o bloqueio por excesso deve ocorrer antes de aceitar novos envios além do limite, permanecer até confirmação manual e deixar evento auditável.
- **NFR-03 — Transacional:** p95 de até 2 minutos entre uma submissão autenticada aceita e o processamento do envio transacional.
- **NFR-04 — Idempotência:** reprocessamentos, retentativas e chamadas repetidas não podem produzir duplicidade de envio aceita.
- **NFR-05 — Privacidade:** consentimento, proveniência, descadastro, supressão, exportação, exclusão e retenção de 24 meses devem ser verificáveis.
- **NFR-06 — Segurança:** endpoints, CLI e operações administrativas devem exigir autenticação; segredos e credenciais de transporte não podem ser expostos no cliente.
- **NFR-07 — Entregabilidade:** o piloto deve usar subdomínio dedicado autenticado; bounces e complaints devem ser processados para manter supressão atualizada.
- **NFR-08 — Observabilidade:** cada envio deve possuir rastreabilidade de estado, erro e origem (campanha, automação ou transacional).
- **NFR-09 — CLI First:** os fluxos de domínio devem ser operáveis por CLI antes de serem considerados completos; a UI visual complementa o controle e a edição de conteúdo.
- **NFR-10 — Compatibilidade:** o módulo deve integrar-se ao RHub existente sem alterar as capacidades existentes fora do escopo EMAIL-1.
- **NFR-11 — Preflight seguro:** dry-run, checklist e test audience devem impedir envio real quando houver falha bloqueante ou ausência de confirmação explícita.
- **NFR-12 — Frequência:** frequency cap e preferências por categoria devem ser avaliados de forma determinística antes de enfileirar cada destinatário.
- **NFR-13 — Auditoria:** versões, duplicações, lifecycle, objetivo, saída, reentrada, timeline e decisões de reengajamento devem permanecer rastreáveis.

## 7. Critérios de aceite do produto

1. Um operador consegue inserir contatos por CSV, manualmente e por formulário incorporável; CSV inválido produz relatório e e-mail repetido é deduplicado por normalização.
2. O operador consegue escolher se contatos existentes serão atualizados durante uma importação.
3. Consentimento e proveniência acompanham os contatos, e exportação/exclusão funcionam para os dados mantidos pelo módulo.
4. O operador consegue montar e salvar uma mensagem usando todos os blocos do editor, variáveis e preview desktop/mobile sem escrever HTML.
5. O operador consegue criar uma campanha, selecionar por lista/tags/status/origem e enviar imediatamente ou agendar.
6. A campanha exibe os estados por destinatário: `queued`, `sent`, `delivered`, `bounced`, `complaint`, `unsubscribed` ou `failed`.
7. Novo contato, aplicação de tag e data programada disparam automações v1 com ações enviar, esperar e encerrar; cada execução é idempotente e rastreável.
8. Endpoint e CLI autenticados aceitam o contrato transacional completo e uma repetição da mesma `idempotency_key` não duplica o envio.
9. O p95 transacional fica dentro de 2 minutos em teste representativo do MVP.
10. O total mensal agregado é contabilizado; ao exceder 15.000, há alerta, bloqueio de novos envios e desbloqueio somente após confirmação manual.
11. Hard bounce, complaint e descadastro atualizam a supressão e impedem novos envios incompatíveis.
12. O piloto só é aprovado após subdomínio dedicado autenticado, Amazon SES configurado e evidência dos fluxos de entrega/falha.
13. Campos personalizados, preferências por categoria, frequency cap e segmentos dinâmicos são avaliados corretamente para uma audiência alterada.
14. Preflight lista falhas/avisos, dry-run não envia e test audience só envia após confirmação explícita.
15. Duplicar campanha cria nova identidade/snapshot e não altera campanha ou versão de origem.
16. Automações registram lifecycle, objetivo, saída, reentrada e timeline sem duplicar ações.
17. O painel mostra entregabilidade/engajamento disponível e o segmento de inativos exclui suprimidos/descadastrados antes do reengajamento.

### Critérios de aceite P1

Os critérios de A/B, conversão/atribuição e webhooks/integrations permanecem no backlog `EMAIL-10`; só serão transformados em critérios de implementação após refinamento e aprovação do desenho P1.

## 8. Métricas de sucesso

| Métrica                  |                                                  Meta do MVP/baseline ou P0 | Momento de medição                          |
| ------------------------ | --------------------------------------------------------------------------: | ------------------------------------------- |
| Capacidade de contatos   |                                          15.000 contatos únicos disponíveis | Teste de carga da base                      |
| Limite mensal            |                                   Bloquear acima de 15.000 envios agregados | Teste de contador e confirmação manual      |
| Tempo transacional       |                                                                p95 <= 2 min | Teste de endpoint/CLI                       |
| Duplicidade transacional |                                 0 duplicidades para mesma chave idempotente | Teste de repetição/retry                    |
| Importação               |         100% das linhas inválidas reportadas; válidas persistidas sem perda | Testes de CSV                               |
| Supressão                | 100% de hard bounce, complaint e descadastro elegíveis bloqueiam novo envio | Testes de eventos                           |
| Operabilidade            |                                    Cada envio termina em estado consultável | Teste de campanha, automação e transacional |
| Segurança pré-envio      |              Falhas bloqueantes impedem envio real; test audience é isolada | Testes de preflight/dry-run                 |
| Governança de contato    |                   Preferências e frequency cap respeitados por destinatário | Testes de audiência e automação             |
| Reengajamento            |                   Inativos calculados sem incluir suprimidos/descadastrados | Teste do segmento e campanha                |

## 9. Roadmap e decomposição proposta

O roadmap abaixo preserva a decomposição aprovada do epic em fatias
implementáveis. A implementação local está substancialmente concluída: EMAIL-4,
EMAIL-6 e EMAIL-7 estão `Done`, com os respectivos gates `PASS`; EMAIL-7 fechou
localmente a cobertura dos três gatilhos, espera, claim, replay e falha, e a
cadência diária externa foi ativada no Vercel Hobby. A integração EMAIL vigente passa
com 8 arquivos/14 testes e o harness de aceite `acceptance-20260826b` comprovou
15.000 contatos/quota, recálculo de segmento dinâmico sob carga, isolamento,
cleanup e p50/p95/p99 transacionais dentro do limite, sempre com transporte fake.
Os status autoritativos continuam nas child
stories. Permanecem abertas a confirmação de eventos/piloto pelo service layer e
aprovação de produção. O estado
técnico e os gates restantes estão em
`docs/qa/architecture-revalidation-email-2026-08-24.md`, complementado pelo
inventário detalhado de `docs/qa/implementation-audit-2026-08-21.md`; portanto,
esta prontidão local não constitui aceite do MVP nem GO para piloto.

| Ordem | Entrega                                  | Conteúdo                                                                                                                                                                     | Dependências                       | Executor previsto | Gate previsto |
| ----: | ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- | ----------------- | ------------- |
|     1 | Fundação, domínio e ingestão de contatos | Contatos, consentimento/proveniência, CSV, cadastro manual, dedupe, inválidos, exportação/exclusão, CLI e base P0 para campos/preferências/frequency cap/segmentos dinâmicos | RHub existente; decisões deste PRD | @data-engineer    | @dev          |
|     2 | Templates e editor visual                | Blocos mínimos, variáveis, preview desktop/mobile e persistência de rascunho                                                                                                 | Entrega 1                          | @ux-design-expert | @dev          |
|     3 | Campanhas e agendamento                  | Segmentação P0, snapshot, envio manual/agendado, estados, descadastro, preflight, dry-run, test audience, duplicação e versionamento                                         | Entregas 1 e 2                     | @dev              | @architect    |
|     4 | Motor de automações v1                   | Gatilhos novo contato/tag/data; ações enviar/esperar/encerrar; idempotência; lifecycle, objetivo, saída, reentrada e timeline P0                                             | Entregas 1–3                       | @dev              | @architect    |
|     5 | Transacional                             | Endpoint/CLI autenticados, contrato, idempotency key, p95 e consulta de resultado                                                                                            | Entregas 1 e 2; contrato revisado  | @dev              | @architect    |
|     6 | SES, subdomínio e piloto                 | Conta AWS, autenticação do subdomínio, eventos, limite agregado, alerta/bloqueio e operação piloto                                                                           | Entregas 3–5; conta/domínio        | @devops           | @architect    |
|     7 | Gate de produção particular              | Regressão, privacidade, supressões, retenção 24 meses, painel de entregabilidade/engajamento, inativos/reengajamento, relatório operacional e aceite                         | Entregas 1–6                       | @qa               | @po           |
|    P1 | Backlog pós-MVP — EMAIL-10               | A/B de assunto/conteúdo, conversão/atribuição e webhooks/integrations                                                                                                        | MVP aceito e dados reais           | @analyst          | @pm           |

## 10. Dependências e prontidão

- Conta AWS criada e com Amazon SES habilitado para o uso previsto.
- Domínio sob controle do operador e subdomínio dedicado escolhido antes do piloto.
- Registros de autenticação do domínio e fluxo de eventos do SES validados em ambiente de teste.
- Definição arquitetural do modelo de contatos, eventos, filas, templates, estados e supressões pelo @architect/@data-engineer.
- Contratos CLI/API revisados antes de construir a UI correspondente.
- Política de consentimento, retenção de 24 meses, exportação e exclusão implementada e testável.
- Checklist de entregabilidade, limites e rollback aprovado antes de envio operacional.

## 11. Riscos e mitigação

| Risco                                      | Impacto                                              | Mitigação                                                                                   |
| ------------------------------------------ | ---------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Domínio/SES ainda não provisionados        | Piloto não pode enviar                               | Tratar conta, subdomínio e autenticação como gate anterior ao piloto                        |
| Reputação prejudicada por bounce/complaint | Bloqueio ou baixa entrega                            | Supressão imediata, limites, piloto gradual e monitoramento                                 |
| Editor visual gerar HTML inconsistente     | Campanhas quebradas em clientes de e-mail            | Blocos fechados, preview desktop/mobile e testes de renderização                            |
| Automação duplicar mensagens               | Experiência ruim e desperdício de cota               | Idempotência por execução/contato e estados auditáveis                                      |
| Excesso de volume mensal                   | Custo e risco operacional                            | Contador agregado, alerta e bloqueio antes da aceitação                                     |
| Dados sem consentimento/proveniência       | Risco de privacidade e LGPD                          | Campos obrigatórios/registrados, origem, descadastro, exportação e exclusão                 |
| Fadiga de contato                          | Mais descadastros, complaints e queda de engajamento | Preferências por categoria, frequency cap, segmentos de inativos e reengajamento controlado |
| Disparo com erro                           | Campanha incorreta ou enviada ao público errado      | Preflight bloqueante, dry-run, test audience e snapshot/versionamento                       |
| Escopo amplo para uso particular           | Prazo e manutenção excessivos                        | Manter single-user, um transporte, automações v1 e editor mínimo                            |

## 12. Questões não bloqueantes para arquitetura

As seguintes escolhas não alteram o escopo aprovado, mas precisam ser fechadas no handoff técnico:

- Forma exata de autenticação que reutiliza o RHub existente.
- Modelo físico e índices para 15.000 contatos/eventos.
- Estratégia de fila, retry e processamento de eventos do SES.
- Formato persistido dos blocos do editor e mecanismo de renderização compatível.
- Contratos detalhados de consulta de métricas e estados.
- Estratégia de execução do scheduler de campanhas/automações.

Esses itens não devem ampliar requisitos nem substituir as decisões já aprovadas neste PRD.

## 13. Rastreabilidade com EMAIL-1

| Artefato                                                            | Relação                                                                                         |
| ------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `docs/stories/EMAIL-1/EMAIL-1.story.md`                             | Story-pai de produto; este PRD fecha as perguntas abertas registradas nela                      |
| `docs/stories/EMAIL-1/spec/requirements.json`                       | Requisitos preliminares; deve ser alinhado a este PRD no próximo refinamento                    |
| `docs/stories/epics/epic-email-marketing-particular/EPIC.md`        | Epic pai e mapa de decomposição                                                                 |
| `docs/stories/EMAIL-2.story.md`                                     | P0/P1 de campos personalizados, preferências, frequency cap e segmentos dinâmicos               |
| `docs/stories/EMAIL-4.story.md`                                     | P0 de versionamento e duplicação de templates                                                   |
| `docs/stories/EMAIL-5.story.md`                                     | P0 de preflight/dry-run/test audience e duplicação/versionamento de campanhas                   |
| `docs/stories/EMAIL-7.story.md`                                     | P0 de lifecycle, objetivo, saída, reentrada e timeline de automações                            |
| `docs/stories/EMAIL-9.story.md`                                     | P0 de painel de entregabilidade/engajamento e inativos/reengajamento                            |
| `docs/stories/EMAIL-10.story.md`                                    | Backlog P1 de A/B, conversão/atribuição e webhooks/integrations                                 |
| `docs/stories/EMAIL-1/spec/research.json`                           | Fontes oficiais e evidências de padrões de mercado usados no adendo                             |
| `docs/qa/validation-reports/VALIDATION-EMAIL-1-PO-2026-08-20-R3.md` | GO documental de PO 10/10 para baseline/handoff; não comprova implementação ou piloto           |
| `docs/qa/architecture-revalidation-email-2026-08-24.md`             | Revisão arquitetural formal vigente; arquitetura local aceita com `CONCERNS` e piloto bloqueado |

## 14. Checklist PM

- [x] Problema, usuário único e contexto do RHub definidos.
- [x] Objetivos, escopo do MVP/baseline e limites explicitamente documentados.
- [x] Requisitos funcionais e não funcionais testáveis.
- [x] Entradas, editor, campanhas, automações, transacional e operação cobertos.
- [x] Dependências de SES, domínio e piloto registradas.
- [x] Riscos, métricas e roadmap sequenciado.
- [x] Aprimoramentos P0 documentados e vinculados às child stories atuais.
- [x] P1 separado do MVP inicial e encaminhado para EMAIL-10.
- [x] Contradição de A/B removida: não é OUT absoluto; é backlog P1 pós-MVP.
- [x] Sem código, stack detalhada ou implementation.yaml inventados.
- [x] Validação formal do @po — GO documental 10/10 registrado em
      `docs/qa/validation-reports/VALIDATION-EMAIL-1-PO-2026-08-20-R3.md`; este
      aceite comprova a prontidão do baseline e do handoff, não a conclusão do MVP
      nem a liberação do piloto.
- [x] Revisão arquitetural do @architect — revisão formal comprovada em
      `docs/qa/architecture-revalidation-email-2026-08-24.md`, com arquitetura
      local aceita e `CONCERNS` operacionais; o piloto permanece bloqueado até os
      gates de aceite e externos documentados.

## Change Log

| Data       | Versão | Alteração                                                                                                                                                                                          | Autor        |
| ---------- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| 2026-08-25 | 1.0.4  | Auditoria de fechamento sincronizada: CI inclui a integração EMAIL, logs operacionais foram sanitizados e a matriz FR/NFR cobre 60 identificadores sem lacunas; gates externos permanecem abertos. | @aiox-master |
| 2026-08-24 | 1.0.3  | Estado as-built sincronizado: EMAIL-4/EMAIL-6 Done, lacunas locais da EMAIL-7 fechadas e gates locais verdes; aceite 15k/p95 e dependências externas permanecem abertos.                           | @po (Pax)    |
| 2026-08-24 | 1.0.2  | Sincronização com as revalidações PO R3 e arquitetural: revisões documentais concluídas; implementação parcial e gates de aceite/piloto preservados como abertos.                                  | @po (Pax)    |
| 2026-08-21 | 1.0.1  | Roadmap renumerado sem lacuna e rastreabilidade corrigida: versionamento/duplicação de templates e campanhas são P0, conforme as stories vigentes.                                                 | @dev (Dex)   |

## 15. Próximos passos

1. [x] @po validou este PRD e a estrutura do epic — GO documental 10/10 na
       revalidação R3; não equivale a aceite do MVP ou do piloto.
2. [x] @architect definiu e revalidou a arquitetura e os contratos sem ampliar
       o escopo — revisão formal concluída com `CONCERNS` operacionais e sem GO para
       piloto.
3. [x] @sm decompôs o epic nas stories EMAIL-2–EMAIL-10, com critérios de
       aceite e File Lists; EMAIL-10 permanece `Draft/Roadmap P1` e fora do MVP.
4. [ ] Fechar a operação AWS/SES: sandbox, subdomínio e DKIM estão configurados;
       permanecem confirmação de entrega/eventos reais, aquecimento, aprovação
       de produção e rollback observado.
5. [ ] Concluir a implementação e a validação das stories na ordem do roadmap.
       A implementação local está substancialmente concluída: EMAIL-4 e EMAIL-6
       estão `Done`; as demais child stories preservam seus próprios status e
       gates, incluindo EMAIL-7 `InProgress` apenas pela cadência externa. A
       integração EMAIL passa com 8 arquivos/13 testes e o harness local passa em
       escala completa `acceptance-20260826b` com transporte fake, enquanto
       eventos SES correlacionados e piloto pelo service layer continuam abertos.
       Nenhum status de child story é alterado por este
       PRD, e o MVP/piloto completo ainda não está concluído.

— Morgan, planejando o futuro 📊
