import { hslToRgb, type Rgba } from '@/lib/color/color';
import { checkColor, formatColor, type OutColor } from './color-text';

export type GradientKind = 'linear' | 'radial' | 'conic';
export type RadialShape = 'circle' | 'ellipse';
export type RadialSize = 'closest-side' | 'closest-corner' | 'farthest-side' | 'farthest-corner';
/** 'default' writes no "in …" part, so the browser interpolates in (premultiplied) sRGB as it always has. */
export type Interpolation = 'default' | 'oklab' | 'oklch' | 'srgb-linear' | 'hsl';
export type PositionUnit = '%' | 'px';

export interface GradientStop {
  /** Any color the colour tools understand: hex, rgb(), hsl(), hwb(), oklch(). */
  color: string;
  /** Kept as text so a half-typed number is not turned into 0. Empty means "let the browser place it". */
  position: string;
}

export interface GradientSpec {
  kind: GradientKind;
  repeating: boolean;
  /** Linear: direction in degrees. Conic: the angle it starts from. */
  angle: number;
  shape: RadialShape;
  size: RadialSize;
  /** Center of a radial or conic gradient, in percent. */
  x: number;
  y: number;
  interpolation: Interpolation;
  unit: PositionUnit;
  stops: GradientStop[];
}

export interface StopProblem {
  index: number;
  field: 'color' | 'position';
  message: string;
}

export type GradientResult =
  | { ok: true; value: string; notes: string[] }
  | { ok: false; message: string; problems: StopProblem[] };

export const MAX_STOPS = 12;
export const MIN_STOPS = 2;

export const defaultSpec = (): GradientSpec => ({
  kind: 'linear',
  repeating: false,
  angle: 135,
  shape: 'circle',
  size: 'farthest-corner',
  x: 50,
  y: 50,
  interpolation: 'default',
  unit: '%',
  stops: [
    { color: '#3b82f6', position: '0' },
    { color: '#8b5cf6', position: '100' }
  ]
});

const num = (n: number): string => String(Math.round(n * 1000) / 1000);

/** The "in oklch" part, or an empty string. */
const interpolationPart = (i: Interpolation): string => (i === 'default' ? '' : ` in ${i}`);

function parsePosition(text: string): number | null | 'bad' {
  if (text.trim() === '') return null;
  const n = Number(text);
  return Number.isFinite(n) ? n : 'bad';
}

/** The value of `background` / `background-image` for the spec, plus notes about things that may surprise the visitor. */
export function buildGradient(spec: GradientSpec, format: OutColor = 'hex'): GradientResult {
  const problems: StopProblem[] = [];
  if (spec.stops.length < MIN_STOPS) {
    return { ok: false, message: `A gradient needs at least ${MIN_STOPS} color stops.`, problems };
  }
  if (spec.stops.length > MAX_STOPS) {
    return { ok: false, message: `This tool allows at most ${MAX_STOPS} color stops.`, problems };
  }

  const unit = spec.kind === 'conic' ? '%' : spec.unit;
  const parts: string[] = [];
  const positions: Array<number | null> = [];
  spec.stops.forEach((stop, index) => {
    const color = checkColor(stop.color);
    const position = parsePosition(stop.position);
    if (!color.ok) problems.push({ index, field: 'color', message: color.message });
    if (position === 'bad') problems.push({ index, field: 'position', message: 'The position must be a number, or empty.' });
    if (color.ok && position !== 'bad') {
      parts.push(position === null ? formatColor(color.color, format) : `${formatColor(color.color, format)} ${num(position)}${unit}`);
      positions.push(position);
    }
  });
  if (problems.length > 0) {
    const first = problems[0];
    return { ok: false, message: first ? `Stop ${first.index + 1}: ${first.message}` : 'Check the color stops.', problems };
  }

  const interp = interpolationPart(spec.interpolation);
  let prelude: string;
  if (spec.kind === 'linear') {
    prelude = `${num(spec.angle)}deg${interp}`;
  } else if (spec.kind === 'radial') {
    const size = spec.size === 'farthest-corner' ? '' : ` ${spec.size}`;
    prelude = `${spec.shape}${size} at ${num(spec.x)}% ${num(spec.y)}%${interp}`;
  } else {
    prelude = `from ${num(spec.angle)}deg at ${num(spec.x)}% ${num(spec.y)}%${interp}`;
  }
  const fn = `${spec.repeating ? 'repeating-' : ''}${spec.kind}-gradient`;
  const value = `${fn}(${prelude}, ${parts.join(', ')})`;

  const notes: string[] = [];
  let highest = -Infinity;
  positions.forEach((p, i) => {
    if (p === null) return;
    if (p < highest) notes.push(`Stop ${i + 1} is placed before an earlier stop. The browser moves it to the same position as that stop, which makes a hard edge. Use “Sort by position” if that is not what you want.`);
    highest = Math.max(highest, p);
  });
  if (spec.repeating) {
    const placed = positions.filter((p): p is number => p !== null);
    const last = placed[placed.length - 1];
    const first = placed[0];
    if (placed.length < 2) notes.push('A repeating gradient needs positions on its stops, otherwise there is no distance to repeat.');
    else if (last !== undefined && first !== undefined && (unit === '%' ? last >= 100 && first <= 0 : false)) {
      notes.push('The last stop reaches 100% and the first starts at 0%, so the pattern never repeats. Lower the last stop (for example to 20%) to see it repeat.');
    }
  }
  if (spec.interpolation !== 'default') {
    notes.push(`“in ${spec.interpolation}” needs a recent browser (Chrome 111+, Safari 16.2+, Firefox 127+). Older browsers ignore the whole declaration, so keep the fallback color line.`);
  }
  if (spec.kind === 'conic' && spec.unit === 'px') notes.push('Conic gradients place stops by angle, so positions are written in %.');
  return { ok: true, value, notes };
}

/** The finished CSS text. With a fallback, the first color is written as a plain color for browsers that do not read the gradient. */
export function gradientDeclaration(spec: GradientSpec, value: string, { property, fallback, format }: { property: 'background' | 'background-image'; fallback: boolean; format: OutColor }): string {
  const lines: string[] = [];
  if (fallback) {
    const first = spec.stops[0] ? checkColor(spec.stops[0].color) : null;
    if (first?.ok) {
      const color = formatColor({ ...first.color, a: first.color.a }, format);
      lines.push(property === 'background' ? `background: ${color};` : `background-color: ${color};`);
    }
  }
  lines.push(`${property}: ${value};`);
  return lines.join('\n');
}

/**
 * The same stops ordered by position. Stops with no position keep their place in the list; the stops that do have
 * a position are sorted among the slots they occupied (equal positions keep their order).
 */
export function sortStops(stops: GradientStop[]): GradientStop[] {
  const slots: number[] = [];
  const placed: Array<{ stop: GradientStop; order: number; p: number }> = [];
  stops.forEach((stop, order) => {
    const p = parsePosition(stop.position);
    if (typeof p === 'number') {
      slots.push(order);
      placed.push({ stop, order, p });
    }
  });
  placed.sort((a, b) => a.p - b.p || a.order - b.order);
  const out = [...stops];
  slots.forEach((slot, i) => {
    const item = placed[i];
    if (item) out[slot] = item.stop;
  });
  return out;
}

/** Evenly spaced positions, 0 → 100, for the number of stops. */
export function spreadStops(stops: GradientStop[]): GradientStop[] {
  const n = stops.length;
  return stops.map((s, i) => ({ ...s, position: num(n === 1 ? 0 : (i / (n - 1)) * 100) }));
}

/** A random two- or three-stop gradient with colors that sit well together (neighbouring hues). */
export function randomSpec(rand: () => number, base: GradientSpec = defaultSpec()): GradientSpec {
  const hue = rand() * 360;
  const count = rand() < 0.35 ? 3 : 2;
  const spread = 40 + rand() * 80;
  const sat = 65 + rand() * 25;
  const stops: GradientStop[] = Array.from({ length: count }, (_, i) => {
    const rgb = hslToRgb((hue + (spread * i) / (count - 1) + 360) % 360, sat, 50 + rand() * 12);
    const c: Rgba = { ...rgb, a: 1 };
    return { color: formatColor(c, 'hex'), position: num((i / (count - 1)) * 100) };
  });
  return { ...base, repeating: false, unit: '%', interpolation: 'default', angle: Math.round((rand() * 360) / 15) * 15, stops };
}
