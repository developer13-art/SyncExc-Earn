import { ReactNode } from 'react';
import { cn } from '../../lib/utils';

interface StatCardProps {
  label: string;
  value: ReactNode;
  hint?: string;
  trend?: {
    direction: 'up' | 'down';
    value: string;
  };
  className?: string;
}

export function StatCard({ label, value, hint, trend, className }: StatCardProps) {
  return (
    <div className={cn('card p-5', className)}>
      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
      <div className="mt-2 flex items-baseline gap-2">
        <p className="text-2xl font-semibold text-slate-900">{value}</p>
        {trend ? (
          <span
            className={cn(
              'text-xs font-medium',
              trend.direction === 'up' ? 'text-emerald-600' : 'text-red-600'
            )}
          >
            {trend.direction === 'up' ? '+' : '-'}
            {trend.value}
          </span>
        ) : null}
      </div>
      {hint ? <p className="mt-1 text-xs text-slate-500">{hint}</p> : null}
    </div>
  );
}