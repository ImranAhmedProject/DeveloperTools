import Link from 'next/link';
import { Fragment } from 'react';
import { getMessages } from '@/i18n';
import { localizePath } from '@/i18n/locales';
import { parseInline } from '@/lib/richtext';
import type { Locale } from '@/types';

/** Renders the safe inline markup (`code`, **bold**, [label](url)). Internal links get the language prefix; external links open in a new tab. */
export function RichText({ text, locale = 'en' }: { text: string; locale?: Locale }) {
  const external = getMessages(locale).a11y.external;
  return (
    <>
      {parseInline(text).map((t, i) => {
        switch (t.type) {
          case 'code':
            return <code key={i}>{t.text}</code>;
          case 'bold':
            return <strong key={i}>{t.text}</strong>;
          case 'link':
            if (t.external) {
              return (
                <a key={i} href={t.href} target="_blank" rel="noopener noreferrer">
                  {t.text}
                  <span className="sr-only"> {external}</span>
                </a>
              );
            }
            if (t.href.startsWith('#') || t.href.startsWith('mailto:')) {
              return <a key={i} href={t.href}>{t.text}</a>;
            }
            return <Link key={i} href={localizePath(locale, t.href)}>{t.text}</Link>;
          default:
            return <Fragment key={i}>{t.text}</Fragment>;
        }
      })}
    </>
  );
}
