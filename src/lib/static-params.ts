import { LOCALES } from '@/data/site';

/** Every language × every item: the `generateStaticParams` result of a page under app/[locale]/…. */
export function withLocales<T extends Record<string, string>>(items: readonly T[]): Array<T & { locale: string }> {
  return LOCALES.flatMap((locale) => items.map((item) => ({ locale, ...item })));
}

export const localeParams = (): Array<{ locale: string }> => LOCALES.map((locale) => ({ locale }));
