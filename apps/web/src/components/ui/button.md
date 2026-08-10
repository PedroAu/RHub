# Button (átomo)

Botão base do design system RHub. Estilizado 100% por tokens semânticos
(sem hex hardcoded), com variantes via `cva`, composição `asChild` (Radix Slot),
estado de carregamento e foco visível acessível.

```ts
import { Button } from '@/components/ui';
```

## Uso

```tsx
<Button>Salvar</Button>                                  {/* primary / md */}
<Button variant="danger" isLoading>Excluindo…</Button>
<Button variant="outline" size="sm">Cancelar</Button>
<Button asChild variant="link"><a href="/catalogo">Ver catálogo</a></Button>
```

## Props

| Prop | Tipo | Default | Descrição |
|------|------|---------|-----------|
| `variant` | `primary \| secondary \| outline \| ghost \| danger \| success \| link` | `primary` | Estilo visual |
| `size` | `sm \| md \| lg \| icon` | `md` | Dimensão/altura |
| `isLoading` | `boolean` | `false` | Exibe spinner, marca `aria-busy`, desabilita |
| `asChild` | `boolean` | `false` | Renderiza o filho como raiz (Slot). Filho deve ser único |
| `disabled` | `boolean` | `false` | Desabilita o botão |
| …`ButtonHTMLAttributes` | — | — | Todos os atributos nativos de `<button>` |

## Variantes → tokens

| Variante | Fundo / cor | Token |
|----------|-------------|-------|
| `primary` | blue-600 | `bg-primary` |
| `secondary` | slate-100 | `bg-muted` |
| `outline` | borda slate-300 | `border-input` |
| `ghost` | transparente | hover `bg-muted` |
| `danger` | rose-600 | `bg-danger` |
| `success` | emerald-600 | `bg-success` |
| `link` | blue-600 texto | `text-primary` |

## Tamanhos

| Size | Altura | Padding |
|------|--------|---------|
| `sm` | `h-9` (36px) | `px-3` |
| `md` | `h-10` (40px) | `px-4` |
| `lg` | `h-11` (44px) | `px-6`, `text-base` |
| `icon` | `h-10 w-10` | quadrado |

## Acessibilidade

- Foco visível: `focus-visible:ring-2 ring-ring` (blue-500).
- `isLoading` → `aria-busy="true"` + `disabled`; spinner é `aria-hidden`.
- `disabled` → `pointer-events-none` + `opacity-60`.
- Dark mode: coberto pelos tokens (variáveis CSS em `globals.css`).

### Notas de `asChild`

Com `asChild`, o filho deve ser **único** — o spinner de `isLoading` **não** é
injetado nesse modo (Slot exige um único filho). Se precisar de loading em um
link, gerencie o conteúdo no próprio filho.

## Estender

Adicione variantes sem tocar no corpo do componente via `buttonVariants` (cva)
ou use `*extend button` (comando @ux). Ver `README.md` desta pasta.

## Testes

`button.test.tsx` — Vitest + `renderToStaticMarkup` (padrão do projeto,
`environment: node`), 9 casos: variantes, tamanhos, loading, disabled, asChild,
merge de className e foco. Testes de interação runtime (teclado/click)
dependeriam de jsdom + testing-library (não instalados hoje) — candidato futuro.
