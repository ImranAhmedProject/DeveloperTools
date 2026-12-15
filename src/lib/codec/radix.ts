/**
 * Bytes ⇄ binary / hexadecimal digits, and integers between bases (BigInt, so any size is exact).
 * Pure functions; the tool screens only present what they return.
 */

export type Radix = 2 | 8 | 10 | 16;

export const RADIX_NAME: Record<Radix, string> = { 2: 'binary', 8: 'octal', 10: 'decimal', 16: 'hexadecimal' };

/* ------------------------------------------------------------------------------------------ bytes → digits */

export interface ByteFormat {
  separator: 'space' | 'none' | 'comma' | 'colon' | 'newline';
  /** `0b` before each binary byte, `0x` before each hex byte. */
  prefix: boolean;
  upper: boolean;
  /** Start a new line after this many bytes (0 = never). */
  perLine: number;
}

const SEPARATORS: Record<ByteFormat['separator'], string> = { space: ' ', none: '', comma: ', ', colon: ':', newline: '\n' };

export function bytesToDigits(bytes: Uint8Array, base: 2 | 16, f: ByteFormat): string {
  const width = base === 2 ? 8 : 2;
  const prefix = f.prefix ? (base === 2 ? '0b' : '0x') : '';
  const cells = Array.from(bytes, (b) => {
    const digits = b.toString(base).padStart(width, '0');
    return prefix + (f.upper ? digits.toUpperCase() : digits);
  });
  const sep = SEPARATORS[f.separator];
  if (f.perLine > 0 && f.separator !== 'newline') {
    const lines: string[] = [];
    for (let i = 0; i < cells.length; i += f.perLine) lines.push(cells.slice(i, i + f.perLine).join(sep));
    return lines.join('\n');
  }
  return cells.join(sep);
}

/* ------------------------------------------------------------------------------------------ digits → bytes */

export interface DigitsError {
  message: string;
  hint?: string;
  /** 0-based offset into the text that was given. */
  offset: number;
}
export type DigitsToBytes = { ok: true; bytes: Uint8Array; padded: number } | { ok: false; error: DigitsError };

const isSeparator = (ch: string): boolean => ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r' || ch === ',' || ch === ';' || ch === ':' || ch === '|' || ch === '\f' || ch === '\v' || ch === ' ';
const isAlnum = (ch: string): boolean => /^[0-9A-Za-z]$/.test(ch);

const show = (ch: string): string => {
  const cp = ch.codePointAt(0) ?? 0;
  return cp < 33 || cp === 127 ? `U+${cp.toString(16).toUpperCase().padStart(4, '0')}` : `“${ch}”`;
};

/**
 * Reads bytes written as hexadecimal (`48 65 6c`, `48656c`, `0x48, 0x65`, `\x48\x65`, `48:65`, `%48%65`) or binary
 * (`01001000 01100101`, `0b01001000`). Groups may be separated by spaces, commas, colons or line breaks.
 */
export function digitsToBytes(text: string, base: 2 | 16): DigitsToBytes {
  const out: number[] = [];
  let padded = 0;
  let i = 0;
  const valid = base === 2 ? /^[01]$/ : /^[0-9a-fA-F]$/;
  while (i < text.length) {
    const ch = text[i] as string;
    if (isSeparator(ch)) {
      i++;
      continue;
    }
    let prefixed = false;
    if (base === 16 && /^(?:0x|\\x)/i.test(text.slice(i, i + 2))) {
      i += 2;
      prefixed = true;
    } else if (base === 16 && ch === '%') {
      i += 1;
      prefixed = true;
    } else if (base === 2 && /^0b/i.test(text.slice(i, i + 2))) {
      i += 2;
      prefixed = true;
    }
    const start = i;
    while (i < text.length && isAlnum(text[i] as string)) i++;
    const token = text.slice(start, i);
    if (token === '') {
      const bad = text[i] ?? ch;
      return { ok: false, error: { message: `Unexpected character ${show(bad)} at position ${i + 1}.`, hint: base === 2 ? 'Binary text contains only 0 and 1, separated by spaces, commas or line breaks.' : 'Hexadecimal text contains 0–9 and a–f, optionally with separators such as spaces, commas or colons, or prefixes such as 0x, \\x or %.', offset: i } };
    }
    for (let k = 0; k < token.length; k++) {
      const d = token[k] as string;
      if (!valid.test(d)) {
        return {
          ok: false,
          error: {
            message: `${show(d)} at position ${start + k + 1} is not a ${RADIX_NAME[base]} digit.`,
            hint: base === 2 ? 'Binary digits are only 0 and 1.' : 'Hexadecimal digits are 0–9 and a–f (or A–F). If this is plain text rather than hex, use the other direction.',
            offset: start + k
          }
        };
      }
    }
    if (base === 16) {
      if (token.length % 2 === 1) {
        if (prefixed && token.length === 1) {
          out.push(parseInt(token, 16));
          padded++;
          continue;
        }
        return { ok: false, error: { message: `The group “${token.length > 12 ? `${token.slice(0, 12)}…` : token}” at position ${start + 1} has ${token.length} hex digits; a byte needs exactly 2.`, hint: 'Write each byte with two digits, for example 0a instead of a. Check for a missing or extra digit.', offset: start } };
      }
      for (let k = 0; k < token.length; k += 2) out.push(parseInt(token.slice(k, k + 2), 16));
    } else if (token.length <= 8) {
      out.push(parseInt(token, 2));
      if (token.length < 8) padded++;
    } else if (token.length % 8 === 0) {
      for (let k = 0; k < token.length; k += 8) out.push(parseInt(token.slice(k, k + 8), 2));
    } else {
      return { ok: false, error: { message: `The run of ${token.length} bits starting at position ${start + 1} cannot be split into whole bytes (a multiple of 8 is needed).`, hint: 'Separate the bytes with spaces, or check for a missing or extra 0 or 1.', offset: start } };
    }
  }
  return { ok: true, bytes: Uint8Array.from(out), padded };
}

/* ------------------------------------------------------------------------------------------------ integers */

export type IntegerParse = { ok: true; value: bigint; base: Radix } | { ok: false; message: string; hint?: string };

const DIGIT_TESTS: Record<Radix, RegExp> = { 2: /^[01]+$/, 8: /^[0-7]+$/, 10: /^[0-9]+$/, 16: /^[0-9a-fA-F]+$/ };
const PREFIX_BASE: Record<string, Radix> = { '0x': 16, '0b': 2, '0o': 8 };
export const MAX_INTEGER_DIGITS = 20_000;

/** Reads an integer such as `255`, `-42`, `0xFF`, `0b1010`, `0o17` or `1_000_000`. `from` fixes the base; `auto` follows the prefix (decimal without one). */
export function parseInteger(raw: string, from: 'auto' | Radix): IntegerParse {
  let text = raw.trim();
  let negative = false;
  if (text.startsWith('-') || text.startsWith('+')) {
    negative = text.startsWith('-');
    text = text.slice(1).trimStart();
  }
  let base: Radix = from === 'auto' ? 10 : from;
  const prefix = /^0[xbo]/i.exec(text)?.[0].toLowerCase();
  if (prefix) {
    const prefixBase = PREFIX_BASE[prefix] as Radix;
    if (from === 'auto' || from === prefixBase) {
      base = prefixBase;
      text = text.slice(2);
    } else if (from !== 16 || prefix !== '0b') {
      // 0b… is a valid hexadecimal number, so it is only treated as a prefix when it cannot be one.
      return { ok: false, message: `“${raw.trim()}” starts with ${prefix}, which marks a ${RADIX_NAME[prefixBase]} number, but the input base is ${RADIX_NAME[from]}.`, hint: 'Choose Auto-detect as the input base, or remove the prefix.' };
    }
  }
  text = text.replace(/(?<=[0-9a-fA-F])_(?=[0-9a-fA-F])/g, '');
  if (text === '') return { ok: false, message: `“${raw.trim()}” is not a number.`, hint: 'Write digits, optionally with a sign and a prefix such as 0x, 0b or 0o.' };
  if (text.length > MAX_INTEGER_DIGITS) return { ok: false, message: `This number has more than ${MAX_INTEGER_DIGITS.toLocaleString('en')} digits, which is more than the tool converts.` };
  if (!DIGIT_TESTS[base].test(text)) {
    const bad = [...text].find((ch) => !DIGIT_TESTS[base].test(ch)) ?? text[0] ?? '';
    const hint =
      base === 10 && /^[0-9a-fA-F]+$/.test(text)
        ? 'This looks hexadecimal. Choose “Hexadecimal” as the input base or write it as 0x…'
        : base === 10 && /[.eE]/.test(text)
          ? 'Only whole numbers are supported; fractions and exponents are not.'
          : `A ${RADIX_NAME[base]} number may only contain ${base === 2 ? '0 and 1' : base === 8 ? '0–7' : base === 10 ? '0–9' : '0–9 and a–f'}.`;
    return { ok: false, message: `“${raw.trim().length > 40 ? `${raw.trim().slice(0, 40)}…` : raw.trim()}” is not a valid ${RADIX_NAME[base]} number: ${show(bad)} is not a ${RADIX_NAME[base]} digit.`, hint };
  }
  const value = base === 10 ? BigInt(text) : BigInt(`${base === 16 ? '0x' : base === 2 ? '0b' : '0o'}${text}`);
  return { ok: true, value: negative ? -value : value, base };
}

export interface IntegerFormat {
  /** `0b`, `0o` or `0x` in front (decimal never gets one). */
  prefix: boolean;
  upper: boolean;
  /** Digits per group, separated by a space (0 = no grouping). */
  group: number;
  /** Show negative numbers as two's complement of this width in bits (0 = a minus sign). Binary, octal and hex only. */
  twos: 0 | 8 | 16 | 32 | 64;
  /** Pad binary to whole bytes and hex to whole bytes (two digits). */
  pad: boolean;
}

export type IntegerFormatResult = { ok: true; text: string } | { ok: false; message: string; hint?: string };

export function formatInteger(value: bigint, base: Radix, f: IntegerFormat): IntegerFormatResult {
  let n = value;
  let negative = n < 0n;
  let digits: string;
  if (f.twos > 0 && base !== 10) {
    const width = BigInt(f.twos);
    const min = -(1n << (width - 1n));
    const max = (1n << width) - 1n;
    if (n < min || n > max) {
      return { ok: false, message: `${value.toString()} does not fit in ${f.twos} bits (the range is ${min.toString()} to ${max.toString()}).`, hint: 'Choose a wider two’s complement width, or “None” to show a minus sign.' };
    }
    if (n < 0n) n = (1n << width) + n;
    negative = false;
    digits = n.toString(base);
    const need = base === 2 ? f.twos : base === 16 ? f.twos / 4 : Math.ceil(f.twos / 3);
    digits = digits.padStart(need, '0');
  } else {
    digits = (negative ? -n : n).toString(base);
    if (f.pad && base === 2) digits = digits.padStart(Math.ceil(digits.length / 8) * 8, '0');
    if (f.pad && base === 16 && digits.length % 2 === 1) digits = `0${digits}`;
  }
  if (f.upper) digits = digits.toUpperCase();
  if (f.group > 0) digits = groupFromRight(digits, f.group);
  const prefix = f.prefix && base !== 10 ? (base === 16 ? '0x' : base === 2 ? '0b' : '0o') : '';
  return { ok: true, text: `${negative ? '-' : ''}${prefix}${digits}` };
}

function groupFromRight(digits: string, size: number): string {
  const parts: string[] = [];
  for (let end = digits.length; end > 0; end -= size) parts.unshift(digits.slice(Math.max(0, end - size), end));
  return parts.join(' ');
}

/** Number of bits needed for the size of the number (without sign). */
export function bitLength(value: bigint): number {
  const n = value < 0n ? -value : value;
  return n === 0n ? 0 : n.toString(2).length;
}
