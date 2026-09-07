import { type ReactNode } from 'react';
import { classNames } from '@/lib/utils';

type BadgeVariant = 'confirmed' | 'pending' | 'completed' | 'cancelled' | 'info' | 'neutral';

interface BadgeProps {
  variant?: BadgeVariant;
  children: ReactNode;
  className?: string;
}

const variantStyles: Record<BadgeVariant, string> = {
  confirmed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  pending: 'bg-amber-50 text-amber-700 border-amber-200',
  completed: 'bg-blue-50 text-blue-700 border-blue-200',
  cancelled: 'bg-red-50 text-red-700 border-red-200',
  info: 'bg-teal-50 text-teal-700 border-teal-200',
  neutral: 'bg-slate-100 text-slate-600 border-slate-200',
};

export function Badge({ variant = 'neutral', children, className }: BadgeProps) {
  return (
    <span
      className={classNames(
        'inline-flex items-center gap-1 px-2.5 py-0.5 text-xs font-medium rounded-full border',
        variantStyles[variant],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const variantMap: Record<string, BadgeVariant> = {
    confirmed: 'confirmed',
    pending: 'pending',
    completed: 'completed',
    cancelled: 'cancelled',
  };
  const variant = variantMap[status] || 'neutral';
  const dotColor: Record<BadgeVariant, string> = {
    confirmed: 'bg-emerald-500',
    pending: 'bg-amber-500',
    completed: 'bg-blue-500',
    cancelled: 'bg-red-500',
    info: 'bg-teal-500',
    neutral: 'bg-slate-400',
  };

  return (
    <Badge variant={variant}>
      <span className={classNames('w-1.5 h-1.5 rounded-full', dotColor[variant])} />
      {status.charAt(0).toUpperCase() + status.slice(1)}
    </Badge>
  );
}
