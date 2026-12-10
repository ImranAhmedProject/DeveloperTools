'use client';
import { useCallback, useMemo, useSyncExternalStore } from 'react';

/**
 * Safe localStorage access. localStorage can throw (private windows, blocked site data), so every read and write is
 * guarded and an in-memory copy keeps the UI working for the rest of the visit. Only preferences are stored here.
 */
const memory = new Map<string, string>();
const listeners = new Map<string, Set<() => void>>();

function storageWorks(): boolean {
  try {
    window.localStorage.getItem('__idr_probe__');
    return true;
  } catch {
    return false;
  }
}

export function readStorage(key: string): string | null {
  if (typeof window === 'undefined') return null;
  if (storageWorks()) {
    try {
      return window.localStorage.getItem(key);
    } catch {
      /* fall through to memory */
    }
  }
  return memory.get(key) ?? null;
}

export function writeStorage(key: string, value: string | null): void {
  if (typeof window === 'undefined') return;
  if (value === null) memory.delete(key);
  else memory.set(key, value);
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    /* in-memory copy is enough */
  }
  listeners.get(key)?.forEach((l) => l());
}

function subscribeKey(key: string, cb: () => void): () => void {
  let set = listeners.get(key);
  if (!set) listeners.set(key, (set = new Set()));
  set.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key === key || e.key === null) cb();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    set.delete(cb);
    window.removeEventListener('storage', onStorage);
  };
}

/** The raw stored string for `key` (null on the server and on the first client render, so hydration always matches). */
export function useStoredString(key: string): [string | null, (value: string | null) => void] {
  const subscribe = useCallback((cb: () => void) => subscribeKey(key, cb), [key]);
  const raw = useSyncExternalStore(subscribe, () => readStorage(key), () => null);
  const set = useCallback((value: string | null) => writeStorage(key, value), [key]);
  return [raw, set];
}

/**
 * A JSON value kept in localStorage. `initial` must be a stable reference (a module-level constant).
 * On the server and during hydration the value is `initial`; the stored value appears right after.
 */
export function useStoredJson<T>(key: string, initial: T): [T, (next: T | ((prev: T) => T)) => void] {
  const [raw, setRaw] = useStoredString(key);
  const value = useMemo<T>(() => {
    if (raw === null) return initial;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return initial;
    }
  }, [raw, initial]);
  const set = useCallback(
    (next: T | ((prev: T) => T)) => {
      const current = readStorage(key);
      let prev = initial;
      if (current !== null) {
        try {
          prev = JSON.parse(current) as T;
        } catch {
          /* keep initial */
        }
      }
      const v = typeof next === 'function' ? (next as (p: T) => T)(prev) : next;
      setRaw(JSON.stringify(v));
    },
    [key, initial, setRaw]
  );
  return [value, set];
}

const EMPTY: string[] = [];

/** A favourites list (toggle membership). */
export function useFavorites(key: string) {
  const [list, setList] = useStoredJson<string[]>(key, EMPTY);
  const has = useCallback((id: string) => list.includes(id), [list]);
  const toggle = useCallback((id: string) => setList((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [id, ...prev])), [setList]);
  const clear = useCallback(() => setList([]), [setList]);
  return { list, has, toggle, clear };
}

/** A "recently viewed" list: newest first, unique, capped. */
export function useRecent(key: string, max = 12) {
  const [list, setList] = useStoredJson<string[]>(key, EMPTY);
  const push = useCallback(
    (id: string) =>
      setList((prev) => {
        if (prev[0] === id) return prev;
        return [id, ...prev.filter((x) => x !== id)].slice(0, max);
      }),
    [setList, max]
  );
  const clear = useCallback(() => setList([]), [setList]);
  return { list, push, clear };
}
