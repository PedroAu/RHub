/**
 * Barrel de exports do design system (components/ui).
 * Átomos e moléculas base. Importe por aqui: `import { Button } from '@/components/ui';`
 */
export { Button, buttonVariants, type ButtonProps } from './button';
export { ActionGroup, type ActionGroupItem, type ActionGroupProps } from './action-group';
export {
  EmptyState,
  PageHeader,
  SectionHeader,
  StatusBadge,
  Surface,
  type StatusTone,
} from './layout';
