/**
 * Design tokens — RHub (v1.0)
 *
 * Exports tipados dos tokens definidos em `tokens.yaml` e materializados como
 * CSS variables em `app/globals.css` + `tailwind.config.js`.
 *
 * Uso preferencial: classes semânticas do Tailwind (`bg-primary`, `text-danger`,
 * `border-border`, `ring-ring`). Estes objetos servem para acesso em runtime
 * (ex.: cores de gráficos, estilos inline) sem hardcode de hex.
 *
 * Fonte da verdade dos valores: código real do app (mini-audit @ux 2026-07-07).
 */

/** Papel semântico → var CSS. Use com `hsl(var(--token))` ou pelas classes Tailwind. */
export const cssVar = {
  background: 'var(--background)',
  foreground: 'var(--foreground)',
  card: 'var(--card)',
  cardForeground: 'var(--card-foreground)',
  muted: 'var(--muted)',
  mutedForeground: 'var(--muted-foreground)',
  border: 'var(--border)',
  input: 'var(--input)',
  ring: 'var(--ring)',
  primary: 'var(--primary)',
  primaryForeground: 'var(--primary-foreground)',
  success: 'var(--success)',
  successForeground: 'var(--success-foreground)',
  warning: 'var(--warning)',
  warningForeground: 'var(--warning-foreground)',
  danger: 'var(--danger)',
  dangerForeground: 'var(--danger-foreground)',
} as const;

/** Paleta base (hex) — para contextos que exigem valor literal (charts, canvas). */
export const palette = {
  neutral: {
    0: '#ffffff',
    50: '#f8fafc',
    100: '#f1f5f9',
    200: '#e2e8f0',
    300: '#cbd5e1',
    400: '#94a3b8',
    500: '#64748b',
    600: '#475569',
    700: '#334155',
    800: '#1e293b',
    900: '#0f172a',
  },
  primary: { 400: '#60a5fa', 500: '#3b82f6', 600: '#2563eb', 700: '#1d4ed8' },
  success: { 50: '#ecfdf5', 200: '#a7f3d0', 500: '#10b981', 600: '#059669', 700: '#047857' },
  warning: { 100: '#fef3c7', 500: '#f59e0b', 800: '#92400e' },
  danger: { 50: '#fff1f2', 200: '#fecdd3', 600: '#e11d48', 700: '#be123c' },
} as const;

/** Escala de radius (rem). `DEFAULT` = rounded-xl, padrão de cards do app. */
export const radius = {
  sm: '0.375rem',
  DEFAULT: '0.75rem',
  lg: '1rem',
  full: '9999px',
} as const;

/** Font sizes (rem). `sm` é o corpo dominante (tabelas/forms). */
export const fontSize = {
  xs: '0.75rem',
  sm: '0.875rem',
  base: '1rem',
  lg: '1.125rem',
  xl: '1.25rem',
  '2xl': '1.5rem',
  '3xl': '1.875rem',
} as const;

export type SemanticToken = keyof typeof cssVar;
export type PaletteRole = keyof typeof palette;
