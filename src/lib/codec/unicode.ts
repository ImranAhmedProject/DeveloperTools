/**
 * Text ⇄ Unicode escapes (U+0041, A, \u{1F600}, &#x1F600;, &#128512;, \1F600, \U0001F600) and a per-character inspector.
 * There is no character-name database in the browser, so names are only given for control and invisible characters.
 */

export type EscapeStyle = 'u+' | 'js' | 'es6' | 'html-hex' | 'html-dec' | 'css' | 'python';

export const ESCAPE_STYLES: readonly EscapeStyle[] = ['u+', 'js', 'es6', 'html-hex', 'html-dec', 'css', 'python'];

const hex = (n: number, min = 1): string => n.toString(16).toUpperCase().padStart(min, '0');

/** Names of the control and invisible characters that cause the most confusion in source code and data. */
export const SPECIAL_NAMES: Readonly<Record<number, string>> = {
  0x00: 'NULL', 0x07: 'BELL', 0x08: 'BACKSPACE', 0x09: 'TAB', 0x0a: 'LINE FEED', 0x0b: 'LINE TABULATION', 0x0c: 'FORM FEED', 0x0d: 'CARRIAGE RETURN', 0x1b: 'ESCAPE', 0x20: 'SPACE', 0x7f: 'DELETE',
  0x85: 'NEXT LINE', 0xa0: 'NO-BREAK SPACE', 0xad: 'SOFT HYPHEN', 0x180e: 'MONGOLIAN VOWEL SEPARATOR',
  0x200b: 'ZERO WIDTH SPACE', 0x200c: 'ZERO WIDTH NON-JOINER', 0x200d: 'ZERO WIDTH JOINER', 0x200e: 'LEFT-TO-RIGHT MARK', 0x200f: 'RIGHT-TO-LEFT MARK',
  0x2028: 'LINE SEPARATOR', 0x2029: 'PARAGRAPH SEPARATOR', 0x202a: 'LEFT-TO-RIGHT EMBEDDING', 0x202b: 'RIGHT-TO-LEFT EMBEDDING', 0x202c: 'POP DIRECTIONAL FORMATTING',
  0x202d: 'LEFT-TO-RIGHT OVERRIDE', 0x202e: 'RIGHT-TO-LEFT OVERRIDE', 0x202f: 'NARROW NO-BREAK SPACE', 0x2060: 'WORD JOINER',
  0x2066: 'LEFT-TO-RIGHT ISOLATE', 0x2067: 'RIGHT-TO-LEFT ISOLATE', 0x2068: 'FIRST STRONG ISOLATE', 0x2069: 'POP DIRECTIONAL ISOLATE', 0x3000: 'IDEOGRAPHIC SPACE',
  0xfeff: 'BYTE ORDER MARK / ZERO WIDTH NO-BREAK SPACE', 0xfffd: 'REPLACEMENT CHARACTER'
};

/** Characters that are invisible or reorder text, so they can hide inside code, URLs or identifiers. */
export function isInvisibleOrBidi(cp: number): boolean {
  return (cp >= 0x200b && cp <= 0x200f) || (cp >= 0x202a && cp <= 0x202e) || (cp >= 0x2060 && cp <= 0x2064) || (cp >= 0x2066 && cp <= 0x2069) || cp === 0xfeff || cp === 0xad || cp === 0x180e;
}
const isBidiControl = (cp: number): boolean => (cp >= 0x202a && cp <= 0x202e) || (cp >= 0x2066 && cp <= 0x2069);

/* ----------------------------------------------------------------------------------------------- escaping */

const ASCII_KEEP = (cp: number): boolean => cp >= 0x20 && cp < 0x7f;

export function escapeText(text: string, style: EscapeStyle, onlyNonAscii: boolean): string {
  if (style === 'u+') return Array.from(text, (ch) => `U+${hex(ch.codePointAt(0) ?? 0, 4)}`).join(' ');
  let out = '';
  for (const ch of text) {
    const cp = ch.codePointAt(0) ?? 0;
    if (onlyNonAscii && ASCII_KEEP(cp)) {
      out += escapeKept(ch, style);
      continue;
    }
    out += escapeOne(cp, style);
  }
  return out;
}

/** An ASCII character that is written as it is must not be mistaken for the start of an escape. */
function escapeKept(ch: string, style: EscapeStyle): string {
  if (style === 'html-hex' || style === 'html-dec') {
    const map: Record<string, number> = { '&': 0x26, '<': 0x3c, '>': 0x3e, '"': 0x22, "'": 0x27 };
    const cp = map[ch];
    return cp === undefined ? ch : escapeOne(cp, style);
  }
  return ch === '\\' ? '\\\\' : ch;
}

function escapeOne(cp: number, style: EscapeStyle): string {
  switch (style) {
    case 'js':
      if (cp > 0xffff) {
        const v = cp - 0x10000;
        return `\\u${hex(0xd800 + (v >> 10), 4)}\\u${hex(0xdc00 + (v & 0x3ff), 4)}`;
      }
      return `\\u${hex(cp, 4)}`;
    case 'es6':
      return `\\u{${hex(cp)}}`;
    case 'html-hex':
      return `&#x${hex(cp)};`;
    case 'html-dec':
      return `&#${cp};`;
    case 'css':
      return `\\${hex(cp)} `;
    case 'python':
      return cp < 0x100 ? `\\x${hex(cp, 2)}` : cp <= 0xffff ? `\\u${hex(cp, 4)}` : `\\U${hex(cp, 8)}`;
    default:
      return `U+${hex(cp, 4)}`;
  }
}

/* --------------------------------------------------------------------------------------------- unescaping */

export interface UnescapeResult {
  text: string;
  /** How many escapes were turned into characters. */
  replaced: number;
  /** Code points above U+10FFFF that were replaced by U+FFFD. */
  outOfRange: string[];
  /** Surrogate halves that are not part of a pair (their position in the result). */
  lone: number[];
}

const SIMPLE: Readonly<Record<string, string>> = { n: '\n', r: '\r', t: '\t', b: '\b', f: '\f', v: '\v', '0': '\0', '\\': '\\', '"': '"', "'": "'" };

/**
 * Turns escapes back into characters. Understood: \uXXXX, \u{X…}, \UXXXXXXXX, \xNN, U+XXXX, &#xX;, &#N; and, when `css` is set,
 * \X…X (1–6 hex digits, optionally followed by one space). `\n`, `\t`, `\\` and the like are read as well when `controls` is set.
 */
export function unescapeText(input: string, o: { css: boolean; controls: boolean }): UnescapeResult {
  const parts = [
    '\\\\u\\{([0-9a-fA-F]{1,8})\\}', // 1 \u{…}
    '\\\\u([0-9a-fA-F]{4})', // 2 \uXXXX
    '\\\\U([0-9a-fA-F]{8})', // 3 \UXXXXXXXX
    '\\\\x([0-9a-fA-F]{2})', // 4 \xNN
    // 5 U+XXXX. A list such as `U+0048 U+0069` is read as the text "Hi": the separators between two entries are not characters.
    '\\bU\\+([0-9a-fA-F]{4,8})(?![0-9a-fA-F])(?:[ \\t,;]+(?=U\\+[0-9a-fA-F]{4,8}(?![0-9a-fA-F])))?',
    '&#[xX]([0-9a-fA-F]{1,8});', // 6 &#xX;
    '&#([0-9]{1,9});', // 7 &#N;
    o.css ? '\\\\([0-9a-fA-F]{1,6})(?:\\r\\n|[ \\t\\n\\r\\f])?' : '(?!)()', // 8 CSS
    o.controls ? '\\\\([nrtbfv0\\\\"\'])' : '(?!)()' // 9 \n \t \\ …
  ];
  const re = new RegExp(parts.join('|'), 'g');
  const outOfRange: string[] = [];
  let replaced = 0;
  const text = input.replace(re, (whole: string, ...g: Array<string | undefined>) => {
    const simple = g[8];
    if (simple !== undefined) {
      replaced++;
      return SIMPLE[simple] ?? whole;
    }
    const decimal = g[6];
    const digits = decimal ?? g.slice(0, 8).find((x) => x !== undefined);
    if (digits === undefined) return whole;
    const cp = parseInt(digits, decimal !== undefined ? 10 : 16);
    replaced++;
    if (cp > 0x10ffff) {
      outOfRange.push(whole.trim());
      return '�';
    }
    return String.fromCodePoint(cp);
  });
  const lone: number[] = [];
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    if (c >= 0xd800 && c <= 0xdbff && text.charCodeAt(i + 1) >= 0xdc00 && text.charCodeAt(i + 1) <= 0xdfff) i++;
    else if (c >= 0xd800 && c <= 0xdfff) lone.push(i);
  }
  return { text, replaced, outOfRange, lone };
}

/* ----------------------------------------------------------------------------------------------- inspecting */

export const CATEGORY_NAMES: ReadonlyArray<readonly [string, string]> = [
  ['Lu', 'Uppercase letter'], ['Ll', 'Lowercase letter'], ['Lt', 'Titlecase letter'], ['Lm', 'Modifier letter'], ['Lo', 'Other letter'],
  ['Mn', 'Nonspacing mark'], ['Mc', 'Spacing mark'], ['Me', 'Enclosing mark'],
  ['Nd', 'Decimal digit'], ['Nl', 'Letter number'], ['No', 'Other number'],
  ['Pc', 'Connector punctuation'], ['Pd', 'Dash punctuation'], ['Ps', 'Open punctuation'], ['Pe', 'Close punctuation'], ['Pi', 'Initial quote'], ['Pf', 'Final quote'], ['Po', 'Other punctuation'],
  ['Sm', 'Math symbol'], ['Sc', 'Currency symbol'], ['Sk', 'Modifier symbol'], ['So', 'Other symbol'],
  ['Zs', 'Space separator'], ['Zl', 'Line separator'], ['Zp', 'Paragraph separator'],
  ['Cc', 'Control'], ['Cf', 'Format'], ['Cs', 'Surrogate'], ['Co', 'Private use'], ['Cn', 'Unassigned']
];

const CATEGORY_TESTS = CATEGORY_NAMES.map(([code, name]) => [code, name, new RegExp(`^\\p{${code}}$`, 'u')] as const);

export const SCRIPT_NAMES = [
  'Latin', 'Greek', 'Cyrillic', 'Armenian', 'Hebrew', 'Arabic', 'Syriac', 'Thaana', 'Devanagari', 'Bengali', 'Gurmukhi', 'Gujarati', 'Oriya', 'Tamil', 'Telugu', 'Kannada', 'Malayalam', 'Sinhala',
  'Thai', 'Lao', 'Tibetan', 'Myanmar', 'Georgian', 'Hangul', 'Ethiopic', 'Khmer', 'Mongolian', 'Hiragana', 'Katakana', 'Han', 'Common', 'Inherited'
] as const;
const SCRIPT_TESTS = SCRIPT_NAMES.map((name) => [name, new RegExp(`^\\p{Script=${name}}$`, 'u')] as const);

export interface CharInfo {
  cp: number;
  char: string;
  utf8: number[];
  utf16: number[];
  category: string;
  categoryName: string;
  script: string;
  /** Name of a control or invisible character, when it has one in SPECIAL_NAMES. */
  name?: string;
  invisible: boolean;
  bidi: boolean;
}

export function describeChar(ch: string): CharInfo {
  const cp = ch.codePointAt(0) ?? 0;
  const lone = cp >= 0xd800 && cp <= 0xdfff;
  const category = lone ? (['Cs', 'Surrogate'] as const) : (CATEGORY_TESTS.find(([, , re]) => re.test(ch)) ?? (['Cn', 'Unassigned', null] as const));
  const script = lone ? 'None' : (SCRIPT_TESTS.find(([, re]) => re.test(ch))?.[0] ?? 'Other');
  const utf16 = Array.from({ length: cp > 0xffff ? 2 : 1 }, (_, i) => ch.charCodeAt(i));
  const info: CharInfo = {
    cp,
    char: ch,
    utf8: lone ? [0xef, 0xbf, 0xbd] : Array.from(new TextEncoder().encode(ch)),
    utf16,
    category: category[0],
    categoryName: category[1],
    script,
    invisible: isInvisibleOrBidi(cp) || cp === 0x20 || (cp < 0x20 && cp !== 0x0a),
    bidi: isBidiControl(cp)
  };
  const name = SPECIAL_NAMES[cp];
  if (name) info.name = name;
  return info;
}

export interface InspectResult {
  /** Column titles, padded to the same widths as the lines. */
  header: string;
  lines: string[];
  total: number;
  shown: number;
  distinct: number;
  invisible: number;
  bidi: number;
  scripts: string[];
  astral: number;
  lone: number;
  utf8Bytes: number;
}

export const INSPECT_LIMIT = 2_000;

/** One line per character: code point, UTF-8, UTF-16, category, script (and a name for special characters), then the character itself. */
export function inspectText(text: string, limit = INSPECT_LIMIT): InspectResult {
  const chars = Array.from(text);
  const cache = new Map<string, CharInfo>();
  const rows: string[][] = [];
  const scripts = new Set<string>();
  let invisible = 0;
  let bidi = 0;
  let astral = 0;
  let lone = 0;
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i] as string;
    let info = cache.get(ch);
    if (!info) {
      info = describeChar(ch);
      cache.set(ch, info);
    }
    if (info.invisible && info.cp !== 0x20 && info.cp > 0x1f) invisible++;
    if (info.bidi) bidi++;
    if (info.cp > 0xffff) astral++;
    if (info.cp >= 0xd800 && info.cp <= 0xdfff) lone++;
    if (info.script !== 'Common' && info.script !== 'Inherited' && info.script !== 'None') scripts.add(info.script);
    if (i < limit) {
      const shownChar = info.name || info.invisible ? '·' : info.char;
      rows.push([
        `U+${hex(info.cp, 4)}`,
        info.utf8.map((b) => hex(b, 2)).join(' '),
        info.utf16.map((u) => hex(u, 4)).join(' '),
        `${info.category} ${info.categoryName}`,
        info.script,
        shownChar + (info.name ? `  ${info.name}` : '')
      ]);
    }
  }
  const head = ['Code point', 'UTF-8', 'UTF-16', 'Category', 'Script', 'Character'];
  const widths = [0, 1, 2, 3, 4].map((col) => Math.max((head[col] as string).length, ...rows.map((r) => (r[col] as string).length)));
  const pad = (cells: string[]): string => cells.map((cell, col) => (col < 5 ? cell.padEnd(widths[col] as number) : cell)).join('  ').trimEnd();
  const lines = rows.map(pad);
  return {
    header: pad(head),
    lines,
    total: chars.length,
    shown: rows.length,
    distinct: cache.size,
    invisible,
    bidi,
    scripts: [...scripts],
    astral,
    lone,
    utf8Bytes: new TextEncoder().encode(text).length
  };
}
