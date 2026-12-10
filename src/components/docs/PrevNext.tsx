import Link from 'next/link';
import { Icon } from '@/components/ui/Icon';

export interface PrevNextLink {
  title: string;
  href: string;
}

export function PrevNext({ prev, next, previousLabel, nextLabel, label }: { prev?: PrevNextLink; next?: PrevNextLink; previousLabel: string; nextLabel: string; label: string }) {
  if (!prev && !next) return null;
  return (
    <nav className="prevnext" aria-label={label}>
      {prev ? (
        <Link href={prev.href} rel="prev" className="prevnext__link">
          <span className="prevnext__dir">
            <Icon name="arrow-left" />
            {previousLabel}
          </span>
          <span className="prevnext__title">{prev.title}</span>
        </Link>
      ) : (
        <span />
      )}
      {next ? (
        <Link href={next.href} rel="next" className="prevnext__link prevnext__link--next">
          <span className="prevnext__dir">
            {nextLabel}
            <Icon name="arrow-right" />
          </span>
          <span className="prevnext__title">{next.title}</span>
        </Link>
      ) : null}
    </nav>
  );
}
