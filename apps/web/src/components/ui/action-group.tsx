import * as React from 'react';
import { Button, type ButtonProps } from './button';
import { cn } from '@/lib/utils';

type ActionVariant = NonNullable<ButtonProps['variant']>;
type ActionSize = NonNullable<ButtonProps['size']>;

export interface ActionGroupItem {
  /** Texto visível e acessível da ação. */
  label: string;
  /** Link opcional; quando ausente, renderiza um botão desabilitado sem handler. */
  href?: string;
  variant?: ActionVariant;
  disabled?: boolean;
}

export interface ActionGroupProps {
  actions: readonly ActionGroupItem[];
  ariaLabel?: string;
  size?: ActionSize;
  className?: string;
}

/**
 * Molécula de ações rápidas composta exclusivamente pelo átomo Button.
 *
 * Links usam `asChild` para manter semântica de navegação; ações sem destino
 * ficam desabilitadas até que o organismo forneça o comportamento de domínio.
 */
export function ActionGroup({
  actions,
  ariaLabel = 'Ações rápidas',
  size = 'md',
  className,
}: ActionGroupProps): React.ReactElement {
  return (
    <div role="group" aria-label={ariaLabel} className={cn('flex flex-wrap items-center gap-2', className)}>
      {actions.map((action) => {
        const buttonProps = {
          variant: action.variant ?? 'primary',
          size,
          disabled: action.disabled || !action.href,
        } satisfies Pick<ButtonProps, 'variant' | 'size' | 'disabled'>;

        if (action.href) {
          return (
            <Button key={`${action.href}:${action.label}`} {...buttonProps} asChild>
              <a href={action.href}>{action.label}</a>
            </Button>
          );
        }

        return (
          <Button key={action.label} {...buttonProps} type="button">
            {action.label}
          </Button>
        );
      })}
    </div>
  );
}
