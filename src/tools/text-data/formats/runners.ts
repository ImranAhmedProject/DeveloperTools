/** Pure runners for the XML, YAML and CSV tools (unit-tested in runners.test.ts). */
import { DELIMITERS, csvRowsToJson, jsonToCsv, readCsv, type Delimiter } from '@/lib/formats/csv';
import { minifyXml, parseXml, printXml, type XmlDocument, type XmlElement, type XmlError, type XmlPrintOptions } from '@/lib/formats/xml';
import { formatYaml, jsonToYaml, yamlToJson, type YamlError } from '@/lib/formats/yaml';
import { frameAt } from '@/lib/text-position';
import type { OptionValues, RunResult } from '@/tools/shared/TextTool';

const count = (n: number): string => n.toLocaleString('en');
const pick = <T extends string>(value: unknown, allowed: readonly T[], fallback: T): T => (allowed.includes(value as T) ? (value as T) : fallback);
const flag = (o: OptionValues, id: string, fallback: boolean): boolean => (typeof o[id] === 'boolean' ? (o[id] as boolean) : fallback);
const lines = (text: string): number => (text === '' ? 0 : text.split('\n').length - (text.endsWith('\n') ? 1 : 0));

type Note = { kind: 'info' | 'warning'; text: string | { en: string; bn: string } };

/** `2`, `4`, `tab` or `0` (minified) → what the JSON printer takes. */
function jsonIndent(value: unknown): number | '\t' | 0 {
  const v = pick(value, ['2', '4', 'tab', '0'] as const, '2');
  return v === 'tab' ? '\t' : Number(v);
}

/* ------------------------------------------------------------------------------------------------ XML */

function xmlFailure(input: string, e: XmlError): RunResult {
  return { ok: false, error: { message: e.message, hint: e.hint, line: e.line, column: e.column, frame: frameAt(input, e.offset) } };
}

const NON_ASCII = /[^\u0000-\u007f]/;

export function runXmlFormat(input: string, o: OptionValues): RunResult {
  const parsed = parseXml(input);
  if (!parsed.ok) return xmlFailure(input, parsed.error);
  const mode = pick(o.mode, ['format', 'minify'] as const, 'format');
  const keepComments = flag(o, 'comments', true);
  const keepDeclaration = flag(o, 'declaration', true);
  const notes: Note[] = parsed.warnings.slice(0, 5).map((w) => ({ kind: 'warning' as const, text: `Line ${w.line}: ${w.message}` }));
  if (parsed.warnings.length > 5) notes.push({ kind: 'warning', text: `${parsed.warnings.length - 5} more warnings of the same kind.` });

  let output: string;
  const stats: Array<{ label: { en: string; bn: string }; value: string }> = [];
  if (mode === 'minify') {
    output = minifyXml(parsed.doc, { keepComments, keepDeclaration });
    const saved = input.length - output.length;
    stats.push(
      { label: { en: 'Characters before', bn: 'আগে অক্ষর' }, value: count(input.length) },
      { label: { en: 'Characters after', bn: 'পরে অক্ষর' }, value: count(output.length) },
      { label: { en: 'Saved', bn: 'কমেছে' }, value: input.length > 0 ? `${Math.max(0, Math.round((saved / input.length) * 100))}%` : '0%' }
    );
  } else {
    const indent = pick(o.indent, ['2', '4', 'tab'] as const, '2');
    const options: XmlPrintOptions = {
      indent: indent === 'tab' ? '\t' : ' '.repeat(Number(indent)),
      emptyElements: pick(o.empty, ['keep', 'self-close', 'expand'] as const, 'keep'),
      wrapAttributes: Math.max(0, Math.min(1000, Math.floor(Number(o.wrap) || 0))),
      sortAttributes: flag(o, 'sortAttributes', false),
      keepComments,
      keepDeclaration
    };
    const printed = printXml(parsed.doc, options);
    output = printed.text;
    stats.push({ label: { en: 'Lines', bn: 'লাইন' }, value: count(lines(output)) });
    if (printed.untouched > 0) {
      const n = printed.untouched;
      notes.push({
        kind: 'info',
        text: {
          en: `${count(n)} element${n === 1 ? ' mixes' : 's mix'} text with tags (or ${n === 1 ? 'uses' : 'use'} xml:space="preserve"), so ${n === 1 ? 'it was' : 'they were'} left exactly as written: adding line breaks there would change the text.`,
          bn: `${count(n)}টি এলিমেন্টে টেক্সট ও ট্যাগ মিশে আছে (বা xml:space="preserve" আছে), তাই সেগুলো যেমন ছিল তেমনই রাখা হয়েছে: সেখানে লাইন ব্রেক যোগ করলে টেক্সট বদলে যেত।`
        }
      });
    }
  }
  stats.unshift({ label: { en: 'Elements', bn: 'এলিমেন্ট' }, value: count(parsed.stats.elements) }, { label: { en: 'Attributes', bn: 'অ্যাট্রিবিউট' }, value: count(parsed.stats.attributes) });

  const encoding = parsed.doc.declaration?.encoding;
  if (keepDeclaration && encoding && !/^utf-?8$/i.test(encoding) && NON_ASCII.test(output)) {
    notes.push({
      kind: 'warning',
      text: {
        en: `The declaration says encoding="${encoding}", but text copied or downloaded from this page is UTF-8. Change the declaration to UTF-8 (or remove it), or the non-English characters may be misread.`,
        bn: `ঘোষণায় encoding="${encoding}" লেখা, কিন্তু এই পেজ থেকে কপি বা ডাউনলোড করা টেক্সট UTF-8। ঘোষণাটি UTF-8 করুন (বা মুছুন), নইলে ইংরেজি ছাড়া অন্য অক্ষর ভুলভাবে পড়া হতে পারে।`
      }
    });
  }
  return { ok: true, output, stats, notes };
}

/** Indented list of the element names, with attribute names in brackets. Iterative, so deep documents cannot overflow the stack. */
function outline(root: XmlElement, maxLines: number): string {
  const out: string[] = [];
  let total = 0;
  const stack: Array<{ el: XmlElement; depth: number }> = [{ el: root, depth: 0 }];
  for (let item = stack.pop(); item; item = stack.pop()) {
    total++;
    if (out.length < maxLines) {
      const attrs = item.el.attrs.length > 0 ? ` [${item.el.attrs.map((a) => a.name).join(', ')}]` : '';
      out.push(`${'  '.repeat(Math.min(item.depth, 40))}${item.el.name}${attrs}`);
    }
    for (let i = item.el.children.length - 1; i >= 0; i--) {
      const child = item.el.children[i];
      if (child && child.type === 'element') stack.push({ el: child, depth: item.depth + 1 });
    }
  }
  if (total > out.length) out.push(`… ${count(total - out.length)} more elements`);
  return out.join('\n');
}

export function runXmlValidate(input: string): RunResult {
  const parsed = parseXml(input);
  if (!parsed.ok) return xmlFailure(input, parsed.error);
  const { stats, doc } = parsed;
  const notes: Note[] = [
    {
      kind: 'info',
      text: {
        en: 'Well-formed: this XML follows the XML 1.0 syntax rules. It was not checked against a DTD or an XSD schema.',
        bn: 'গঠন সঠিক: এই XML, XML 1.0-এর সিনট্যাক্স নিয়ম মেনে চলে। DTD বা XSD স্কিমার বিরুদ্ধে যাচাই করা হয়নি।'
      }
    },
    ...parsed.warnings.slice(0, 5).map((w) => ({ kind: 'warning' as const, text: `Line ${w.line}: ${w.message}` }))
  ];
  if (parsed.warnings.length > 5) notes.push({ kind: 'warning', text: `${parsed.warnings.length - 5} more warnings of the same kind.` });
  return {
    ok: true,
    output: outline(doc.root, 1000),
    stats: [
      { label: { en: 'Root element', bn: 'রুট এলিমেন্ট' }, value: `<${doc.root.name}>` },
      { label: { en: 'Elements', bn: 'এলিমেন্ট' }, value: count(stats.elements) },
      { label: { en: 'Attributes', bn: 'অ্যাট্রিবিউট' }, value: count(stats.attributes) },
      { label: { en: 'Nesting depth', bn: 'নেস্টিং গভীরতা' }, value: count(stats.maxDepth) },
      { label: { en: 'Namespaces', bn: 'নেমস্পেস' }, value: count(stats.namespaces.length) },
      { label: { en: 'Declared encoding', bn: 'ঘোষিত এনকোডিং' }, value: describeDeclaration(doc) }
    ],
    notes
  };
}

function describeDeclaration(doc: XmlDocument): string {
  const d = doc.declaration;
  if (!d) return '—';
  return d.encoding ?? 'UTF-8 (default)';
}

/* ------------------------------------------------------------------------------------------------ YAML */

function yamlFailure(input: string, e: YamlError | { message: string; hint?: string; line?: number; column?: number; offset?: number }): RunResult {
  return { ok: false, error: { message: e.message, hint: e.hint, line: e.line, column: e.column, frame: e.offset === undefined ? undefined : frameAt(input, e.offset) } };
}

const yamlIndent = (value: unknown): 2 | 4 => (pick(value, ['2', '4'] as const, '2') === '4' ? 4 : 2);
const yamlWidth = (value: unknown): number => Number(pick(value, ['0', '80', '120'] as const, '0'));

export function runYamlFormat(input: string, o: OptionValues): RunResult {
  const r = formatYaml(input, { indent: yamlIndent(o.indent), indentSeq: flag(o, 'indentSeq', true), sortKeys: flag(o, 'sort', false), lineWidth: yamlWidth(o.width), blockStyle: flag(o, 'block', false) });
  if (!r.ok) return yamlFailure(input, r.error);
  return {
    ok: true,
    output: r.text,
    stats: [
      { label: { en: 'Documents', bn: 'ডকুমেন্ট' }, value: count(r.documents) },
      { label: { en: 'Lines', bn: 'লাইন' }, value: count(lines(r.text)) }
    ],
    notes: r.notes
  };
}

export function runYamlToJson(input: string, o: OptionValues): RunResult {
  const r = yamlToJson(input, { indent: jsonIndent(o.indent), sortKeys: flag(o, 'sort', false), merge: flag(o, 'merge', true) });
  if (!r.ok) return yamlFailure(input, r.error);
  return {
    ok: true,
    output: r.json,
    stats: [
      { label: { en: 'Documents', bn: 'ডকুমেন্ট' }, value: count(r.documents) },
      { label: { en: 'JSON characters', bn: 'JSON অক্ষর' }, value: count(r.json.length) }
    ],
    notes: r.notes
  };
}

export function runJsonToYaml(input: string, o: OptionValues): RunResult {
  const r = jsonToYaml(input, { indent: yamlIndent(o.indent), indentSeq: flag(o, 'indentSeq', true), sortKeys: flag(o, 'sort', false), lineWidth: yamlWidth(o.width), quoteAmbiguous: flag(o, 'quote', true) });
  if (!r.ok) return yamlFailure(input, r.error);
  return {
    ok: true,
    output: r.text,
    stats: [{ label: { en: 'Lines', bn: 'লাইন' }, value: count(lines(r.text)) }],
    notes: r.notes
  };
}

/* ------------------------------------------------------------------------------------------------ CSV */

const DELIMITER_NAMES: Record<Delimiter, { en: string; bn: string }> = {
  ',': { en: 'comma', bn: 'কমা' },
  ';': { en: 'semicolon', bn: 'সেমিকোলন' },
  '\t': { en: 'tab', bn: 'ট্যাব' },
  '|': { en: 'pipe', bn: 'পাইপ' }
};

export function runCsvToJson(input: string, o: OptionValues): RunResult {
  const requested = pick(o.delimiter, ['auto', ',', ';', 'tab', '|'] as const, 'auto');
  const read = readCsv(input, { delimiter: requested === 'tab' ? '\t' : requested, skipEmpty: flag(o, 'skipEmpty', true), trim: flag(o, 'trim', false) });
  if (!read.ok) return { ok: false, error: { message: read.error.message, hint: read.error.hint, line: read.error.line, column: read.error.column, frame: frameAt(input, read.error.offset) } };
  const converted = csvRowsToJson(read.rows, { header: flag(o, 'header', true), infer: flag(o, 'infer', true), emptyAs: pick(o.empty, ['string', 'null'] as const, 'string'), indent: jsonIndent(o.indent) });
  const notes: Note[] = [...converted.notes];
  if (requested === 'auto' && DELIMITERS.includes(read.delimiter)) {
    const name = DELIMITER_NAMES[read.delimiter];
    notes.unshift({ kind: 'info', text: { en: `Separator detected: ${name.en}.`, bn: `বিভাজক শনাক্ত হয়েছে: ${name.bn}।` } });
  }
  return {
    ok: true,
    output: converted.json,
    stats: [
      { label: { en: 'Records', bn: 'রেকর্ড' }, value: count(converted.records) },
      { label: { en: 'Columns', bn: 'কলাম' }, value: count(converted.columns) }
    ],
    notes
  };
}

export function runJsonToCsv(input: string, o: OptionValues): RunResult {
  const requested = pick(o.delimiter, [',', ';', 'tab', '|'] as const, ',');
  const r = jsonToCsv(input, {
    delimiter: requested === 'tab' ? '\t' : requested,
    quoteAll: flag(o, 'quoteAll', false),
    eol: pick(o.eol, ['lf', 'crlf'] as const, 'lf') === 'crlf' ? '\r\n' : '\n',
    flatten: flag(o, 'flatten', true),
    arrays: pick(o.arrays, ['json', 'join', 'index'] as const, 'json'),
    header: flag(o, 'header', true),
    bom: flag(o, 'bom', false),
    guard: flag(o, 'guard', false)
  });
  if (!r.ok) return yamlFailure(input, r.error);
  return {
    ok: true,
    output: r.csv,
    stats: [
      { label: { en: 'Rows', bn: 'সারি' }, value: count(r.rows) },
      { label: { en: 'Columns', bn: 'কলাম' }, value: count(r.columns) }
    ],
    notes: r.notes
  };
}
