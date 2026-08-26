import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/utils';

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  className,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <header className={cn('rhub-page-header', className)}>
      <div className="min-w-0">
        {eyebrow ? <p className="rhub-eyebrow">{eyebrow}</p> : null}
        <h1 className="rhub-page-title">{title}</h1>
        {description ? <p className="rhub-page-description">{description}</p> : null}
      </div>
      {actions ? <div className="rhub-page-actions">{actions}</div> : null}
    </header>
  );
}

export function Surface({
  children,
  className,
  as: Component = 'section',
  ...props
}: HTMLAttributes<HTMLElement> & { as?: 'section' | 'article' | 'div' }) {
  return (
    <Component className={cn('rhub-surface', className)} {...props}>
      {children}
    </Component>
  );
}

export function SectionHeader({
  title,
  description,
  actions,
  className,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('rhub-section-header', className)}>
      <div className="min-w-0">
        <h2 className="rhub-section-title">{title}</h2>
        {description ? <p className="rhub-section-description">{description}</p> : null}
      </div>
      {actions ? <div className="rhub-section-actions">{actions}</div> : null}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  className,
}: {
  title: string;
  description?: string;
  className?: string;
}) {
  return (
    <div className={cn('rhub-empty-state', className)}>
      <p className="font-medium text-slate-700">{title}</p>
      {description ? <p className="mt-1 text-sm text-slate-500">{description}</p> : null}
    </div>
  );
}

export type StatusTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

export function StatusBadge({
  children,
  tone = 'neutral',
}: {
  children: ReactNode;
  tone?: StatusTone;
}) {
  return <span className={cn('rhub-status-badge', `rhub-status-${tone}`)}>{children}</span>;
}
