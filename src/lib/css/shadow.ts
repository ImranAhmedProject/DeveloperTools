import { type Rgba } from '@/lib/color/color';
import { checkColor, formatColor, type OutColor } from './color-text';

export interface ShadowLayer {
  x: number;
  y: number;
  blur: number;
  spread: number;
  /** The color as typed: hex, rgb(), hsl(), hwb(), oklch(), with or without alpha. */
  color: string;
  inset: boolean;
}

export type LengthUnit = 'px' | 'rem';

export const MAX_LAYERS = 8;
export const ROOT_PX = 16;

export const newLayer = (patch: Partial<ShadowLayer> = {}): ShadowLayer => ({ x: 0, y: 4, blur: 12, spread: 0, color: '#00000040', inset: false, ...patch });

const trim = (n: number): string => String(Math.round(n * 1000) / 1000);

/** A length: a bare 0 for zero, otherwise the number with its unit. */
function length(px: number, unit: LengthUnit): string {
  if (px === 0) return '0';
  return unit === 'rem' ? `${trim(px / ROOT_PX)}rem` : `${trim(px)}px`;
}

export interface ShadowProblem {
  index: number;
  message: string;
}

export type ShadowResult = { ok: true; value: string; notes: string[] } | { ok: false; message: string; problems: ShadowProblem[] };

/** One layer as CSS: `inset 0 4px 12px 0 #00000040`. Trailing zeros are left out when they change nothing. */
export function layerText(layer: ShadowLayer, color: Rgba, format: OutColor, unit: LengthUnit): string {
  const parts: string[] = [];
  if (layer.inset) parts.push('inset');
  parts.push(length(layer.x, unit), length(layer.y, unit));
  if (layer.blur !== 0 || layer.spread !== 0) parts.push(length(layer.blur, unit));
  if (layer.spread !== 0) parts.push(length(layer.spread, unit));
  parts.push(formatColor(color, format));
  return parts.join(' ');
}

/** The value of box-shadow for the layers (first layer sits on top, like in CSS). */
export function buildShadow(layers: ShadowLayer[], format: OutColor = 'hex', unit: LengthUnit = 'px'): ShadowResult {
  if (layers.length === 0) return { ok: false, message: 'Add at least one shadow layer.', problems: [] };
  if (layers.length > MAX_LAYERS) return { ok: false, message: `This tool allows at most ${MAX_LAYERS} layers.`, problems: [] };
  const problems: ShadowProblem[] = [];
  const parts: string[] = [];
  layers.forEach((layer, index) => {
    const color = checkColor(layer.color);
    if (!color.ok) {
      problems.push({ index, message: color.message });
      return;
    }
    const numbers = [layer.x, layer.y, layer.blur, layer.spread];
    if (numbers.some((n) => !Number.isFinite(n))) {
      problems.push({ index, message: 'Offsets, blur and spread must be numbers.' });
      return;
    }
    if (layer.blur < 0) {
      problems.push({ index, message: 'Blur cannot be negative.' });
      return;
    }
    parts.push(layerText(layer, color.color, format, unit));
  });
  if (problems.length > 0) {
    const first = problems[0];
    return { ok: false, message: first ? `Layer ${first.index + 1}: ${first.message}` : 'Check the layers.', problems };
  }
  const notes: string[] = [];
  if (layers.every((l) => checkColor(l.color).ok && (checkColor(l.color) as { ok: true; color: Rgba }).color.a === 0)) {
    notes.push('Every layer is fully transparent, so no shadow will be visible.');
  }
  if (layers.some((l) => l.inset) && layers.some((l) => !l.inset)) {
    notes.push('Inset layers draw inside the box and normal layers outside it. Both are listed in one declaration.');
  }
  return { ok: true, value: parts.join(', '), notes };
}

/** The finished declaration. Several layers are written one per line so the result stays readable. */
export function shadowDeclaration(value: string): string {
  const layers = splitTopLevel(value, ',');
  if (layers.length <= 1) return `box-shadow: ${value};`;
  return `box-shadow:\n  ${layers.map((l) => l.trim()).join(',\n  ')};`;
}

/** Splits at a separator that is not inside parentheses. */
export function splitTopLevel(text: string, sep: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '(') depth++;
    else if (ch === ')') depth = Math.max(0, depth - 1);
    else if (ch === sep && depth === 0) {
      out.push(text.slice(start, i));
      start = i + 1;
    }
  }
  out.push(text.slice(start));
  return out;
}

function tokens(text: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let cur = '';
  for (const ch of text) {
    if (ch === '(') depth++;
    if (ch === ')') depth = Math.max(0, depth - 1);
    if (/\s/.test(ch) && depth === 0) {
      if (cur) out.push(cur);
      cur = '';
    } else cur += ch;
  }
  if (cur) out.push(cur);
  return out;
}

const LENGTH = /^([+-]?(?:\d+\.?\d*|\.\d+))(px|rem|em|pt)?$/i;

function toPx(token: string): number | null {
  const m = LENGTH.exec(token);
  if (!m) return null;
  const n = Number(m[1]);
  const unit = (m[2] ?? '').toLowerCase();
  if (unit === '') return n === 0 ? 0 : null;
  if (unit === 'px') return n;
  if (unit === 'rem' || unit === 'em') return n * ROOT_PX;
  if (unit === 'pt') return (n * 4) / 3;
  return null;
}

export type ParseShadowResult = { ok: true; layers: ShadowLayer[]; notes: string[] } | { ok: false; message: string };

/** Reads an existing box-shadow value (or a whole `box-shadow: …;` declaration) into editable layers. */
export function parseBoxShadow(input: string): ParseShadowResult {
  let text = input.trim();
  if (text === '') return { ok: false, message: 'Paste a box-shadow value, for example 0 4px 12px rgba(0, 0, 0, 0.25).' };
  text = text.replace(/^box-shadow\s*:/i, '').replace(/!important\s*;?\s*$/i, '').replace(/;\s*$/, '').trim();
  if (/^none$/i.test(text)) return { ok: false, message: '“none” means no shadow. Press “Add layer” to start a shadow.' };
  if (/\b(var|calc|env|min|max|clamp)\(/i.test(text)) {
    return { ok: false, message: 'Values that use var(), calc(), env(), min(), max() or clamp() cannot be read here, because they depend on the page. Use plain numbers and colors.' };
  }
  const raw = splitTopLevel(text, ',');
  if (raw.length > MAX_LAYERS) return { ok: false, message: `This tool allows at most ${MAX_LAYERS} layers, and the value has ${raw.length}.` };
  const layers: ShadowLayer[] = [];
  const notes: string[] = [];
  for (let i = 0; i < raw.length; i++) {
    const where = raw.length > 1 ? `Layer ${i + 1}: ` : '';
    const toks = tokens(raw[i] ?? '');
    if (toks.length === 0) return { ok: false, message: `${where}This layer is empty. Remove the extra comma.` };
    let inset = false;
    const rest: string[] = [];
    for (const tok of toks) {
      if (/^inset$/i.test(tok)) {
        if (inset) return { ok: false, message: `${where}“inset” appears twice.` };
        inset = true;
      } else rest.push(tok);
    }
    const nums: number[] = [];
    const colorTokens: string[] = [];
    const kinds: Array<'L' | 'C'> = [];
    for (const tok of rest) {
      const px = toPx(tok);
      if (px !== null) {
        nums.push(px);
        kinds.push('L');
        if (/(?:rem|em|pt)$/i.test(tok)) notes.push(`${where}${tok} was converted to px (1rem = ${ROOT_PX}px).`);
      } else {
        colorTokens.push(tok);
        kinds.push('C');
      }
    }
    const first = kinds.indexOf('L');
    const last = kinds.lastIndexOf('L');
    if (first !== -1 && kinds.slice(first, last + 1).includes('C')) {
      return { ok: false, message: `${where}Write the lengths together (x y blur spread) with the color before or after them, not in between.` };
    }
    if (nums.length < 2) return { ok: false, message: `${where}A shadow needs at least a horizontal and a vertical offset, for example 2px 4px.` };
    if (nums.length > 4) return { ok: false, message: `${where}A shadow takes at most four lengths (x, y, blur, spread), and this one has ${nums.length}.` };
    if (colorTokens.length > 1) return { ok: false, message: `${where}Could not read “${colorTokens.join(' ')}”. Write the color as one value, such as #00000040 or rgb(0 0 0 / 25%).` };
    const colorText = colorTokens[0] ?? '#000000';
    if (colorTokens.length === 0) notes.push(`${where}No color was given. CSS then uses the text color, so black is assumed here.`);
    const color = checkColor(colorText);
    if (!color.ok) return { ok: false, message: `${where}${color.message}` };
    const blur = nums[2] ?? 0;
    if (blur < 0) return { ok: false, message: `${where}Blur cannot be negative.` };
    layers.push({ x: nums[0] ?? 0, y: nums[1] ?? 0, blur, spread: nums[3] ?? 0, color: colorText, inset });
  }
  return { ok: true, layers, notes };
}

/** Alpha of a layer's color (1 when the color cannot be read). */
export function layerAlpha(layer: ShadowLayer): number | null {
  const c = checkColor(layer.color);
  return c.ok ? c.color.a : null;
}

/** The layer with its color's alpha replaced (the color is rewritten as hex). Unreadable colors are left alone. */
export function withAlpha(layer: ShadowLayer, alpha: number): ShadowLayer {
  const c = checkColor(layer.color);
  if (!c.ok) return layer;
  return { ...layer, color: formatColor({ ...c.color, a: Math.min(1, Math.max(0, alpha)) }, 'hex') };
}

export const SHADOW_PRESETS: Array<{ id: string; layers: ShadowLayer[] }> = [
  { id: 'subtle', layers: [newLayer({ x: 0, y: 1, blur: 2, color: '#00000014' }), newLayer({ x: 0, y: 1, blur: 3, color: '#0000001f' })] },
  { id: 'card', layers: [newLayer({ x: 0, y: 4, blur: 6, spread: -1, color: '#0000001a' }), newLayer({ x: 0, y: 2, blur: 4, spread: -2, color: '#0000001a' })] },
  { id: 'floating', layers: [newLayer({ x: 0, y: 20, blur: 25, spread: -5, color: '#0000001f' }), newLayer({ x: 0, y: 8, blur: 10, spread: -6, color: '#0000001a' })] },
  {
    id: 'layered',
    layers: [1, 2, 4, 8, 16].map((n) => newLayer({ x: 0, y: n, blur: n, spread: 0, color: '#00000014' }))
  },
  { id: 'inner', layers: [newLayer({ x: 0, y: 2, blur: 4, inset: true, color: '#00000033' })] },
  { id: 'hard', layers: [newLayer({ x: 6, y: 6, blur: 0, color: '#111827' })] },
  { id: 'glow', layers: [newLayer({ x: 0, y: 0, blur: 24, spread: 2, color: '#6366f18c' })] },
  { id: 'ring', layers: [newLayer({ x: 0, y: 0, blur: 0, spread: 3, color: '#3b82f680' })] }
];
