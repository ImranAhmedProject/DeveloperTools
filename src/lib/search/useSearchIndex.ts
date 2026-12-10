'use client';
import { useCallback, useEffect, useSyncExternalStore } from 'react';
import type { Locale } from '@/types';
import type { SearchRecord } from './types';

export type IndexStatus = 'idle' | 'loading' | 'ready' | 'error';

interface Entry {
  status: IndexStatus;
  index: readonly SearchRecord[] | null;
}

/** One module-level cache per language: the index is downloaded once, on first use, and shared by the palette, the search box and the /search page. */
const IDLE: Entry = { status: 'idle', index: null };
const entries: Record<Locale, Entry> = { en: IDLE, bn: IDLE };
const listeners = new Set<() => void>();

function setEntry(locale: Locale, entry: Entry): void {
  entries[locale] = entry;
  listeners.forEach((l) => l());
}

function subscribe(cb: () => void): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export function loadSearchIndex(locale: Locale): void {
  const current = entries[locale];
  if (current.status === 'loading' || current.status === 'ready') return;
  setEntry(locale, { status: 'loading', index: null });
  fetch(`/search-index/${locale}`, { credentials: 'same-origin' })
    .then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json() as Promise<SearchRecord[]>;
    })
    .then((data) => setEntry(locale, { status: 'ready', index: data }))
    .catch(() => setEntry(locale, { status: 'error', index: null }));
}

/** Lazy search index. Pass `enabled = true` once the user opens or focuses a search control. */
export function useSearchIndex(locale: Locale, enabled = true): { index: readonly SearchRecord[] | null; status: IndexStatus; reload: () => void } {
  const entry = useSyncExternalStore(subscribe, () => entries[locale], () => IDLE);
  useEffect(() => {
    if (enabled) loadSearchIndex(locale);
  }, [enabled, locale]);
  const reload = useCallback(() => {
    if (entries[locale].status === 'error') setEntry(locale, IDLE);
    loadSearchIndex(locale);
  }, [locale]);
  return { index: entry.index, status: entry.status, reload };
}
