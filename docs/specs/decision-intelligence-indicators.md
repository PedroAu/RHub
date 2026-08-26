# Catálogo inicial de indicadores de decisão

Este catálogo é a fonte do significado analítico da Story 6.5. Ele é separado dos indicadores oficiais do Painel Estratégico: os valores abaixo são históricos e dependem de fatos publicados e validados no Epic 6. Cada alteração deve criar uma nova versão; a versão usada por um `run_id` permanece imutável.

| Código (v1) | Pergunta | Fonte/fato | Fórmula | Unidade | Cobertura mínima | Confiança mínima | Limiar |
| --- | --- | --- | --- | --- | ---: | ---: | ---: |
| `historical_invoice_revenue` | Quanto foi faturado por mês? | `nfe_xml / net_amount` | soma | BRL | 75% | 75% | 20% |
| `historical_reported_revenue` | Qual receita foi reportada por mês? | `relatorios_financeiros / revenue` | soma | BRL | 75% | 75% | 20% |
| `historical_committed_amount` | Quanto foi empenhado por mês? | `nota_empenho / committed_amount` | soma | BRL | 75% | 75% | 20% |
| `historical_proposed_amount` | Qual valor foi proposto por mês? | `propostas_pdf / proposed_amount` | soma | BRL | 75% | 75% | 20% |
| `historical_attendance_rate` | Qual foi a presença média por mês? | `lista_presenca / attendance_rate` | média | percent | 75% | 75% | 20% |
| `historical_evaluation_score` | Qual foi a nota média por mês? | `avaliacoes / score` | média | score | 75% | 75% | 20% |

Premissas aprovadas: somente fatos `validated`, não quarentenados, numéricos, com confiança suficiente e período identificável entram no valor; itens inelegíveis permanecem contabilizados na cobertura e nas lacunas. A tendência compara os dois últimos snapshots prontos e só gera insight quando a variação absoluta alcança o limiar. Uma série insuficiente é explicitamente `insufficient_data`.

O catálogo físico está em `analytics.indicator_definition`, com fórmula, dimensões, versão, estado, autor e motivo de mudança. A implementação atual usa as fórmulas determinísticas `sum_numeric_fact` e `average_numeric_fact`; previsões estatísticas, causalidade e recomendações prescritivas não fazem parte desta versão.
