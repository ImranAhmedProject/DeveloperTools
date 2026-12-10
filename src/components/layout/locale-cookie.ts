import { LOCALE_COOKIE } from '@/data/site';
import type { Locale } from '@/types';

/** Remembers an explicit language choice (the only thing the proxy reads). Never called without a click on the language switch. */
export function rememberLocale(code: Locale): void {
  try {
    document.cookie = `${LOCALE_COOKIE}=${code}; path=/; max-age=31536000; SameSite=Lax${window.location.protocol === 'https:' ? '; Secure' : ''}`;
  } catch {
    /* cookies blocked: the choice is simply not remembered */
  }
}
