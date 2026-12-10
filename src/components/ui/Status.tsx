import type { ReactNode } from 'react';
import { cx } from '@/lib/cx';
import { Icon, type IconName } from './Icon';

export type StatusKind = 'error' | 'success' | 'warning' | 'info';
const ICON: Record<StatusKind, IconName> = { error: 'circle-alert', success: 'circle-check', warning: 'triangle-alert', info: 'info' };

/** An inline message. Errors use role="alert", the rest role="status", so screen readers announce them when they appear. */
export function Status({ kind = 'info', title, children, className }: { kind?: StatusKind; title?: ReactNode; children?: ReactNode; className?: string }) {
  return (
    <div className={cx('status', `status--${kind}`, className)} role={kind === 'error' ? 'alert' : 'status'}>
      <Icon name={ICON[kind]} />
      <div className="status__body">
        {title ? <div className="status__title">{title}</div> : null}
        {children}
      </div>
    </div>
  );
}
