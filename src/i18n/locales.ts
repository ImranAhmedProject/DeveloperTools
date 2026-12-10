import { DEFAULT_LOCALE, LOCALES } from '@/data/site';
import type { Locale } from '@/types';

export const isLocale = (v: unknown): v is Locale => typeof v === 'string' && (LOCALES as readonly string[]).includes(v);

/**
 * English is the default language and lives at the root (no prefix); Bangla lives under /bn.
 *   localizePath('en', '/tools') → '/tools'      localizePath('bn', '/tools') → '/bn/tools'      localizePath('bn', '/') → '/bn'
 * Hash and query strings are kept: localizePath('bn', '/search?q=a#b') → '/bn/search?q=a#b'
 */
export function localizePath(locale: Locale, path = '/'): string {
  const p = path.startsWith('/') ? path : `/${path}`;
  if (locale === DEFAULT_LOCALE) return p;
  if (p === '/') return '/bn';
  if (p.startsWith('/?') || p.startsWith('/#')) return `/${locale}${p.slice(1)}`;
  return `/${locale}${p}`;
}

/** '/bn/tools/x' → { locale: 'bn', rest: '/tools/x' } ; '/tools/x' → { locale: 'en', rest: '/tools/x' } */
export function splitLocale(pathname: string): { locale: Locale; rest: string } {
  const seg = pathname.split('/')[1] ?? '';
  if (isLocale(seg) && seg !== DEFAULT_LOCALE) return { locale: seg, rest: pathname.slice(seg.length + 1) || '/' };
  return { locale: DEFAULT_LOCALE, rest: pathname || '/' };
}

export const swapLocale = (pathname: string, to: Locale): string => localizePath(to, splitLocale(pathname).rest);

/** Picks the right language of a bilingual value. */
export const pick = <T,>(v: { en: T; bn: T }, locale: Locale): T => v[locale];
