# components/ui — Atomic Design (átomos e moléculas)

Componentes base reutilizáveis do design system RHub. Esta pasta convive com as
pastas de **feature** existentes (`despesas/`, `vendas/`, `painel/`, `entrega/`,
`oferta/`, `cronograma/`), que continuam organizadas por domínio.

## Convenção

| Camada Atomic | Onde vive | Exemplos |
|---------------|-----------|----------|
| **Átomos** | `components/ui/` | `button`, `input`, `badge`, `label`, `card` |
| **Moléculas** | `components/ui/` | `action-group` (Button + layout + acessibilidade), `form-field` (label + input + erro) |
| **Organismos / feature** | `components/{feature}/` | `lista-vendas`, `formulario-oferta` |

## Regras

1. **Sem hex hardcoded.** Use as classes semânticas do Tailwind ligadas aos
   tokens: `bg-primary`, `text-danger`, `border-border`, `ring-ring`,
   `bg-muted`, `text-muted-foreground`. Ver `src/tokens/tokens.yaml`.
2. **Variantes com `cva`** (`class-variance-authority`) — nada de `if/else` de
   className espalhado. Combine classes com `cn()` de `@/lib/utils`.
3. **`@radix-ui/react-slot`** para o padrão `asChild` (composição polimórfica).
4. **Acessibilidade WCAG AA** por padrão: `focus-visible:ring-2 ring-ring`,
   `aria-*` correto, contraste ≥ 4.5:1.
5. Um componente por arquivo, `kebab-case.tsx`. Export nomeado.

## Paleta (fonte da verdade = código real)

- **Neutral:** slate · **Primary/foco:** blue · **Success:** emerald ·
  **Danger:** rose · **Warning:** amber

> ⚠️ **Débito conhecido:** o app tem uso residual de `gray-*` misturado com
> `slate-*` (dominante). Novos componentes devem usar **apenas** slate (ou o
> token `muted`/`foreground`). Consolidação `gray → slate` é candidata a `*consolidate`.

## Próximos passos

- `*build button` — primeiro átomo (referência de padrão cva + cn).
- `ActionGroup` — molécula de ações rápidas composta pelo `Button`.
- `*build input` / `*compose form-field`.
- `*document` — gerar o pattern library quando houver átomos suficientes.

## Helper `cn`

```ts
import { cn } from '@/lib/utils';
cn('px-4 py-2 rounded-md', isActive && 'bg-primary text-primary-foreground');
```
