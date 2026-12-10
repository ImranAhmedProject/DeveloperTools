'use client';
import { useEffect } from 'react';
import { STORAGE_KEYS } from '@/data/site';
import { readStorage } from '@/lib/storage';
import { applyTheme, parseThemePref } from './theme';

/**
 * Mounted once. Applies the saved theme and sidebar state, then keeps the theme in step with the operating system (while the choice is
 * "system") and with other tabs. Renders nothing.
 *
 * Applying on mount matters for error pages: Next.js renders 404s on the client from an empty document shell, and scripts rendered by React
 * never run, so the blocking script in the layout (which normally does this before the first paint) has not run on those pages.
 */
export function ThemeSync() {
  useEffect(() => {
    const sync = () => applyTheme(parseThemePref(readStorage(STORAGE_KEYS.theme)));
    sync();
    document.documentElement.dataset.sidebar = readStorage(STORAGE_KEYS.sidebar) === 'collapsed' ? 'collapsed' : 'open';
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    media.addEventListener('change', sync);
    window.addEventListener('storage', sync);
    return () => {
      media.removeEventListener('change', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);
  return null;
}
