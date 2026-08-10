# CLI de capacidade — Story 5.2

A CLI é a interface operacional primária da análise de capacidade. A página
`/capacidade` apenas observa os dados e os indicadores derivados.

## Configuração

Use um usuário interno já criado no Supabase. Não grave credenciais no repositório.

```bash
export SUPABASE_URL="http://127.0.0.1:55321"
export SUPABASE_ANON_KEY="<anon-key>"
export RHUB_CAPACITY_EMAIL="<email-interno>"
export RHUB_CAPACITY_PASSWORD="<senha>"
```

Consulte a ajuda sem autenticação:

```bash
npm run epic5:capacidade -- --help
```

## Fluxo mínimo

Cadastre um colaborador:

```bash
npm run epic5:capacidade -- colaborador-criar \
  --nome "Pessoa Operacional" \
  --area operacional \
  --jornada-semanal 40 \
  --inicio-vigencia 2026-08-01
```

Cadastre um tipo de atividade com esforço definido pela organização:

```bash
npm run epic5:capacidade -- tipo-criar \
  --area operacional \
  --nome "Planejamento de turma" \
  --esforco 8
```

Use os UUIDs retornados para registrar indisponibilidade e carga:

```bash
npm run epic5:capacidade -- indisponibilidade-criar \
  --colaborador-id "<uuid>" \
  --data 2026-08-14 \
  --motivo ausencia \
  --horas 8

npm run epic5:capacidade -- carga-criar \
  --tipo-id "<uuid>" \
  --data 2026-08-20 \
  --quantidade 2 \
  --descricao "Turmas de agosto"
```

Gere o relatório mensal:

```bash
npm run epic5:capacidade -- relatorio \
  --inicio 2026-08-01 \
  --fim 2026-08-31
```

## Contratos

- Áreas: `comercial`, `marketing`, `operacional`, `financeira`.
- Motivos de indisponibilidade: `feriado`, `ferias`, `ausencia`, `bloqueio`.
- Período máximo por consulta: 366 dias.
- Esforços-padrão nunca são alterados automaticamente.
- Cada item preserva um snapshot do esforço-padrão, mantendo o histórico estável
  depois de uma revisão do tipo de atividade.
- `avaliar_contratacao` é um sinal gerencial e só fica verdadeiro após três
  meses consecutivos acima de 90% com lacuna positiva.
