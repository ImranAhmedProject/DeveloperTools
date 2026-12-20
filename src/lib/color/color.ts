/**
 * Color parsing, conversion and contrast checks for the color tools. Pure functions (unit-tested in color.test.ts).
 *
 * Everything works in sRGB. Accepted input: hex (3, 4, 6 or 8 digits), rgb()/rgba(), hsl()/hsla(), hwb(), oklch() and `transparent`, in the
 * old comma syntax and in the CSS Color Level 4 space syntax (`rgb(255 87 51 / 50%)`). Color names (`tomato`) are not supported.
 */

/** Red, green and blue are 0–255 (may be fractional), alpha is 0–1. */
export interface Rgba {
  r: number;
  g: number;
  b: number;
  a: number;
}

export type ColorFormat = 'hex' | 'rgb' | 'hsl' | 'hwb' | 'oklch' | 'transparent';

export type ParseResult = { ok: true; color: Rgba; format: ColorFormat; notes: string[] } | { ok: false; message: string; hint?: string };

export interface ParseOptions {
  /** Read `ff5733` (no #) as hex. Off by default so plain numbers are never mistaken for colors. */
  bareHex?: boolean;
}

export const WHITE: Rgba = { r: 255, g: 255, b: 255, a: 1 };
export const BLACK: Rgba = { r: 0, g: 0, b: 0, a: 1 };

const clamp = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, n));
const wrapDeg = (h: number): number => ((h % 360) + 360) % 360;

/* ------------------------------------------------------------------------------------------------- number formatting */

/** `12.50` → `12.5`, `-0` → `0`. */
export function trimNumber(n: number, digits: number): string {
  if (!Number.isFinite(n)) return '0';
  const s = n.toFixed(digits);
  const trimmed = s.includes('.') ? s.replace(/\.?0+$/, '') : s;
  return trimmed === '-0' || trimmed === '' ? '0' : trimmed;
}

/* ------------------------------------------------------------------------------------------------- parsing */

const NUMBER = String.raw`[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?`;
const COMPONENT = new RegExp(`^(${NUMBER})(%|deg|grad|rad|turn)?$`, 'i');

interface Component {
  value: number;
  unit: '' | '%' | 'deg' | 'grad' | 'rad' | 'turn';
  none: boolean;
}

function component(token: string): Component | null {
  if (token.toLowerCase() === 'none') return { value: 0, unit: '', none: true };
  const m = COMPONENT.exec(token);
  if (!m) return null;
  const value = Number(m[1]);
  if (!Number.isFinite(value)) return null;
  return { value, unit: ((m[2] ?? '').toLowerCase() as Component['unit']), none: false };
}

/** An angle in degrees. A bare number is degrees. */
function hueOf(c: Component): number | null {
  switch (c.unit) {
    case '':
    case 'deg':
      return wrapDeg(c.value);
    case 'grad':
      return wrapDeg((c.value * 360) / 400);
    case 'rad':
      return wrapDeg((c.value * 180) / Math.PI);
    case 'turn':
      return wrapDeg(c.value * 360);
    default:
      return null;
  }
}

const fail = (message: string, hint?: string): ParseResult => (hint === undefined ? { ok: false, message } : { ok: false, message, hint });
const SUPPORTED = 'Use a hex value such as #ff5733, or rgb(), hsl(), hwb() or oklch().';

function parseHex(digits: string, original: string): ParseResult {
  if (!/^[0-9a-f]*$/i.test(digits)) {
    const bad = [...digits].find((ch) => !/[0-9a-f]/i.test(ch)) ?? '?';
    return fail(`“${original}” is not a hex color: “${bad}” is not a hex digit.`, 'Hex digits are 0–9 and a–f.');
  }
  if (![3, 4, 6, 8].includes(digits.length)) {
    return fail(`A hex color has 3, 4, 6 or 8 digits, but “${original}” has ${digits.length}.`, '3 digits is short for 6 (#f80 = #ff8800); 4 and 8 digits add transparency (#f808, #ff880088).');
  }
  const full = digits.length <= 4 ? [...digits].map((ch) => ch + ch).join('') : digits;
  const n = (i: number): number => parseInt(full.slice(i, i + 2), 16);
  return { ok: true, color: { r: n(0), g: n(2), b: n(4), a: full.length === 8 ? n(6) / 255 : 1 }, format: 'hex', notes: [] };
}

interface Split {
  parts: string[];
  alpha: string | null;
  legacy: boolean;
  /** How many values the text holds (the alpha counts). */
  given: number;
}

function splitArguments(body: string): Split | string {
  if (body.includes(',')) {
    if (body.includes('/')) return 'Use either commas or spaces with a “/” before the alpha value, not both.';
    const all = body.split(',').map((p) => p.trim());
    if (all.some((p) => p === '')) return 'One of the values is empty.';
    return { parts: all.slice(0, 3), alpha: all[3] ?? null, legacy: true, given: all.length };
  }
  const slash = body.split('/');
  if (slash.length > 2) return 'Only one “/” is allowed, before the alpha value.';
  const parts = (slash[0] ?? '').trim().split(/\s+/).filter((p) => p !== '');
  const alpha = slash.length === 2 ? (slash[1] ?? '').trim() : null;
  if (alpha === '') return 'There is nothing after the “/”.';
  return { parts, alpha, legacy: false, given: parts.length };
}

function alphaOf(token: string | null, notes: string[]): number | string {
  if (token === null) return 1;
  const c = component(token);
  if (!c || (c.unit !== '' && c.unit !== '%')) return `“${token}” is not a valid alpha value. Use a number from 0 to 1 or a percentage.`;
  if (c.none) return 0;
  const a = c.unit === '%' ? c.value / 100 : c.value;
  if (a < 0 || a > 1) notes.push(`The alpha value ${token} is outside 0–1 and was clamped.`);
  return clamp(a, 0, 1);
}

const EXAMPLE: Record<string, string> = {
  rgb: 'For example rgb(255, 87, 51) or rgb(255 87 51 / 50%).',
  hsl: 'For example hsl(11, 100%, 60%) or hsl(11 100% 60% / 50%).',
  hwb: 'For example hwb(11 20% 0%).',
  oklch: 'For example oklch(0.68 0.2 34).'
};

function parseFunction(name: string, body: string): ParseResult {
  const lower = name.toLowerCase();
  const family = lower === 'rgba' ? 'rgb' : lower === 'hsla' ? 'hsl' : lower;
  if (!['rgb', 'hsl', 'hwb', 'oklch'].includes(family)) return fail(`“${name}()” is not supported here.`, SUPPORTED);
  const split = splitArguments(body);
  if (typeof split === 'string') return fail(`${family}(): ${split}`);
  const { parts, alpha: alphaToken, legacy, given } = split;
  if (legacy ? given < 3 || given > 4 : parts.length !== 3) {
    return fail(`${family}() needs 3 values and an optional alpha, but ${given} ${given === 1 ? 'was' : 'were'} given.`, EXAMPLE[family]);
  }
  const notes: string[] = [];
  const comps = parts.map(component);
  const badIndex = comps.findIndex((c) => c === null);
  if (badIndex >= 0) return fail(`“${parts[badIndex]}” is not a valid ${family}() value.`, 'Values are numbers, optionally with %, or the word none.');
  const [c1, c2, c3] = comps as [Component, Component, Component];
  const alpha = alphaOf(alphaToken, notes);
  if (typeof alpha === 'string') return fail(alpha);

  if (family === 'oklch') return parseOklch(parts, [c1, c2, c3], alpha, notes);

  if (family === 'rgb') {
    const channel = (c: Component, label: string): number | string => {
      if (c.unit !== '' && c.unit !== '%') return `The ${label} value must be a number or a percentage.`;
      const v = c.unit === '%' ? (c.value * 255) / 100 : c.value;
      if (v < 0 || v > 255) notes.push('A value outside the range 0–255 (or 0%–100%) was clamped, as browsers do.');
      return clamp(v, 0, 255);
    };
    const r = channel(c1, 'red');
    const g = channel(c2, 'green');
    const b = channel(c3, 'blue');
    const err = [r, g, b].find((v) => typeof v === 'string');
    if (typeof err === 'string') return fail(err);
    return { ok: true, color: { r: r as number, g: g as number, b: b as number, a: alpha }, format: 'rgb', notes: [...new Set(notes)] };
  }

  const h = hueOf(c1);
  if (h === null) return fail(`The hue must be an angle (a number, deg, grad, rad or turn), not “${parts[0]}”.`);
  const pct = (c: Component, label: string): number | string => {
    if (c.unit !== '' && c.unit !== '%') return `The ${label} must be a percentage.`;
    if (c.value < 0 || c.value > 100) notes.push('A percentage outside 0%–100% was clamped.');
    return clamp(c.value, 0, 100);
  };
  const x = pct(c2, family === 'hsl' ? 'saturation' : 'whiteness');
  const y = pct(c3, family === 'hsl' ? 'lightness' : 'blackness');
  const err = [x, y].find((v) => typeof v === 'string');
  if (typeof err === 'string') return fail(err);
  const rgb = family === 'hsl' ? hslToRgb(h, x as number, y as number) : hwbToRgb(h, x as number, y as number);
  return { ok: true, color: { ...rgb, a: alpha }, format: family === 'hsl' ? 'hsl' : 'hwb', notes: [...new Set(notes)] };
}

function parseOklch(parts: string[], comps: [Component, Component, Component], alpha: number, notes: string[]): ParseResult {
  const [lc, cc, hc] = comps;
  if ((lc.unit !== '' && lc.unit !== '%') || (cc.unit !== '' && cc.unit !== '%')) return fail('In oklch() the lightness and chroma are numbers or percentages.');
  const hue = hueOf(hc);
  if (hue === null) return fail(`The hue must be an angle (a number, deg, grad, rad or turn), not “${parts[2]}”.`);
  const L = clamp(lc.unit === '%' ? lc.value / 100 : lc.value, 0, 1);
  const C = Math.max(0, cc.unit === '%' ? (cc.value / 100) * 0.4 : cc.value);
  const lin = oklabToLinear(L, C * Math.cos((hue * Math.PI) / 180), C * Math.sin((hue * Math.PI) / 180));
  const inGamut = lin.every((v) => v >= -0.0005 && v <= 1.0005);
  if (!inGamut) notes.push('This oklch() color is outside the sRGB range. It was clipped to the nearest color a screen can show, so it will look less vivid.');
  const [r, g, b] = lin.map((v) => clamp(fromLinear(clamp(v, 0, 1)), 0, 255)) as [number, number, number];
  return { ok: true, color: { r, g, b, a: alpha }, format: 'oklch', notes };
}

/** Reads one color. Returns a specific, human-readable error when the text is not a color. */
export function parseColor(input: string, options: ParseOptions = {}): ParseResult {
  const text = input.trim().replace(/;+$/, '').trim();
  if (text === '') return fail('There is no color to read.');
  if (text.toLowerCase() === 'transparent') return { ok: true, color: { r: 0, g: 0, b: 0, a: 0 }, format: 'transparent', notes: [] };
  if (text.startsWith('#')) return parseHex(text.slice(1), text);
  const fn = /^([a-z][a-z0-9-]*)\(([^]*)\)$/i.exec(text);
  if (fn) return parseFunction(fn[1] as string, fn[2] as string);
  if (/^[a-z][a-z0-9-]*\(/i.test(text)) return fail('The color has an opening “(” but no closing “)”, or has text after it.', 'Write one color per line, for example rgb(255, 87, 51).');
  if (options.bareHex && /^[0-9a-f]+$/i.test(text)) return parseHex(text, text);
  if (/^[+-]?\d/.test(text)) {
    return fail(`“${text}” is not a color.`, options.bareHex ? SUPPORTED : 'A hex color starts with #. ' + SUPPORTED);
  }
  if (text.toLowerCase() === 'currentcolor') return fail('“currentColor” is not a fixed color: it takes whatever text color is in use.', SUPPORTED);
  if (/^[a-z]+$/i.test(text)) return fail(`“${text}” was not understood as a color.`, `Color names are not supported yet. ${SUPPORTED}`);
  return fail(`“${text.length > 40 ? `${text.slice(0, 37)}…` : text}” is not a color.`, SUPPORTED);
}

/* ------------------------------------------------------------------------------------------------- conversions */

export interface Hsl {
  /** Degrees, 0–360. */
  h: number;
  /** Percent, 0–100. */
  s: number;
  /** Percent, 0–100. */
  l: number;
}

export interface Hwb {
  h: number;
  /** Whiteness, percent. */
  w: number;
  /** Blackness, percent. */
  b: number;
}

export interface Oklch {
  /** Lightness 0–1. */
  l: number;
  /** Chroma, roughly 0–0.4 for colors a screen can show. */
  c: number;
  /** Degrees, 0–360. */
  h: number;
}

export function rgbToHsl({ r, g, b }: Pick<Rgba, 'r' | 'g' | 'b'>): Hsl {
  const R = r / 255;
  const G = g / 255;
  const B = b / 255;
  const max = Math.max(R, G, B);
  const min = Math.min(R, G, B);
  const d = max - min;
  const l = (max + min) / 2;
  if (d === 0) return { h: 0, s: 0, l: l * 100 };
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === R ? (G - B) / d + (G < B ? 6 : 0) : max === G ? (B - R) / d + 2 : (R - G) / d + 4;
  return { h: wrapDeg(h * 60), s: s * 100, l: l * 100 };
}

/** `s` and `l` are percentages (0–100). */
export function hslToRgb(h: number, s: number, l: number): Pick<Rgba, 'r' | 'g' | 'b'> {
  const S = clamp(s, 0, 100) / 100;
  const L = clamp(l, 0, 100) / 100;
  const c = (1 - Math.abs(2 * L - 1)) * S;
  const hp = wrapDeg(h) / 60;
  const x = c * (1 - Math.abs((hp % 2) - 1));
  const [r1, g1, b1] = hp < 1 ? [c, x, 0] : hp < 2 ? [x, c, 0] : hp < 3 ? [0, c, x] : hp < 4 ? [0, x, c] : hp < 5 ? [x, 0, c] : [c, 0, x];
  const m = L - c / 2;
  return { r: (r1 + m) * 255, g: (g1 + m) * 255, b: (b1 + m) * 255 };
}

export function rgbToHwb(c: Pick<Rgba, 'r' | 'g' | 'b'>): Hwb {
  const { h } = rgbToHsl(c);
  return { h, w: (Math.min(c.r, c.g, c.b) / 255) * 100, b: (1 - Math.max(c.r, c.g, c.b) / 255) * 100 };
}

/** `w` and `b` are percentages (0–100). */
export function hwbToRgb(h: number, w: number, b: number): Pick<Rgba, 'r' | 'g' | 'b'> {
  const W = clamp(w, 0, 100) / 100;
  const B = clamp(b, 0, 100) / 100;
  if (W + B >= 1) {
    const gray = (W / (W + B)) * 255;
    return { r: gray, g: gray, b: gray };
  }
  const base = hslToRgb(h, 100, 50);
  const f = (v: number): number => (v / 255) * (1 - W - B) * 255 + W * 255;
  return { r: f(base.r), g: f(base.g), b: f(base.b) };
}

const toLinear = (v: number): number => {
  const c = v / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
const fromLinear = (v: number): number => 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);

/** Björn Ottosson's Oklab: linear-light sRGB → L, a, b. */
function linearToOklab(r: number, g: number, b: number): [number, number, number] {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}

function oklabToLinear(L: number, a: number, b: number): [number, number, number] {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
}

export function rgbToOklch({ r, g, b }: Pick<Rgba, 'r' | 'g' | 'b'>): Oklch {
  const [L, a, bb] = linearToOklab(toLinear(r), toLinear(g), toLinear(b));
  const c = Math.hypot(a, bb);
  return { l: L, c, h: c < 1e-4 ? 0 : wrapDeg((Math.atan2(bb, a) * 180) / Math.PI) };
}

/* ------------------------------------------------------------------------------------------------- formatting */

const byte = (n: number): number => Math.round(clamp(n, 0, 255));
const alphaText = (a: number): string => trimNumber(clamp(a, 0, 1), 3);

export interface HexOptions {
  upper?: boolean;
  /** Use #abc when every pair repeats a digit. */
  short?: boolean;
  /** `auto` adds the alpha pair only when the color is not fully opaque. */
  alpha?: 'auto' | 'always' | 'never';
}

export function toHex(c: Rgba, o: HexOptions = {}): string {
  const alphaByte = Math.round(clamp(c.a, 0, 1) * 255);
  const mode = o.alpha ?? 'auto';
  const withAlpha = mode === 'always' || (mode === 'auto' && alphaByte < 255);
  let digits = [byte(c.r), byte(c.g), byte(c.b), ...(withAlpha ? [alphaByte] : [])].map((n) => n.toString(16).padStart(2, '0')).join('');
  if (o.short && digits.length >= 6 && /^(?:(.)\1){3,4}$/.test(digits)) digits = [...digits].filter((_, i) => i % 2 === 0).join('');
  return `#${o.upper ? digits.toUpperCase() : digits}`;
}

export type FunctionSyntax = 'comma' | 'space';

export function toRgb(c: Rgba, syntax: FunctionSyntax = 'comma'): string {
  const [r, g, b] = [byte(c.r), byte(c.g), byte(c.b)];
  const opaque = Math.round(clamp(c.a, 0, 1) * 1000) >= 1000;
  if (syntax === 'space') return opaque ? `rgb(${r} ${g} ${b})` : `rgb(${r} ${g} ${b} / ${alphaText(c.a)})`;
  return opaque ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${alphaText(c.a)})`;
}

export function toHsl(c: Rgba, syntax: FunctionSyntax = 'comma', digits = 0): string {
  const { h, s, l } = rgbToHsl(c);
  const [H, S, L] = [trimNumber(h, digits), `${trimNumber(s, digits)}%`, `${trimNumber(l, digits)}%`];
  const opaque = Math.round(clamp(c.a, 0, 1) * 1000) >= 1000;
  if (syntax === 'space') return opaque ? `hsl(${H} ${S} ${L})` : `hsl(${H} ${S} ${L} / ${alphaText(c.a)})`;
  return opaque ? `hsl(${H}, ${S}, ${L})` : `hsla(${H}, ${S}, ${L}, ${alphaText(c.a)})`;
}

export function toHwb(c: Rgba, digits = 0): string {
  const { h, w, b } = rgbToHwb(c);
  const opaque = Math.round(clamp(c.a, 0, 1) * 1000) >= 1000;
  const core = `${trimNumber(h, digits)} ${trimNumber(w, digits)}% ${trimNumber(b, digits)}%`;
  return opaque ? `hwb(${core})` : `hwb(${core} / ${alphaText(c.a)})`;
}

export function toOklch(c: Rgba): string {
  const { l, c: chroma, h } = rgbToOklch(c);
  const opaque = Math.round(clamp(c.a, 0, 1) * 1000) >= 1000;
  const core = `${trimNumber(l, 3)} ${trimNumber(chroma, 3)} ${trimNumber(h, 1)}`;
  return opaque ? `oklch(${core})` : `oklch(${core} / ${alphaText(c.a)})`;
}

/* ------------------------------------------------------------------------------------------------- contrast and palettes */

/** `top` painted over `bottom` (standard alpha compositing). */
export function over(top: Rgba, bottom: Rgba): Rgba {
  const a = top.a + bottom.a * (1 - top.a);
  if (a <= 0) return { r: 0, g: 0, b: 0, a: 0 };
  const ch = (t: number, b: number): number => (t * top.a + b * bottom.a * (1 - top.a)) / a;
  return { r: ch(top.r, bottom.r), g: ch(top.g, bottom.g), b: ch(top.b, bottom.b), a };
}

/** WCAG 2.x relative luminance, 0 (black) to 1 (white). */
export function luminance({ r, g, b }: Pick<Rgba, 'r' | 'g' | 'b'>): number {
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

export interface Contrast {
  /** 1 to 21, not rounded. */
  ratio: number;
  aaNormal: boolean;
  aaLarge: boolean;
  aaaNormal: boolean;
  aaaLarge: boolean;
  /** 3:1, the WCAG 2.1 minimum for icons, borders and other interface parts. */
  graphics: boolean;
}

/** A background that is not opaque is first painted over white; a see-through text color over that background. */
export function contrast(text: Rgba, background: Rgba): Contrast {
  const bg = over(background, WHITE);
  const fg = over(text, bg);
  const [hi, lo] = [Math.max(luminance(fg), luminance(bg)), Math.min(luminance(fg), luminance(bg))];
  const ratio = (hi + 0.05) / (lo + 0.05);
  return { ratio, aaNormal: ratio >= 4.5, aaLarge: ratio >= 3, aaaNormal: ratio >= 7, aaaLarge: ratio >= 4.5, graphics: ratio >= 3 };
}

/**
 * The ratio with two decimals, rounded as other checkers do, except that it is cut instead of rounded up when rounding would reach a
 * pass mark the color does not actually meet: 4.499 must not be shown as 4.50, because it fails the 4.5 rule.
 */
export function ratioText(ratio: number): string {
  const rounded = Math.round(ratio * 100) / 100;
  const crosses = [3, 4.5, 7].some((mark) => ratio < mark && rounded >= mark);
  return (crosses ? Math.floor(ratio * 100) / 100 : rounded).toFixed(2);
}

export function mix(a: Rgba, b: Rgba, t: number): Rgba {
  const k = clamp(t, 0, 1);
  return { r: a.r + (b.r - a.r) * k, g: a.g + (b.g - a.g) * k, b: a.b + (b.b - a.b) * k, a: a.a + (b.a - a.a) * k };
}

/** `steps` evenly spaced mixes of the color with white (never reaching pure white). */
export const tints = (c: Rgba, steps = 9): Rgba[] => Array.from({ length: steps }, (_, i) => mix(c, WHITE, (i + 1) / (steps + 1)));
/** `steps` evenly spaced mixes of the color with black (never reaching pure black). */
export const shades = (c: Rgba, steps = 9): Rgba[] => Array.from({ length: steps }, (_, i) => mix(c, BLACK, (i + 1) / (steps + 1)));

/** Black or white, whichever reads better on the color. */
export const readableOn = (c: Rgba): 'black' | 'white' => (contrast(BLACK, c).ratio >= contrast(WHITE, c).ratio ? 'black' : 'white');
