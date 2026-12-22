import { log2Big, pooled, randomBelow, type Rng } from './random';

export const LOWER = 'abcdefghijklmnopqrstuvwxyz';
export const UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
export const DIGITS = '0123456789';
export const SYMBOLS = '!@#$%^&*()-_=+[]{};:,.<>?/~';
/** Characters that are easy to mix up when read from a screen or paper: i l 1 L o 0 O. */
export const LOOK_ALIKE = 'il1Lo0O';
/** Symbols that cause trouble in shells, URLs, JSON and spreadsheets or are hard to tell apart. */
export const AWKWARD_SYMBOLS = '{}[]()/\\\'"~,;:.<>';

export const MAX_LENGTH = 4096;
export const MAX_STRINGS = 1000;

export type Charset = 'alphanumeric' | 'letters' | 'lowercase' | 'uppercase' | 'digits' | 'hex-lower' | 'hex-upper' | 'base32' | 'base64url' | 'everything' | 'custom';

export const CHARSET_CHARS: Record<Exclude<Charset, 'custom'>, string> = {
  alphanumeric: LOWER + UPPER + DIGITS,
  letters: LOWER + UPPER,
  lowercase: LOWER,
  uppercase: UPPER,
  digits: DIGITS,
  'hex-lower': '0123456789abcdef',
  'hex-upper': '0123456789ABCDEF',
  base32: `${UPPER}234567`,
  base64url: `${UPPER}${LOWER}${DIGITS}-_`,
  everything: LOWER + UPPER + DIGITS + SYMBOLS
};

/** Splits text into characters (not UTF-16 halves) and removes repeats, keeping the first occurrence. */
export function uniqueCharacters(text: string): string[] {
  return [...new Set(Array.from(text))];
}

/** One random string of `length` characters. With `noRepeat` no character appears twice. */
export function randomString(alphabet: readonly string[], length: number, rng: Rng = pooled(), noRepeat = false): string {
  if (alphabet.length === 0) throw new RangeError('The alphabet is empty.');
  if (!noRepeat) {
    let out = '';
    for (let i = 0; i < length; i++) out += alphabet[randomBelow(alphabet.length, rng)] as string;
    return out;
  }
  if (length > alphabet.length) throw new RangeError('Not enough different characters.');
  const pool = alphabet.slice();
  let out = '';
  for (let i = 0; i < length; i++) {
    const j = i + randomBelow(pool.length - i, rng);
    const picked = pool[j] as string;
    pool[j] = pool[i] as string;
    pool[i] = picked;
    out += picked;
  }
  return out;
}

/** Bits of randomness in one string: length × log2(alphabet size), or the exact count when characters may not repeat. */
export function stringBits(alphabetSize: number, length: number, noRepeat: boolean): number {
  if (alphabetSize < 2 || length < 1) return 0;
  if (!noRepeat) return length * Math.log2(alphabetSize);
  let combinations = 1n;
  for (let i = 0; i < length; i++) combinations *= BigInt(alphabetSize - i);
  return log2Big(combinations);
}

export interface StringSettings {
  charset: Charset;
  /** Used when charset is 'custom'. */
  custom: string;
  excludeLookAlike: boolean;
  length: number;
  count: number;
  noRepeat: boolean;
  prefix: string;
  suffix: string;
}

export type StringResult =
  | { ok: true; values: string[]; alphabet: string[]; bits: number; notes: string[] }
  | { ok: false; error: string };

export function generateStrings(s: StringSettings, rng: Rng = pooled()): StringResult {
  if (!Number.isInteger(s.length) || s.length < 1 || s.length > MAX_LENGTH) return { ok: false, error: `The length must be a whole number from 1 to ${MAX_LENGTH.toLocaleString('en-US')}.` };
  if (!Number.isInteger(s.count) || s.count < 1 || s.count > MAX_STRINGS) return { ok: false, error: `The count must be a whole number from 1 to ${MAX_STRINGS.toLocaleString('en-US')}.` };
  const notes: string[] = [];

  let characters: string[];
  if (s.charset === 'custom') {
    const typed = Array.from(s.custom);
    if (typed.length === 0) return { ok: false, error: 'Type the characters to choose from.' };
    characters = uniqueCharacters(s.custom);
    if (characters.length < typed.length) notes.push(`${typed.length - characters.length} repeated character${typed.length - characters.length === 1 ? ' was' : 's were'} ignored, so each character has the same chance.`);
  } else {
    characters = Array.from(CHARSET_CHARS[s.charset]);
  }
  if (s.excludeLookAlike) {
    const before = characters.length;
    characters = characters.filter((c) => !LOOK_ALIKE.includes(c));
    if (characters.length < before) notes.push(`${before - characters.length} look-alike character${before - characters.length === 1 ? '' : 's'} (${LOOK_ALIKE.split('').join(' ')}) left out.`);
  }
  if (characters.length < 2) return { ok: false, error: 'Choose at least 2 different characters; with one there is nothing random to pick.' };
  if (s.noRepeat && s.length > characters.length) return { ok: false, error: `Without repeats a string can be at most ${characters.length} characters long, because there are only ${characters.length} different characters. Shorten it or turn off “No repeated characters”.` };

  const values = Array.from({ length: s.count }, () => `${s.prefix}${randomString(characters, s.length, rng, s.noRepeat)}${s.suffix}`);
  return { ok: true, values, alphabet: characters, bits: stringBits(characters.length, s.length, s.noRepeat), notes };
}
