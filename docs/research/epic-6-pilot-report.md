# Epic 6 — Relatório do piloto

Este arquivo é o runbook/evidência do piloto; o relatório sanitizado é gerado sem texto documental por:

```bash
EPIC6_RUN_ID=<uuid> \
SUPABASE_URL=http://127.0.0.1:55321 \
SUPABASE_SERVICE_ROLE_KEY=<secret-local> \
EPIC6_VERIFICATION_QUESTIONS='valor total por boleto|empenhos por período|contratos vigentes' \
npm run epic6:pilot-report -- --out=docs/research/epic-6-pilot-report.json
```

O JSON contém cobertura por categoria, estados de extração, fatos por validação, documentos/chunks/embeddings, snapshots de quota, `parent_run_id` e decisão pendente do PO. Não contém texto, PII, `service_role`, binários ou caminho absoluto do HD.

## Gate de decisão

- `pending_po_review`: estado inicial seguro; revisar cobertura, qualidade das citações, perguntas reais, erros/quarentena e consumo antes de expandir.
- A carga integral do acervo e upload de originais permanecem fora do compromisso do plano Free.
