'use client';
import { useEffect } from 'react';
import { useRecent } from '@/lib/storage';

/** Records "recently used/viewed" in this browser's localStorage when the page is shown. Renders nothing. */
export function RecentTracker({ storageKey, id, max = 12 }: { storageKey: string; id: string; max?: number }) {
  const { push } = useRecent(storageKey, max);
  useEffect(() => {
    push(id);
  }, [push, id]);
  return null;
}
