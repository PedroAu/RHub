# Referência de tokens

O pattern library usa os tokens semânticos definidos em `src/tokens/tokens.yaml`
e materializados no Tailwind:

- Ações primárias: `bg-primary` / `text-primary-foreground`
- Ações secundárias: `bg-muted` / `text-foreground`
- Bordas e foco: `border-input` / `ring-ring`
- Estados: `bg-success`, `bg-warning`, `bg-danger`

Novos componentes não devem introduzir cores hexadecimais ou classes de paleta
cruas quando um token semântico equivalente existir.
