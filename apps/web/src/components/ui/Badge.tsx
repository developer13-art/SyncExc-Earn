import { ReactNode } from 'react';
import { cn } from '../../lib/utils';

type BadgeVariant = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

const variants: Record<BadgeVariant, string> = {
  success: 'bg-emerald-100 text-emerald-800',
  warning: 'bg-amber-100 text-amber-800',
  danger: 'bg-red-100 text-red-800',
  info: 'bg-brand-100 text-brand-800',
  neutral: 'bg-slate-100 text-slate-700',
};

export function Badge({
  variant = 'neutral',
  children,
  className,
}: {
  variant?: BadgeVariant;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium',
        variants[variant],
        className
      )}
    >
      {children}
    </span>
  );
}

export function statusVariant(status: string): BadgeVariant {
  const s = status.toLowerCase();
  if (['active', 'approved', 'successful', 'available', 'verified', 'qualified', 'resolved'].includes(s)) return 'success';
  if (['pending', 'requested', 'under_review', 'pending_verification', 'reported', 'in_progress', 'draft', 'processing'].includes(s)) return 'warning';
  if (['failed', 'rejected', 'reversed', 'suspended', 'expired', 'closed'].includes(s)) return 'danger';
  if (['withdrawn', 'reserved', 'cancelled'].includes(s)) return 'neutral';
  return 'info';
}