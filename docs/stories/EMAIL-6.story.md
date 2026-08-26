# Story EMAIL-6: Formulário próprio incorporável

## Frontmatter Metadata

```yaml
story_id: "EMAIL-6"
epic_id: "EMAIL"
epic_title: "Plataforma particular de e-mail marketing"
title: "Formulário próprio incorporável"
status: "Done"
story_type: "public-ingestion"
sizing: "M"
created_at: "2026-08-20"
created_by: "@sm (River)"
prd_reference: "docs/prd-email-marketing-particular.md#5-requisitos-funcionais"
architecture_reference: "docs/architecture/architecture.md#Autenticação e Sessão; #Estratégia de RLS por Papel e LGPD"
dependencies: ["EMAIL-2"]
executor: "@dev"
quality_gate: "@architect"
quality_gate_tools: ["embed-contract", "input-validation", "provenance-review"]
```

## Story

**As a** operador,
**I want** gerar um formulário próprio incorporável,
**so that** novos contatos entrem na audiência com origem e consentimento
registrados.

## Scope Boundary

### IN

- Criação/configuração de formulário próprio.
- Código/snippet incorporável e endpoint de submissão.
- Campos de contato necessários, origem, consentimento e validação.
- Integração com EMAIL-2 respeitando deduplicação e atualização explícita.

### OUT

- Integrações com ferramentas externas, automações (EMAIL-7) e campanhas
  (EMAIL-5).

## Acceptance Criteria

### AC1 — Geração do embed

- **Given** um operador autenticado e um formulário configurado,
- **When** ele solicita o código de incorporação,
- **Then** recebe um snippet funcional que não contém segredos e identifica a
  origem do formulário.

### AC2 — Entrada válida

- **Given** uma submissão válida com consentimento quando exigido,
- **When** o endpoint recebe a submissão,
- **Then** cria ou encontra o contato por e-mail normalizado, registra origem e
  proveniência e retorna resposta sem expor dados internos.

### AC3 — Entrada inválida/duplicada

- **Given** e-mail inválido ou contato existente,
- **When** o formulário é submetido,
- **Then** rejeita o inválido com mensagem segura e não atualiza o existente
  sem configuração explícita de atualização.

### AC4 — Limites de acesso

- **Given** requisição sem campos obrigatórios ou fora do contrato,
- **When** o endpoint é chamado,
- **Then** a entrada é rejeitada, nenhum segredo é revelado e a tentativa fica
  observável sem registrar PII bruta.

## Tasks / Subtasks

- [x] Task 1 (AC1): definir schema do formulário, origem e snippet incorporável.
- [x] Task 2 (AC2, AC3): implementar endpoint server-side integrado ao serviço
      de contatos e às regras de deduplicação.
- [x] Task 3 (AC4): implementar validação de payload, respostas seguras e
      observabilidade sanitizada.
- [x] Task 4 (AC1–AC4): fechar a validação do embed, submissões e RLS/limites.
  - [x] Unitários de contrato, consentimento, snippet e respostas seguras.
  - [x] Integração Supabase/RLS/limites no ambiente local.
  - [x] Smoke manual do embed em navegador.

## Dev Notes

- O endpoint público recebe somente a capacidade confirmada; não conceder
  acesso direto ao banco nem incluir `service_role` no embed.
- A origem do formulário deve ser persistida para segmentação posterior.
- Regras de consentimento e retenção usam o contrato de EMAIL-2/EMAIL-9.

## Testing

- Unit: schema, normalização, mensagens seguras e atribuição de origem.
- Integration: endpoint com contato novo, duplicado, inválido e consentimento;
  nenhum segredo/PII bruta em logs.
- Manual: inserir snippet em página de teste e confirmar fluxo completo.

## 🤖 CodeRabbit Integration

> **CodeRabbit Integration**: Disabled
>
> Quality validation uses manual review and the configured quality gate.

## Change Log

| Date       | Version | Description                                                                                                                                    | Author            |
| ---------- | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- |
| 2026-08-20 | 0.1.0   | Child story criada para formulário próprio incorporável.                                                                                       | @sm (River)       |
| 2026-08-20 | 0.2.0   | Validada documentalmente; status Draft → Ready.                                                                                                | @po (Pax)         |
| 2026-08-21 | 0.4.0   | CORS passou a usar allowlist e foi adicionado rate limit durável por fingerprint sem PII; integração da migration 0031 aguarda Supabase local. | @dev (Dex)        |
| 2026-08-24 | 0.7.0   | Middleware passou a permitir estritamente o endpoint público do formulário sem liberar APIs vizinhas.                                          | @dev (Dex)        |
| 2026-08-24 | 0.8.0   | Smoke do embed aprovado em página hospedeira real; status avançado de InProgress para InReview.                                                | @dev (Dex)        |
| 2026-08-24 | 0.9.0   | Gate arquitetural PASS para AC1–AC4/NFRs; status InReview → Done.                                                                              | @architect (Aria) |

## File List

- `packages/email/src/forms.ts`
- `packages/email/src/index.ts`
- `packages/email/tests/forms.test.ts`
- `supabase/migrations/0025_email_forms.sql`
- `apps/web/src/app/api/email/forms/route.ts`
- `apps/web/src/app/api/public/email/forms/[formKey]/route.ts`
- `apps/web/src/lib/email-public-request.ts`
- `apps/web/src/lib/email-public-request.test.ts`
- `apps/web/src/middleware.ts`
- `apps/web/src/middleware.test.ts`
- `supabase/migrations/0031_email_public_form_protection.sql`
- `supabase/migrations/0038_email_atomic_operations.sql`
- `tests/integration/email-forms.test.ts`
- `package.json`

## Dev Agent Record

### Agent Model Used

Dex (AIOX dev), reutilizando a normalização, deduplicação e consentimento da EMAIL-2.

### Completion Notes List

- Criado schema persistido de formulário com campos, origem, consentimento,
  atualização opcional e chave pública aleatória.
- Gerado snippet sem segredo e endpoint público com CORS controlado, cliente
  service-role somente server-side e respostas sem dados internos/PII.
- Submissões aplicam validação, e-mail normalizado, proveniência e a política
  de atualização explícita da audiência.
- CORS não usa mais wildcard: somente a própria origem e a allowlist
  `EMAIL_FORM_ALLOWED_ORIGINS` são aceitas. Um RPC atômico limita tentativas por
  janela usando fingerprint SHA-256; somente contagem/rejeição sanitizada fica
  observável, sem IP ou payload bruto.
- O middleware reconhece somente o prefixo
  `/api/public/email/forms/` como público; APIs vizinhas e prefixos semelhantes
  continuam exigindo identidade autenticada.
- O primeiro smoke revelou que o middleware convertia a submissão pública em
  `POST /login 200`. Após a allowlist estrita, a repetição em página hospedeira
  real concluiu o POST no endpoint do formulário com HTTP 200, sem redirect e
  sem erro no console do navegador.

### Validation Evidence

- Auditoria vigente de 2026-08-24: `npm run lint`, `npm run typecheck` e
  `npm run build` passaram.
- `npm test` passou com 303 testes executados (web 227, knowledge 12,
  documents 6, email 58) e 45 testes condicionais ignorados.
- A migration de rate limit/RLS passou na integração Supabase local.
- A regressão focada de 2026-08-24 passou com 6/6 testes do middleware; o
  cenário confirma POST anônimo no formulário sem redirect e mantém bloqueadas
  duas rotas vizinhas. `npm run lint` e `npm run typecheck` passaram.
- Smoke aprovado em `http://localhost:3100`: snippet sem segredo, POST originado
  pelo navegador em `/api/public/email/forms/{formKey}` com HTTP 200 e contato
  persistido no owner correto com `origin=browser-embed-smoke`,
  `consent.granted=true` e `consent.method=embed`; console sem erros.
- Revalidação final focada passou com 3 arquivos/13 testes: contrato do
  formulário, requisição pública e allowlist do middleware.

### Change Log

| Date       | Version | Description                                                                                                                        | Author     |
| ---------- | ------- | ---------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| 2026-08-21 | 0.3.0   | EMAIL-6 implementada; formulário incorporável e endpoint público prontos para revisão.                                             | @dev (Dex) |
| 2026-08-21 | 0.4.0   | Hardening de origem e abuso implementado; status retorna a InProgress até a migration 0031 ser validada em Supabase local.         | @dev (Dex) |
| 2026-08-21 | 0.5.0   | Campo e valor de e-mail tornaram-se obrigatórios; formulário opcional não inventa consentimento e updates são sempre owner-scoped. | @dev (Dex) |
| 2026-08-21 | 0.6.0   | Snippet passou a respeitar `consent_required`; o servidor continua validando consentimento independentemente da validação HTML.    | @dev (Dex) |
| 2026-08-24 | 0.7.0   | Bloqueio do smoke corrigido na allowlist do middleware, com regressões positiva e negativas sem ampliar outras APIs públicas.      | @dev (Dex) |
| 2026-08-24 | 0.8.0   | Smoke real do snippet aprovado com HTTP 200, proveniência/consentimento owner-scoped e ausência de erros; story enviada à revisão. | @dev (Dex) |

### Smoke Remediation Checklist — 2026-08-24

- [x] Permitir submissão anônima em `/api/public/email/forms/{formKey}`.
- [x] Manter `/api/public/email/other` e prefixos semelhantes protegidos.
- [x] Reexecutar testes focados, lint e typecheck.
- [x] Repetir o smoke manual do snippet no navegador após esta correção.
- [x] Gate `PASS` do `@architect` obtido; story autorizada e movida para Done.

## QA Results — leitura vigente (2026-08-24)

> **Nota de supersessão arquitetural:** esta leitura antecede a correção do
> middleware e o smoke final. O conteúdo é preservado como histórico; o gate
> configurado da story é `@architect` e o parecer vigente está no bloco abaixo.

- **CONCERNS:** CORS allowlist, rate limit durável, consentimento explícito e
  owner scope passam localmente.
- RLS/migration 0031 passaram localmente; o smoke do embed em navegador
  continua pendente.
- A revalidação local de 2026-08-24 manteve db lint, lint, typecheck, testes,
  integração e build verdes.

## Architecture Gate — leitura vigente (2026-08-24)

**Veredito:** **PASS**

**Decisão de lifecycle:** `InReview` → `Done` autorizado por `@architect`

**Escopo:** AC1–AC4, segurança, privacidade, isolamento, confiabilidade e
compatibilidade arquitetural.

### Matriz de aceite

| Critério                 | Resultado | Evidência arquitetural                                                                                                                                                                                                            |
| ------------------------ | --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC1 — geração do embed   | PASS      | Snippet funcional aponta somente para `/api/public/email/forms/{formKey}`, identifica a origem pelo formulário persistido e não contém service role, credencial ou segredo.                                                       |
| AC2 — entrada válida     | PASS      | POST anônimo chegou ao endpoint com HTTP 200, sem redirect; contato normalizado foi persistido no owner do formulário com `origin=browser-embed-smoke`, consentimento concedido e `method=embed`, sem dados internos na resposta. |
| AC3 — inválido/duplicado | PASS      | Contrato rejeita e-mail/campo/consentimento inválido; contato existente só é atualizado quando `allow_update` está explícito, mantendo deduplicação owner-scoped.                                                                 |
| AC4 — limites de acesso  | PASS      | Middleware libera estritamente `/api/public/email/forms/`; rotas vizinhas permanecem protegidas. CORS allowlist, limite de payload, rate limit durável por fingerprint e respostas sanitizadas permanecem server-side.            |

### NFR e fronteiras

- **Segurança/privacidade — PASS:** service role não chega ao snippet/browser;
  RLS/owner scope e proveniência são preservados; fingerprint e logs não
  armazenam payload ou PII bruta.
- **Confiabilidade — PASS:** migration `0031`, integração de formulário e
  regressões de middleware cobrem o caminho positivo e negativas sem ampliar a
  superfície pública.
- **CLI First/arquitetura — PASS:** a UI incorporável consome o contrato
  server-side; criação, persistência e regras do domínio continuam no pacote
  EMAIL/service layer.
- **Escopo — PASS:** não foram adicionadas integrações externas, automações ou
  capacidades fora da EMAIL-6.

### Evidência do gate

- Reexecução do `@architect`: 3 arquivos/13 testes focados, lint e typecheck
  passaram sem warnings/erros.
- Evidência de integração vigente: Supabase reconstruído até migration `0041`,
  8 arquivos/13 testes, incluindo formulário e cobertura integral da EMAIL-7.
- Smoke registrado: host `http://localhost:3100`, snippet sem segredo, POST
  anônimo HTTP 200 sem redirect, persistência owner-scoped e console limpo.
- O browser integrado não estava disponível durante esta sessão arquitetural;
  o smoke registrado foi revisado contra código, testes e evidência persistida.
  Uma tentativa de reset adicional não alcançou os testes porque o container
  local de Storage ficou `unhealthy`; isso não contradiz a execução de
  integração PASS já registrada nem os 13 testes focados reexecutados.

### Riscos residuais

Nenhum risco residual bloqueante permanece no escopo da EMAIL-6. Scheduler,
15.000 contatos/quota, p95 em aceite, AWS/SES/DNS e piloto pertencem a outros
gates do MVP e não reabrem esta story.

— Aria, arquitetando o futuro 🏗️
