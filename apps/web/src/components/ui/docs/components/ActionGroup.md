# ActionGroup (molécula)

`ActionGroup` combina o átomo `Button` em um grupo de ações rápidas para
dashboards e fluxos de trabalho.

## Uso

```tsx
import { ActionGroup } from '@/components/ui';

<ActionGroup
  actions={[
    { label: 'Novo cliente', href: '/vendas/clientes' },
    { label: 'Ver relatórios', href: '/painel', variant: 'outline' },
  ]}
/>
```

## Props

| Prop | Tipo | Default | Descrição |
|------|------|---------|-----------|
| `actions` | `readonly ActionGroupItem[]` | — | Ações a exibir; obrigatório |
| `ariaLabel` | `string` | `Ações rápidas` | Nome acessível do grupo |
| `size` | `sm \| md \| lg \| icon` | `md` | Tamanho repassado aos Buttons |
| `className` | `string` | — | Classes adicionais do layout |

Cada item aceita `label`, `href`, `variant` e `disabled`. Itens sem `href` são
renderizados como Buttons desabilitados até que um organismo forneça a lógica de
domínio.

## Acessibilidade

- Usa `role="group"` e um `aria-label` configurável.
- Links mantêm semântica de navegação via `Button asChild`.
- Estados visuais e foco vêm dos tokens e do átomo `Button`.
