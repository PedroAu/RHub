import React from 'react';
import { BadgeProps } from '@/types';

export const Badge: React.FC<BadgeProps> = ({ children, variant = 'primary', size = 'md' }) => {
  const baseStyles = 'font-semibold rounded-full inline-flex items-center gap-1';

  const variantStyles = {
    primary: 'bg-blue-100 text-blue-700',
    success: 'bg-green-100 text-green-700',
    warning: 'bg-yellow-100 text-yellow-700',
    danger: 'bg-red-100 text-red-700',
    info: 'bg-cyan-100 text-cyan-700',
  };

  const sizeStyles = {
    sm: 'px-2 py-1 text-xs',
    md: 'px-3 py-1.5 text-sm',
    lg: 'px-4 py-2 text-base',
  };

  return <span className={`${baseStyles} ${variantStyles[variant]} ${sizeStyles[size]}`}>{children}</span>;
};
