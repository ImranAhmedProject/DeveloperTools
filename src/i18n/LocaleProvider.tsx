'use client';
import { createContext, useCallback, useContext, useMemo, type ReactNode } from 'react';
import type { Messages } from '@/i18n';
import { localizePath } from '@/i18n/locales';
import type { Locale } from '@/types';

interface I18n {
  locale: Locale;
  /** Shared interface strings. */
  m: Messages;
  /** Inline bilingual string for tool-specific labels: t('Indent size', 'ইনডেন্ট সাইজ'). */
  t: (en: string, bn: string) => string;
  /** Locale-aware internal link: href('/tools') → '/tools' (en) or '/bn/tools' (bn). */
  href: (path: string) => string;
}

const Ctx = createContext<I18n | null>(null);

/** Gives client components the active language and its UI strings. Mounted once in the [locale] layout. */
export function LocaleProvider({ locale, messages, children }: { locale: Locale; messages: Messages; children: ReactNode }) {
  const t = useCallback((en: string, bn: string) => (locale === 'bn' ? bn : en), [locale]);
  const href = useCallback((path: string) => localizePath(locale, path), [locale]);
  const value = useMemo<I18n>(() => ({ locale, m: messages, t, href }), [locale, messages, t, href]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useI18n(): I18n {
  const c = useContext(Ctx);
  if (!c) throw new Error('LocaleProvider is missing');
  return c;
}
