/** Runners for the HTML, CSS and JavaScript formatters and minifiers (unit-tested in runners.test.ts). The work itself lives in `@/lib/code`. */
import { formatCode, type CodeLanguage, type CodeResult, type FormatSettings } from '@/lib/code/format';
import { gzipSize } from '@/lib/code/gzip';
import { minifyCss, minifyHtml, minifyJs, type MinifyResult } from '@/lib/code/minify';
import { utf8Length } from '@/lib/format';
import type { OptionValues, RunResult } from '@/tools/shared/TextTool';

const count = (n: number): string => n.toLocaleString('en');
const pick = <T extends string>(value: unknown, allowed: readonly T[], fallback: T): T => (allowed.includes(value as T) ? (value as T) : fallback);
const flag = (o: OptionValues, id: string, fallback: boolean): boolean => (typeof o[id] === 'boolean' ? (o[id] as boolean) : fallback);
const num = (o: OptionValues, id: string, fallback: number): number => {
  const v = Number(o[id]);
  return Number.isFinite(v) ? v : fallback;
};
const lines = (text: string): number => (text === '' ? 0 : text.split('\n').length - (text.endsWith('\n') ? 1 : 0));

type Note = { kind: 'info' | 'warning'; text: string | { en: string; bn: string } };

function fromCode(r: CodeResult): RunResult {
  if (!r.ok) return { ok: false, error: { message: r.message, hint: r.hint, line: r.line, column: r.column, frame: r.frame } };
  const notes: Note[] = r.warnings.map((text) => ({ kind: 'warning', text }));
  if (r.unchanged) notes.push({ kind: 'info', text: { en: 'This code was already formatted with these settings.', bn: 'এই কোড আগে থেকেই এই সেটিংসে ফরম্যাট করা ছিল।' } });
  return { ok: true, output: r.output, notes, stats: [{ label: { en: 'Lines', bn: 'লাইন' }, value: count(lines(r.output)) }] };
}

function settingsFrom(o: OptionValues): Partial<FormatSettings> {
  return {
    indent: pick(o.indent, ['2', '4', 'tab'] as const, '2'),
    printWidth: num(o, 'width', 80),
    singleQuote: flag(o, 'singleQuote', false),
    semi: flag(o, 'semi', true),
    trailingComma: pick(o.trailingComma, ['none', 'es5', 'all'] as const, 'all'),
    arrowParens: pick(o.arrowParens, ['always', 'avoid'] as const, 'always'),
    bracketSpacing: flag(o, 'bracketSpacing', true),
    quoteProps: pick(o.quoteProps, ['as-needed', 'consistent', 'preserve'] as const, 'as-needed'),
    whitespace: pick(o.whitespace, ['css', 'strict', 'ignore'] as const, 'css'),
    singleAttributePerLine: flag(o, 'attrPerLine', false),
    bracketSameLine: flag(o, 'bracketSameLine', false),
    embedded: flag(o, 'embedded', true)
  };
}

export const runHtmlFormat = async (input: string, o: OptionValues): Promise<RunResult> => fromCode(await formatCode('html', input, settingsFrom(o)));
export const runJsFormat = async (input: string, o: OptionValues): Promise<RunResult> => fromCode(await formatCode('javascript', input, settingsFrom(o)));
export const runCssFormat = async (input: string, o: OptionValues): Promise<RunResult> => fromCode(await formatCode(pick(o.language, ['css', 'scss', 'less'] as const, 'css') satisfies CodeLanguage, input, settingsFrom(o)));

/* ---------------------------------------------------------------------------------------------- minifiers */

async function fromMinify(input: string, r: MinifyResult): Promise<RunResult> {
  if (!r.ok) return { ok: false, error: { message: r.message, hint: r.hint, line: r.line, column: r.column, frame: r.frame } };
  const before = utf8Length(input);
  const after = utf8Length(r.output);
  const [gzBefore, gzAfter] = await Promise.all([gzipSize(input), gzipSize(r.output)]);
  const notes: Note[] = r.warnings.map((text) => ({ kind: 'warning', text }));
  if (after >= before && r.warnings.length === 0) notes.push({ kind: 'info', text: { en: 'The result is not smaller than the input: it was probably minified already.', bn: 'ফলাফল ইনপুটের চেয়ে ছোট নয়: সম্ভবত আগেই মিনিফাই করা ছিল।' } });
  const saved = before > 0 ? Math.round(((before - after) / before) * 100) : 0;
  const stats: Array<{ label: { en: string; bn: string }; value: string }> = [
    { label: { en: 'Size before', bn: 'আগের সাইজ' }, value: `${count(before)} B` },
    { label: { en: 'Size after', bn: 'পরের সাইজ' }, value: `${count(after)} B` },
    { label: { en: 'Saved', bn: 'কমেছে' }, value: `${Math.max(0, saved)}%` }
  ];
  if (gzBefore !== null && gzAfter !== null) stats.push({ label: { en: 'Gzipped, before → after', bn: 'জিজিপ, আগে → পরে' }, value: `${count(gzBefore)} → ${count(gzAfter)} B` });
  return { ok: true, output: r.output, notes, stats };
}

export async function runCssMinify(input: string, o: OptionValues): Promise<RunResult> {
  return fromMinify(input, await minifyCss(input, { restructure: flag(o, 'restructure', false), comments: pick(o.comments, ['none', 'important', 'first'] as const, 'important') }));
}

export async function runJsMinify(input: string, o: OptionValues): Promise<RunResult> {
  return fromMinify(
    input,
    await minifyJs(input, {
      compress: flag(o, 'compress', true),
      mangle: flag(o, 'mangle', true),
      toplevel: flag(o, 'toplevel', false),
      module: flag(o, 'module', false),
      dropConsole: flag(o, 'dropConsole', false),
      keepNames: flag(o, 'keepNames', false),
      comments: pick(o.comments, ['none', 'license', 'all'] as const, 'license'),
      ecma: pick(o.ecma, ['5', '2015', '2020'] as const, '5')
    })
  );
}

export async function runHtmlMinify(input: string, o: OptionValues): Promise<RunResult> {
  return fromMinify(
    input,
    await minifyHtml(input, {
      keepComments: flag(o, 'keepComments', false),
      blockSpaces: flag(o, 'blockSpaces', false),
      embedded: flag(o, 'embedded', true),
      shortAttributes: flag(o, 'shortAttributes', true),
      unquote: flag(o, 'unquote', false),
      removeEmpty: flag(o, 'removeEmpty', false)
    })
  );
}
