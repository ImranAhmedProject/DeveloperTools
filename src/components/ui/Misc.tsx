import type { ReactNode } from 'react';
import { cx } from '@/lib/cx';
import { Icon, type IconName } from './Icon';

export function Badge({ children, tone, icon, className }: { children: ReactNode; tone?: 'accent' | 'success' | 'warning' | 'danger' | 'info'; icon?: IconName; className?: string }) {
  return (
    <span className={cx('badge', tone && `badge--${tone}`, className)}>
      {icon ? <Icon name={icon} /> : null}
      {children}
    </span>
  );
}

export function Stat({ label, value, className }: { label: ReactNode; value: ReactNode; className?: string }) {
  return (
    <div className={cx('stat', className)}>
      <span className="stat__value">{value}</span>
      <span className="stat__label">{label}</span>
    </div>
  );
}

export function EmptyState({ icon = 'search', title, children, action }: { icon?: IconName; title: ReactNode; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty">
      <Icon name={icon} size="2rem" />
      <p className="empty__title">{title}</p>
      {children ? <p className="small">{children}</p> : null}
      {action}
    </div>
  );
}

export function Spinner({ label }: { label: string }) {
  return (
    <span role="status" className="row">
      <span className="spinner" aria-hidden="true" />
      <span className="sr-only">{label}</span>
    </span>
  );
}
