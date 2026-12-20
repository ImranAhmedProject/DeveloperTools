export type Corner = 'tl' | 'tr' | 'br' | 'bl';
export type RadiusUnit = 'px' | '%';

/** Horizontal and vertical radius of one corner (the two axes of its quarter ellipse). */
export interface Radius {
  h: number;
  v: number;
}
export type Radii = Record<Corner, Radius>;

/** CSS order: top-left, top-right, bottom-right, bottom-left. */
export const CORNERS: readonly Corner[] = ['tl', 'tr', 'br', 'bl'];
export const ROOT_PX = 16;

export const uniform = (n: number): Radii => ({ tl: { h: n, v: n }, tr: { h: n, v: n }, br: { h: n, v: n }, bl: { h: n, v: n } });

export const cornerRadii = (tl: number, tr: number, br: number, bl: number): Radii => ({
  tl: { h: tl, v: tl },
  tr: { h: tr, v: tr },
  br: { h: br, v: br },
  bl: { h: bl, v: bl }
});

const trim = (n: number): string => String(Math.round(n * 1000) / 1000);
const fmt = (n: number, unit: RadiusUnit): string => (n === 0 ? '0' : `${trim(n)}${unit}`);

/**
 * The shortest way to write four corner values, following the CSS shorthand rules:
 * if the last equals the second, drop it; then if the third equals the first, drop it; then if the second equals the first, drop it.
 */
export function shorthand(values: [number, number, number, number], unit: RadiusUnit): string[] {
  const [a, b, c, d] = values;
  const out = [a, b, c, d];
  if (d === b) {
    out.pop();
    if (c === a) {
      out.pop();
      if (b === a) out.pop();
    }
  }
  return out.map((n) => fmt(n, unit));
}

const horizontal = (r: Radii): [number, number, number, number] => [r.tl.h, r.tr.h, r.br.h, r.bl.h];
const vertical = (r: Radii): [number, number, number, number] => [r.tl.v, r.tr.v, r.br.v, r.bl.v];

/** The value of border-radius. The part after the slash is only written when a corner is not a plain circle arc. */
export function buildRadius(radii: Radii, unit: RadiusUnit): string {
  const h = shorthand(horizontal(radii), unit).join(' ');
  const hv = horizontal(radii);
  const vv = vertical(radii);
  const same = hv.every((n, i) => n === vv[i]);
  return same ? h : `${h} / ${shorthand(vv, unit).join(' ')}`;
}

export const radiusDeclaration = (value: string): string => `border-radius: ${value};`;

export interface Effective {
  /** 1 when the radii fit; below 1 when the browser shrinks them. */
  factor: number;
  /** The radii the browser actually draws, in px. */
  px: Radii;
}

/**
 * What the browser really draws. If the radii on a side add up to more than the side is long, CSS scales all radii down
 * by the same factor (CSS Backgrounds and Borders, “Corner Shaping”). Percentages refer to the box: horizontal radii
 * to the width and vertical radii to the height.
 */
export function effectiveRadii(radii: Radii, unit: RadiusUnit, width: number, height: number): Effective {
  const toPx = (n: number, axis: 'h' | 'v'): number => (unit === '%' ? (n / 100) * (axis === 'h' ? width : height) : n);
  const px: Radii = {
    tl: { h: toPx(radii.tl.h, 'h'), v: toPx(radii.tl.v, 'v') },
    tr: { h: toPx(radii.tr.h, 'h'), v: toPx(radii.tr.v, 'v') },
    br: { h: toPx(radii.br.h, 'h'), v: toPx(radii.br.v, 'v') },
    bl: { h: toPx(radii.bl.h, 'h'), v: toPx(radii.bl.v, 'v') }
  };
  const sides: Array<[number, number]> = [
    [width, px.tl.h + px.tr.h],
    [height, px.tr.v + px.br.v],
    [width, px.br.h + px.bl.h],
    [height, px.tl.v + px.bl.v]
  ];
  let factor = 1;
  for (const [length, sum] of sides) if (sum > length && sum > 0) factor = Math.min(factor, length / sum);
  if (factor < 1) {
    for (const c of CORNERS) px[c] = { h: px[c].h * factor, v: px[c].v * factor };
  }
  return { factor, px };
}

export type ParseRadiusResult = { ok: true; radii: Radii; unit: RadiusUnit; notes: string[] } | { ok: false; message: string };

const LEN = /^([+-]?(?:\d+\.?\d*|\.\d+))(px|rem|em|%)?$/i;

function parseList(text: string): { values: Array<{ n: number; unit: RadiusUnit | 'rel' }>; error?: string } {
  const tokens = text.trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return { values: [], error: 'Missing radius values.' };
  if (tokens.length > 4) return { values: [], error: `A list can have at most four values, and this one has ${tokens.length}.` };
  const values: Array<{ n: number; unit: RadiusUnit | 'rel' }> = [];
  for (const tok of tokens) {
    const m = LEN.exec(tok);
    if (!m) return { values: [], error: `Could not read “${tok}”. Use numbers with px, rem, em or %, for example 12px or 50%.` };
    const n = Number(m[1]);
    const u = (m[2] ?? '').toLowerCase();
    if (n < 0) return { values: [], error: 'Radii cannot be negative.' };
    if (u === '') {
      if (n !== 0) return { values: [], error: `“${tok}” needs a unit, for example ${tok}px. Only 0 can be written without one.` };
      values.push({ n: 0, unit: 'rel' });
    } else if (u === '%') values.push({ n, unit: '%' });
    else values.push({ n: u === 'px' ? n : n * ROOT_PX, unit: 'px' });
  }
  return { values };
}

/** Expands 1–4 shorthand values to top-left, top-right, bottom-right, bottom-left. */
function expand<T>(v: T[]): [T, T, T, T] {
  const [a, b = a, c = a, d = b] = v as [T, T?, T?, T?];
  return [a, b as T, c as T, d as T];
}

/** Reads `border-radius: …;` or just its value, including the `a b c d / e f g h` form. */
export function parseBorderRadius(input: string): ParseRadiusResult {
  let text = input.trim();
  if (text === '') return { ok: false, message: 'Paste a border-radius value, for example 12px or 50% 20% / 10% 30%.' };
  text = text.replace(/^border-radius\s*:/i, '').replace(/!important\s*;?\s*$/i, '').replace(/;\s*$/, '').trim();
  if (/\b(var|calc|env|min|max|clamp)\(/i.test(text)) {
    return { ok: false, message: 'Values that use var(), calc(), env(), min(), max() or clamp() depend on the page and cannot be read here. Use plain numbers.' };
  }
  const parts = text.split('/');
  if (parts.length > 2) return { ok: false, message: 'There can be only one “/” in border-radius.' };
  const hs = parseList(parts[0] ?? '');
  if (hs.error) return { ok: false, message: hs.error };
  const vs = parts.length === 2 ? parseList(parts[1] ?? '') : hs;
  if (vs.error) return { ok: false, message: vs.error };
  const all = [...hs.values, ...vs.values];
  const units = new Set(all.filter((x) => x.unit !== 'rel').map((x) => x.unit));
  if (units.size > 1) return { ok: false, message: 'This value mixes px and %. The editor works in one unit at a time, so convert them to the same unit first.' };
  const unit: RadiusUnit = units.has('%') ? '%' : 'px';
  const h = expand(hs.values.map((x) => x.n));
  const v = expand(vs.values.map((x) => x.n));
  const notes: string[] = [];
  if (/(?:rem|em)\b/i.test(text)) notes.push(`rem and em were converted to px (1rem = ${ROOT_PX}px).`);
  const radii: Radii = {
    tl: { h: h[0], v: v[0] },
    tr: { h: h[1], v: v[1] },
    br: { h: h[2], v: v[2] },
    bl: { h: h[3], v: v[3] }
  };
  return { ok: true, radii, unit, notes };
}

export interface RadiusPreset {
  id: string;
  unit: RadiusUnit;
  radii: Radii;
}

export const RADIUS_PRESETS: RadiusPreset[] = [
  { id: 'rounded', unit: 'px', radii: uniform(12) },
  { id: 'pill', unit: 'px', radii: uniform(9999) },
  { id: 'circle', unit: '%', radii: uniform(50) },
  { id: 'tab', unit: 'px', radii: cornerRadii(16, 16, 0, 0) },
  { id: 'bubble', unit: 'px', radii: cornerRadii(20, 20, 20, 4) },
  { id: 'leaf', unit: '%', radii: cornerRadii(0, 70, 0, 70) },
  { id: 'blob', unit: '%', radii: { tl: { h: 30, v: 30 }, tr: { h: 70, v: 30 }, br: { h: 70, v: 70 }, bl: { h: 30, v: 70 } } }
];
