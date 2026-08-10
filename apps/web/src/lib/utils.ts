import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

/**
 * Combina classes condicionais (clsx) e resolve conflitos de utilitários
 * Tailwind (tailwind-merge). Helper padrão dos componentes atômicos em
 * `components/ui`.
 *
 * @example
 * cn('px-4 py-2', isActive && 'bg-primary', 'px-6') // → 'py-2 bg-primary px-6'
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
