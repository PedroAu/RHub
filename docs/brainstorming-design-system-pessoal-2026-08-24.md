# Brainstorming Session Results — Design System do RHub

**Session Date:** 2026-08-24  
**Facilitator:** Atlas (Business Analyst)  
**Mode:** YOLO — autônomo, com pesquisa real de mercado  
**Session Goal:** Estratégia e ideação para um design system de baixa manutenção, otimizado para uso pessoal/interno  
**Participants:** Atlas; perspectiva UX; perspectiva de arquitetura/produto; perspectiva PO/usuário pessoal  
**Techniques Used:** First Principles, Morphological Analysis, Assumption Reversal, Resource Constraints, Role Playing e Wild Cards  
**Total Ideas Generated:** 24

## Executive Summary

O RHub deve evoluir para um design system **magro, operacional e code-first**, apelidado nesta sessão de **RHub Workbench**. A meta não é criar uma marca sofisticada nem replicar um sistema enterprise, mas tornar estados, números, formulários e próximas ações imediatamente reconhecíveis.

A aplicação não parte do zero. Já existem tokens semânticos, CSS variables, Tailwind, `Button`, `ActionGroup`, CVA e Radix Slot. O problema observado é adoção: os 37 componentes de feature auditados continuam usando estilos locais; nenhum importa `components/ui`. Também coexistem `slate`/`gray`, `emerald`/`green` e `rose`/`red`.

A pesquisa de mercado converge em quatro aprendizados:

1. Use tokens por função, não por valor visual.
2. Preserve uma única família de primitives para comportamentos complexos.
3. Componentes locais e modificáveis combinam melhor com manutenção por uma pessoa.
4. Acessibilidade e estados completos reduzem retrabalho mesmo quando há poucos usuários.

**Decisão recomendada:** manter a stack atual, consolidar a fundação existente e construir aproximadamente 15–20 componentes compartilhados a partir dos fluxos reais. Material 3, Fluent 2 e Carbon entram como repertório; Radix e o modelo open-code do shadcn orientam a implementação local. Não há justificativa, neste brainstorming, para trocar Tailwind 3.4, importar um kit visual completo ou criar infraestrutura multi-brand.

> Observação de escopo: o pedido trata a aplicação como pessoal, mas os artefatos atuais registram fundador e diretora sob um único papel interno. O sistema deve ser otimizado para uma pessoa principal sem assumir que sempre existirá exatamente um usuário.

## Contexto verificado no repositório

### Objetivo do produto

O RHub é uma ferramenta interna de decisão e operação da RH Cursos. A interface deve priorizar cadastro rápido e leitura estratégica de receita, margem, lucro por curso, lucro por canal e previsão. O guia canônico explicita que “o que gera lucro” deve ser mais claro do que “o que parece sofisticado”.

Fontes locais:

- [`docs/design/frontend-design-guide.md`](design/frontend-design-guide.md)
- [`docs/prd.md`](prd.md)
- [`docs/architecture/architecture.md`](architecture/architecture.md)

### Baseline visual existente

- Fundo neutro claro, superfícies brancas e texto escuro.
- Azul para ação e foco; emerald para sucesso; amber para atenção; rose para erro.
- Cards com bordas sutis, raios médios e sombras leves.
- Tipografia sans, corpo operacional majoritariamente em 14 px e títulos de página em 30 px.
- Layout desktop-first com empilhamento responsivo.
- WCAG AA, labels persistentes, estados textuais e foco visível.

Fontes locais:

- [`apps/web/src/app/globals.css`](../apps/web/src/app/globals.css)
- [`apps/web/src/tokens/tokens.yaml`](../apps/web/src/tokens/tokens.yaml)
- [`apps/web/tailwind.config.js`](../apps/web/tailwind.config.js)

### Diagnóstico de implementação

- `components/ui` contém somente `Button` e `ActionGroup` como primitives formais.
- 37 componentes de feature usam `className`, mas nenhum consome ainda `components/ui`.
- Auditoria de classes encontrou 198 ocorrências de `text-slate-900` e 55 de `text-gray-900`, além de famílias semânticas concorrentes.
- Inputs, selects, textareas, labels, badges, alerts, cards, tabelas e estados vazios ainda são implementados repetidamente.
- O scaffold de dark mode existe, mas não há toggle entregue.
- O design lime/glassmorphism em `docs/design/DESIGN.md` é um artefato externo arquivado e não é referência do RHub.

## Pesquisa real de mercado

| Referência | Evidência oficial | Aplicação no RHub | O que evitar |
|---|---|---|---|
| Material 3 | Usa papéis semânticos, estados consistentes e componentes adaptáveis. | Semântica de estado e hierarquia curta. | Importar a linguagem visual expressiva ou a implementação inteira. |
| Fluent 2 | Separa tokens globais de aliases semânticos e suporta light, dark e high contrast. | Nomear tokens por função e preparar temas sem hardcode. | Infraestrutura e estética Microsoft desnecessárias. |
| Carbon | Usa tokens por papel, camadas de superfície e tipografia produtiva para produtos densos. | Tabelas, hierarquia financeira e densidade calma. | Aparência IBM e governança enterprise. |
| Radix Primitives | Primitives sem estilo com semântica, foco e teclado implementados. | Dialog, Select, Popover, Tooltip e menus complexos. | Misturar famílias de primitives sem necessidade. |
| shadcn/ui | Modelo open-code, composição previsível e código local modificável. | Referência prática para componentes locais sobre Tailwind e primitives. | Tratar como tema pronto ou copiar dezenas de componentes antecipadamente. |
| Tailwind | Utilities podem funcionar como API para tokens e CSS variables. | Continuar mapeando tokens semânticos no Tailwind 3.4 atual. | Migrar de versão sem uma story e benefício demonstrado. |
| WCAG 2.2 | AA exige contraste, foco visível/não oculto, targets mínimos e interação previsível. | Baseline de aceitação dos componentes. | Relaxar acessibilidade por haver poucos usuários. |

Fontes oficiais consultadas:

- [Material Design 3](https://m3.material.io/)
- [Material states](https://m3.material.io/foundations/interaction/states/overview)
- [Fluent 2 design tokens](https://fluent2.microsoft.design/design-tokens)
- [Carbon color and layers](https://carbondesignsystem.com/elements/color/overview/)
- [Carbon typography](https://carbondesignsystem.com/elements/typography/overview/)
- [Radix Primitives introduction](https://www.radix-ui.com/primitives/docs/overview/introduction)
- [Radix accessibility](https://www.radix-ui.com/primitives/docs/overview/accessibility)
- [shadcn/ui introduction](https://ui.shadcn.com/docs)
- [Tailwind theme variables](https://tailwindcss.com/docs/theme)
- [WCAG 2.2](https://www.w3.org/TR/WCAG22/)
- [WCAG contrast minimum](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html)
- [WCAG target size minimum](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html)

## Princípios do RHub Workbench

1. **Decisão primeiro:** números importantes, estado atual e próxima ação dominam a hierarquia.
2. **Denso, mas calmo:** produtividade de desktop sem transformar a tela em planilha caótica.
3. **Cor tem função:** cor comunica ação, estado ou risco; nunca decoração solta.
4. **Código como fonte da verdade:** tokens e componentes executáveis vencem mockups ou catálogos paralelos.
5. **Padrões de domínio antes de abstrações:** vendas, pagamentos, documentos e indicadores orientam os componentes.
6. **Acessibilidade como baseline:** teclado, foco, labels, contraste e feedback são parte do componente.
7. **Uma aparência oficial:** sem multi-brand, editor de temas ou variações especulativas.
8. **Regra de repetição:** só promover um padrão a componente compartilhado após aparecer em dois fluxos reais, salvo primitives básicas.

## Ideias geradas

### A. Fundação visual e conteúdo

| ID | Ideia | Fonte | Prioridade | Racional |
|---|---|---|---|---|
| F1 | Consolidar `gray → slate`, `green → emerald` e `red → rose`. | Auditoria + UX | P0 | Remove inconsistência visível e reduz decisões repetidas. |
| F2 | Fazer os componentes consumirem somente tokens semânticos (`background`, `surface`, `foreground`, `muted`, `border`, `primary`, `success`, `warning`, `danger`, `ring`). | Fluent + Carbon | P0 | Separa função de valor e preserva temas. |
| F3 | Definir uma escala única de espaçamento: 4, 8, 12, 16, 24, 32 e 48 px. | Carbon + código atual | P0 | É suficiente para o app e coincide com os padrões observados. |
| F4 | Reduzir tipografia a cinco papéis: título de página, título de seção, corpo, label e auxiliar/mono. | Material + Carbon | P0 | Evita uma escala editorial inadequada para uma ferramenta operacional. |
| F5 | Adotar uma densidade padrão confortável e `compact` apenas em tabelas/listas. | Carbon + usuário pessoal | P1 | Aumenta produtividade sem multiplicar variantes globais. |
| F6 | Criar um guia curto de voz em pt-BR para labels, ajuda, erros e confirmações. | PO | P0 | Mantém linguagem operacional clara entre módulos. |

### B. Kit operacional de componentes

| ID | Ideia | Fonte | Prioridade | Racional |
|---|---|---|---|---|
| C1 | Completar primitives de formulário: `Input`, `Select`, `Textarea`, `Checkbox` e `Label`. | Auditoria + Radix | P1 | São fontes importantes de repetição, mas ficam após o piloto do Dashboard. |
| C2 | Criar `FormField` para label, controle, hint, erro e associação ARIA. | WCAG + UX | P1 | Padroniza formulários na onda seguinte ao piloto. |
| C3 | Criar `Card`, `SectionCard`, `PageHeader` e `MetricCard`. | Código atual | P0 | Formaliza estruturas já repetidas em quase todas as páginas. |
| C4 | Criar `StatusBadge` com dicionários por domínio. | Material states + produto | P0 | Preserva os nomes exatos do ciclo de venda e evita cor sem texto. |
| C5 | Criar `Alert`, `Toast`, `EmptyState`, `LoadingState` e `Skeleton`. | UX + WCAG | P0 | Torna feedback intencional, não incidental. |
| C6 | Criar `DataTableShell` com cabeçalho, alinhamento numérico, overflow e vazio. | Carbon | P0 | Tabelas são uma estrutura central do RHub. |
| C7 | Criar `FilterBar` com limpar filtros e resumo do recorte ativo. | Produto + UX | P0 | Ajuda a leitura do Dashboard e torna o recorte atual explícito. |
| C8 | Criar `ConfirmDialog`, `Popover`, `Tooltip` e menus sobre uma única família Radix. | Radix | P1 | Evita reimplementar foco e teclado em padrões complexos. |

### C. Padrões próprios do domínio

| ID | Ideia | Fonte | Prioridade | Racional |
|---|---|---|---|---|
| D1 | Criar `MoneyValue` com alinhamento tabular, moeda pt-BR e sinal semântico. | Painel | P0 | Valores financeiros são a informação mais crítica. |
| D2 | Criar `StatusStepper` para o ciclo público e a versão curta privada. | Vendas | P1 | Torna estado atual e próxima ação evidentes sem renomear o domínio. |
| D3 | Criar `EntityPicker` para Cliente, Oferta/Turma e Canal. | Formulários | P1 | Reduz fricção em cadastros longos e relações recorrentes. |
| D4 | Definir gramática mínima de gráficos: linha para tempo, barras para comparação, tabela como fallback. | Painel + Carbon | P0 | Mantém precisão no Dashboard e evita gráficos decorativos. |
| D5 | Criar `DocumentState` para upload, processamento, disponível e erro com proveniência. | Documentos/KB | P1 | Une feedback operacional e rastreabilidade. |

### D. Ergonomia para uso pessoal

| ID | Ideia | Fonte | Prioridade | Racional |
|---|---|---|---|---|
| P1 | Persistir localmente último filtro e período por tela. | Assumption Reversal | P2 | Reduz trabalho repetitivo sem criar perfil complexo. |
| P2 | Atalhos de teclado para nova venda, busca e salvar, sempre descobríveis por tooltip. | Resource Constraints | Descartada | O usuário confirmou que não há ações que justifiquem atalhos neste ciclo. |
| P3 | Preferência local de densidade compacta/confortável. | Role Playing | Substituída | A decisão fechada é densidade compacta como padrão, sem preferência individual. |
| P4 | Rota interna `/design-system` com exemplos executáveis, sem Storybook inicialmente. | Code-first | P1 | Documentação proporcional ao tamanho do projeto. |

### E. Wild cards e hipóteses a validar

| ID | Ideia | Fonte | Prioridade | Racional |
|---|---|---|---|---|
| W1 | Command palette para navegação e ações frequentes. | Wild Card | Research | Pode acelerar uso, mas não pertence ao escopo atual sem story. |
| W2 | “Cockpit de hoje” com pendências, recebimentos e próximos compromissos. | Wild Card | Research | Potencial alto, porém adiciona produto, não apenas design system. |
| W3 | Modo foco para formulários longos. | Wild Card | Research | Pode reduzir distração; precisa de teste no fluxo de venda. |

## Priorização

Escala de 1–10. ROI = valor ÷ esforço; alinhamento mede aderência ao produto pessoal/interno.

| Rank | Recomendação | Valor | Esforço | ROI | Alinhamento |
|---:|---|---:|---:|---:|---:|
| 1 | F1 — Consolidar famílias de cor e tokens | 10 | 3 | 3,33 | 10 |
| 2 | C3 — Estruturas de página e cards | 10 | 4 | 2,50 | 10 |
| 3 | D1 — `MoneyValue` | 9 | 4 | 2,25 | 10 |
| 4 | C7 — `FilterBar` | 9 | 4 | 2,25 | 10 |
| 5 | C4 — `StatusBadge` por domínio | 9 | 4 | 2,25 | 10 |
| 6 | C5 — Estados de feedback | 9 | 5 | 1,80 | 9 |
| 7 | D4 — Gramática de gráficos | 8 | 5 | 1,60 | 10 |
| 8 | C6 — `DataTableShell` | 9 | 6 | 1,50 | 10 |

## Top Recommendations e próximos passos

### 1. Consolidar a fundação existente

**Por que importa:** a base já está criada; a inconsistência vem do uso paralelo de cores cruas e tokens.

**Próximos passos:** inventariar classes cruas por módulo; fechar a taxonomia semântica; escolher uma fonte executável de verdade; migrar uma tela piloto sem alterar comportamento.

### 2. Formalizar a estrutura do Dashboard

**Por que importa:** o Dashboard foi escolhido como piloto e deve concentrar visão geral, recorte ativo e hierarquia financeira.

**Próximos passos:** implementar `PageHeader`, `MetricCard` e `MoneyValue`; definir a grade compacta; preservar o `Painel Estratégico` como rota canônica.

### 3. Padronizar filtros, tabelas e gráficos

**Por que importa:** visão geral só é confiável quando período, filtros e detalhamento permanecem claros.

**Próximos passos:** criar `FilterBar` e `DataTableShell`; definir barras para comparação, linhas para tempo e tabela como fallback; evitar donuts decorativos.

### 4. Centralizar status e feedback

**Por que importa:** o Dashboard precisa comunicar recência, vazio, loading, erro e sucesso sem ambiguidade.

**Próximos passos:** criar `StatusBadge`, `Alert`, `EmptyState`, `LoadingState` e `Skeleton`; definir dicionário de status sem renomear termos do domínio.

### 5. Validar densidade compacta e acessibilidade com os dois usuários

**Por que importa:** fundador e diretora continuarão usando o sistema; compacto não pode significar difícil de ler ou operar.

**Próximos passos:** testar leitura, teclado, zoom e targets; manter ações principais com 40–44 px; ajustar a compactação sem criar múltiplas densidades.

## Plano de adoção em três ondas

### Onda 1 — Higiene e contrato

- Consolidar cores e tokens.
- Definir tipografia, spacing, radius, foco e motion.
- Criar voz pt-BR e checklist WCAG 2.2 AA.
- Não alterar layout ou domínio ainda.

### Onda 2 — Piloto no Dashboard/Painel Estratégico

- Usar o `Painel Estratégico` existente como o Dashboard de visão geral; não criar uma área paralela.
- Consolidar nele `PageHeader`, `MetricCard`, `MoneyValue`, `FilterBar`, estados de feedback e `DataTableShell`.
- Adotar densidade compacta como padrão do piloto.
- Validar a experiência com o fundador e a diretora antes de expandir o sistema.
- Medir redução de classes repetidas, consistência dos estados e velocidade de leitura.

### Onda 3 — Expansão por evidência

- Migrar demais fluxos somente após validar as primitives.
- Adicionar padrões de domínio quando repetidos.
- Criar rota interna de catálogo.
- Avaliar ergonomia pessoal com uso real, não por antecipação.

## Não construir agora

1. Biblioteca com dezenas de componentes antecipados.
2. Multi-brand, editor de temas ou infraestrutura multi-tenant.
3. Storybook/Figma como segunda fonte da verdade antes de existir necessidade.
4. Sistema complexo de motion ou decoração persistente.
5. Material, Fluent e Carbon como dependências simultâneas.
6. Migração para Tailwind 4 sem story técnica e benefício comprovado.
7. Dark mode: o scaffold pode permanecer no código, mas a preferência é apenas estética e não justifica implementação.
8. Atalhos de teclado, command palette ou “cockpit de hoje” sem nova validação de produto.

## Baseline de acessibilidade

- Contraste mínimo de 4,5:1 para texto normal e 3:1 para texto grande.
- Foco sempre visível e não encoberto.
- Target mínimo WCAG AA de 24 × 24 CSS px; preferir 40–44 px em ações principais.
- Navegação por teclado e labels programaticamente associados.
- Estado nunca comunicado apenas por cor.
- Feedback de salvar, carregar e concluir anunciado quando necessário.
- Reflow funcional e zoom de 200%.
- Respeito a `prefers-reduced-motion`.

## Key Insights

1. O gargalo é adoção, não falta de fundação.
2. Para uso pessoal, previsibilidade supera variedade.
3. Os melhores componentes do RHub serão padrões de domínio, não clones genéricos de bibliotecas.
4. Acessibilidade reduz bugs de interação e continua valiosa com poucos usuários.
5. O sistema deve crescer a partir de três telas-arquétipo, não por uma lista abstrata de componentes.

## Decisões confirmadas após a sessão

1. **Piloto:** Dashboard com visão geral, implementado como evolução do `Painel Estratégico` existente.
2. **Usuários:** a diretora continuará usando o sistema; o design deve atender fundador e diretora sob o modelo interno atual.
3. **Densidade:** compacta por padrão, sem preferência individual no primeiro ciclo.
4. **Dark mode:** preferência exclusivamente estética; fora do roadmap ativo do design system.
5. **Atalhos:** nenhuma ação recorrente justificou atalhos de teclado; a ideia foi removida do roadmap ativo.

### Impacto nas prioridades

- `MetricCard`, `MoneyValue`, `FilterBar`, `DataTableShell`, `StatusBadge` e estados de feedback passam a formar o kit mínimo do piloto.
- Primitives de formulário continuam importantes, mas deixam de ser o primeiro campo de validação.
- A densidade compacta deve ser definida nos contratos-base de tabela, filtros, cards e controles do Dashboard.
- Preferências locais de densidade, dark mode e atalhos não devem ser implementadas neste ciclo.

## Acceptance Check

- [x] Mais de 10 ideias geradas.
- [x] Ideias agrupadas em pelo menos três categorias.
- [x] Top cinco com racional e próximos passos.
- [x] Recomendações acionáveis sem ampliar silenciosamente o escopo do produto.
- [x] Pesquisa apoiada por fontes oficiais atuais.

---

*Sessão facilitada com o framework de brainstorming AIOX.*
