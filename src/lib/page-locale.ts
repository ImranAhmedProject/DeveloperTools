import { notFound } from 'next/navigation';
import { isLocale } from '@/i18n/locales';
import type { Locale } from '@/types';

/** Reads and validates the [locale] segment. Unknown languages are a 404. */
export async function requireLocale(params: Promise<{ locale: string }>): Promise<Locale> {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return locale;
}
