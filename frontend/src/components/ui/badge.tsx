import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium transition-colors',
  {
    variants: {
      variant: {
        default: 'border-transparent bg-primary text-primary-foreground',
        secondary: 'border-transparent bg-secondary text-secondary-foreground',
        outline: 'text-foreground border-border',
        success: 'border-status-success/25 bg-status-success-bg text-status-success',
        warning: 'border-status-warning/25 bg-status-warning-bg text-status-warning',
        info: 'border-status-info/25 bg-status-info-bg text-status-info',
        violet: 'border-status-violet/25 bg-status-violet-bg text-status-violet',
        danger: 'border-status-danger/25 bg-status-danger-bg text-status-danger',
        neutral: 'border-status-neutral/25 bg-status-neutral-bg text-status-neutral',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
