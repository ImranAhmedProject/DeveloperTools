import type { Locale } from '@/types';

/** Inline bilingual string for server components: tr(locale, 'English', 'বাংলা'). (Client components use `t` from useI18n().) */
export const tr = (locale: Locale, en: string, bn: string): string => (locale === 'bn' ? bn : en);

/** '2026-12-06' → '6 Dec 2026' / '৬ ডিসেম্বর ২০২৬' (UTC, so the build machine's time zone never shifts the day). */
export function formatDate(iso: string, locale: Locale): string {
  const d = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat(locale === 'bn' ? 'bn-BD' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(d);
}
