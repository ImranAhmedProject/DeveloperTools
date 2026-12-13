/** Pure functions behind the text-based codec tools (unit-tested in runners.test.ts). The React screens only present their results. */
import { encodeTextToBase64 } from '@/lib/codec/base64';
import { NAMED_ENTITIES, decodeEntities, encodeEntitiesCounted, type EntityEncodeMode } from '@/lib/codec/entities';
import { decodeUrl, encodeUrl, type UrlEncodeMode } from '@/lib/codec/url';
import { formatBytes, utf8Length } from '@/lib/format';
import { findLoneSurrogate, positionAt } from '@/lib/text-position';
import type { OptionValues, RunResult } from '@/tools/shared/TextTool';

type Note = { kind: 'info' | 'warning'; text: string | { en: string; bn: string } };

const count = (n: number): string => n.toLocaleString('en');
const showChar = (ch: string): string => (ch === ' ' ? 'space' : ch === '\n' ? 'line break' : ch === '\t' ? 'tab' : ch === '\r' ? 'CR' : ch);
const pick = <T extends string>(value: unknown, allowed: readonly T[], fallback: T): T => (allowed.includes(value as T) ? (value as T) : fallback);

/* ------------------------------------------------------------------ Base64 */

export function runBase64Encode(input: string, o: OptionValues): RunResult {
  const lineLength = Number(o.lines) || 0;
  const output = encodeTextToBase64(input, { urlSafe: o.alphabet === 'url', padding: o.padding !== false, lineLength });
  const bytes = utf8Length(input);
  const chars = output.replace(/\n/g, '').length;
  const notes: Note[] = [];
  const lone = findLoneSurrogate(input);
  if (lone >= 0) {
    notes.push({
      kind: 'warning',
      text: { en: `The text contains an unpaired surrogate at position ${lone + 1}. UTF-8 has no form for it, so it was encoded as U+FFFD (�).`, bn: `টেক্সটে ${lone + 1} নম্বর অবস্থানে একটি unpaired surrogate আছে। UTF-8-এ এর কোনো রূপ নেই, তাই এটি U+FFFD (�) হিসেবে এনকোড হয়েছে।` }
    });
  }
  if (/\n$/.test(input)) {
    notes.push({
      kind: 'info',
      text: { en: 'The input ends with a line break, and that line break is part of the encoded data. Remove it if the receiver should not get it (like `echo -n` in a shell).', bn: 'ইনপুট একটি লাইন ব্রেক দিয়ে শেষ হয়েছে, এবং সেটিও এনকোড হওয়া ডেটার অংশ। প্রাপক যেন না পায় চাইলে এটি মুছে দিন (শেলের `echo -n`-এর মতো)।' }
    });
  }
  return {
    ok: true,
    output,
    stats: [
      { label: { en: 'Input', bn: 'ইনপুট' }, value: formatBytes(bytes) },
      { label: { en: 'Output', bn: 'আউটপুট' }, value: `${count(chars)} ${chars === 1 ? 'char' : 'chars'}` },
      { label: { en: 'Size change', bn: 'আকারের পরিবর্তন' }, value: bytes === 0 ? '–' : `+${Math.round((chars / bytes - 1) * 100)}%` }
    ],
    notes
  };
}

/* --------------------------------------------------------------------- URL */

const URL_MODES = ['component', 'uri', 'form'] as const;

function perLineResult<T extends { ok: boolean; text: string; error?: { message: string; hint: string; index: number } }>(input: string, perLine: boolean, convert: (part: string) => T): { ok: true; output: string } | { ok: false; error: { message: string; hint: string; line: number; column: number } } {
  const parts = perLine ? input.split(/\r?\n/) : [input];
  const out: string[] = [];
  for (let i = 0; i < parts.length; i++) {
    const r = convert(parts[i] as string);
    if (!r.ok && r.error) {
      const pos = perLine ? { line: i + 1, column: r.error.index + 1 } : positionAt(input, r.error.index);
      return { ok: false, error: { message: r.error.message, hint: r.error.hint, ...pos } };
    }
    out.push(r.text);
  }
  return { ok: true, output: out.join('\n') };
}

export function runUrlEncode(input: string, o: OptionValues): RunResult {
  const mode: UrlEncodeMode = pick(o.mode, URL_MODES, 'component');
  const strict = o.strict === true;
  const result = perLineResult(input, o.perLine === true, (part) => encodeUrl(part, mode, { strict }));
  if (!result.ok) return result;

  const cache = new Map<string, boolean>();
  let changed = 0;
  const examples = new Map<string, string>();
  for (const ch of input) {
    let did = cache.get(ch);
    if (did === undefined) {
      const enc = encodeUrl(ch, mode, { strict });
      did = enc.ok && enc.text !== ch;
      cache.set(ch, did);
      if (did && examples.size < 12) examples.set(ch, enc.text);
    }
    if (did) changed++;
  }
  const notes: Note[] = [];
  if (mode === 'component' && /^\s*[a-z][a-z0-9+.-]*:\/\//i.test(input)) {
    notes.push({
      kind: 'warning',
      text: {
        en: 'This looks like a complete URL. “Component” mode also encodes : / ? & = and so breaks the link. Switch to “Full URI” to encode a whole URL; keep “Component” for a single value such as one query parameter.',
        bn: 'এটি একটি পূর্ণ URL মনে হচ্ছে। “Component” মোড : / ? & = ও এনকোড করে, ফলে লিংক ভেঙে যায়। পুরো URL এনকোড করতে “Full URI” বেছে নিন; একটি মান (যেমন একটি কোয়েরি প্যারামিটার) এনকোড করতে “Component” রাখুন।'
      }
    });
  }
  if (examples.size > 0) {
    const list = [...examples].map(([ch, enc]) => `${showChar(ch)} → ${enc}`).join(', ');
    notes.push({ kind: 'info', text: { en: `Encoded: ${list}`, bn: `এনকোড হয়েছে: ${list}` } });
  }
  return {
    ok: true,
    output: result.output,
    stats: [
      { label: { en: 'Characters in', bn: 'ইনপুট অক্ষর' }, value: count([...input].length) },
      { label: { en: 'Characters encoded', bn: 'এনকোড হওয়া অক্ষর' }, value: count(changed) },
      { label: { en: 'Characters out', bn: 'আউটপুট অক্ষর' }, value: count(result.output.length) }
    ],
    notes
  };
}

export function runUrlDecode(input: string, o: OptionValues): RunResult {
  const plusAsSpace = o.plus === true;
  const result = perLineResult(input, o.perLine === true, (part) => decodeUrl(part, { plusAsSpace }));
  if (!result.ok) return result;
  const notes: Note[] = [];
  if (/%[0-9a-fA-F]{2}/.test(result.output)) {
    notes.push({
      kind: 'info',
      text: { en: 'The result still contains percent sequences, so the text may have been encoded more than once. Press “Use as input” to decode it again.', bn: 'ফলাফলে এখনও percent sequence আছে, তাই টেক্সটটি একাধিকবার এনকোড হয়ে থাকতে পারে। আবার ডিকোড করতে “ইনপুট হিসেবে ব্যবহার” চাপুন।' }
    });
  }
  if (!plusAsSpace && input.includes('+') && /[=&]/.test(input)) {
    notes.push({
      kind: 'info',
      text: { en: 'This looks like a query string. In query strings and form data “+” normally means a space; tick “Treat + as space” if that is what you have.', bn: 'এটি কোয়েরি স্ট্রিং মনে হচ্ছে। কোয়েরি স্ট্রিং ও ফর্ম ডেটায় “+” সাধারণত স্পেস বোঝায়; তেমন হলে “Treat + as space” টিক দিন।' }
    });
  }
  return {
    ok: true,
    output: result.output,
    stats: [
      { label: { en: 'Characters in', bn: 'ইনপুট অক্ষর' }, value: count(input.length) },
      { label: { en: 'Characters out', bn: 'আউটপুট অক্ষর' }, value: count([...result.output].length) },
      { label: { en: 'Percent sequences', bn: 'Percent sequence' }, value: count((input.match(/%[0-9a-fA-F]{2}/g) ?? []).length) }
    ],
    notes
  };
}

/* ----------------------------------------------------------- HTML entities */

const ENTITY_MODES = ['basic', 'named', 'decimal', 'hex'] as const;

export function runEntityEncode(input: string, o: OptionValues): RunResult {
  const lone = findLoneSurrogate(input);
  if (lone >= 0) {
    return {
      ok: false,
      error: {
        message: `The text contains an unpaired surrogate (U+${input.charCodeAt(lone).toString(16).toUpperCase()}) at position ${lone + 1}, which HTML cannot represent.`,
        hint: 'Remove the broken character; it usually comes from cutting an emoji in half.',
        ...positionAt(input, lone)
      }
    };
  }
  const mode: EntityEncodeMode = pick(o.mode, ENTITY_MODES, 'basic');
  const { text, references } = encodeEntitiesCounted(input, mode, o.everything === true);
  return {
    ok: true,
    output: text,
    stats: [
      { label: { en: 'Characters in', bn: 'ইনপুট অক্ষর' }, value: count([...input].length) },
      { label: { en: 'References created', bn: 'তৈরি reference' }, value: count(references) },
      { label: { en: 'Characters out', bn: 'আউটপুট অক্ষর' }, value: count(text.length) }
    ]
  };
}

export function runEntityDecode(input: string): RunResult {
  const r = decodeEntities(input);
  const notes: Note[] = [];
  if (r.unknown.length > 0) {
    const list = r.unknown.slice(0, 10).join(' ') + (r.unknown.length > 10 ? ' …' : '');
    notes.push({
      kind: 'warning',
      text: { en: `${r.unknown.length} unknown reference${r.unknown.length === 1 ? '' : 's'} left unchanged: ${list}. This tool knows the 253 classic HTML 4 names; HTML5 added about 2,000 more.`, bn: `${r.unknown.length}টি অজানা reference অপরিবর্তিত রাখা হয়েছে: ${list}। এই টুল ক্লাসিক HTML 4-এর ২৫৩টি নাম চেনে; HTML5 প্রায় ২,০০০ নাম যোগ করেছে।` }
    });
  }
  if (r.invalid.length > 0) {
    notes.push({
      kind: 'warning',
      text: { en: `${r.invalid.length} numeric reference${r.invalid.length === 1 ? ' is' : 's are'} not a valid character (${[...new Set(r.invalid)].slice(0, 6).join(' ')}) and became U+FFFD (�), as browsers do.`, bn: `${r.invalid.length}টি সংখ্যাসূচক reference বৈধ অক্ষর নয় (${[...new Set(r.invalid)].slice(0, 6).join(' ')}) এবং ব্রাউজারের মতোই U+FFFD (�) হয়েছে।` }
    });
  }
  let unterminated = 0;
  for (const m of input.matchAll(/&(#\d+|#[xX][0-9a-fA-F]+|[A-Za-z][A-Za-z0-9]*)(?![A-Za-z0-9;])/g)) {
    const name = m[1] as string;
    if (name.startsWith('#') || NAMED_ENTITIES.has(name)) unterminated++;
  }
  if (unterminated > 0) {
    notes.push({
      kind: 'info',
      text: { en: `${unterminated} reference${unterminated === 1 ? ' has' : 's have'} no closing “;” (for example &amp) and ${unterminated === 1 ? 'was' : 'were'} left as written. Browsers tolerate a few of these; this tool only decodes complete references.`, bn: `${unterminated}টি reference-এ শেষের “;” নেই (যেমন &amp) এবং যেমন ছিল তেমন রাখা হয়েছে। ব্রাউজার কিছু ক্ষেত্রে এগুলো মেনে নেয়; এই টুল কেবল সম্পূর্ণ reference ডিকোড করে।` }
    });
  }
  return {
    ok: true,
    output: r.text,
    stats: [
      { label: { en: 'References decoded', bn: 'ডিকোড হওয়া reference' }, value: count(r.replaced) },
      { label: { en: 'Characters out', bn: 'আউটপুট অক্ষর' }, value: count(r.text.length) }
    ],
    notes
  };
}
