'use client';
import { useCallback } from 'react';
import { STORAGE_KEYS } from '@/data/site';
import { useStoredString, writeStorage } from '@/lib/storage';
import type { ResolvedTheme, ThemePreference } from '@/types';

export const parseThemePref = (raw: string | null): ThemePreference => (raw === 'light' || raw === 'dark' ? raw : 'system');

export function resolveTheme(pref: ThemePreference): ResolvedTheme {
  if (pref !== 'system') return pref;
  try {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  } catch {
    return 'dark';
  }
}

/** Sets <html data-theme>. The blocking script in the layout does the same before the first paint. */
export function applyTheme(pref: ThemePreference): void {
  document.documentElement.dataset.theme = resolveTheme(pref);
}

/** The visitor's theme choice (system | light | dark), kept in localStorage. Changing it applies immediately. */
export function useTheme(): { pref: ThemePreference; setPref: (pref: ThemePreference) => void } {
  const [raw] = useStoredString(STORAGE_KEYS.theme);
  const setPref = useCallback((p: ThemePreference) => {
    writeStorage(STORAGE_KEYS.theme, p);
    applyTheme(p);
  }, []);
  return { pref: parseThemePref(raw), setPref };
}
