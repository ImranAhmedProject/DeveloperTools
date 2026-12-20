export type SizeUnit = 'px' | 'rem';
export type RelativeTo = 'vw' | 'cqi';

export interface ClampInput {
  /** Size at the narrow end and at the wide end, in `unit`. */
  min: number;
  max: number;
  unit: SizeUnit;
  /** The widths (in px) at which the size is exactly `min` and exactly `max`. */
  minWidth: number;
  maxWidth: number;
  /** Pixels in 1rem, used to move between px and rem. */
  rootPx: number;
  /** Measure against the viewport (vw) or the nearest container (cqi). */
  relativeTo: RelativeTo;
  /** The unit the result is written in. rem keeps the browser's text-size setting working. */
  output: SizeUnit;
}

export interface ClampSolved {
  /** Lower and upper bound, in the output unit. */
  lo: number;
  hi: number;
  /** The fluid part: intercept (output unit) + slope × 100 units of width. */
  intercept: number;
  slope: number;
  relativeTo: RelativeTo;
  output: SizeUnit;
  rootPx: number;
}

export type ClampResult =
  | { ok: true; value: string; solved: ClampSolved; notes: string[]; fixed: boolean }
  | { ok: false; message: string; field?: 'min' | 'max' | 'minWidth' | 'maxWidth' | 'rootPx' };

export const defaultClamp = (): ClampInput => ({ min: 1, max: 2, unit: 'rem', minWidth: 320, maxWidth: 1280, rootPx: 16, relativeTo: 'vw', output: 'rem' });

const round = (n: number, digits: number): number => {
  const f = 10 ** digits;
  const r = Math.round(n * f) / f;
  return Object.is(r, -0) ? 0 : r;
};
const trim = (n: number): string => String(n);

/** Rounds to the precision used in the output so that the table matches what a browser will compute. */
const digitsFor = (unit: SizeUnit): number => (unit === 'rem' ? 4 : 3);

const finite = (n: number): boolean => Number.isFinite(n);

/** Builds `clamp(min, intercept + slope·vw, max)` from two points on a line: (minWidth, min) and (maxWidth, max). */
export function computeClamp(input: ClampInput): ClampResult {
  const { min, max, unit, minWidth, maxWidth, rootPx, relativeTo, output } = input;
  if (!finite(min)) return { ok: false, message: 'Enter the smallest size as a number.', field: 'min' };
  if (!finite(max)) return { ok: false, message: 'Enter the largest size as a number.', field: 'max' };
  if (!finite(rootPx) || rootPx <= 0) return { ok: false, message: 'The root font size must be a number above 0. Browsers use 16px unless the visitor changes it.', field: 'rootPx' };
  if (!finite(minWidth) || minWidth <= 0) return { ok: false, message: 'Enter the narrow width as a number above 0.', field: 'minWidth' };
  if (!finite(maxWidth)) return { ok: false, message: 'Enter the wide width as a number.', field: 'maxWidth' };
  if (maxWidth <= minWidth) return { ok: false, message: 'The wide width must be larger than the narrow width.', field: 'maxWidth' };

  const toPx = (n: number): number => (unit === 'rem' ? n * rootPx : n);
  const fromPx = (px: number): number => (output === 'rem' ? px / rootPx : px);
  const minPx = toPx(min);
  const maxPx = toPx(max);

  const slopePerPx = (maxPx - minPx) / (maxWidth - minWidth);
  const interceptPx = minPx - slopePerPx * minWidth;
  const digits = digitsFor(output);

  const lo = round(fromPx(Math.min(minPx, maxPx)), digits);
  const hi = round(fromPx(Math.max(minPx, maxPx)), digits);
  const intercept = round(fromPx(interceptPx), digits);
  const slope = round(slopePerPx * 100, 4);
  const solved: ClampSolved = { lo, hi, intercept, slope, relativeTo, output, rootPx };

  const notes: string[] = [];
  if (minPx === maxPx) {
    return { ok: true, value: `${trim(lo)}${output}`, solved: { ...solved, intercept: lo, slope: 0 }, fixed: true, notes: ['The smallest and largest size are the same, so nothing is fluid. A plain value is enough and clamp() is not needed.'] };
  }
  if (minPx > maxPx) notes.push('The size gets smaller as the width grows. clamp() needs the smaller value first, so the two are written the other way round; the result is still correct.');
  if (output === 'px') notes.push('The result is in px, so it ignores the visitor’s browser text-size setting. rem keeps it working.');
  if (relativeTo === 'cqi') notes.push('cqi measures the nearest container, so an ancestor needs container-type: inline-size. Without one, browsers fall back to the small viewport width.');

  const u = output;
  const pref = slope === 0 ? `${trim(intercept)}${u}` : intercept === 0 ? `${trim(slope)}${relativeTo}` : `${trim(intercept)}${u} ${slope < 0 ? '-' : '+'} ${trim(Math.abs(slope))}${relativeTo}`;
  return { ok: true, value: `clamp(${trim(lo)}${u}, ${pref}, ${trim(hi)}${u})`, solved, fixed: false, notes };
}

/** The size (in the output unit) a browser computes at a given width, using the rounded numbers that were written. */
export function sizeAt(s: ClampSolved, widthPx: number): number {
  const fluid = s.intercept + (s.slope / 100) * widthPx * (s.output === 'rem' ? 1 / s.rootPx : 1);
  return Math.min(s.hi, Math.max(s.lo, fluid));
}

export const toPxValue = (s: ClampSolved, n: number): number => (s.output === 'rem' ? n * s.rootPx : n);

/** The widest-to-narrowest ratio of a text size, for the zoom warning. */
export function sizeRatio(input: ClampInput): number | null {
  const a = Math.abs(input.min);
  const b = Math.abs(input.max);
  if (!finite(a) || !finite(b) || Math.min(a, b) === 0) return null;
  return Math.max(a, b) / Math.min(a, b);
}

export const COMMON_WIDTHS: readonly number[] = [320, 375, 414, 768, 1024, 1280, 1440, 1920];

/** Widths for the table: the two chosen widths and the common ones, sorted and without repeats. */
export function tableWidths(minWidth: number, maxWidth: number): number[] {
  return [...new Set([...COMMON_WIDTHS, minWidth, maxWidth].filter((w) => Number.isFinite(w) && w > 0))].sort((a, b) => a - b);
}

/** A property name for the declaration: a normal property or a custom property. */
export const PROPERTY_PATTERN = /^(--)?[a-zA-Z_-][a-zA-Z0-9_-]*$/;

export function declaration(property: string, value: string): string {
  return `${property.trim()}: ${value};`;
}

export interface ClampPreset {
  id: string;
  property: string;
  input: Partial<ClampInput>;
}

export const CLAMP_PRESETS: ClampPreset[] = [
  { id: 'body', property: 'font-size', input: { min: 1, max: 1.25, unit: 'rem', minWidth: 320, maxWidth: 1280 } },
  { id: 'heading', property: 'font-size', input: { min: 2, max: 3.5, unit: 'rem', minWidth: 320, maxWidth: 1280 } },
  { id: 'hero', property: 'font-size', input: { min: 2.5, max: 6, unit: 'rem', minWidth: 360, maxWidth: 1440 } },
  { id: 'space', property: 'padding-block', input: { min: 2, max: 6, unit: 'rem', minWidth: 320, maxWidth: 1280 } },
  { id: 'gutter', property: 'padding-inline', input: { min: 1, max: 3, unit: 'rem', minWidth: 320, maxWidth: 1280 } }
];
