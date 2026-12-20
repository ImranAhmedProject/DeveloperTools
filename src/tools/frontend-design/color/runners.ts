/** Pure functions behind the HEX → RGB, RGB → HEX and HSL color converters and the px ⇄ rem tools (unit-tested in runners.test.ts). */
import { parseColor, toHex, toHsl, toHwb, toOklch, toRgb, trimNumber, type FunctionSyntax, type ParseResult, type Rgba } from '@/lib/color/color';
import { rewriteCss } from '@/lib/css/scan';
import { convertCss, convertValues, formatNumber, type Direction, type UnitOptions } from '@/lib/css/units';
import type { OptionValues, RunResult } from '@/tools/shared/TextTool';

const count = (n: number): string => n.toLocaleString('en');
const pick = <T extends string>(value: unknown, allowed: readonly T[], fallback: T): T => (allowed.includes(value as T) ? (value as T) : fallback);
const num = (value: unknown, fallback: number, min: number, max: number): number => {
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};

/* ------------------------------------------------------------------------------------------------- shared line mapping */

type LineOutcome = { ok: true; out: string; notes: string[] } | { ok: false; message: string; hint?: string };

interface Problem {
  line: number;
  text: string;
  message: string;
  hint?: string;
}

/** Converts line by line and keeps line N of the result next to line N of the input. A line that cannot be read stays visible, marked ⚠. */
function mapLines(input: string, what: string, showOriginal: boolean, convert: (text: string) => LineOutcome): RunResult {
  const out: string[] = [];
  const problems: Problem[] = [];
  const notes = new Set<string>();
  let done = 0;
  input.split(/\r?\n/).forEach((raw, index) => {
    const text = raw.trim();
    if (text === '') {
      out.push('');
      return;
    }
    const r = convert(text);
    if (r.ok) {
      done += 1;
      for (const n of r.notes) notes.add(n);
      out.push(showOriginal ? `${text} → ${r.out}` : r.out);
    } else {
      problems.push({ line: index + 1, text, message: r.message, ...(r.hint === undefined ? {} : { hint: r.hint }) });
      out.push(`⚠ ${text}`);
    }
  });

  const first = problems[0];
  if (done === 0 && first) {
    return {
      ok: false,
      error: {
        message: problems.length === 1 ? first.message : `None of the ${problems.length} lines is ${what}. Line ${first.line}: ${first.message}`,
        ...(first.hint === undefined ? {} : { hint: first.hint }),
        line: first.line
      }
    };
  }
  const resultNotes: Array<{ kind: 'info' | 'warning'; text: string }> = [];
  for (const p of problems.slice(0, 3)) resultNotes.push({ kind: 'warning', text: `Line ${p.line} was not converted (marked ⚠): ${p.message}` });
  if (problems.length > 3) resultNotes.push({ kind: 'warning', text: `${problems.length - 3} more lines were not converted.` });
  for (const n of notes) resultNotes.push({ kind: 'info', text: n });
  return {
    ok: true,
    output: out.join('\n'),
    stats: [
      { label: { en: 'Colors converted', bn: 'রূপান্তরিত রঙ' }, value: count(done) },
      ...(problems.length > 0 ? [{ label: { en: 'Lines not converted', bn: 'রূপান্তর হয়নি এমন লাইন' }, value: count(problems.length) }] : [])
    ],
    notes: resultNotes
  };
}

/** Rewrites colors inside the declarations of a stylesheet. */
function mapCss(input: string, pattern: RegExp, replace: (m: RegExpExecArray) => string | null, what: string, hint: string): RunResult {
  const r = rewriteCss(input, pattern, replace);
  if (r.changed === 0 && r.skipped === 0) {
    return { ok: false, error: { message: `No ${what} found in the values of this CSS.`, hint } };
  }
  return {
    ok: true,
    output: r.text,
    stats: [
      { label: { en: 'Colors converted', bn: 'রূপান্তরিত রঙ' }, value: count(r.changed) },
      ...(r.skipped > 0 ? [{ label: { en: 'Left unchanged', bn: 'অপরিবর্তিত' }, value: count(r.skipped) }] : [])
    ],
    notes: r.skipped > 0 ? [{ kind: 'warning', text: `${r.skipped} ${r.skipped === 1 ? 'color' : 'colors'} could not be read and ${r.skipped === 1 ? 'was' : 'were'} left exactly as written.` }] : []
  };
}

const syntaxOf = (value: unknown): FunctionSyntax => (value === 'space' ? 'space' : 'comma');

/* ------------------------------------------------------------------------------------------------- HEX → RGB */

const HEX_IN_CSS = /(?<![\w#&-])#([0-9a-f]{3,8})(?![\w-])/gi;

function allFormats(c: Rgba, syntax: FunctionSyntax, digits: number): string[] {
  return [toHex(c, { alpha: 'auto' }), toRgb(c, syntax), toHsl(c, syntax, digits), toHwb(c, digits), toOklch(c)];
}

export function runHexToRgb(input: string, o: OptionValues): RunResult {
  const mode = pick(o.mode, ['values', 'css'] as const, 'values');
  const style = pick(o.style, ['comma', 'space', 'numbers'] as const, 'comma');
  const syntax = syntaxOf(style);
  if (mode === 'css') {
    return mapCss(
      input,
      HEX_IN_CSS,
      (m) => {
        const r = parseColor(m[0], { bareHex: false });
        return r.ok ? toRgb(r.color, syntax) : null;
      },
      'hex colors',
      'Hex colors look like #ff5733 or #f53, and sit in a declaration such as color: #ff5733;. Selectors, comments, strings and url() are never changed.'
    );
  }
  const detail = pick(o.detail, ['rgb', 'all'] as const, 'rgb');
  const showOriginal = o.showOriginal === true;
  const read = (text: string): ParseResult => {
    const r = parseColor(text, { bareHex: true });
    if (r.ok && r.format !== 'hex') {
      return { ok: false, message: `“${text.length > 30 ? `${text.slice(0, 27)}…` : text}” is ${r.format === 'transparent' ? 'a keyword' : `an ${r.format} color`}, not a hex color.`, hint: 'Use the HSL Color Converter for other color formats.' };
    }
    return r;
  };
  if (detail === 'all') {
    return mapAll(input, read, syntax);
  }
  return mapLines(input, 'a hex color', showOriginal, (text) => {
    const r = read(text);
    if (!r.ok) return r;
    const c = r.color;
    const out = style === 'numbers' ? [Math.round(c.r), Math.round(c.g), Math.round(c.b), ...(Math.round(c.a * 1000) < 1000 ? [trimNumber(c.a, 3)] : [])].join(', ') : toRgb(c, syntax);
    return { ok: true, out, notes: r.notes };
  });
}

/** One block per color: the color as typed, then every format. */
function mapAll(input: string, read: (text: string) => ParseResult, syntax: FunctionSyntax, digits = 0): RunResult {
  const blocks: string[] = [];
  const problems: Problem[] = [];
  const notes = new Set<string>();
  input.split(/\r?\n/).forEach((raw, index) => {
    const text = raw.trim();
    if (text === '') return;
    const r = read(text);
    if (!r.ok) {
      problems.push({ line: index + 1, text, message: r.message, ...(r.hint === undefined ? {} : { hint: r.hint }) });
      blocks.push(`⚠ ${text}`);
      return;
    }
    for (const n of r.notes) notes.add(n);
    blocks.push([text, ...allFormats(r.color, syntax, digits)].join('\n'));
  });
  const first = problems[0];
  const done = blocks.length - problems.length;
  if (done === 0 && first) {
    return { ok: false, error: { message: problems.length === 1 ? first.message : `None of the ${problems.length} lines could be read. Line ${first.line}: ${first.message}`, ...(first.hint === undefined ? {} : { hint: first.hint }) } };
  }
  return {
    ok: true,
    output: blocks.join('\n\n'),
    stats: [
      { label: { en: 'Colors converted', bn: 'রূপান্তরিত রঙ' }, value: count(done) },
      ...(problems.length > 0 ? [{ label: { en: 'Lines not converted', bn: 'রূপান্তর হয়নি এমন লাইন' }, value: count(problems.length) }] : [])
    ],
    notes: [...problems.slice(0, 3).map((p) => ({ kind: 'warning' as const, text: `Line ${p.line} was not converted (marked ⚠): ${p.message}` })), ...[...notes].map((n) => ({ kind: 'info' as const, text: n }))]
  };
}

/* ------------------------------------------------------------------------------------------------- RGB → HEX */

const RGB_IN_CSS = /\brgba?\(([^()]*)\)/gi;

export function runRgbToHex(input: string, o: OptionValues): RunResult {
  const mode = pick(o.mode, ['values', 'css'] as const, 'values');
  const hexOptions = { upper: o.upper === true, short: o.short === true, alpha: pick(o.alpha, ['auto', 'always', 'never'] as const, 'auto') };
  if (mode === 'css') {
    return mapCss(
      input,
      RGB_IN_CSS,
      (m) => {
        const r = parseColor(m[0]);
        return r.ok ? toHex(r.color, hexOptions) : null;
      },
      'rgb() colors',
      'rgb() and rgba() colors with plain numbers, such as color: rgb(255, 87, 51);. Colors written with var() or calc() inside are left alone.'
    );
  }
  return mapLines(input, 'an rgb color', o.showOriginal === true, (text) => {
    // "255, 87, 51" and "255 87 51 / 50%" are accepted without the rgb( ) around them
    const named = /^[a-z]+\(/i.test(text) || text.startsWith('#') || /^transparent$/i.test(text);
    const r = parseColor(named ? text : `rgb(${text})`);
    if (!r.ok) return r;
    if (r.format !== 'rgb') {
      return { ok: false, message: `“${text.length > 30 ? `${text.slice(0, 27)}…` : text}” is ${r.format === 'transparent' ? 'a keyword' : `a ${r.format} color`}, not an rgb color.`, hint: 'Use the HSL Color Converter for other color formats.' };
    }
    return { ok: true, out: toHex(r.color, hexOptions), notes: r.notes };
  });
}

/* ------------------------------------------------------------------------------------------------- any color → HSL, RGB, HEX, HWB, OKLCH */

export function runHslConverter(input: string, o: OptionValues): RunResult {
  const target = pick(o.target, ['hsl', 'rgb', 'hex', 'hwb', 'oklch', 'all'] as const, 'hsl');
  const syntax = syntaxOf(o.syntax);
  const digits = Math.round(num(o.digits, 0, 0, 3));
  const read = (text: string): ParseResult => parseColor(text, { bareHex: true });
  if (target === 'all') return mapAll(input, read, syntax, digits);
  return mapLines(input, 'a color', o.showOriginal === true, (text) => {
    const r = read(text);
    if (!r.ok) return r;
    const c = r.color;
    const out = target === 'hsl' ? toHsl(c, syntax, digits) : target === 'rgb' ? toRgb(c, syntax) : target === 'hex' ? toHex(c) : target === 'hwb' ? toHwb(c, digits) : toOklch(c);
    return { ok: true, out, notes: r.notes };
  });
}

/* ------------------------------------------------------------------------------------------------- px ⇄ rem */

export function runUnits(dir: Direction, input: string, o: OptionValues): RunResult {
  const mode = pick(o.mode, ['values', 'css'] as const, 'values');
  const base = num(o.base, 16, 1, 200);
  const options: UnitOptions = {
    base,
    precision: Math.round(num(o.precision, dir === 'px-to-rem' ? 4 : 2, 0, 8)),
    keepAtMost: dir === 'px-to-rem' && mode === 'css' ? num(o.keepAtMost, 1, 0, 100) : 0
  };
  const source = dir === 'px-to-rem' ? 'px' : 'rem';
  const target = dir === 'px-to-rem' ? 'rem' : 'px';
  const baseNote = { kind: 'info' as const, text: { en: `1rem = ${formatNumber(base, 4)}px (root font size ${formatNumber(base, 4)}px).`, bn: `1rem = ${formatNumber(base, 4)}px (রুট ফন্ট সাইজ ${formatNumber(base, 4)}px)।` } };

  if (mode === 'css') {
    const r = convertCss(input, dir, options);
    if (r.changed === 0 && r.skipped === 0) {
      return { ok: false, error: { message: `No ${source} lengths found in the declarations of this CSS.`, hint: `Lengths such as 16${source} inside a declaration (margin: 16${source};) or an @media condition are converted. Selectors, comments, strings and url() are never changed.` } };
    }
    return {
      ok: true,
      output: r.text,
      stats: [
        { label: { en: `Converted to ${target}`, bn: `${target}-এ রূপান্তরিত` }, value: count(r.changed) },
        ...(r.skipped > 0 ? [{ label: { en: `Kept as ${source}`, bn: `${source}-ই রাখা হয়েছে` }, value: count(r.skipped) }] : [])
      ],
      notes: [
        baseNote,
        ...(base !== 16 && /@media\b/i.test(input)
          ? [{ kind: 'info' as const, text: { en: 'Conditions inside @media were converted with 1rem = 16px, because browsers evaluate rem there against their default font size, not against html { font-size }.', bn: '@media-এর শর্তে 1rem = 16px ধরে রূপান্তর হয়েছে, কারণ ব্রাউজার সেখানে rem-কে html { font-size } নয়, নিজের ডিফল্ট ফন্ট সাইজের সাথে মেলায়।' } }]
          : []),
        ...(r.skipped > 0
          ? [{ kind: 'info' as const, text: { en: `${r.skipped} ${source} ${r.skipped === 1 ? 'value was' : 'values were'} kept: at most ${formatNumber(options.keepAtMost, 4)}px (hairlines such as borders), or too small to show at this precision.`, bn: `${r.skipped}টি ${source} মান রাখা হয়েছে: সর্বোচ্চ ${formatNumber(options.keepAtMost, 4)}px (বর্ডারের মতো সরু রেখা), অথবা এই নির্ভুলতায় দেখানোর মতো খুব ছোট।` } }]
          : [])
      ]
    };
  }

  const r = convertValues(input, dir, options);
  if (r.changed === 0) {
    return {
      ok: false,
      error: {
        message: r.skipped > 0 ? `Nothing was converted: the values are not in ${source}.` : `No ${source} values found.`,
        hint: dir === 'px-to-rem' ? 'Enter numbers such as 16 or 24px, one list per line. Values already in rem or em are left alone.' : 'Enter numbers such as 1.5 or 2rem, one list per line. Values already in px or em are left alone.'
      }
    };
  }
  const showOriginal = o.showOriginal === true;
  const output = r.lines.map((l) => (l.input === '' ? '' : showOriginal ? `${l.input} → ${l.output}` : l.output)).join('\n');
  return {
    ok: true,
    output,
    stats: [
      { label: { en: `Converted to ${target}`, bn: `${target}-এ রূপান্তরিত` }, value: count(r.changed) },
      ...(r.skipped > 0 ? [{ label: { en: 'Left unchanged', bn: 'অপরিবর্তিত' }, value: count(r.skipped) }] : [])
    ],
    notes: [baseNote, ...(r.skipped > 0 ? [{ kind: 'info' as const, text: { en: `${r.skipped} value${r.skipped === 1 ? '' : 's'} in another unit (or too small for this precision) ${r.skipped === 1 ? 'was' : 'were'} left as written.`, bn: `অন্য একক বা এই নির্ভুলতার জন্য খুব ছোট ${r.skipped}টি মান যেমন ছিল তেমনই রাখা হয়েছে।` } }] : [])]
  };
}
