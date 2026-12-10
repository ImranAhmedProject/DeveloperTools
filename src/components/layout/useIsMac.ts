'use client';
import { useSyncExternalStore } from 'react';

const subscribe = () => () => {};

/** True on Apple platforms (to show ⌘ instead of Ctrl). False on the server and during hydration, so markup always matches. */
export function useIsMac(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent),
    () => false
  );
}
