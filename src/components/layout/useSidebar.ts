'use client';
import { useCallback } from 'react';
import { STORAGE_KEYS } from '@/data/site';
import { useStoredString, writeStorage } from '@/lib/storage';

/** Desktop sidebar open/collapsed state, remembered in localStorage. <html data-sidebar> (set before first paint) drives the CSS. */
export function useSidebar(): { collapsed: boolean; setCollapsed: (collapsed: boolean) => void; toggle: () => void } {
  const [raw] = useStoredString(STORAGE_KEYS.sidebar);
  const collapsed = raw === 'collapsed';
  const setCollapsed = useCallback((next: boolean) => {
    writeStorage(STORAGE_KEYS.sidebar, next ? 'collapsed' : 'open');
    document.documentElement.dataset.sidebar = next ? 'collapsed' : 'open';
  }, []);
  const toggle = useCallback(() => setCollapsed(document.documentElement.dataset.sidebar !== 'collapsed'), [setCollapsed]);
  return { collapsed, setCollapsed, toggle };
}
