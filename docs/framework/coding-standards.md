# Padrões de Código do RHub

> **Status:** Vigente — síntese operacional da Constituição AIOX e de `docs/architecture/architecture.md`.
> **Fonte canônica:** `.aiox-core/constitution.md` e `docs/architecture/architecture.md` §§ 5, 8, 9 e 16.

## Prioridade de implementação

Toda funcionalidade de domínio deve ser operável por CLI antes de depender da observabilidade ou da interface: `CLI First → Observability Second → UI Third`.

O desenvolvimento é orientado por stories. Código, testes, checklist, Change Log e File List devem permanecer rastreáveis à story correspondente.

## TypeScript e módulos

- Usar TypeScript estrito e validar entradas externas com Zod.
- Preferir imports absolutos `@/...` no aplicativo e pacotes `@rhub/*` entre domínios.
- Imports relativos são aceitáveis dentro do mesmo módulo quando não atravessam camadas.
- Manter regras de negócio nos pacotes de domínio; páginas, Route Handlers e Server Actions apenas adaptam transporte e apresentação.
- Não expor `SUPABASE_SERVICE_ROLE_KEY`, credenciais do SES ou outros segredos ao cliente.

## API e erros

- Falhas de APIs e Server Actions usam o envelope de `packages/shared/src/api-error.ts`.
- Mensagens retornadas ao usuário devem ser seguras e em pt-BR; detalhes internos ficam nos logs server-side.
- Respostas de validação usam `validation_error` e `fieldErrors` derivados do Zod.
- Operações repetíveis, filas e webhooks devem aplicar idempotência no domínio e no banco quando a story exigir.

## Dados e segurança

- RLS é a última barreira de autorização para dados persistidos no Supabase.
- Operações privilegiadas devem permanecer server-side e ter autorização explícita.
- Migrations são incrementais; migrations já aplicadas não devem ser reescritas para alterar produção.
- Dados pessoais seguem minimização, consentimento, proveniência, retenção e trilha de auditoria definidos nos PRDs e stories.

## Qualidade

Antes de concluir uma story, executar:

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

Testes de integração que dependem de Supabase/Postgres local usam os runners `test:integration:*` documentados no README. Um teste ignorado ou condicionado não comprova o respectivo critério de aceite até ser executado no ambiente exigido.

## Documentação

- Atualizar a documentação no mesmo incremento que altera comportamento, contrato ou operação.
- Preservar documentos históricos importantes com banner explícito de obsolescência; não tratá-los como fonte vigente.
- Não duplicar requisitos: PRDs e stories são fontes de produto; arquitetura registra decisões; guias explicam operação.
