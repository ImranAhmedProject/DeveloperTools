'use client';
import { usePathname } from 'next/navigation';
import type { MouseEvent } from 'react';
import { localizePath } from '@/i18n/locales';
import { useI18n } from '@/i18n/LocaleProvider';
import { pathWithoutLocale } from '@/lib/locale-routing';
import { cx } from '@/lib/cx';
import type { Locale } from '@/types';
import { rememberLocale } from './locale-cookie';

const LANGUAGES: Array<{ code: Locale; label: string }> = [
  { code: 'en', label: 'English' },
  { code: 'bn', label: 'বাংলা' }
];

/**
 * English | বাংলা as two ordinary links (full page load, so the document language and fonts switch cleanly).
 * A click also remembers the choice in the NEXT_LOCALE cookie, which the proxy honours for unprefixed addresses.
 */
export function LocaleSwitch({ className }: { className?: string }) {
  const { locale, m } = useI18n();
  const rest = pathWithoutLocale(usePathname() ?? '/');

  const onClick = (e: MouseEvent<HTMLAnchorElement>, code: Locale) => {
    if (code === locale) {
      e.preventDefault();
      return;
    }
    rememberLocale(code);
    // keep the query string and hash of the current page (read at click time; the server-rendered link has neither)
    e.currentTarget.href = `${localizePath(code, rest)}${window.location.search}${window.location.hash}`;
  };

  return (
    <div role="group" aria-label={m.controls.language} className={cx('lang', className)}>
      {LANGUAGES.map(({ code, label }) => (
        <a
          key={code}
          href={localizePath(code, rest)}
          lang={code}
          hrefLang={code}
          aria-current={code === locale ? 'true' : undefined}
          className="lang__link"
          onClick={(e) => onClick(e, code)}
        >
          {label}
        </a>
      ))}
    </div>
  );
}
