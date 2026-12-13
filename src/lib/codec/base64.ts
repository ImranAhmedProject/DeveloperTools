/** Base64 (RFC 4648) on bytes. Unlike btoa/atob this works with any bytes and, via TextEncoder, with all of Unicode. */

const STANDARD = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const URL_SAFE = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

export interface Base64EncodeOptions {
  /** Use the URL- and filename-safe alphabet ("-" and "_" instead of "+" and "/"). */
  urlSafe?: boolean;
  /** Append "=" padding (default true). */
  padding?: boolean;
  /** Insert a line break every N characters (MIME uses 76). 0 or undefined = one line. */
  lineLength?: number;
}

export function bytesToBase64(bytes: Uint8Array, { urlSafe = false, padding = true, lineLength = 0 }: Base64EncodeOptions = {}): string {
  const alphabet = urlSafe ? URL_SAFE : STANDARD;
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i] as number;
    const b1 = bytes[i + 1];
    const b2 = bytes[i + 2];
    out += alphabet[b0 >> 2];
    out += alphabet[((b0 & 3) << 4) | ((b1 ?? 0) >> 4)];
    out += b1 === undefined ? (padding ? '=' : '') : alphabet[((b1 & 15) << 2) | ((b2 ?? 0) >> 6)];
    out += b2 === undefined ? (padding ? '=' : '') : alphabet[b2 & 63];
  }
  return lineLength > 0 ? wrapLines(out, lineLength) : out;
}

export function wrapLines(text: string, width: number): string {
  if (width <= 0) return text;
  const lines: string[] = [];
  for (let i = 0; i < text.length; i += width) lines.push(text.slice(i, i + width));
  return lines.join('\n');
}

export function encodeTextToBase64(text: string, options: Base64EncodeOptions = {}): string {
  return bytesToBase64(new TextEncoder().encode(text), options);
}

export interface Base64Error {
  message: string;
  hint?: string;
  /** 0-based index into the input the user typed (after the data: prefix was removed). */
  index?: number;
}

export type Base64DecodeResult =
  | { ok: true; bytes: Uint8Array; mime?: string; alphabet: 'standard' | 'url' | 'none'; hadPadding: boolean }
  | { ok: false; error: Base64Error };

const LOOKUP = (() => {
  const table = new Int16Array(128).fill(-1);
  for (let i = 0; i < 64; i++) {
    table[STANDARD.charCodeAt(i)] = i;
    table[URL_SAFE.charCodeAt(i)] = i;
  }
  return table;
})();

/** Decodes standard or URL-safe Base64. Whitespace is ignored, padding is optional, and a leading `data:…;base64,` prefix is understood. */
export function base64ToBytes(raw: string): Base64DecodeResult {
  let text = raw;
  let mime: string | undefined;
  const dataUri = /^\s*data:([^;,]*)((?:;[^;,]*)*?);base64,/i.exec(text);
  /** Characters of the `data:…;base64,` prefix, so error positions refer to what the user typed. */
  const offset = dataUri ? dataUri[0].length : 0;
  if (dataUri) {
    mime = dataUri[1] || 'text/plain';
    text = text.slice(offset);
  }
  let hasPlus = false;
  let hasUrl = false;
  const clean: number[] = [];
  let padStart = -1;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i] as string;
    const code = text.charCodeAt(i);
    if (code === 32 || code === 9 || code === 10 || code === 13 || code === 12) continue;
    if (ch === '=') {
      if (padStart === -1) padStart = clean.length;
      continue;
    }
    if (padStart !== -1) {
      return { ok: false, error: { message: `Unexpected character "${ch}" at position ${offset + i + 1} after the "=" padding.`, hint: 'Padding "=" may only appear at the very end.', index: offset + i } };
    }
    const value = code < 128 ? (LOOKUP[code] as number) : -1;
    if (value < 0) {
      const shown = ch.codePointAt(0)! > 126 || ch.codePointAt(0)! < 32 ? `U+${ch.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')}` : `"${ch}"`;
      return { ok: false, error: { message: `Invalid Base64 character ${shown} at position ${offset + i + 1}.`, hint: 'Base64 uses A–Z, a–z, 0–9, + and / (or - and _ in the URL-safe form). Remove other characters or check whether this is really Base64.', index: offset + i } };
    }
    if (ch === '+' || ch === '/') hasPlus = true;
    if (ch === '-' || ch === '_') hasUrl = true;
    clean.push(value);
  }
  const n = clean.length;
  if (n % 4 === 1) {
    return { ok: false, error: { message: `The data has ${n} Base64 characters; after removing padding that length cannot be valid (it leaves 6 bits over).`, hint: 'A character was probably lost or added. Valid lengths leave a remainder of 0, 2 or 3 when divided by 4.' } };
  }
  if (padStart !== -1) {
    const padCount = text.replace(/\s/g, '').length - n;
    if ((n + padCount) % 4 !== 0 || padCount > 2) {
      return { ok: false, error: { message: `The "=" padding is wrong: ${n} characters need ${(4 - (n % 4)) % 4} "=" at the end, but there ${padCount === 1 ? 'is 1' : `are ${padCount}`}.`, hint: 'Remove the padding entirely or correct it; most decoders accept missing padding.' } };
    }
  }
  const out = new Uint8Array(Math.floor((n * 6) / 8));
  let o = 0;
  for (let i = 0; i < n; i += 4) {
    const c0 = clean[i] as number;
    const c1 = clean[i + 1] as number;
    const c2 = clean[i + 2];
    const c3 = clean[i + 3];
    out[o++] = ((c0 << 2) | (c1 >> 4)) & 255;
    if (c2 !== undefined) {
      out[o++] = (((c1 & 15) << 4) | (c2 >> 2)) & 255;
      if (c3 !== undefined) out[o++] = (((c2 & 3) << 6) | c3) & 255;
    }
  }
  return { ok: true, bytes: out, mime, alphabet: hasUrl ? 'url' : hasPlus ? 'standard' : 'none', hadPadding: padStart !== -1 };
}

/** Strict UTF-8 decoding: returns null when the bytes are not valid UTF-8 text. */
export function bytesToUtf8(bytes: Uint8Array): string | null {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
}

/** Recognises common image formats from their first bytes (used to preview decoded data). */
export function sniffImageMime(bytes: Uint8Array): string | null {
  const starts = (sig: number[], offset = 0) => sig.every((b, i) => bytes[offset + i] === b);
  if (starts([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'image/png';
  if (starts([0xff, 0xd8, 0xff])) return 'image/jpeg';
  if (starts([0x47, 0x49, 0x46, 0x38])) return 'image/gif';
  if (starts([0x52, 0x49, 0x46, 0x46]) && starts([0x57, 0x45, 0x42, 0x50], 8)) return 'image/webp';
  return null;
}

export function bytesToHexPreview(bytes: Uint8Array, max = 64): string {
  const shown = Array.from(bytes.slice(0, max), (b) => b.toString(16).padStart(2, '0')).join(' ');
  return bytes.length > max ? `${shown} … (${bytes.length - max} more bytes)` : shown;
}
