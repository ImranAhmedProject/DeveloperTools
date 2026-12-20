/**
 * px ⇄ rem conversion for lists of values and for whole stylesheets. Pure functions (unit-tested in units.test.ts).
 *
 * 1rem is the root font size of the page (the `font-size` of `<html>`), 16px unless the page or the visitor changes it. A converter cannot
 * know the real value, so the base is always an input.
 */
import { rewriteCss } from './scan';

export type Direction = 'px-to-rem' | 'rem-to-px';

export interface UnitOptions {
  /** Pixels in 1rem. */
  base: number;
  /** Digits after the decimal point in the result. */
  precision: number;
  /** px → rem only: values up to this many pixels stay in px (hairlines such as a 1px border). 0 converts everything. */
  keepAtMost: number;
}

const SOURCE = { 'px-to-rem': 'px', 'rem-to-px': 'rem' } as const;
const TARGET = { 'px-to-rem': 'rem', 'rem-to-px': 'px' } as const;

/** `1.50` → `1.5`, `-0` → `0`. */
export function formatNumber(n: number, precision: number): string {
  const s = n.toFixed(Math.min(10, Math.max(0, Math.round(precision))));
  const trimmed = s.includes('.') ? s.replace(/\.?0+$/, '') : s;
  return trimmed === '-0' || trimmed === '' ? '0' : trimmed;
}

export interface Converted {
  /** The text to write, e.g. `1.5rem`. */
  text: string;
}

/** One number. Returns null when the value is deliberately left as it is. */
export function convertOne(value: number, dir: Direction, o: UnitOptions): Converted | null {
  if (!Number.isFinite(value)) return null;
  if (dir === 'px-to-rem' && o.keepAtMost > 0 && Math.abs(value) <= o.keepAtMost) return null;
  const result = dir === 'px-to-rem' ? value / o.base : value * o.base;
  const text = formatNumber(result, o.precision);
  // a value that rounds away to nothing would silently turn a thin line into no line at all
  if (value !== 0 && text === '0') return null;
  return { text: `${text}${TARGET[dir]}` };
}

const NUMBER = String.raw`[+-]?(?:\d+\.?\d*|\.\d+)`;
const VALUE_TOKEN = new RegExp(String.raw`(?<![\w.#-])(${NUMBER})([a-z%]*)(?![\w.-])`, 'gi');

export interface LineResult {
  input: string;
  output: string;
  changed: number;
  skipped: number;
}

export interface ValuesResult {
  lines: LineResult[];
  changed: number;
  skipped: number;
}

/**
 * One list of values per line. On a line made only of numbers (`16`, `16px 24px`, `16, 24`), a bare number counts as the source unit. On
 * any other line (`margin: 0 16px`) only numbers that name the unit are converted, so `line-height: 1.5` is never touched.
 */
export function convertValues(text: string, dir: Direction, o: UnitOptions): ValuesResult {
  const source = SOURCE[dir];
  const lines: LineResult[] = [];
  let changed = 0;
  let skipped = 0;
  for (const raw of text.split(/\r?\n/)) {
    const input = raw.trim();
    if (input === '') {
      lines.push({ input: '', output: '', changed: 0, skipped: 0 });
      continue;
    }
    const plain = input.replace(new RegExp(VALUE_TOKEN.source, 'gi'), '').replace(/[\s,;/]/g, '') === '';
    let lineChanged = 0;
    let lineSkipped = 0;
    const output = input.replace(new RegExp(VALUE_TOKEN.source, 'gi'), (whole: string, num: string, unit: string) => {
      const u = unit.toLowerCase();
      if (u !== source && !(u === '' && plain)) {
        if (u !== '') lineSkipped += 1;
        return whole;
      }
      const result = convertOne(Number(num), dir, o);
      if (!result) {
        lineSkipped += 1;
        return whole;
      }
      lineChanged += 1;
      return result.text;
    });
    changed += lineChanged;
    skipped += lineSkipped;
    lines.push({ input, output, changed: lineChanged, skipped: lineSkipped });
  }
  return { lines, changed, skipped };
}

export interface CssResult {
  text: string;
  changed: number;
  skipped: number;
}

/** What 1rem is inside an `@media` condition: the browser's default font size, whatever `html { font-size }` says. */
export const MEDIA_QUERY_BASE = 16;

/**
 * Rewrites the lengths in a stylesheet: only declaration values and media/container conditions, never selectors, strings, comments or url().
 * Media conditions always use 16px for 1rem, because that is how browsers evaluate them (so 768px is 48rem even when the page sets 1rem to 10px).
 */
export function convertCss(css: string, dir: Direction, o: UnitOptions): CssResult {
  const unit = SOURCE[dir];
  const pattern = new RegExp(String.raw`(?<![\w.#-])(${NUMBER})${unit}(?![\w-])`, 'gi');
  const forMedia: UnitOptions = { ...o, base: MEDIA_QUERY_BASE };
  return rewriteCss(css, pattern, (m, kind) => convertOne(Number(m[1]), dir, kind === 'media' ? forMedia : o)?.text ?? null);
}

/** Sizes shown in the quick-reference table. */
export const COMMON_PX = [8, 10, 12, 14, 16, 18, 20, 24, 28, 32, 36, 40, 48, 56, 64, 72, 80, 96] as const;

export function referenceRows(base: number, precision = 4): Array<{ px: number; rem: string }> {
  return COMMON_PX.map((px) => ({ px, rem: formatNumber(px / base, precision) }));
}

/** rem sizes for the rem → px reference table. */
export const COMMON_REM = [0.25, 0.5, 0.75, 0.875, 1, 1.125, 1.25, 1.5, 1.75, 2, 2.5, 3, 4, 5, 6] as const;

export function referenceRemRows(base: number, precision = 4): Array<{ rem: number; px: string }> {
  return COMMON_REM.map((rem) => ({ rem, px: formatNumber(rem * base, precision) }));
}
