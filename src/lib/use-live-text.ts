'use client';

import { useDeferredValue, useEffect, useState } from 'react';

/** How long typing must pause before a live result is recomputed. */
export const SETTLE_MS = 200;

/** A change of more than this many characters at once is not a keystroke (paste, Sample, Upload, Clear, swap…). */
const KEYSTROKE_CHARS = 2;

/**
 * The text a live tool computes its result from. It follows `value` once typing pauses for `delay` ms, and at once
 * when the text changes by more than a keystroke.
 *
 * Why not simply recompute on every keystroke? Chromium ends its undo group whenever the page removes a DOM node
 * between two keystrokes, and a re-rendered result pane does exactly that. Ctrl+Z would then undo typing one
 * character at a time (measured: 0 of 5 typed runs undone in one step, against 5 of 5 with a pause-based update).
 * It also means heavy results (a large document, a diff) are computed once per pause instead of once per key.
 */
export function useSettledText(value: string, delay = SETTLE_MS): string {
  const [settled, setSettled] = useState(value);
  const [previous, setPrevious] = useState(value);

  // Adjusting state while rendering is React's documented way to react to a change of a value (no extra commit).
  if (value !== previous) {
    setPrevious(value);
    if (Math.abs(value.length - previous.length) > KEYSTROKE_CHARS) setSettled(value);
  }

  useEffect(() => {
    if (value === settled) return undefined;
    const id = window.setTimeout(() => setSettled(value), delay);
    return () => window.clearTimeout(id);
  }, [value, settled, delay]);

  return settled;
}

/**
 * `useSettledText`, then deferred: typing stays responsive, and a large paste shows up in the editor before the
 * (possibly heavy) result is computed. This is what live tools use for the text they convert.
 */
export function useLiveText(value: string): string {
  return useDeferredValue(useSettledText(value));
}
