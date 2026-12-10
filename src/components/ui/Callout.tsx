import type { ReactNode } from 'react';
import { cx } from '@/lib/cx';
import { Icon, type IconName } from './Icon';

export type CalloutKind = 'fact' | 'simplified' | 'tip' | 'warning';
const ICON: Record<CalloutKind, IconName> = { fact: 'badge-check', simplified: 'info', tip: 'lightbulb', warning: 'triangle-alert' };

/** Highlighted note. `fact` = verified technical fact, `simplified` = simplified explanation, `tip`, `warning`. */
export function Callout({ kind, title, children }: { kind: CalloutKind; title: string; children: ReactNode }) {
  return (
    <aside className={cx('callout', `callout--${kind}`)}>
      <Icon name={ICON[kind]} />
      <div>
        <strong className="callout__title">{title}</strong>
        {children}
      </div>
    </aside>
  );
}
