# Sessão de Brainstorming — Gestão de Clientes Inspirada no HubSpot

**Data da sessão:** 2026-08-20  
**Facilitador:** Business Analyst — Atlas (Decoder)  
**Participante:** Pedro Augusto — RH Cursos  
**Modo de execução:** YOLO (decisões autônomas com premissas registradas)  
**Status:** descoberta funcional; não substitui PRD, arquitetura, schema ou stories aprovadas

---

## 1. Resumo executivo

### Tema

Evoluir o RHub com uma camada de gestão de relacionamento inspirada no HubSpot, mantendo como prioridade o uso de recursos gratuitos e a aderência ao fluxo real da RH Cursos.

### Objetivo

Permitir que a equipe compreenda, em um só lugar:

- quem é cada empresa;
- quem são as pessoas que a representam e em quais áreas atuam;
- quais pessoas representam mais de uma empresa;
- o histórico completo das interações com empresa e pessoa;
- em qual estágio comercial ou educacional cada relacionamento se encontra;
- quais atividades precisam de atenção;
- de onde veio cada contato e para qual setor ele deve ser encaminhado.

### Síntese da recomendação

O RHub não deve copiar todos os módulos do HubSpot. Deve adotar os quatro princípios que mais geram valor para a RH Cursos:

1. **Registros canônicos:** empresa e pessoa existem uma única vez.
2. **Relacionamentos explícitos:** uma pessoa pode representar várias empresas, com cargo, área e período próprios em cada vínculo.
3. **Timeline compartilhada:** cada atividade é registrada uma vez e associada aos registros envolvidos.
4. **Automação gradual:** primeiro captura, deduplicação, encaminhamento e alertas; depois canais pagos, enriquecimento avançado e inteligência.

### Resultado da sessão

- 37 capacidades funcionais identificadas e priorizadas.
- 8 grupos funcionais.
- 12 capacidades recomendadas para o primeiro incremento.
- 7 decisões YOLO registradas para eliminar ambiguidades da sessão.
- 5 impactos sobre o modelo existente que exigem avaliação posterior de `@architect` e `@data-engineer`.

---

## 2. Contexto do RHub que deve ser preservado

Esta proposta estende, mas não redefine, a visão vigente do produto.

O [PRD vigente](./prd.md) define o RHub como plataforma interna de gestão estratégica, orientada ao fluxo B2B da RH Cursos e ao setor público. A venda continua sendo a fonte de verdade operacional para proposta, empenho, realização, nota fiscal, liquidação e pagamento.

O [modelo de vendas validado](./research/validacao-modelo-dados-vendas.md) já estabelece:

- comprador PJ ou PF;
- venda/contrato como registro central;
- responsável diferente dos participantes;
- oferta e entrega;
- pagamentos 1:N;
- ciclo de venda pública e privada;
- anexos e custos diretos.

Portanto, a camada de CRM deve conectar relacionamentos e atividades a esse domínio existente. Ela não deve criar outro cadastro independente de compradores, vendas, propostas ou participantes.

---

## 3. O que foi observado no HubSpot

### 3.1 Modelo relacional

O HubSpot organiza o CRM em objetos como contatos, empresas, negócios e tickets. Os registros podem ser associados de forma bidirecional, inclusive quando uma pessoa está vinculada a mais de uma empresa. Atividades associadas podem aparecer nas timelines dos diferentes registros envolvidos.

Referência: [Associate records — HubSpot Knowledge Base](https://knowledge.hubspot.com/records/associate-records?gn=1).

### 3.2 Página e timeline do registro

A página de um registro combina propriedades, associações e uma timeline cronológica. A timeline pode conter e-mails, chamadas, reuniões, notas, tarefas, mensagens, formulários e outras interações.

Referências:

- [Understand and use the record page layout](https://knowledge.hubspot.com/records/work-with-records?hsSkipCache=true)
- [Associate activities with records](https://knowledge.hubspot.com/records/associate-activities-with-records)

### 3.3 Captação por formulários

Formulários podem criar ou atualizar contatos, registrar a submissão, alterar estágio e notificar responsáveis. Esta é a referência mais próxima da chegada automática desejada para o site e as páginas de conversão da RH Cursos.

Referências:

- [Create and customize forms](https://knowledge.hubspot.com/forms/create-and-edit-forms)
- [Set up form submission notifications](https://knowledge.hubspot.com/forms/set-up-your-form-submission-notifications?product=crm)

### 3.4 Pipeline, tarefas e alertas

Pipelines representam etapas de um processo. Tarefas podem possuir tipo, prioridade, responsável, vencimento, lembrete, notas e associações com outros registros.

Referências:

- [Set up and manage object pipelines](https://knowledge.hubspot.com/object-settings/set-up-and-customize-pipelines)
- [Create tasks](https://knowledge.hubspot.com/tasks/create-tasks)

### 3.5 Comunicação e limitações dos canais

O e-mail pessoal pode ser conectado para envio e registro das conversas no CRM. No HubSpot, o canal nativo de WhatsApp exige plano Professional ou Enterprise e consentimento explícito do contato. A integração oficial com LinkedIn exige Sales Hub Professional/Enterprise e LinkedIn Sales Navigator Advanced Plus; na integração comum, conversas de InMail não são registradas automaticamente na timeline.

Referências:

- [Connect your personal email](https://knowledge.hubspot.com/connected-email/connect-your-inbox-to-hubspot)
- [Connect channels to the conversations inbox](https://knowledge.hubspot.com/inbox/connect-channels-to-the-conversations-inbox)
- [Collect consent for WhatsApp conversations](https://knowledge.hubspot.com/inbox/collect-consent-for-whatsapp-conversations)
- [Connect HubSpot and LinkedIn Sales Navigator](https://knowledge.hubspot.com/integrations/how-to-connect-hubspot-and-linkedin-sales-navigator)

### 3.6 Recursos avançados pagos

Workflows gerais, lead scoring, custom objects, relatórios avançados e o gerador atual de propostas do HubSpot são recursos vinculados a planos pagos ou assentos específicos.

Referências:

- [Create workflows](https://knowledge.hubspot.com/workflows/create-workflows)
- [Build lead scores](https://knowledge.hubspot.com/scoring/build-lead-scores)
- [Create custom object records](https://knowledge.hubspot.com/records/use-custom-objects)
- [Create and send quotes](https://knowledge.hubspot.com/quotes/create-and-send-quotes)

### 3.7 Implicação para o RHub

O maior ganho não está em reproduzir a lista de funcionalidades pagas. Está em construir uma base relacional e uma timeline adaptadas ao domínio da RH Cursos. Isso permite oferecer internamente recursos semelhantes aos módulos comerciais do HubSpot sem ficar limitado à estrutura ou ao preço dos planos do fornecedor.

---

## 4. Requisitos confirmados pelo participante

### 4.1 Empresa e pessoa

- Empresa e pessoa terão páginas próprias no primeiro recorte.
- Uma empresa pode possuir vários responsáveis, inclusive responsáveis diferentes por área.
- Uma pessoa pode ter mais de um emprego e representar duas ou mais empresas simultaneamente.
- A página da empresa deve apresentar as pessoas vinculadas.
- A página da pessoa deve apresentar todas as empresas que ela representa.

### 4.2 Timeline

- A atividade deve aparecer tanto na página da pessoa quanto na página da empresa relacionada.
- Exemplos já confirmados incluem proposta enviada, revisão de pré-inscrição e participação em curso.
- A timeline deve funcionar como histórico operacional e não apenas como campo de observações.

### 4.3 Entrada e identificação

- Contatos originados no site ou em páginas de conversão devem chegar automaticamente.
- A chegada deve gerar aviso por e-mail e, quando viável, por WhatsApp ou LinkedIn.
- Os dados recebidos pelo formulário devem ser avaliados.
- Quando os dados forem insuficientes, o sistema deve apoiar pesquisa e perguntas complementares por e-mail ou WhatsApp.

### 4.4 Encaminhamento

- Cada entrada deve ser classificada antes de ser encaminhada.
- Categorias iniciais citadas: solicitação de proposta, inscrição, aluno de primeiro curso e aluno de outros cursos.
- O encaminhamento deve alcançar o setor ou responsável adequado.

### 4.5 Acompanhamento

- O sistema deve alertar quando um cliente estiver sem contato.
- O sistema deve alertar quando uma proposta estiver parada.
- As ações devem aparecer como cards, por exemplo “proposta enviada” e “revisar pré-inscrição”.
- Alertas devem ser enviados por mensagem e e-mail, respeitando a viabilidade de cada canal.

### 4.6 Estágios citados

- Lead.
- Qualificação.
- Proposta.
- Cliente.
- Aluno ativo.
- Outros estágios poderão ser acrescentados conforme o sistema evoluir.

### 4.7 Restrições

- Maximizar o uso de recursos gratuitos.
- Campos personalizados não são necessários no primeiro recorte.
- Áreas e papéis profissionais podem ser definidos por pesquisa de modelos usuais de mercado.
- Duplicidades devem considerar e-mail, CPF, CNPJ, domínio e combinação de dados.

---

## 5. Decisões assumidas em modo YOLO

As decisões abaixo são recomendações da análise. Devem permanecer rastreáveis como premissas até serem incorporadas a um PRD ou story.

### YD-01 — Preservar o histórico profissional

Quando uma pessoa mudar de empresa, cargo ou área, o vínculo anterior será encerrado com data de término, não apagado. Isso é necessário para que atividades históricas continuem fazendo sentido.

### YD-02 — Separar os estágios comercial e educacional

“Lead”, “qualificação”, “proposta” e “cliente” descrevem o relacionamento comercial. “Pré-inscrito”, “inscrito”, “aluno ativo” e “concluinte” descrevem a jornada educacional. Esses conceitos não devem compartilhar um único campo de status.

### YD-03 — Manter o estágio no contexto correto

Como uma pessoa pode representar várias empresas, o estágio comercial não pode ser uma propriedade global da pessoa. Ele deve pertencer ao relacionamento comercial ou à venda/oportunidade correspondente.

### YD-04 — Agregar sem duplicar eventos

Uma atividade será registrada uma única vez e associada às pessoas, empresas, vendas e entregas envolvidas. As diferentes timelines exibirão o mesmo evento, evitando cópias divergentes.

### YD-05 — Auditoria obrigatória; colaboração avançada posterior

Criação, edição, mudança de status, associação e exclusão lógica serão auditadas. Comentários encadeados, reações e menções internas ficam fora do primeiro incremento.

### YD-06 — Propostas e cursos aparecem como cards vinculados

No primeiro recorte, proposta, inscrição e participação em curso aparecem como atividades detalhadas nas páginas de pessoa e empresa, sempre ligadas às entidades de venda/oferta/entrega já existentes. Não serão criadas novas páginas paralelas para esses conceitos.

### YD-07 — Comunicação free-first

E-mail e notificações internas são os canais iniciais. WhatsApp será integração opcional condicionada a consentimento, provedor e custo. LinkedIn começará como tarefa ou registro manual; automação de mensagens não será prometida no MVP.

---

## 6. Modelo funcional recomendado

### 6.1 Empresa

Representa uma organização, órgão público ou empresa privada.

Dados funcionais mínimos:

- nome de exibição;
- razão social;
- nome fantasia;
- CNPJ normalizado;
- inscrição estadual, quando aplicável;
- natureza pública ou privada;
- domínio principal;
- site;
- e-mail institucional;
- telefone;
- endereço;
- setor de atuação;
- porte, quando conhecido;
- responsável interno pelo relacionamento;
- origem do primeiro contato;
- datas de criação e atualização;
- indicador de possível duplicidade;
- status de ativo, inativo ou arquivado.

### 6.2 Pessoa

Representa uma pessoa natural, independentemente de onde trabalha ou de quantas empresas representa.

Dados funcionais mínimos:

- nome completo;
- CPF normalizado, quando coletado com finalidade e base legal;
- e-mail principal e e-mails adicionais;
- telefone e WhatsApp;
- LinkedIn ou outra URL profissional;
- cidade e estado;
- origem do primeiro contato;
- consentimentos de comunicação por canal;
- responsável interno;
- datas de criação e atualização;
- indicador de possível duplicidade;
- status de ativo, inativo ou arquivado.

### 6.3 Vínculo pessoa–empresa

Relação muitos-para-muitos entre pessoa e empresa.

Dados funcionais mínimos:

- pessoa;
- empresa;
- cargo em texto livre;
- área/departamento padronizado;
- papel no processo de compra;
- data de início;
- data de término;
- vínculo atual ou histórico;
- vínculo principal da pessoa, quando aplicável;
- fonte da informação;
- nível de confiança quando o dado vier de enriquecimento automático.

Papéis comerciais iniciais recomendados:

- decisor;
- influenciador;
- solicitante;
- comprador/licitações;
- financeiro/contas a pagar;
- responsável por treinamento;
- participante/aluno;
- responsável por contrato;
- contato operacional;
- outro.

Áreas iniciais recomendadas:

- Direção/Gestão;
- Recursos Humanos;
- Departamento Pessoal;
- Treinamento e Desenvolvimento;
- Compras/Licitações;
- Financeiro/Contas a Pagar;
- Jurídico/Contratos;
- Administrativo;
- Comercial;
- Marketing;
- Tecnologia;
- Operações;
- Outro.

O cargo permanece livre porque títulos variam muito entre empresas. A área e o papel comercial são padronizados para permitir filtros e encaminhamento.

### 6.4 Atividade de timeline

Representa um acontecimento ou ação dentro do relacionamento.

Dados funcionais mínimos:

- tipo de atividade;
- título;
- descrição;
- data e hora de ocorrência;
- origem manual, integração, formulário ou automação;
- responsável interno;
- pessoas associadas;
- empresas associadas;
- venda, proposta, oferta, entrega ou turma associada, quando houver;
- status;
- prioridade;
- prazo;
- data de conclusão;
- anexos;
- metadados específicos do tipo;
- autoria e histórico de alterações.

Tipos iniciais:

- formulário recebido;
- e-mail enviado;
- e-mail recebido;
- WhatsApp enviado;
- WhatsApp recebido;
- interação no LinkedIn;
- ligação;
- reunião;
- nota;
- tarefa;
- proposta criada;
- proposta enviada;
- mudança de estágio;
- pré-inscrição;
- inscrição confirmada;
- participação em curso;
- curso concluído;
- documento anexado;
- encaminhamento entre setores;
- alerta gerado;
- dados enriquecidos ou confirmados.

### 6.5 Tarefa e alerta

Tarefas são ações planejadas. Alertas são sinais produzidos por regra.

Dados de tarefa:

- título;
- responsável;
- prazo;
- prioridade;
- status;
- pessoa e empresa relacionadas;
- venda ou entrega relacionada;
- lembrete;
- observações.

Regras iniciais de alerta:

- proposta sem atividade durante período configurado;
- empresa ou pessoa sem contato durante período configurado;
- tarefa vencida;
- formulário recebido sem responsável;
- cadastro com dados insuficientes;
- possível duplicidade;
- pré-inscrição sem revisão;
- proposta próxima do vencimento;
- atividade automática com falha;
- comunicação sem consentimento válido para o canal.

### 6.6 Jornadas separadas

#### Jornada comercial

`Lead → Em qualificação → Proposta → Cliente → Inativo/Perdido`

O status “Proposta” deve se conectar à venda existente, cujo ciclo público continua sendo:

`Proposta → Empenhado → Realizado → NF Emitida → Liquidado → Pago`

Esses dois fluxos têm objetivos diferentes: o primeiro descreve relacionamento; o segundo descreve execução comercial/fiscal.

#### Jornada educacional

`Interessado → Pré-inscrito → Inscrito → Aluno ativo → Concluinte → Ex-aluno`

A jornada educacional deve ser derivada de inscrições, participações e entregas sempre que esses dados existirem, evitando atualização manual duplicada.

---

## 7. Experiência recomendada das páginas

### 7.1 Página da empresa

Blocos recomendados:

1. **Cabeçalho:** nome, natureza, CNPJ, responsável interno e situação.
2. **Resumo:** dados institucionais, origem e indicadores básicos.
3. **Pessoas vinculadas:** nome, cargo, área, papel comercial e vínculo atual.
4. **Timeline consolidada:** atividades da empresa e das pessoas vinculadas, com filtros.
5. **Contexto comercial:** vendas, propostas e estágio do relacionamento.
6. **Contexto educacional:** participantes, inscrições e cursos relacionados.
7. **Pendências:** tarefas, alertas e propostas paradas.
8. **Documentos:** atalhos para documentos já vinculados às vendas.

Filtros mínimos da timeline:

- período;
- pessoa;
- tipo de atividade;
- responsável interno;
- concluída ou pendente;
- origem manual ou automática.

### 7.2 Página da pessoa

Blocos recomendados:

1. **Cabeçalho:** nome, contatos, responsável interno e consentimentos.
2. **Empresas e vínculos:** empresas atuais e anteriores, cargo, área e papel.
3. **Timeline pessoal:** atividades associadas à pessoa em qualquer empresa.
4. **Contexto por empresa:** filtro para evitar misturar relações profissionais diferentes.
5. **Jornada educacional:** inscrições, participações e conclusões.
6. **Contexto comercial:** propostas ou vendas nas quais atua como responsável.
7. **Pendências:** tarefas e alertas.
8. **Possíveis duplicidades:** registros semelhantes aguardando revisão.

### 7.3 Visões de apoio

Embora apenas empresa e pessoa sejam entidades com páginas próprias neste recorte, o trabalho diário também precisa de:

- lista pesquisável de empresas;
- lista pesquisável de pessoas;
- caixa de atividades pendentes;
- lista de alertas;
- painel de entradas recentes;
- visão simples de estágio comercial;
- filtros salvos posteriormente.

Essas são visões de trabalho, não novos objetos de domínio.

---

## 8. Fluxos principais

### 8.1 Entrada automática pelo site

1. Visitante envia formulário.
2. Sistema normaliza e valida os dados.
3. Sistema procura pessoa por CPF, e-mail e telefone.
4. Sistema procura empresa por CNPJ, domínio e combinação de nome/endereço.
5. Se houver correspondência segura, atualiza o registro existente.
6. Se houver dúvida, cria sugestão de duplicidade sem mesclar automaticamente.
7. Cria atividade “formulário recebido”.
8. Classifica a intenção declarada.
9. Associa ou cria tarefa para o setor responsável.
10. Envia notificação interna por e-mail.
11. Quando permitido, envia confirmação ao contato.
12. Registra todas as ações na timeline.

### 8.2 Identificação e enriquecimento

1. Avaliar quais campos estão ausentes.
2. Consultar fontes públicas e fontes autorizadas.
3. Registrar a fonte e o nível de confiança de cada dado sugerido.
4. Não substituir silenciosamente dados confirmados por dados pesquisados.
5. Solicitar informações faltantes por e-mail.
6. Usar WhatsApp apenas com consentimento e integração válida.
7. Registrar pergunta, resposta e atualização na timeline.

Não se recomenda scraping automatizado do LinkedIn como requisito do produto. O canal deve começar por link de perfil, pesquisa manual assistida e tarefas de acompanhamento.

### 8.3 Classificação e encaminhamento

Categorias iniciais:

- solicitação de proposta;
- inscrição em curso;
- primeiro curso;
- aluno recorrente;
- dúvida financeira;
- documentação/contrato;
- parceria;
- suporte;
- outro.

Cada categoria deve definir:

- setor padrão;
- responsável padrão ou regra de distribuição;
- prazo inicial de atendimento;
- tarefa inicial;
- mensagem de confirmação;
- campos obrigatórios para prosseguir.

### 8.4 Proposta parada

1. Proposta enviada gera atividade e prazo de acompanhamento.
2. Ausência de interação dentro do prazo gera alerta.
3. O responsável recebe e-mail e vê a pendência na aplicação.
4. A ação de acompanhamento é registrada como tarefa.
5. Ao concluir, o usuário informa resultado e próxima ação.
6. Se permanecer parada, o alerta é escalado conforme regra posterior.

### 8.5 Cliente sem contato

1. O sistema calcula a data da última atividade relevante.
2. A regra considera o estágio e o tipo de relacionamento.
3. Ao ultrapassar o limite, cria alerta e tarefa.
4. Contatos inativos, perdidos ou sem consentimento podem ser excluídos da regra.
5. O usuário registra o novo contato ou justifica o adiamento.

---

## 9. Deduplicação

### 9.1 Correspondências exatas

- Pessoa: CPF normalizado.
- Empresa: CNPJ normalizado.
- Pessoa: e-mail normalizado, desde que não seja endereço compartilhado.

### 9.2 Correspondências fortes

- empresa por domínio corporativo;
- pessoa por telefone normalizado;
- pessoa por nome + empresa + cargo;
- empresa por razão social + cidade;
- combinação de e-mail, telefone e nome.

### 9.3 Regra de segurança

Somente chaves inequívocas devem impedir cadastro automaticamente. Correspondências probabilísticas devem gerar uma sugestão de revisão. A mesclagem deve:

- mostrar os dois registros;
- permitir escolher o valor de cada campo;
- preservar todas as associações e atividades;
- manter log de auditoria;
- permitir identificar o registro sobrevivente;
- evitar perda silenciosa de consentimentos ou documentos.

---

## 10. Estratégia free-first

### 10.1 Adequado para o primeiro incremento

- formulários próprios do site;
- webhooks ou APIs já controlados pelo RHub;
- notificações internas por e-mail;
- envio de e-mail transacional dentro das cotas disponíveis;
- timeline armazenada no banco existente;
- regras simples executadas pela própria aplicação;
- consulta de CNPJ e outros dados públicos, sujeita a disponibilidade e termos;
- tarefas internas e alertas na aplicação;
- registro manual assistido de LinkedIn e WhatsApp;
- importação e exportação CSV.

### 10.2 Condicionado a custo ou política externa

- envio automatizado de WhatsApp em escala;
- caixa omnichannel completa;
- mensagens automáticas no LinkedIn;
- enriquecimento comercial por bases privadas;
- validação avançada de e-mail e telefone;
- transcrição de chamadas;
- IA generativa contínua sobre todos os registros.

### 10.3 Princípio de decisão

Uma integração gratuita não deve entrar no núcleo se puder deixar de existir, reduzir drasticamente a cota ou impedir exportação dos dados. O RHub deve manter seus registros canônicos e tratar serviços externos como canais substituíveis.

---

## 11. Priorização funcional

### P0 — Núcleo necessário

1. Registro canônico de pessoa.
2. Registro canônico de empresa sem duplicar o comprador PJ já existente.
3. Vínculo muitos-para-muitos pessoa–empresa com cargo, área, papel e período.
4. Página detalhada da empresa.
5. Página detalhada da pessoa.
6. Timeline única com múltiplas associações.
7. Registro manual de nota, tarefa, ligação, reunião e interação externa.
8. Exibição de proposta, inscrição e curso como eventos vinculados aos dados existentes.
9. Detecção de duplicidade por CPF, CNPJ, e-mail, domínio e combinação.
10. Histórico de alterações e vínculos.
11. Alertas de cliente sem contato e proposta parada.
12. Busca e filtros por empresa, pessoa, área, papel e responsável.

### P1 — Automação de entrada

1. Formulários do site criando ou atualizando registros.
2. Atividade automática de submissão.
3. Classificação de intenção.
4. Encaminhamento para setor/responsável.
5. Notificação interna por e-mail.
6. Tarefa automática de primeiro contato.
7. Solicitação de dados faltantes por e-mail.
8. Importação CSV com prévia de duplicidades.
9. Registro de origem e campanha.

### P2 — Comunicação e inteligência operacional

1. Sincronização de e-mail enviado e recebido.
2. WhatsApp com consentimento e provedor definido.
3. LinkedIn como tarefa assistida e atividade manual.
4. Regras configuráveis de inatividade.
5. Filas por setor.
6. Indicadores de tempo para primeiro atendimento.
7. Indicadores de propostas paradas e contatos recuperados.
8. Pontuação determinística de prioridade, sem IA obrigatória.

### P3 — Expansões

1. Caixa omnichannel.
2. Enriquecimento automático por múltiplas fontes.
3. Lead scoring avançado.
4. Resumos de timeline por IA.
5. Sugestão de próxima melhor ação.
6. Campos personalizados administráveis.
7. Comentários, menções e colaboração em tempo real.
8. Automação avançada de LinkedIn, somente se houver solução oficial e viável.

---

## 12. Impacto sobre o produto existente

### 12.1 Cliente atual versus empresa e pessoa

A tabela atual `cliente` representa o comprador legal PJ ou PF. O novo conceito de CRM introduz empresa e pessoa como registros de relacionamento. Deve existir uma única fonte de verdade para cada CNPJ e CPF.

Questão para arquitetura:

- decidir se a empresa será uma extensão do `cliente` PJ, uma visão especializada ou uma evolução compatível do modelo;
- decidir como o comprador PF se relacionará ao registro canônico de pessoa;
- impedir que `cliente`, `empresa` e `pessoa` armazenem cópias concorrentes dos mesmos dados.

### 12.2 Responsável da venda

A venda atual armazena nome, e-mail e cargo do responsável diretamente. Para a experiência CRM, esse responsável deve apontar para a pessoa e para seu vínculo com a empresa, preservando também um snapshot histórico quando necessário.

### 12.3 Participantes

Os participantes atuais também armazenam nome, e-mail e cargo diretamente. A evolução deve permitir associar o participante a uma pessoa canônica sem perder o contexto da venda ou os dados históricos da inscrição.

### 12.4 Timeline e eventos existentes

Transições de status, documentos, propostas, pagamentos e entregas já produzem fatos de negócio. A timeline deve consumir esses fatos ou criar eventos idempotentes vinculados a eles, evitando duas versões da mesma ocorrência.

### 12.5 LGPD

CPF, e-mail, telefone, histórico profissional e comunicações são dados pessoais. O detalhamento posterior deve definir:

- finalidade de cada campo;
- base legal;
- retenção;
- consentimento por canal;
- exportação dos dados da pessoa;
- correção;
- anonimização ou exclusão;
- preservação de dados fiscais e contratuais quando houver obrigação legal.

---

## 13. Indicadores recomendados

Indicadores operacionais iniciais:

- novas pessoas por origem;
- novas empresas por origem;
- formulários recebidos;
- tempo até o primeiro atendimento;
- registros sem responsável;
- propostas sem atividade;
- pessoas ou empresas sem contato;
- tarefas vencidas;
- cadastros incompletos;
- possíveis duplicidades;
- conversão de lead para proposta;
- conversão de proposta para cliente;
- alunos de primeiro curso versus recorrentes;
- contatos recuperados após alerta.

Esses indicadores devem complementar, não substituir, os indicadores estratégicos de receita, margem e lucro já definidos no RHub.

---

## 14. Top 5 recomendações

### 1. Pessoa canônica + vínculo com empresas

**Valor:** elimina duplicidade e representa corretamente profissionais com vários empregos.  
**Esforço relativo:** médio.  
**Próximo passo:** especificar a relação pessoa–empresa e a compatibilidade com `cliente`, responsável e participante atuais.

### 2. Timeline associativa

**Valor:** entrega a experiência central percebida no HubSpot.  
**Esforço relativo:** médio-alto.  
**Próximo passo:** definir catálogo de tipos de atividade, metadados e regras de associação.

### 3. Entrada automática pelos formulários

**Valor:** reduz digitação e evita perda de leads.  
**Esforço relativo:** médio.  
**Próximo passo:** mapear os formulários e páginas de conversão atuais, seus campos e suas origens.

### 4. Alertas de inatividade e proposta parada

**Valor:** converte histórico em ação operacional imediata.  
**Esforço relativo:** baixo-médio após a timeline.  
**Próximo passo:** definir prazos padrão por estágio e exceções.

### 5. Encaminhamento por intenção

**Valor:** reduz tempo de resposta e organiza marketing, comercial, cursos e financeiro.  
**Esforço relativo:** médio.  
**Próximo passo:** validar categorias, setores responsáveis e SLA interno.

---

## 15. Critérios de sucesso da iniciativa

A evolução será funcionalmente bem-sucedida quando:

- a equipe localizar uma empresa ou pessoa sem procurar em planilhas ou mensagens;
- uma pessoa puder representar várias empresas sem duplicação de cadastro;
- a timeline mostrar o mesmo histórico relevante nas páginas corretas;
- uma submissão do site gerar registro, atividade, responsável e aviso;
- nenhuma proposta parada ou cliente sem contato depender apenas da memória da equipe;
- o histórico de vendas, propostas e cursos existente no RHub aparecer no contexto do relacionamento;
- WhatsApp e LinkedIn não forem prometidos além dos limites legais, técnicos e financeiros dos canais;
- todos os dados puderem ser exportados e não ficarem presos a um fornecedor externo.

---

## 16. Riscos e cuidados

1. **Duplicar o cadastro atual de cliente:** maior risco estrutural; deve ser resolvido antes da implementação.
2. **Misturar status comercial e educacional:** produziria relatórios ambíguos.
3. **Automatizar LinkedIn sem integração oficial:** risco de bloqueio e violação de termos.
4. **Tratar WhatsApp como gratuito:** envio empresarial pode envolver provedor, templates, consentimento e cobrança.
5. **Mesclar duplicidades automaticamente:** risco de unir pessoas ou empresas diferentes.
6. **Copiar o HubSpot sem adaptar ao setor público:** enfraqueceria o ciclo de empenho já consolidado no produto.
7. **Criar timeline como texto solto:** impediria filtros, alertas, automação e auditoria.
8. **Guardar a mesma atividade várias vezes:** produziria divergências entre empresa, pessoa e venda.
9. **Usar CPF sem finalidade clara:** risco de excesso de coleta e não conformidade com LGPD.
10. **Introduzir campos personalizados cedo demais:** aumentaria complexidade antes de estabilizar o modelo central.

---

## 17. Próximos passos recomendados

1. Handoff para `@pm` avaliar a incorporação desta descoberta ao roadmap e ao PRD.
2. Handoff para `@architect` definir a evolução compatível do domínio `cliente` → empresa/pessoa/vínculo.
3. Handoff para `@data-engineer` analisar migração, deduplicação, auditoria e RLS.
4. Inventariar formulários e páginas de conversão existentes.
5. Definir prazos de “sem contato” e “proposta parada” com dados reais da operação.
6. Definir setores internos e responsáveis pelo encaminhamento.
7. Produzir stories somente após aprovação do escopo e da arquitetura.

---

## 18. Itens deliberadamente fora desta sessão

- escolha definitiva de tecnologias ou provedores;
- desenho físico do banco;
- alteração de migrations;
- criação de stories;
- implementação de telas;
- contratação de serviços de WhatsApp, LinkedIn ou enriquecimento;
- alteração do PRD vigente;
- definição de preços ou orçamento.

---

*Sessão facilitada com o framework de brainstorming AIOX e convertida em análise funcional no modo YOLO.*
