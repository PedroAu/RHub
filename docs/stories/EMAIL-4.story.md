# Story EMAIL-4: Templates e editor visual de e-mail

## Frontmatter Metadata

```yaml
story_id: "EMAIL-4"
epic_id: "EMAIL"
epic_title: "Plataforma particular de e-mail marketing"
title: "Templates e editor visual de e-mail"
status: "Done"
story_type: "frontend-content-editor"
sizing: "L"
created_at: "2026-08-20"
created_by: "@sm (River)"
prd_reference: "docs/prd-email-marketing-particular.md#4-escopo"
architecture_reference: "docs/architecture/architecture.md#Repository / Service Layer por módulo; #Estratégia de Testes"
dependencies: ["EMAIL-2"]
executor: "@ux-design-expert"
quality_gate: "@dev"
quality_gate_tools:
  ["editor-spike", "responsive-preview", "accessibility-review"]
```

## Story

**As a** operador,
**I want** criar e reabrir e-mails em um editor visual,
**so that** eu produza mensagens responsivas sem editar HTML diretamente.

## Scope Boundary

### IN

- Rascunhos/templates com texto, imagem, botão, colunas, divisor,
  espaçamento e links sociais.
- Variáveis de contato e preview desktop/mobile.
- Persistência de representação autoritativa reabrível e HTML de envio
  renderizado server-side.
- Validação de links, imagens e variáveis antes de uso em campanha/automação.

### OUT

- Editor HTML livre, colaboração/equipe, A/B testing e biblioteca comercial.
- Campanhas e automações (EMAIL-5/EMAIL-7).

### P0 operacional — refinamento adicional, não bloqueia o editor mínimo

- Versionamento imutável de templates e histórico de versões publicadas.
- Duplicação de template/versão para criar um novo rascunho sem modificar a
  origem.

#### Critérios P0 operacional

- **Given** um template salvo várias vezes,
  **when** uma versão é publicada ou duplicada,
  **then** cada versão permanece identificável e uma duplicação cria novo
  rascunho sem alterar a versão de origem.

## Acceptance Criteria

### AC1 — Blocos mínimos

- **Given** um rascunho novo,
- **When** o operador usa o editor visual,
- **Then** consegue inserir e configurar texto, imagem, botão, colunas,
  divisor, espaçamento e links sociais sem editar HTML.

### AC2 — Variáveis e preview

- **Given** um template com variáveis de contato,
- **When** o operador solicita preview desktop e mobile,
- **Then** os valores de exemplo são resolvidos e o layout é renderizado nos
  dois modos sem quebrar o conteúdo.

### AC3 — Persistência e reabertura

- **Given** um rascunho salvo,
- **When** o operador fecha e reabre o template,
- **Then** blocos, configurações, conteúdo e variáveis permanecem preservados.

### AC4 — Renderização segura

- **Given** conteúdo preparado para envio,
- **When** o service layer renderiza a mensagem,
- **Then** produz HTML compatível com o transporte, rejeita variáveis inválidas
  e não permite conteúdo ativo não autorizado.

## Tasks / Subtasks

- [x] Task 1 (AC1): executar spike do editor compatível com o stack atual e
      congelar o formato autoritativo de persistência/renderização.
- [x] Task 2 (AC1–AC3): criar editor, blocos mínimos, configuração de devices,
      preview e armazenamento de rascunhos.
- [x] Task 3 (AC2, AC4): implementar resolução/validação de variáveis e
      sanitização/renderização server-side.
- [x] Task 4 (AC3): expor operações de template pela service layer/CLI antes da
      tela, incluindo criar, listar, duplicar, salvar e reabrir.
- [x] Task 5 (AC1–AC4): testes unitários, integração de persistência e smoke
      visual desktop/mobile.
- [x] Task 6 (P0 adicional): adicionar versionamento imutável, histórico e comando de
      duplicação, preservando a representação autoritativa do MVP.
- [x] Task 7 (P0 adicional): cobrir versionamento/duplicação com unitários e integração.
- [x] Task 8 (AC1–AC3): remediar lacunas do editor persistido.
  - [x] Reabrir um template salvo, editar o documento autoritativo e salvar nova versão atual.
  - [x] Disponibilizar previews desktop/mobile com viewports distintos.
  - [x] Permitir configurar quantidade/conteúdo de colunas e links sociais.

## Dev Notes

- A UI vem depois dos contratos do domínio/CLI, conforme Constitution.
- O editor candidato e o formato final devem ser escolhidos pelo spike; não
  assumir automaticamente GrapesJS→MJML sem demonstrar compatibilidade.
- Imagens/links não podem exigir conteúdo secreto no browser; persistência deve
  respeitar Auth/RLS existentes.
- Versionamento/duplicação são refinamentos P0 operacionais; o MVP pode operar com rascunho/template
  persistido, mas não deve perder a versão usada por uma campanha.

## Testing

- Unit: schema de blocos, variáveis, sanitização e renderização.
- Integration: salvar/reabrir, RLS e geração de HTML.
- Visual/manual: desktop/mobile, links, imagem, botão e colunas.
- Accessibility: teclado, labels e contraste nos controles do editor.
- P0 adicional: reabrir versões antigas, duplicar e confirmar imutabilidade da origem.

## 🤖 CodeRabbit Integration

> **CodeRabbit Integration**: Disabled
>
> Quality validation uses manual review and the configured quality gate.

## Change Log

| Date       | Version | Description                                                                                                                   | Author      |
| ---------- | ------- | ----------------------------------------------------------------------------------------------------------------------------- | ----------- |
| 2026-08-20 | 0.1.0   | Child story criada com escopo visual mínimo ratificado.                                                                       | @sm (River) |
| 2026-08-20 | 0.2.0   | Validada documentalmente; status Draft → Ready.                                                                               | @po (Pax)   |
| 2026-08-21 | 0.4.0   | Editor remediado com reabertura/edição persistida, previews responsivos distintos e configuração funcional de colunas/social. | @dev (Dex)  |
| 2026-08-24 | 0.6.0   | Achados QA corrigidos com histórico publicado imutável por migration incremental e envelopes HTTP seguros.                    | @dev (Dex)  |
| 2026-08-24 | 0.7.0   | Cleanup por cascade restaurado sem liberar exclusão direta de snapshots de versão.                                            | @dev (Dex)  |
| 2026-08-24 | 0.7.1   | QA Gate PASS — Status: Ready for Review → Done; REL-001, SEC-001 e REL-002 encerrados com regressões em Supabase limpo.       | @qa (Quinn) |
| 2026-08-24 | 0.8.0   | Logs dos Route Handlers de templates passaram a emitir somente códigos operacionais tipados, sem exceções, PII ou segredos.   | @dev (Dex)  |

## File List

- `packages/email/src/templates.ts`
- `packages/email/src/cli.ts`
- `packages/email/src/index.ts`
- `packages/email/tests/cli.test.ts`
- `packages/email/tests/templates.test.ts`
- `supabase/migrations/0023_email_templates.sql`
- `supabase/migrations/0038_email_atomic_operations.sql`
- `supabase/migrations/0040_email_template_published_history.sql`
- `supabase/migrations/0041_email_template_version_cascade_cleanup.sql`
- `apps/web/src/app/email/page.tsx`
- `apps/web/src/app/api/email/templates/route.ts`
- `apps/web/src/app/api/email/templates/route.test.ts`
- `apps/web/src/app/api/email/templates/api-error.ts`
- `apps/web/src/app/api/email/templates/[templateId]/route.ts`
- `apps/web/src/app/api/email/templates/[templateId]/route.test.ts`
- `apps/web/src/lib/email-operational-log.ts`
- `apps/web/src/components/email/email-editor.tsx`
- `apps/web/src/components/email/email-editor-utils.ts`
- `apps/web/src/components/email/email-editor.test.ts`
- `apps/web/tsconfig.json`
- `apps/web/vitest.config.ts`
- `apps/web/package.json`
- `tests/integration/email-templates.test.ts`
- `package.json`

## Dev Agent Record

### Agent Model Used

Dex (AIOX dev), com os contratos server-side mantidos como fonte de verdade.

### Completion Notes List

- Congelado documento autoritativo de blocos (texto, imagem, botão, colunas,
  divisor, espaçamento e links sociais) com variáveis de contato.
- Implementada renderização HTML server-side com escape de texto, protocolos
  seguros, validação de links e rejeição de variável ausente.
- Criadas versões imutáveis, publicação e duplicação sem mutar a origem; a
  migration adiciona trigger de proteção para versões publicadas.
- A duplicação parte do nome e da versão editáveis mais recentes, criando um
  novo rascunho com identificador próprio; a origem publicada permanece
  inalterada.
- Adicionada operação CLI/service layer e tela `/email` com editor visual,
  preview e salvamento de rascunho via API autenticada.
- Adicionada reabertura por service/API/CLI (`templates get`); o editor carrega nome,
  blocos, configurações e variáveis da última versão e salva uma nova versão como atual.
- Os modos Desktop e Mobile agora usam viewports explícitos de 720px e 375px,
  mantendo o mesmo HTML server-side como fonte do preview.
- Blocos de colunas permitem 1–4 colunas com conteúdo editável; blocos sociais
  permitem adicionar, editar e remover até 10 links conforme o schema vigente.
- A migration incremental `0040` separa a versão atual do histórico publicado:
  `current_version_id` mantém a versão vigente, `has_been_published` registra de
  modo irreversível a primeira publicação e o trigger impede qualquer
  `UPDATE`/`DELETE` posterior.
- A migration incremental `0041` mantém `DELETE` direto bloqueado com `55000`,
  mas permite que versões sejam removidas quando o template agregado ou o owner
  já foi excluído pela mesma transação de cascade, evitando resíduos no cleanup.
- As rotas de templates usam o envelope de `@rhub/shared`, mensagens seguras em
  pt-BR e logs server-side; mensagens internas do domínio, Postgres e Supabase
  não são devolvidas ao cliente.

### Validation Evidence

- Auditoria pós-correção de 2026-08-24: `npm run lint`, `npm run typecheck`,
  `npm test` e `npm run build` passaram; foram executados 264 testes (web 201,
  knowledge 12, documents 6, email 45), com 40 condicionais ignorados.
- `npm run test:integration:email` resetou o Supabase local sem seed, aplicou as
  migrations `0000`–`0041` e passou 7 arquivos/9 testes, incluindo publicar v1,
  publicar v2, bloquear `UPDATE`/`DELETE` direto com `55000` e concluir cascades
  de template/owner sem resíduos.
- `supabase db lint --local` passou sem findings e os 12 testes focados de
  templates/Route Handlers passaram.
- O smoke visual/manual autenticado permanece comprovado pela revisão QA de
  2026-08-24; a nova correção não altera o editor nem o HTML renderizado.

### Change Log

| Date       | Version | Description                                                                                                                                                            | Author     |
| ---------- | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| 2026-08-21 | 0.3.0   | EMAIL-4 implementada; templates, renderização, versionamento e editor visual prontos para revisão.                                                                     | @dev (Dex) |
| 2026-08-21 | 0.4.0   | Lacunas elegíveis de reabertura, previews por device e configuração columns/social concluídas; status mantido Ready for Review com limitação de integração registrada. | @dev (Dex) |
| 2026-08-21 | 0.5.0   | Criação, nova versão e publicação passaram a RPCs transacionais; somente uma versão permanece publicada e current_version_id é respeitado.                             | @dev (Dex) |
| 2026-08-24 | 0.6.0   | QA REL-001/SEC-001 corrigidos: versões já publicadas permanecem imutáveis após republicação e Route Handlers adotam envelope seguro com regressões automatizadas.      | @dev (Dex) |
| 2026-08-24 | 0.7.0   | Regressão do acceptance harness corrigida via migration 0041: proteção direta preservada e cascades legítimos de template/owner comprovados sem resíduos.              | @dev (Dex) |
| 2026-08-24 | 0.8.0   | Logs de falha dos handlers foram reduzidos a eventos operacionais tipados; regressões asseguram que mensagens internas não chegam ao console.                          | @dev (Dex) |

### DoD Checklist (2026-08-21)

- [x] Requisitos funcionais e AC1–AC4 cobertos pelo domínio, API e editor.
- [x] Estrutura, stack, contratos Zod, autenticação/RLS e tratamento de erro preservados; sem dependências novas.
- [x] Unitários focados e teste de integração salvar/reabrir implementados; regressões de e-mail/web, typecheck, lint e build passam.
- [x] Runner de integração Supabase reexecutado em banco local limpo (templates,
      versionamento, republicação, duplicação e imutabilidade de todo o histórico).
- [x] Smoke visual/manual autenticado comprovado pelo QA em 2026-08-24; esta
      correção não altera editor, viewports ou renderização.
- [x] Tasks, decisões, File List, Completion Notes, evidências e Change Log atualizados.
- [N/A] README/diagrama e configuração: não houve mudança arquitetural, dependência ou variável de ambiente.
- [x] REL-001 coberto por migration incremental e regressão em banco limpo.
- [x] Cleanup de template/owner coberto sem enfraquecer o bloqueio direto `55000`.
- [x] SEC-001 coberto por envelopes seguros e testes que rejeitam vazamento de mensagens internas.
- [x] Confirmação final de Done aprovada pelo @qa após gate PASS e reprodução
      dos cenários de imutabilidade, cascade e sanitização.

## QA Results — leitura vigente (2026-08-24)

- **CONCERNS:** editor, versionamento atômico e previews desktop/mobile passam
  nos gates locais.
- Integração Supabase passou em banco local limpo; smoke visual/manual em
  navegador continua pendente e o status `Ready for Review` está correto.
- A revalidação local de 2026-08-24 manteve lint, typecheck, testes e build
  verdes; a confirmação final segue dependente desses dois gates externos.

### Review Date: 2026-08-24

### Reviewed By: Quinn (Test Architect)

### Code Quality Assessment

A implementação cobre o editor mínimo, preview responsivo, reabertura,
renderização server-side e operações CLI/service. O smoke autenticado desta
sessão comprovou os viewports de 720 px e 375 px, alternância Desktop/Mobile,
adição/configuração de colunas e links sociais, conteúdo renderizado e ausência
de overflow horizontal nos dois modos. Entretanto, a garantia P0 de histórico
imutável não se mantém depois que uma segunda versão é publicada.

### Requirements Traceability

- **AC1:** controles e schema cobrem os sete blocos; colunas e social possuem
  teste automatizado e smoke visual autenticado.
- **AC2:** variáveis de exemplo e larguras distintas têm testes unitários; o
  smoke confirmou ambos os previews sem quebra/overflow.
- **AC3:** service/API/CLI reabrem `current_version_id`; teste de integração
  confirma salvar, reabrir e preservar o documento autoritativo.
- **AC4:** Zod, escape de HTML e protocolos permitidos têm testes unitários;
  autenticação/RLS e RPCs foram exercitadas na integração local.
- **P0 operacional:** publicação, duplicação e imutabilidade imediata têm
  cobertura, mas falta proteção da versão publicada anterior após uma nova
  publicação. O cenário adicional desta revisão reproduziu a mutação com
  `reproduced: true` e status anterior rebaixado para `draft`.

### Compliance Check

- Coding Standards: ✗ os Route Handlers devolvem `error.message` diretamente,
  sem o envelope compartilhado nem mensagem segura em pt-BR.
- Project Structure: ✓ domínio em `packages/email`, adaptadores HTTP/UI em
  `apps/web` e integração real em `tests/integration`.
- Testing Strategy: ✗ o cenário de republicação e imutabilidade histórica não
  está coberto; os gates informados e 18 testes focados reexecutados passaram.
- All ACs Met: ✗ AC1–AC4 estão cobertos, mas o critério P0 operacional de
  versões publicadas imutáveis é violado.

### Improvements Checklist

- [ ] Preservar a imutabilidade de toda versão que já foi publicada, mesmo
      depois da publicação de uma versão mais nova, com migration incremental e
      teste de integração de regressão.
- [ ] Padronizar erros das rotas de template pelo envelope compartilhado e não
      expor mensagens internas do banco/domínio ao cliente.

### Security Review

Autenticação, ownership e RLS estão presentes. Há preocupação média de
divulgação de detalhes internos pelas respostas HTTP que reutilizam
`error.message` sem sanitização.

### Performance Considerations

Nenhum bloqueio de performance foi identificado no escopo e volume da story.

### Files Modified During Review

- `docs/stories/EMAIL-4.story.md` (somente QA Results)
- `docs/qa/gates/EMAIL-4-templates-e-editor-visual-de-e-mail.yml`

### Gate Status

Gate: FAIL → docs/qa/gates/EMAIL-4-templates-e-editor-visual-de-e-mail.yml

### Recommended Status

✗ Changes Required. O smoke manual está comprovado, mas a story não está pronta
para Done enquanto a imutabilidade histórica P0 permanecer violada. A transição
FAIL para `InProgress` também não foi aplicada porque o status atual é
`Ready for Review`, e o workflow exige `InReview` como origem.

### Re-review Date: 2026-08-24

### Reviewed By: Quinn (Test Architect)

### Re-review Outcome

- **REL-001 resolvido:** em Supabase reconstruído até a migration `0040`, o
  cenário publicar v1 → criar/publicar v2 manteve as duas versões publicadas e
  identificáveis, preservou `current_version_id = v2` e rejeitou `UPDATE` e
  `DELETE` diretos de v1 com SQLSTATE `55000`; o HTML de v1 permaneceu intacto.
- **SEC-001 resolvido:** os Route Handlers usam o envelope de `@rhub/shared`,
  mensagens seguras em pt-BR e field errors sanitizados. Os testes confirmam
  que mensagens internas do serviço/Postgres não chegam à resposta.
- **REL-002 novo, bloqueante:** o trigger da migration `0040` também rejeita o
  `DELETE` decorrente do `ON DELETE CASCADE` do owner. A reprodução isolada
  retornou falha em `auth.admin.deleteUser()`, preservou o owner e deixou um
  template residual. O `afterAll` da integração atual ignora esse retorno e,
  por isso, os 8 testes passam apesar do resíduo.

### Re-validation Evidence

- `npm run test:integration:email`: PASS — banco resetado, migrations
  `0000`–`0040`, 7 arquivos/8 testes.
- Testes focados de domínio/editor/Route Handlers: PASS — 4 arquivos/15 testes.
- Reprodução de imutabilidade histórica: PASS — UPDATE/DELETE direto `55000`,
  `current_version_id = v2`, duas versões `published`, markers verdadeiros e v1
  sem mutação.
- Reprodução de exclusão do agregado: FAIL — `deletionFailed: true`,
  `ownerResidue: true`, `templateResidue: 1`.
- `npx supabase db lint --local`: PASS — zero findings.
- Evidência do dev mantida: lint, typecheck, 264 testes/40 skipped e build
  passaram; a correção do REL-002 requer nova regressão completa.

### Improvements Checklist — Re-review

- [x] REL-001: preservar todas as versões já publicadas contra mutação direta.
- [x] SEC-001: sanitizar envelopes HTTP de templates.
- [ ] REL-002: permitir exclusão legítima e controlada do owner/agregado sem
      permitir UPDATE/DELETE direto de uma versão; testar retorno do cleanup e
      ausência de resíduos no banco.

### Gate Status — Re-review

Gate: FAIL → docs/qa/gates/EMAIL-4-templates-e-editor-visual-de-e-mail.yml

### Recommended Status — Re-review

✗ Changes Required. Não fechar o checkbox final nem mover para Done até que o
cleanup legítimo conclua sem resíduos, preservando simultaneamente o bloqueio
`55000` para mutações diretas. Status e checklist permaneceram inalterados.

### Final Re-review Date: 2026-08-24

### Reviewed By: Quinn (Test Architect)

### Final Outcome

- **REL-001 encerrado:** publicar v1 e depois v2 mantém ambas como
  `published`, com `has_been_published = true`; `current_version_id` aponta para
  v2 e UPDATE/DELETE direto de v1 retornam `55000` sem alterar o snapshot.
- **SEC-001 encerrado:** os Route Handlers retornam o envelope compartilhado,
  mensagens seguras em pt-BR e field errors sanitizados; mensagens internas não
  aparecem nas respostas exercitadas.
- **REL-002 encerrado:** DELETE do template agregado remove todas as versões;
  `auth.admin.deleteUser()` remove owner, templates e versões sem resíduos. A
  falha injetada no cleanup é propagada como
  `acceptance_cleanup_auth_delete_failed`, impedindo falso positivo no harness.
- **Smoke visual mantido:** a evidência autenticada desktop/mobile continua
  válida; migrations `0040`/`0041` não alteram editor, preview ou HTML.

### Final Compliance Check

- Coding Standards: ✓
- Project Structure: ✓
- Testing Strategy: ✓
- All ACs Met: ✓
- P0 operational criteria met: ✓

### Final Validation Evidence

- `npm run lint`: PASS — zero warnings/errors.
- `npm run typecheck`: PASS — web e email.
- `npm test`: PASS — 290 testes executados (web 214, knowledge 12, documents
  6, email 58) e 42 condicionais ignorados.
- `npm run build`: PASS — 27 páginas; rotas de templates presentes.
- `npm run test:integration:email`: PASS — Supabase resetado até migration
  `0041`, 8 arquivos/10 testes.
- Testes focados: PASS — 5 arquivos/28 testes.
- `npx supabase db lint --local`: PASS — zero findings.
- Reprodução QA obrigatória: PASS — histórico imutável, current v2, cascades
  de agregado/owner sem resíduos e teardown fail-closed.

### Gate Status — Final

Gate: PASS → docs/qa/gates/EMAIL-4-templates-e-editor-visual-de-e-mail.yml

### Recommended Status — Final

✓ Done. Não restam issues bloqueantes ou concerns no escopo da EMAIL-4.
