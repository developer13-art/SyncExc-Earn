import { HTMLAttributes, ReactNode } from 'react';
import { cn } from '../../lib/utils';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  header?: ReactNode;
  footer?: ReactNode;
  padded?: boolean;
}

export function Card({ className, header, footer, padded = true, children, ...props }: CardProps) {
  return (
    <div className={cn('card', className)} {...props}>
      {header ? (
        <div className="border-b border-slate-200 px-5 py-4">{header}</div>
      ) : null}
      <div className={padded ? 'p-5' : ''}>{children}</div>
      {footer ? (
        <div className="border-t border-slate-200 px-5 py-3">{footer}</div>
      ) : null}
    </div>
  );
}