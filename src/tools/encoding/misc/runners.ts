/** Pure functions behind the Binary, Hexadecimal and Unicode converters (unit-tested in runners.test.ts). */
import { bytesToUtf8 } from '@/lib/codec/base64';
import { bitLength, bytesToDigits, digitsToBytes, formatInteger, parseInteger, type ByteFormat, type IntegerFormat, type Radix } from '@/lib/codec/radix';
import { ESCAPE_STYLES, INSPECT_LIMIT, escapeText, inspectText, unescapeText } from '@/lib/codec/unicode';
import { findLoneSurrogate, frameAt, positionAt } from '@/lib/text-position';
import type { OptionValues, RunResult } from '@/tools/shared/TextTool';

type Note = { kind: 'info' | 'warning'; text: string | { en: string; bn: string } };

const count = (n: number): string => n.toLocaleString('en');
const pick = <T extends string>(value: unknown, allowed: readonly T[], fallback: T): T => (allowed.includes(value as T) ? (value as T) : fallback);
const short = (text: string, max = 36): string => (text.length > max ? `${text.slice(0, max - 12)}…${text.slice(-10)}` : text);

/* ------------------------------------------------------------------------------------ binary / hexadecimal */

export function runRadix(base: 2 | 16, input: string, o: OptionValues): RunResult {
  const mode = pick(o.mode, ['text', 'bytes', 'number'] as const, 'text');
  if (mode === 'text') return textToDigits(base, input, o);
  if (mode === 'bytes') return digitsToText(base, input);
  return convertNumbers(base, input, o);
}

function textToDigits(base: 2 | 16, input: string, o: OptionValues): RunResult {
  const bytes = new TextEncoder().encode(input);
  const format: ByteFormat = {
    separator: pick(o.separator, ['space', 'none', 'comma', 'colon', 'newline'] as const, 'space'),
    prefix: o.prefix === true,
    upper: base === 16 && o.upper === true,
    perLine: Number(o.perLine) || 0
  };
  const notes: Note[] = [];
  const lone = findLoneSurrogate(input);
  if (lone >= 0) {
    notes.push({
      kind: 'warning',
      text: { en: `The text contains an unpaired surrogate at position ${lone + 1}. UTF-8 has no form for it, so it was encoded as U+FFFD (�).`, bn: `টেক্সটে ${lone + 1} নম্বর অবস্থানে একটি unpaired surrogate আছে। UTF-8-এ এর কোনো রূপ নেই, তাই এটি U+FFFD (�) হিসেবে এনকোড হয়েছে।` }
    });
  }
  if (/\n$/.test(input)) {
    notes.push({ kind: 'info', text: { en: 'The input ends with a line break, which is included as the byte 0A.', bn: 'ইনপুট একটি লাইন ব্রেক দিয়ে শেষ হয়েছে; সেটি 0A বাইট হিসেবে যুক্ত হয়েছে।' } });
  }
  return {
    ok: true,
    output: bytesToDigits(bytes, base, format),
    stats: [
      { label: { en: 'Bytes (UTF-8)', bn: 'বাইট (UTF-8)' }, value: count(bytes.length) },
      { label: { en: 'Characters', bn: 'অক্ষর' }, value: count(Array.from(input).length) },
      { label: { en: 'Bits', bn: 'বিট' }, value: count(bytes.length * 8) }
    ],
    notes
  };
}

function digitsToText(base: 2 | 16, input: string): RunResult {
  const r = digitsToBytes(input, base);
  if (!r.ok) {
    const { line, column } = positionAt(input, r.error.offset);
    return { ok: false, error: { message: r.error.message, hint: r.error.hint, line, column, frame: frameAt(input, r.error.offset) } };
  }
  const notes: Note[] = [];
  let text = bytesToUtf8(r.bytes);
  if (text === null) {
    text = new TextDecoder('utf-8').decode(r.bytes);
    notes.push({
      kind: 'warning',
      text: {
        en: 'These bytes are not valid UTF-8 text, so the invalid bytes are shown as �. They may be binary data (an image, a file, encrypted data) or text in another encoding such as Latin-1.',
        bn: 'এই বাইটগুলো বৈধ UTF-8 টেক্সট নয়, তাই অবৈধ বাইট � হিসেবে দেখানো হয়েছে। এগুলো বাইনারি ডেটা (ছবি, ফাইল, এনক্রিপ্টেড ডেটা) বা Latin-1-এর মতো অন্য এনকোডিংয়ের টেক্সট হতে পারে।'
      }
    });
  }
  if (r.padded > 0) {
    notes.push({
      kind: 'info',
      text: base === 2 ? { en: `${r.padded} group${r.padded === 1 ? ' had' : 's had'} fewer than 8 bits and ${r.padded === 1 ? 'was' : 'were'} padded with leading zeros.`, bn: `${r.padded}টি গ্রুপে ৮ বিটের কম ছিল; সামনে শূন্য যোগ করা হয়েছে।` } : { en: `${r.padded} single-digit value${r.padded === 1 ? '' : 's'} (written with a prefix) ${r.padded === 1 ? 'was' : 'were'} read as a byte with a leading zero.`, bn: `${r.padded}টি এক-অঙ্কের মান (প্রিফিক্স সহ) সামনে শূন্য বসিয়ে বাইট হিসেবে পড়া হয়েছে।` }
    });
  }
  return {
    ok: true,
    output: text,
    stats: [
      { label: { en: 'Bytes', bn: 'বাইট' }, value: count(r.bytes.length) },
      { label: { en: 'Characters', bn: 'অক্ষর' }, value: count(Array.from(text).length) },
      { label: { en: 'Decoded as', bn: 'ডিকোড হয়েছে' }, value: 'UTF-8' }
    ],
    notes
  };
}

function convertNumbers(defaultTo: 2 | 16, input: string, o: OptionValues): RunResult {
  const fromChoice = pick(String(o.from ?? 'auto'), ['auto', '2', '8', '10', '16'] as const, 'auto');
  const from: 'auto' | Radix = fromChoice === 'auto' ? 'auto' : (Number(fromChoice) as Radix);
  const to = pick(String(o.to ?? defaultTo), ['2', '8', '10', '16'] as const, String(defaultTo) as '2' | '16');
  const toBase = Number(to) as Radix;
  const twos = pick(String(o.twos ?? 0), ['0', '8', '16', '32', '64'] as const, '0');
  const format: IntegerFormat = { prefix: o.prefix === true, upper: o.upper === true, group: Number(o.group) || 0, twos: Number(twos) as IntegerFormat['twos'], pad: o.pad === true };
  const lines = input.split('\n');
  const out: string[] = [];
  const values: bigint[] = [];
  let lineStart = 0;
  let negative = false;
  for (let li = 0; li < lines.length; li++) {
    const line = lines[li] as string;
    const converted: string[] = [];
    const token = /[^\s,;]+/g;
    for (let m = token.exec(line); m; m = token.exec(line)) {
      const offset = lineStart + m.index;
      const parsed = parseInteger(m[0], from);
      if (!parsed.ok) return { ok: false, error: { message: parsed.message, hint: parsed.hint, line: li + 1, column: m.index + 1, frame: frameAt(input, offset) } };
      const written = formatInteger(parsed.value, toBase, format);
      if (!written.ok) return { ok: false, error: { message: written.message, hint: written.hint, line: li + 1, column: m.index + 1, frame: frameAt(input, offset) } };
      if (parsed.value < 0n) negative = true;
      values.push(parsed.value);
      converted.push(written.text);
    }
    out.push(converted.join(' '));
    lineStart += line.length + 1;
  }
  const notes: Note[] = [];
  if (negative && format.twos === 0 && toBase !== 10) {
    notes.push({
      kind: 'info',
      text: { en: 'Negative numbers are written with a minus sign. Choose a two’s complement width to see the bits a computer actually stores.', bn: 'ঋণাত্মক সংখ্যা মাইনাস চিহ্ন দিয়ে লেখা হয়েছে। কম্পিউটার আসলে যে বিট রাখে তা দেখতে two’s complement-এর প্রস্থ বেছে নিন।' }
    });
  }
  const stats: Array<{ label: { en: string; bn: string }; value: string }> = [{ label: { en: 'Numbers', bn: 'সংখ্যা' }, value: count(values.length) }];
  const only = values.length === 1 ? (values[0] as bigint) : null;
  if (only !== null) {
    const plain: IntegerFormat = { prefix: false, upper: true, group: 0, twos: 0, pad: false };
    const show = (b: Radix): string => {
      const r = formatInteger(only, b, plain);
      return r.ok ? short(r.text) : '–';
    };
    stats.length = 0;
    stats.push(
      { label: { en: 'Decimal', bn: 'দশমিক' }, value: show(10) },
      { label: { en: 'Binary', bn: 'বাইনারি' }, value: show(2) },
      { label: { en: 'Octal', bn: 'অক্টাল' }, value: show(8) },
      { label: { en: 'Hexadecimal', bn: 'হেক্সাডেসিমাল' }, value: show(16) },
      { label: { en: 'Bits needed', bn: 'প্রয়োজনীয় বিট' }, value: count(bitLength(only)) }
    );
  }
  return { ok: true, output: out.join('\n'), stats, notes };
}

/* ------------------------------------------------------------------------------------------------ Unicode */

export function runUnicode(input: string, o: OptionValues): RunResult {
  const mode = pick(o.mode, ['escape', 'unescape', 'inspect'] as const, 'escape');
  const notes: Note[] = [];
  if (mode === 'escape') {
    const style = pick(o.style, ESCAPE_STYLES, 'js');
    const output = escapeText(input, style, o.ascii !== false);
    const lone = findLoneSurrogate(input);
    if (lone >= 0) {
      notes.push({
        kind: 'warning',
        text: { en: `The text contains an unpaired surrogate at position ${lone + 1}. It is written as its own code unit, which is not a valid character on its own (HTML replaces it with U+FFFD).`, bn: `টেক্সটে ${lone + 1} নম্বর অবস্থানে একটি unpaired surrogate আছে। এটি আলাদা code unit হিসেবে লেখা হয়েছে, যা এককভাবে বৈধ অক্ষর নয় (HTML একে U+FFFD দিয়ে বদলায়)।` }
      });
    }
    return {
      ok: true,
      output,
      stats: [
        { label: { en: 'Characters (code points)', bn: 'অক্ষর (code point)' }, value: count(Array.from(input).length) },
        { label: { en: 'UTF-16 code units', bn: 'UTF-16 code unit' }, value: count(input.length) },
        { label: { en: 'UTF-8 bytes', bn: 'UTF-8 বাইট' }, value: count(new TextEncoder().encode(input).length) }
      ],
      notes
    };
  }
  if (mode === 'unescape') {
    const r = unescapeText(input, { css: o.css === true, controls: o.controls !== false });
    if (r.replaced === 0) {
      notes.push({
        kind: 'info',
        text: { en: 'No escapes were found, so the text is shown unchanged. Supported: \\uXXXX, \\u{…}, \\UXXXXXXXX, \\xNN, U+XXXX, &#xX;, &#N;, and CSS \\XXXX when that option is on.', bn: 'কোনো escape পাওয়া যায়নি, তাই টেক্সট অপরিবর্তিত দেখানো হয়েছে। সমর্থিত: \\uXXXX, \\u{…}, \\UXXXXXXXX, \\xNN, U+XXXX, &#xX;, &#N;, এবং অপশন চালু থাকলে CSS \\XXXX।' }
      });
    }
    if (r.outOfRange.length > 0) {
      notes.push({
        kind: 'warning',
        text: { en: `${r.outOfRange.slice(0, 3).join(', ')}${r.outOfRange.length > 3 ? ` and ${r.outOfRange.length - 3} more` : ''} ${r.outOfRange.length === 1 ? 'is' : 'are'} above U+10FFFF, the last Unicode code point, and ${r.outOfRange.length === 1 ? 'was' : 'were'} replaced by U+FFFD (�).`, bn: `${r.outOfRange.slice(0, 3).join(', ')} U+10FFFF-এর (সর্বশেষ Unicode code point) উপরে, তাই U+FFFD (�) দিয়ে বদলানো হয়েছে।` }
      });
    }
    if (r.lone.length > 0) {
      notes.push({
        kind: 'warning',
        text: { en: `The result contains ${r.lone.length === 1 ? 'an unpaired surrogate' : `${r.lone.length} unpaired surrogates`} (a \\uD800–\\uDFFF escape without its partner), which is not a valid character on its own.`, bn: `ফলাফলে ${r.lone.length}টি unpaired surrogate আছে (জোড়া ছাড়া \\uD800–\\uDFFF escape), যা এককভাবে বৈধ অক্ষর নয়।` }
      });
    }
    return {
      ok: true,
      output: r.text,
      stats: [
        { label: { en: 'Escapes replaced', bn: 'বদলানো escape' }, value: count(r.replaced) },
        { label: { en: 'Characters', bn: 'অক্ষর' }, value: count(Array.from(r.text).length) },
        { label: { en: 'UTF-8 bytes', bn: 'UTF-8 বাইট' }, value: count(new TextEncoder().encode(r.text).length) }
      ],
      notes
    };
  }
  const r = inspectText(input);
  const rows = [r.header, ...r.lines];
  if (r.total > r.shown) rows.push(`… ${count(r.total - r.shown)} more character${r.total - r.shown === 1 ? '' : 's'} not listed (the first ${count(INSPECT_LIMIT)} are shown)`);
  if (r.bidi > 0) {
    notes.push({
      kind: 'warning',
      text: { en: `The text contains ${r.bidi} bidirectional control character${r.bidi === 1 ? '' : 's'} (U+202A–U+202E, U+2066–U+2069). They change how text is displayed and can make code look different from what it does (the “Trojan Source” attack). Remove them unless they are intended.`, bn: `টেক্সটে ${r.bidi}টি bidirectional control character আছে (U+202A–U+202E, U+2066–U+2069)। এগুলো টেক্সট দেখানোর ধরন বদলায় এবং কোড যা করে তার চেয়ে অন্যরকম দেখাতে পারে (“Trojan Source” আক্রমণ)। ইচ্ছাকৃত না হলে সরিয়ে দিন।` }
    });
  }
  if (r.invisible > r.bidi) {
    const n = r.invisible - r.bidi;
    notes.push({
      kind: 'warning',
      text: { en: `The text contains ${n} invisible character${n === 1 ? '' : 's'} (zero-width spaces and joiners, soft hyphens or a byte order mark). They are easy to miss in code, URLs and identifiers; they are shown as “·” below.`, bn: `টেক্সটে ${n}টি অদৃশ্য অক্ষর আছে (zero-width space, joiner, soft hyphen বা byte order mark)। কোড, URL ও identifier-এ এগুলো সহজেই চোখ এড়ায়; নিচে “·” দিয়ে দেখানো হয়েছে।` }
    });
  }
  if (r.lone > 0) {
    notes.push({ kind: 'warning', text: { en: `The text contains ${r.lone} unpaired surrogate${r.lone === 1 ? '' : 's'}, which is not valid Unicode text. UTF-8 encoders replace it with U+FFFD.`, bn: `টেক্সটে ${r.lone}টি unpaired surrogate আছে, যা বৈধ Unicode টেক্সট নয়। UTF-8 এনকোডার একে U+FFFD দিয়ে বদলায়।` } });
  }
  return {
    ok: true,
    output: rows.join('\n'),
    stats: [
      { label: { en: 'Characters', bn: 'অক্ষর' }, value: count(r.total) },
      { label: { en: 'Different characters', bn: 'ভিন্ন অক্ষর' }, value: count(r.distinct) },
      { label: { en: 'UTF-8 bytes', bn: 'UTF-8 বাইট' }, value: count(r.utf8Bytes) },
      { label: { en: 'Scripts', bn: 'লিপি' }, value: r.scripts.length === 0 ? '–' : r.scripts.length <= 3 ? r.scripts.join(', ') : `${r.scripts.slice(0, 2).join(', ')} +${r.scripts.length - 2}` },
      { label: { en: 'Outside the BMP', bn: 'BMP-র বাইরে' }, value: count(r.astral) }
    ],
    notes
  };
}
