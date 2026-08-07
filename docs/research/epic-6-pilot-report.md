# Epic 6 — Relatório do piloto

Este arquivo é o runbook/evidência do piloto; o relatório sanitizado é gerado sem texto documental por:

O dry-run real das duas raízes foi concluído e está registrado em [`epic-6-dry-run-2026-08-07.json`](epic-6-dry-run-2026-08-07.json). Ele confirmou 14.194 arquivos e 34,95 GB; isso é inventário, não autorização para carga integral.

O relatório sanitizado do piloto controlado está em [`epic-6-pilot-report-local-2026-08-07.json`](epic-6-pilot-report-local-2026-08-07.json): 14 arquivos elegíveis, 7 extrações bem-sucedidas, 7 falhas explícitas, 8 fatos e 20 chunks. O estado `completed_with_errors` impede que falhas de extração sejam confundidas com sucesso operacional; embeddings permanecem zerados até o provisionamento local do modelo E5.

O piloto E5 local, após provisionar o artefato quantizado, está em [`epic-6-pilot-report-e5-2026-08-07.json`](epic-6-pilot-report-e5-2026-08-07.json): 15 arquivos elegíveis, 8 extrações, 1 necessidade de OCR, 14 fatos, 8 chunks e 8 embeddings 384d. O manifesto e os checksums do modelo estão em [`epic-6-e5-model-manifest-2026-08-07.json`](epic-6-e5-model-manifest-2026-08-07.json). Os 6 PDFs restantes foram mantidos como falha explícita por serem inválidos ou dependerem de OCR; nenhum texto foi enviado a serviço externo.

O smoke test autenticado de busca está em [`epic-6-search-smoke-e5-2026-08-07.json`](epic-6-search-smoke-e5-2026-08-07.json): busca semântica e híbrida retornaram 5 resultados cada, com `nfe_xml` no topo, sem persistir texto da consulta ou dos documentos.

O extrator PDF local exige `pdftotext` (Poppler); no macOS, instalar com `brew install poppler`. O pipeline continua falhando fechado quando a ferramenta não existe e não transforma PDF escaneado em texto sem uma decisão explícita de OCR.

Antes de uma publicação, a CLI agora executa uma pré-validação sem escrever no banco: as duas raízes precisam estar montadas, as cinco medições de quota precisam ser finitas e a URL do Supabase precisa responder. Em caso de falha, nenhum arquivo é processado e a mensagem contém apenas o código e o host, nunca a chave ou o conteúdo documental.

```bash
EPIC6_DB_BYTES_USED=<medido> \
EPIC6_STORAGE_BYTES_USED=<medido> \
EPIC6_DB_LIMIT_BYTES=<limite> \
EPIC6_STORAGE_LIMIT_BYTES=<limite> \
EPIC6_GUARD_RATIO=0.8 \
SUPABASE_URL=<url-local-ou-supabase> \
SUPABASE_SERVICE_ROLE_KEY=<secret> \
npm run epic6:ingest -- --publish
```

Se a URL remota não resolver DNS, corrija a conectividade do ambiente ou use o Supabase local (`http://127.0.0.1:55321`) antes de repetir; não há fallback para API externa nem publicação parcial.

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
