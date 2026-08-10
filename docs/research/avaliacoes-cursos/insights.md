# Insights das Avaliações de Cursos

## Base analisada

- `avaliacao-base-curso.xlsx`: 23 respostas
- `avaliacao-geral-curso.xlsx`: 22 respostas
- `questionario-portugues-redacao-institucional.xlsx`: 10 respostas
- `questionario-cursos-e-treinamentos.xlsx`: 1 resposta
- `avaliacao-retencao-na-fonte.xlsx`: 1 resposta
- `avaliacao-jl-contabilidade.xlsx`: 1 resposta

## Principais sinais quantitativos

### Avaliação-base do curso

- Atendimento na inscrição: 13 excelente, 7 bom, 1 regular.
- Clareza pré-curso: 19 sim, 3 parcialmente.
- Dificuldade de acesso a plataforma/material: 21 não.
- Conteúdo atendeu às necessidades: 18 sim, 5 parcialmente.
- Material didático útil: 22 sim, 1 parcialmente.
- Tempo de duração adequado: 21 sim, 1 muito curto, 1 muito longo.
- Desempenho do instrutor: 19 excelente, 4 bom.
- Domínio do conteúdo: 23 sim.
- Espaço para perguntas: 23 sim, de forma adequada.
- Mais preparado para aplicar o conteúdo: 22 sim, 1 parcialmente.
- Benefícios claros para a atuação profissional: 22 sim, 1 ainda não é possível avaliar.
- Plataforma/ferramenta de fácil acesso: 22 sim.
- Infraestrutura presencial adequada: 15 sim, 1 não.
- Formato preferido para futuros cursos: 13 presencial, 8 online ao vivo, 1 híbrido.
- Autorização para contato comercial: 19 sim, 3 não.

### Avaliação geral do curso

- Inscrição simples: 21 sim.
- Gostou de participar: 21 sim.
- Relevância para o trabalho: média 4,68/5.
- Aprendizado prático e teórico: média 4,55/5.
- Esforço para obter máximo resultado: média 4,33/5.
- Satisfação com material didático: média aproximada 4,38/5.
- Carga horária ideal: 18 sim, 4 não.
- Bom comunicador: 22 sim.
- Instrutores familiarizados com o assunto: 22 sim.
- Instrutor com conhecimento do assunto: 21 sim.
- Linguagem fácil de entender: média aproximada 4,52/5.
- Interesse em outro curso: 11 sim, 10 talvez.

### Português e redação institucional

- Cargo de chefia: 3 sim, 7 não.
- Temas mais citados:
  - relatório
  - e-mail
  - ofício

## Padrões qualitativos

- O instrutor é um ponto forte recorrente.
- O material didático é bem avaliado.
- Há baixa fricção operacional antes do curso.
- A demanda futura é clara em temas práticos e aplicáveis.
- A principal tensão aparece em carga horária quando o conteúdo é denso.

## Comentários recorrentes

- Mais exemplos práticos e resolução de dúvidas.
- Mais profundidade em temas tributários e operacionais.
- Ajuste de duração em temas muito extensos.
- Continuidade em assuntos como eSocial, folha de pagamento, retenções e reforma tributária.

## O que isso sugere para a aplicação

- Cadastrar avaliações por curso e por turma.
- Normalizar respostas fechadas para dashboard.
- Indexar temas livres para busca e agrupamento.
- Separar indicadores de satisfação, aprendizado e intenção de recompra.
- Usar o conteúdo textual para sugerir novos cursos e campanhas.

## Observação de modelagem

Os XLSX brutos não devem ser consumidos diretamente pela UI. O caminho certo é:

1. armazenar o arquivo bruto em Storage privado;
2. importar para tabelas normalizadas;
3. gerar views/relatórios agregados para consumo da aplicação.
