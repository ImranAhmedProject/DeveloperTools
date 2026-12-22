/**
 * QR code encoding and drawing helpers. The symbol itself (data, error correction, masks) comes from the `qrcode` package; everything
 * the tool shows — the SVG, the PNG pixels, the size and colour checks — is made here from the module matrix. Pure functions, no network.
 */
import { create } from 'qrcode';
import { contrast, luminance, parseColor } from '@/lib/color/color';

export type Ecc = 'L' | 'M' | 'Q' | 'H';
export const ECC_LEVELS: readonly Ecc[] = ['L', 'M', 'Q', 'H'];

/** Approximate share of the symbol that can be damaged or covered and still be read. */
export const ECC_RECOVERY: Record<Ecc, string> = { L: '7%', M: '15%', Q: '25%', H: '30%' };

/** Bytes of ordinary text (byte mode) that fit the largest symbol, version 40, per level. Digits-only and capital-letter text fit more. */
export const BYTE_CAPACITY: Record<Ecc, number> = { L: 2953, M: 2331, Q: 1663, H: 1273 };

export const MAX_MARGIN = 20;
export const MIN_PIXELS = 64;
export const MAX_PIXELS = 4096;

export interface QrSymbol {
  /** Modules per side, without the quiet zone. */
  size: number;
  /** 1 (21 × 21 modules) to 40 (177 × 177). */
  version: number;
  ecc: Ecc;
  /** Row by row, 1 = dark. */
  modules: Uint8Array;
  /** UTF-8 length of the text. */
  bytes: number;
  /** The encoding modes used: Numeric, Alphanumeric and Byte. */
  modes: string[];
}

export type QrResult = { ok: true; symbol: QrSymbol } | { ok: false; error: string };

const utf8Length = (text: string): number => new TextEncoder().encode(text).length;

function modeNames(segments: unknown): string[] {
  if (!Array.isArray(segments)) return [];
  const names = new Set<string>();
  for (const seg of segments as Array<{ mode?: unknown }>) {
    const mode = seg.mode;
    if (typeof mode === 'string') names.add(mode);
    else if (mode && typeof mode === 'object' && typeof (mode as { id?: unknown }).id === 'string') names.add((mode as { id: string }).id);
  }
  return [...names];
}

/** Makes the symbol for the text. Non-ASCII text is written as UTF-8. */
export function encodeQr(text: string, ecc: Ecc): QrResult {
  if (text === '') return { ok: false, error: 'There is nothing to put in the code yet.' };
  const bytes = utf8Length(text);
  try {
    const qr = create(text, { errorCorrectionLevel: ecc });
    return {
      ok: true,
      symbol: { size: qr.modules.size, version: qr.version, ecc, modules: Uint8Array.from(qr.modules.data as ArrayLike<number>, (v) => (v ? 1 : 0)), bytes, modes: modeNames(qr.segments) }
    };
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    if (/too big/i.test(message)) {
      const lower = ecc === 'L' ? '' : ' or choose a lower error-correction level';
      return { ok: false, error: `Too much data for a QR code: ${bytes.toLocaleString('en')} bytes do not fit at level ${ecc} (about ${BYTE_CAPACITY[ecc].toLocaleString('en')} bytes of ordinary text, more for digits only). Shorten the text${lower}.` };
    }
    return { ok: false, error: `The code could not be made: ${message}` };
  }
}

/** The size of one side in modules, quiet zone included. */
export const totalModules = (symbol: QrSymbol, margin: number): number => symbol.size + margin * 2;

/**
 * Draws the dark modules as one path of horizontal runs, in module units, quiet zone included.
 * Joining neighbours in a row keeps the file small and avoids hairline gaps between modules.
 */
export function qrPath(symbol: QrSymbol, margin: number): string {
  const { size, modules } = symbol;
  const parts: string[] = [];
  for (let y = 0; y < size; y++) {
    let x = 0;
    while (x < size) {
      if (modules[y * size + x] === 1) {
        let end = x + 1;
        while (end < size && modules[y * size + end] === 1) end++;
        parts.push(`M${x + margin} ${y + margin}h${end - x}v1h${x - end}z`);
        x = end;
      } else x++;
    }
  }
  return parts.join('');
}

export interface SvgOptions {
  margin: number;
  /** `#rrggbb` */
  foreground: string;
  /** `#rrggbb`, or null for a transparent background. */
  background: string | null;
  /** Adds width and height. Without it the SVG scales to its container. */
  pixels?: number;
  /** Adds `role="img"` and a title, for pages. Left out of downloaded files. */
  title?: string;
}

const escapeXml = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function qrSvg(symbol: QrSymbol, o: SvgOptions): string {
  const total = totalModules(symbol, o.margin);
  const dims = o.pixels ? ` width="${o.pixels}" height="${o.pixels}"` : '';
  const label = o.title ? ` role="img" aria-label="${escapeXml(o.title)}"` : '';
  const background = o.background ? `<rect width="${total}" height="${total}" fill="${o.background}"/>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}"${dims}${label} shape-rendering="crispEdges">${background}<path fill="${o.foreground}" d="${qrPath(symbol, o.margin)}"/></svg>`;
}

/**
 * Whole pixels per module, so every module is the same size and edges stay sharp. Returns the closest size not above the request
 * (at least one pixel per module).
 */
export function pixelLayout(symbol: QrSymbol, margin: number, requested: number): { scale: number; total: number; pixels: number } {
  const total = totalModules(symbol, margin);
  const scale = Math.max(1, Math.floor(requested / total));
  return { scale, total, pixels: total * scale };
}

/** Draws the symbol on a canvas the size of `pixelLayout`. `background` null leaves it transparent. */
export function drawQr(ctx: CanvasRenderingContext2D, symbol: QrSymbol, o: { margin: number; scale: number; foreground: string; background: string | null }): void {
  const total = totalModules(symbol, o.margin);
  ctx.clearRect(0, 0, total * o.scale, total * o.scale);
  if (o.background) {
    ctx.fillStyle = o.background;
    ctx.fillRect(0, 0, total * o.scale, total * o.scale);
  }
  ctx.fillStyle = o.foreground;
  const { size, modules } = symbol;
  for (let y = 0; y < size; y++) {
    let x = 0;
    while (x < size) {
      if (modules[y * size + x] === 1) {
        let end = x + 1;
        while (end < size && modules[y * size + end] === 1) end++;
        ctx.fillRect((x + o.margin) * o.scale, (y + o.margin) * o.scale, (end - x) * o.scale, o.scale);
        x = end;
      } else x++;
    }
  }
}

/** `#rgb` or `#rrggbb` (the # is optional) to `#rrggbb`, or null. */
export function normalizeHex(input: string): string | null {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(input.trim());
  if (!m) return null;
  const hex = (m[1] as string).toLowerCase();
  return `#${hex.length === 3 ? [...hex].map((c) => c + c).join('') : hex}`;
}

export interface ColorCheck {
  /** Things that will probably stop the code being read. */
  warnings: string[];
  ratio: number | null;
}

/** Checks that the colours leave a code scanners can read: dark modules on a light background with enough contrast. */
export function checkColors(foreground: string, background: string | null): ColorCheck {
  const fg = parseColor(foreground);
  const bg = background === null ? null : parseColor(background);
  if (!fg.ok || (bg && !bg.ok)) return { warnings: [], ratio: null };
  const warnings: string[] = [];
  if (bg === null) {
    warnings.push('With a transparent background the code is only as readable as the surface it is placed on. Put it on a plain light surface.');
    return { warnings, ratio: null };
  }
  if (!bg.ok) return { warnings, ratio: null };
  const ratio = contrast(fg.color, bg.color).ratio;
  if (luminance(fg.color) > luminance(bg.color)) warnings.push('The modules are lighter than the background. Many scanners cannot read a light-on-dark code. Use dark modules on a light background.');
  if (ratio < 3) warnings.push(`The contrast is low (${ratio.toFixed(1)} to 1). Scanners may not read the code. Use a darker foreground on a lighter background.`);
  return { warnings, ratio };
}
