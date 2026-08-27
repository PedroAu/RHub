"use client";

import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

/**
 * Catálogo de variantes do Button (cva).
 *
 * Todas as cores vêm de tokens semânticos (ver src/tokens/tokens.yaml):
 * primary=blue, danger=rose, success=emerald, neutrais=slate.
 * Sem hex hardcoded. Foco visível via `ring-ring` (blue-500), padrão do app.
 */
export const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-60',
  {
    variants: {
      variant: {
        primary: 'bg-primary text-primary-foreground hover:bg-primary/90',
        secondary: 'bg-muted text-foreground hover:bg-muted/70',
        outline: 'border border-input bg-transparent text-foreground hover:bg-muted',
        ghost: 'bg-transparent text-foreground hover:bg-muted',
        danger: 'bg-danger text-danger-foreground hover:bg-danger/90',
        success: 'bg-success text-success-foreground hover:bg-success/90',
        link: 'text-primary underline-offset-4 hover:underline',
      },
      size: {
        sm: 'h-9 px-3',
        md: 'h-10 px-4',
        lg: 'h-11 px-6 text-base',
        icon: 'h-10 w-10',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md',
    },
  }
);

/** Spinner SVG inline (zero dependências) exibido no estado `isLoading`. */
function Spinner({ className }: { className?: string }): React.ReactElement {
  return (
    <svg
      className={cn('h-4 w-4 animate-spin', className)}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 0 1 8-8V0C5.373 0 0 5.373 0 12h4z"
      />
    </svg>
  );
}

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  /** Renderiza o filho como raiz (padrão Radix `asChild`) — ex.: `<Button asChild><a … /></Button>`. */
  asChild?: boolean;
  /** Exibe spinner, desabilita interação e marca `aria-busy`. */
  isLoading?: boolean;
}

/**
 * Botão base do design system (átomo).
 *
 * @example
 * <Button variant="primary" size="md">Salvar</Button>
 * <Button variant="danger" isLoading>Excluindo…</Button>
 * <Button asChild variant="link"><a href="/catalogo">Ver catálogo</a></Button>
 */
const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, isLoading = false, disabled, children, onClick, tabIndex, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';

    // Slot (asChild) exige filho único — não injetamos o spinner nesse caso.
    const content =
      isLoading && !asChild ? (
        <>
          <Spinner />
          {children}
        </>
      ) : (
        children
      );

    return (
      <Comp
        ref={ref}
        className={cn(buttonVariants({ variant, size }), className)}
        aria-busy={isLoading || undefined}
        aria-disabled={isLoading || disabled || undefined}
        disabled={Comp === 'button' ? disabled || isLoading : undefined}
        tabIndex={isLoading ? -1 : tabIndex}
        onClick={(event) => {
          if (isLoading) {
            event.preventDefault();
            event.stopPropagation();
            return;
          }
          onClick?.(event);
        }}
        {...props}
      >
        {content}
      </Comp>
    );
  }
);
Button.displayName = 'Button';

export { Button };
