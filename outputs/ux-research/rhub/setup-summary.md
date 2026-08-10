# Design System Setup — Summary (RHub)

**Data:** 2026-07-07 · **Agente:** Uma (@ux-design-expert) · **Fase:** `setup_complete`
**Modo:** brownfield (projeto já com app Next.js + componentes por feature)

## Decisões (confirmadas pelo usuário)

| Decisão | Escolha |
|---------|---------|
| Local dos átomos | `apps/web/src/components/ui/` (ao lado das pastas de feature) |
| Tailwind | Mantido **v3.4** (config-based, sem upgrade p/ v4/@theme) |
| Origem dos tokens | Extraídos do **código real** (mini-audit) |
| Dependências | Só essenciais: `cva`, `tailwind-merge`, `clsx`, `@radix-ui/react-slot` |

## Arquivos criados / modificados

| Arquivo | Ação | Conteúdo |
|---------|------|----------|
| `apps/web/src/lib/utils.ts` | **novo** | helper `cn()` (clsx + tailwind-merge) |
| `apps/web/src/tokens/tokens.yaml` | **novo** | tokens (fonte da verdade) + reconciliação |
| `apps/web/src/tokens/index.ts` | **novo** | exports tipados (`cssVar`, `palette`, `radius`, `fontSize`) |
| `apps/web/src/components/ui/README.md` | **novo** | convenção Atomic Design + regras |
| `apps/web/tailwind.config.js` | **editado** | tokens semânticos (extend-only) + `darkMode` |
| `apps/web/src/app/globals.css` | **editado** | CSS vars (light + dark scaffold) |
| `apps/web/package.json` | **editado** | +4 deps essenciais |

## Tokens — paleta real (código = fonte da verdade)

Reconciliação com `design-tokens.yaml` (de wireframe). Onde divergiu, **o código venceu**:

| Papel | Wireframe dizia | **Real (adotado)** |
|-------|-----------------|--------------------|
| Neutral | gray | **slate** |
| Primary / foco | blue | **blue** (`ring-blue-500`) |
| Success | green | **emerald** |
| Danger | red | **rose** |
| Warning | amber | **amber** |

Tokens semânticos disponíveis como classes Tailwind:
`bg-primary` · `text-primary-foreground` · `bg-muted` · `text-muted-foreground`
· `border-border` · `bg-input` · `ring-ring` · `bg-success` · `bg-warning` · `bg-danger`
(+ `-foreground` de cada). Radius: `rounded-lg` (12px, dominante) / `md` / `sm`.

## Validação

- ✅ `tailwind.config.js` parseia
- ✅ `tsc --noEmit` (typecheck) passa
- ✅ Tailwind compila utilitários semânticos → resolvem para `hsl(var(--…))`

## Débito conhecido (não bloqueante)

- **`gray-*` residual** (~53 usos) misturado com `slate-*` (dominante, 300+ usos).
  Consolidação `gray → slate` é candidata a `*consolidate` / story de refactor.
- App atual usa classes de paleta cruas (slate/emerald/rose diretas); migração
  para tokens semânticos é **opt-in incremental** — nada foi reescrito.

## Próximos passos

1. `*build button` — primeiro átomo (referência padrão cva + cn + a11y).
2. `*build input` → `*compose form-field`.
3. `*audit apps/web/src` + `*consolidate` — se quiser atacar o débito gray→slate.
4. `*document` — pattern library quando houver átomos suficientes.
