import { hslToRgb, parseColor, toHex, toHsl, toRgb, type Rgba } from '@/lib/color/color';

/** How the CSS generators write colors in their output. */
export type OutColor = 'hex' | 'rgb' | 'hsl';

export const OUT_COLORS: readonly OutColor[] = ['hex', 'rgb', 'hsl'];

/** One color, written in the chosen notation. Colors that are not fully opaque get an alpha channel. */
export function formatColor(c: Rgba, format: OutColor): string {
  if (format === 'rgb') return toRgb(c);
  if (format === 'hsl') return toHsl(c);
  return toHex(c);
}

export type ColorCheck = { ok: true; color: Rgba } | { ok: false; message: string };

/** Reads a color a visitor typed (hex with or without #, rgb(), hsl(), hwb(), oklch()) and says what is wrong if it cannot. */
export function checkColor(text: string): ColorCheck {
  if (text.trim() === '') return { ok: false, message: 'Enter a color, for example #3b82f6.' };
  const r = parseColor(text, { bareHex: true });
  if (!r.ok) return { ok: false, message: r.hint ? `${r.message} ${r.hint}` : r.message };
  return { ok: true, color: r.color };
}

/** A pleasant random color from a random source in [0, 1) (injectable so tests are repeatable). */
export function randomColor(rand: () => number, { s = [60, 90], l = [45, 65] }: { s?: [number, number]; l?: [number, number] } = {}): Rgba {
  const h = rand() * 360;
  const sat = s[0] + rand() * (s[1] - s[0]);
  const light = l[0] + rand() * (l[1] - l[0]);
  return { ...hslToRgb(h, sat, light), a: 1 };
}
