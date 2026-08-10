# Avaliações de Cursos

## Onde armazenar

Os arquivos brutos ficam em:

- `docs/research/avaliacoes-cursos/raw/`

Este diretório é o staging local de pesquisa. Para operação da aplicação, o destino certo continua sendo um bucket privado no Supabase Storage, com metadados no Postgres.

## Arquivos importados

- `avaliacao-base-curso.xlsx`
- `questionario-cursos-e-treinamentos.xlsx`
- `questionario-portugues-redacao-institucional.xlsx`
- `avaliacao-retencao-na-fonte.xlsx`
- `avaliacao-jl-contabilidade.xlsx`
- `avaliacao-geral-curso.xlsx`

## Leitura rápida dos dados

- O arquivo mais rico é `avaliacao-base-curso.xlsx`, com 23 respostas e boa cobertura de perguntas fechadas.
- `avaliacao-geral-curso.xlsx` tem 22 respostas e é o segundo bloco mais útil para métricas consolidadas.
- Os demais arquivos funcionam melhor como amostras temáticas por curso.

## Insights principais

- A satisfação geral é alta.
- O atendimento na inscrição foi avaliado majoritariamente como excelente ou bom.
- Quase não houve relato de problema de acesso à plataforma ou material antes do curso.
- O conteúdo atendeu bem às necessidades profissionais na maior parte das respostas.
- O material didático foi visto como útil em quase todas as avaliações.
- O instrutor recebeu avaliação muito forte em domínio, clareza e interação.
- Há preferência relevante por cursos presenciais, mas o online ao vivo também aparece com força.
- O interesse em novos cursos é alto, o que indica boa base para follow-up comercial.

## Temas recorrentes por curso

- Administração pública e área contábil aparecem com frequência.
- Em temas abertos, surgem repetidamente:
  - eSocial
  - folha de pagamento
  - retenção tributária
  - reforma tributária
  - português e redação institucional

## Comentários acionáveis

- Ajustar duração quando o tema for muito denso para a carga horária disponível.
- Reforçar materiais práticos, exemplos e checklists.
- Manter o padrão de clareza do instrutor, que é um ponto forte repetido.
- Usar os temas pedidos para montar trilhas futuras e campanhas de retenção.

## Uso futuro na aplicação

Para transformar isso em feature:

- upload bruto no Storage privado;
- tabela de metadados por arquivo, curso, turma, data e origem;
- tabela de respostas normalizadas;
- views de agregação por curso, turma, período, modalidade e instrutor;
- extração de tópicos recorrentes nos comentários livres.

## Próximo passo recomendado (nota de pesquisa não vinculante)

Criar o pipeline de ingestão para converter estes XLSX em dados consultáveis sem depender do arquivo bruto na UI,
somente após um artefato aprovado de produto/arquitetura definir o modelo e o escopo. As propostas de Storage,
normalização, agregação e ingestão acima são notas de pesquisa; não autorizam migration ou feature por si só.
