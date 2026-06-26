# Brainstorming Session Results

**Session Date:** 2026-06-24
**Facilitator:** Business Analyst — Atlas (Decoder)
**Participant:** Pedro Augusto (RH Cursos)

---

## Executive Summary

**Topic:** Redefinição do produto RHub — de plataforma de cursos (B2C/EdTech) para **plataforma interna de gestão estratégica** da empresa RH Cursos (Financeiro, Fiscal, Administrativo, Marketing, Vendas e demais áreas).

**Session Goals:** Ideação focada — realinhar a visão do produto após divergência total com o PRD v1.0, e definir o núcleo do MVP para um novo PRD.

**Techniques Used:** First Principles Thinking; Morphological Analysis (com análise de fonte real — ficha de inscrição).

**Total Ideas Generated:** 6 módulos candidatos + modelo de dados + insight de margem por turma.

### Key Themes Identified:

- **O RHub é um centro de comando estratégico, não um ERP de digitação** — existe para transformar dados fragmentados em decisão.
- **A dor raiz é cegueira estratégica** — os dados existem, mas espalhados; não dá para enxergar o todo.
- **A venda é B2B e majoritariamente setor público (90% do faturamento via empenho)** — quem compra é empresa/órgão, não aluno avulso. O ciclo do empenho é o fluxo principal, não exceção.
- **Administrativa = gestão de documentos, e os documentos nascem da venda** — proposta, recibo, contrato, certificado, atestado derivam dos dados de M1. O histórico de vendas é um ativo comercial (gera atestado de capacidade técnica para ganhar licitações).
- **Nem toda venda dá lucro** — custo direto por turma permite calcular **lucro por curso** e **lucro por canal**, o verdadeiro diferencial vs. ERPs genéricos.
- **Uso interno** — não há concorrência de mercado a vencer; o MVP pode começar enxuto e crescer por dados.

---

## Technique Sessions

### First Principles Thinking — ~20 min

**Description:** Decompor o problema até as verdades fundamentais antes de listar funcionalidades — definir *por que o sistema existe* antes de *o que ele faz*.

**Ideas Generated:**

1. A dor raiz não é gerir áreas isoladas — é a desorganização/fragmentação dos dados que impede a decisão estratégica.
2. Decisões que o RHub precisa habilitar: cortar despesas desnecessárias; investir nos cursos que mais vendem/lucram; escolher canais de marketing; decidir onde contratar; prever faturamento anual; criar planos estratégicos de gestão.
3. Fonte da verdade prioritária = **Vendas + Financeiro** (onde a dor mais sangra).
4. Cada decisão exige um dado específico — isso desenha o escopo do MVP de trás para frente (decisão → dado necessário).

**Insights Discovered:**

- O produto tem alma estratégica, não operacional: o valor está na **visibilidade consolidada**, não no registro transacional.
- O "porquê próprio" (vs. assinar um ERP de mercado) é a visão consolidada específica da RH Cursos: cursos + cronograma + financeiro + marketing num só painel, com lógica de margem própria.

**Notable Connections:**

- Mapa decisão → dado: "investir no que vende" → vendas por curso; "escolher canais" → vendas por canal; "prever faturamento" → histórico + recorrência; "plano estratégico" → painel consolidado.

### Morphological Analysis — ~20 min

**Description:** Mapear a anatomia de Vendas e Financeiro — quais dados entram e quais respostas saem — partindo de uma fonte real (ficha de inscrição do curso "Auditoria da Folha de Pagamento").

**Ideas Generated:**

1. **Modelo de dados central** descoberto a partir da ficha real:
   - `CLIENTE` (empresa/órgão: CNPJ, Inscrição Estadual, endereço, público/privado)
   - `INSCRIÇÃO/VENDA` (registro central) → liga Cliente + Turma + Canal + Responsável + Participantes + Pagamento
   - `TURMA` (curso + datas + modalidade) — **é também o cronograma anual**
   - `CANAL` (site / WhatsApp / e-mail / indicação / prospecção)
   - `PAGAMENTO` (forma: Depósito/Boleto/Empenho/Cartão; vencimento; status) — **alimenta o Financeiro (receita)**
2. **Comprador ≠ participante:** há um Responsável (decisor/pagador) e N Participantes (quem assiste).
3. **Tipos de oferta** como variações de uma mesma entidade: turma aberta, in company, mentoria/consultoria, material (futuro), assinatura (futuro).
4. **Classificação de despesas:**
   - Diretas da turma (variam por curso): instrutor/palestrante, transmissão, transporte, aluguel de espaço, coffee break, material didático, estadia.
   - Overhead (fixas): equipe, aluguel, internet, energia.
   - Proporcionais: marketing/anúncios (por canal), impostos (% da receita).

**Insights Discovered:**

- **Insight central da sessão:** com custo direto por turma, a pergunta certa não é "qual curso mais vende" e sim **"qual curso mais LUCRA"** — um presencial pode vender muito e lucrar pouco; um telepresencial, o contrário.
- Atribuição de canal é viável hoje → permite **lucro/ROI por canal de marketing**.
- Três dores se resolvem com a mesma estrutura de dados: vendas por curso, cronograma anual e receita financeira.

**Notable Connections:**

- "Empenho" → setor público → impacto futuro em regras fiscais, prazos e ciclo de venda (a investigar).
- O cronograma do ano não é um módulo separado: emerge naturalmente das `TURMAS` com datas.

---

## Idea Categorization

### Immediate Opportunities

*Ideas ready to implement now (MVP aprovado)*

1. **M1 — Cadastro de Vendas/Inscrições (com ciclo de vida do empenho)**
   - Description: Registro central de cada venda (cliente, turma, participantes, canal, forma e status de pagamento), espelhando a ficha de inscrição real. Status segue o ciclo público: **Proposta → Empenhado → Curso Realizado → NF Emitida → Liquidado → Pago**. Venda privada (cartão/boleto, ~10%) é o caso simples (Proposta → Pago). Fiscal: NF registrada no sistema (número/data/valor/status); emissão hoje é manual via portal ISS Fazenda DF. Prazo empenho→pagamento: 15-30 dias (alimenta a previsão de faturamento).
   - Why immediate: É a fonte de verdade da qual todos os indicadores derivam.
   - Resources needed: Modelo de dados Cliente/Inscrição/Turma/Pagamento + máquina de status; tela de cadastro.

   **📎 M1-leve — Anexar documentos à venda (incluído no MVP):** guardar empenho, contrato e NF junto de cada venda (Supabase Storage). Custo técnico quase zero, resolve a dor de caçar documento em pasta. NÃO é gerar documento (isso é Fase 2), é só armazenar/vincular.

2. **M2 — Catálogo de Cursos + Cronograma Anual**
   - Description: Lista de cursos/ofertas e suas turmas com datas e modalidade; visão de calendário do ano.
   - Why immediate: Resolve "quais cursos temos" e "calendário do ano"; baixo esforço; base para M1.
   - Resources needed: Entidades Curso e Turma; visão de calendário.

3. **M3 — Despesas (margem de contribuição)**
   - Description: Lançamento de custos diretos por turma + overhead fixo + proporcionais (mkt/impostos). **Método do MVP: margem de contribuição** (`Receita − Custos Diretos` por turma; overhead tratado como bloco mensal único, sem rateio). **Camada extra opcional:** rateio de overhead por receita (lucro líquido por curso).
   - Why immediate: Habilita "cortar despesas" e o cálculo de margem por turma sem números fictícios.
   - Resources needed: Entidade Despesa com categorização (direta/overhead/proporcional) e vínculo opcional a turma.

4. **M4 — Painel Estratégico**
   - Description: Receita, **lucro por curso**, **lucro por canal**, previsão de faturamento e visão consolidada para planos estratégicos.
   - Why immediate: É o motivo do produto existir — entrega a visibilidade que falta hoje.
   - Resources needed: Agregações sobre M1+M3; gráficos; recortes temporais.

### Future Innovations

*Ideas requiring development/research*

1. **M5 — Marketing/Canais (ROI por canal)**
   - Description: Análise dedicada de retorno por canal de aquisição.
   - Development needed: Depende de M1 com atribuição de canal consistente acumulada.
   - Timeline estimate: Fase 2.

2. **M6 — Pessoas/Capacidade ("onde contratar")**
   - Description: Visão de carga/volume por área vs. capacidade para decisão de contratação.
   - Development needed: Definir como medir carga por área; baixo esforço técnico.
   - Timeline estimate: Fase 2.

3. **Produtos novos: Materiais e Assinaturas**
   - Description: Novos tipos de oferta além de turma/in company/mentoria.
   - Development needed: Regras de recorrência (assinatura) e entrega de material.
   - Timeline estimate: Fase 2+.

4. **Geração automática de documentos (Administrativa)**
   - Description: Gerar proposta, recibo, contrato, certificado e **atestado de capacidade técnica** a partir dos dados da venda (M1).
   - Development needed: Templates de documento + merge de dados; o atestado usa o histórico de vendas como ativo para licitações.
   - Timeline estimate: Fase 2.

5. **Logística / Entrega**
   - Description: Agendar sala/transmissão, imprimir material dos participantes, emitir certificados, confirmar presença — operação por turma.
   - Development needed: Vincular a participantes e turma; fluxo operacional.
   - Timeline estimate: Fase 2.

### Moonshots

*Ambitious, transformative concepts*

1. **Previsão e simulação estratégica**
   - Description: O RHub não só mostra o passado, mas projeta faturamento anual e simula cenários ("e se cortarmos o curso X?", "e se dobrarmos o canal Y?").
   - Transformative potential: Transforma gestão reativa em planejamento proativo.
   - Challenges to overcome: Requer histórico de dados acumulado e modelagem de recorrência.

2. **Emissão de NFS-e direto do RHub (portal ISS Fazenda DF)**
   - Description: Emitir a nota fiscal de serviço a partir da venda, sem ida manual ao portal do governo.
   - Transformative potential: Elimina retrabalho num negócio 90% público.
   - Challenges to overcome: Portal governamental com login, provavelmente sem API limpa — exige pesquisa de viabilidade antes de prometer.

3. **Histórico de vendas como ativo comercial**
   - Description: Usar o histórico de M1 para gerar atestados de capacidade técnica e portfólio automaticamente, alimentando novas licitações públicas.
   - Transformative potential: Fecha o loop "vender → provar → vender mais" no mercado público.
   - Challenges to overcome: Padronizar formato de atestado aceito por órgãos.

### Insights & Learnings

- **Cegueira estratégica > falta de ferramenta:** o problema não é ausência de dado, é ausência de consolidação — o RHub é uma lente, não um arquivo.
- **B2B/setor público redefine o domínio:** o modelo "aluno individual" do PRD v1.0 é incompatível com a realidade de venda por empresa/órgão com múltiplos participantes.
- **Margem > volume:** medir lucro por turma/canal é o diferencial não-copiável e o "porquê próprio" do sistema.
- **Cronograma é dado derivado, não módulo:** emerge das turmas — menos a construir.
- **Decisão dirige escopo:** partir das decisões desejadas evita features supérfluas.

---

## Action Planning

### Top 3 Priority Ideas

#### #1 Priority: Modelo de Dados + M1 (Cadastro de Vendas/Inscrições)

- Rationale: Tudo deriva da venda. Sem a fonte de verdade modelada corretamente (B2B, comprador≠participante, canal, pagamento), nenhum painel é confiável.
- Next steps: Validar o modelo de dados com mais 1-2 fichas reais (in company, mentoria); modelar entidades; construir tela de cadastro.
- Resources needed: Próximas fichas/contratos reais; @architect + @data-engineer para o schema.
- Timeline: Núcleo do MVP.

#### #2 Priority: M3 (Despesas com classificação direta/overhead)

- Rationale: Sem despesas, não há lucro; e "cortar despesas" + "lucro por curso" são decisões-chave.
- Next steps: Definir categorias padrão de despesa; decidir como ratear overhead; vincular custo direto à turma.
- Resources needed: Lista de despesas reais por turma (amostra) para calibrar categorias.
- Timeline: Núcleo do MVP (em paralelo/depois de M1).

#### #3 Priority: M4 (Painel Estratégico — lucro por curso e por canal)

- Rationale: É a entrega de valor visível — o motivo de o RHub existir.
- Next steps: Definir os 4-6 indicadores do painel; protótipo das visões (lucro por curso, por canal, previsão).
- Resources needed: M1 e M3 com dados fluindo; @ux-design-expert para o painel.
- Timeline: Fecha o MVP.

---

## Reflection & Follow-up

### What Worked Well

- Partir da ficha de inscrição real revelou o domínio verdadeiro (B2B/setor público) que suposições teriam errado.
- First Principles evitou copiar features de ERP e ancorou o produto nas decisões reais do fundador.
- A classificação de despesas gerou o insight de margem por turma — o diferencial do produto.

**Resolvido nesta sessão (rodada de 3 pontos):**

- ✅ **Fiscal/Empenho:** ciclo Proposta → Empenhado → Realizado → NF Emitida → Liquidado → Pago; NF registrada no MVP (emissão manual via portal DF); prazo empenho→pagamento 15-30 dias; 90% público / 10% privado.
- ✅ **Rateio de overhead:** MVP usa margem de contribuição (sem rateio); rateio por receita como camada extra opcional.
- ✅ **Áreas restantes:** Administrativa (documentos) → anexar docs entra no MVP, gerar docs é Fase 2; Logística/Entrega → Fase 2; "Inovação" → backlog indefinido.

**Ainda aberto:**

- Recorrência: regras de assinatura e seu impacto no faturamento previsto.
- Rateio por receita (camada B): definir quando ativar e como exibir lucro líquido sem confundir com a margem de contribuição.
- "Inovação": definir o que essa área significa antes de qualquer escopo.

### Recommended Follow-up Techniques

- Morphological Analysis: aplicar a Despesas e ao módulo Fiscal com fontes reais.
- Role Playing: simular a perspectiva do gestor olhando o painel para validar quais indicadores realmente importam.

### Questions That Emerged

- O RHub substitui ferramentas atuais (planilhas, plataforma de transmissão, sistemas fiscais) ou convive com elas?
- Quantas pessoas usarão o sistema internamente e com quais papéis/permissões?
- Há obrigação de emitir/integrar nota fiscal pelo próprio sistema, ou isso fica em ferramenta externa?
- O catálogo de cursos do RHub se conecta de alguma forma com a entrega/transmissão dos cursos?

### Next Session Planning

- **Suggested topics:** Detalhamento Fiscal/Empenho; mapeamento das áreas restantes (Admin, Logística); definição dos indicadores exatos do Painel Estratégico.
- **Recommended timeframe:** Antes da redação do novo PRD (handoff para @pm).
- **Preparation needed:** Reunir 2-3 fichas/contratos reais adicionais (in company, mentoria, venda pública) e uma amostra de despesas de uma turma encerrada.

---

*Session facilitated using the AIOX-Method brainstorming framework*
