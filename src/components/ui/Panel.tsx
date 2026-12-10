import type { ReactNode } from 'react';
import { cx } from '@/lib/cx';
import { Icon, type IconName } from './Icon';

interface PanelProps {
  title?: ReactNode;
  icon?: IconName;
  /** Buttons shown on the right of the header. */
  actions?: ReactNode;
  footer?: ReactNode;
  /** No padding in the body (for editors, tables). */
  flush?: boolean;
  className?: string;
  children?: ReactNode;
}

/** A titled box: header (title + actions), body, optional footer. */
export function Panel({ title, icon, actions, footer, flush, className, children }: PanelProps) {
  return (
    <section className={cx('panel', className)}>
      {title || actions ? (
        <header className="panel__head">
          {title ? (
            <h3 className="panel__title">
              {icon ? <Icon name={icon} /> : null}
              {title}
            </h3>
          ) : <span />}
          {actions ? <div className="panel__actions">{actions}</div> : null}
        </header>
      ) : null}
      <div className={cx('panel__body', flush && 'panel__body--flush')}>{children}</div>
      {footer ? <footer className="panel__foot">{footer}</footer> : null}
    </section>
  );
}
