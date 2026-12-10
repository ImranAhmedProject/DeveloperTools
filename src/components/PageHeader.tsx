import type { ReactNode } from 'react';
import { Icon, type IconName } from '@/components/ui/Icon';

/** The standard page heading: optional eyebrow, the one <h1>, an introduction and optional extra content (actions, badges). */
export function PageHeader({ title, intro, eyebrow, icon, children }: { title: string; intro?: ReactNode; eyebrow?: ReactNode; icon?: IconName; children?: ReactNode }) {
  return (
    <header className="pghead">
      {eyebrow ? <p className="pghead__eyebrow">{eyebrow}</p> : null}
      <h1>
        {icon ? (
          <span className="pghead__icon">
            <Icon name={icon} />
          </span>
        ) : null}
        <span>{title}</span>
      </h1>
      {intro ? <p className="pghead__intro">{intro}</p> : null}
      {children}
    </header>
  );
}
