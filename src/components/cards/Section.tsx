import Link from 'next/link';
import type { ReactNode } from 'react';
import { Icon } from '@/components/ui/Icon';
import { localizePath } from '@/i18n/locales';
import type { Locale } from '@/types';

/** A titled block of a page: h2 + one-line description + optional "view all" link. Returns nothing when there is nothing to show. */
export function Section({
  id,
  title,
  text,
  locale,
  href,
  linkLabel,
  children
}: {
  id: string;
  title: string;
  text?: string;
  locale: Locale;
  /** Path without language prefix. */
  href?: string;
  linkLabel?: string;
  children: ReactNode;
}) {
  return (
    <section className="sec" aria-labelledby={`${id}-title`} id={id}>
      <header className="sec__head">
        <div className="sec__intro">
          <h2 id={`${id}-title`} className="sec__title">
            {title}
          </h2>
          {text ? <p className="sec__text">{text}</p> : null}
        </div>
        {href && linkLabel ? (
          <Link href={localizePath(locale, href)} className="sec__link">
            {linkLabel}
            <Icon name="arrow-right" />
          </Link>
        ) : null}
      </header>
      {children}
    </section>
  );
}
