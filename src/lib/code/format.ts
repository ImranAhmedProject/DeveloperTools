/**
 * HTML, CSS (SCSS, Less) and JavaScript formatting with Prettier's standalone build. Prettier is loaded the first time it is needed, in the
 * browser only; nothing is sent anywhere. Pure functions apart from that lazy load (unit-tested in format.test.ts).
 *
 * Two things are added on top of Prettier so that the tool never shows a wrong result:
 *  - style sheets with unbalanced brackets are refused (Prettier's CSS parser silently drops the code after them);
 *  - for CSS and HTML the words of the result are compared with the words of the input, and a result that lost or gained any is refused.
 */
import type { Options, Plugin } from 'prettier';
import { frameAt } from '@/lib/text-position';
import { findUnbalanced } from './balance';
import { findEmbeddedBlocks, isCssType, isJavaScriptType, tokenizeHtml } from './html-tokens';
import { changedWords } from './words';
import { looksLikeTypeScript } from './typescript-signs';

export type CodeLanguage = 'html' | 'css' | 'scss' | 'less' | 'javascript';

export type Hint = string | { en: string; bn: string };

export interface CodeFailure {
  ok: false;
  message: string;
  hint?: Hint;
  line?: number;
  column?: number;
  frame?: string;
}

export interface CodeSuccess {
  ok: true;
  output: string;
  /** Things the person should know about the result (English; they come from the tool, not from the code). */
  warnings: string[];
  /** True when the input was already formatted this way (apart from the final line break). */
  unchanged: boolean;
}

export type CodeResult = CodeSuccess | CodeFailure;

export interface FormatSettings {
  indent: 'tab' | '2' | '4';
  printWidth: number;
  singleQuote: boolean;
  semi: boolean;
  trailingComma: 'none' | 'es5' | 'all';
  arrowParens: 'always' | 'avoid';
  bracketSpacing: boolean;
  quoteProps: 'as-needed' | 'consistent' | 'preserve';
  whitespace: 'css' | 'strict' | 'ignore';
  singleAttributePerLine: boolean;
  bracketSameLine: boolean;
  embedded: boolean;
}

export const defaultFormatSettings: FormatSettings = {
  indent: '2',
  printWidth: 80,
  singleQuote: false,
  semi: true,
  trailingComma: 'all',
  arrowParens: 'always',
  bracketSpacing: true,
  quoteProps: 'as-needed',
  whitespace: 'css',
  singleAttributePerLine: false,
  bracketSameLine: false,
  embedded: true
};

export const MIN_WIDTH = 20;
export const MAX_WIDTH = 400;

/** Largest accepted input per tool: the work runs on the page itself, so a very large input would freeze it. */
export const MAX_FORMAT_CHARS = 500_000;

type PrettierModule = typeof import('prettier/standalone');

async function plugins(language: CodeLanguage, embedded: boolean): Promise<Plugin[]> {
  const wanted: Array<Promise<unknown>> = [];
  const needJs = language === 'javascript' || (language === 'html' && embedded);
  const needCss = language === 'css' || language === 'scss' || language === 'less' || (language === 'html' && embedded);
  if (language === 'html') wanted.push(import('prettier/plugins/html'));
  if (needJs) wanted.push(import('prettier/plugins/babel'), import('prettier/plugins/estree'));
  if (needCss) wanted.push(import('prettier/plugins/postcss'));
  return (await Promise.all(wanted)) as Plugin[];
}

export function prettierOptions(language: CodeLanguage, settings: FormatSettings): Options {
  const width = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, Math.round(settings.printWidth) || defaultFormatSettings.printWidth));
  const base: Options = { printWidth: width, useTabs: settings.indent === 'tab', tabWidth: settings.indent === 'tab' ? 4 : Number(settings.indent), endOfLine: 'lf' };
  switch (language) {
    case 'javascript':
      return { ...base, parser: 'babel', semi: settings.semi, singleQuote: settings.singleQuote, trailingComma: settings.trailingComma, arrowParens: settings.arrowParens, bracketSpacing: settings.bracketSpacing, quoteProps: settings.quoteProps };
    case 'html':
      return {
        ...base,
        parser: 'html',
        htmlWhitespaceSensitivity: settings.whitespace,
        singleAttributePerLine: settings.singleAttributePerLine,
        bracketSameLine: settings.bracketSameLine,
        embeddedLanguageFormatting: settings.embedded ? 'auto' : 'off',
        singleQuote: settings.singleQuote
      };
    default:
      return { ...base, parser: language, singleQuote: settings.singleQuote };
  }
}

const normalize = (text: string): string => text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');

function offsetOf(text: string, line: number, column: number): number {
  let offset = 0;
  for (let l = 1; l < line; l++) {
    const next = text.indexOf('\n', offset);
    if (next < 0) return text.length;
    offset = next + 1;
  }
  return Math.min(text.length, offset + Math.max(0, column - 1));
}

const SCSS_SIGNS = /(?:^|[\s;{])\$[\w-]+\s*:|@(?:mixin|include|use|forward|extend|function|each|if|else|return)\b|#\{|^\s*\/\/|[;{]\s*\/\//m;
const LESS_SIGNS = /(?:^|[\s;{])@[\w-]+\s*:|\.[\w-]+\s*\([^)]*\)\s*;|@\{[\w-]+\}|~["']/;

function hintFor(language: CodeLanguage, message: string, input: string): Hint | undefined {
  if (language === 'javascript') {
    if (looksLikeTypeScript(input)) {
      return {
        en: 'This looks like TypeScript. This tool formats JavaScript and JSX, so type annotations, interfaces and enums are not accepted. Remove the types (or compile to JavaScript) first.',
        bn: 'এটি TypeScript-এর মতো দেখাচ্ছে। এই টুল JavaScript ও JSX ফরম্যাট করে, তাই টাইপ অ্যানোটেশন, interface ও enum গ্রহণ করে না। আগে টাইপগুলো সরান (বা JavaScript-এ কম্পাইল করুন)।'
      };
    }
    return {
      en: 'Look at the line and column shown: the problem is usually a missing bracket, comma or quote at or just before that place.',
      bn: 'যে লাইন ও কলাম দেখানো হয়েছে সেটি দেখুন: সমস্যা সাধারণত ওই জায়গায় বা তার ঠিক আগে একটি বন্ধনী, কমা বা কোটেশন বাদ পড়েছে।'
    };
  }
  if (language === 'html') {
    if (/Unexpected closing tag/.test(message)) {
      return {
        en: 'An end tag has no matching start tag. Check that tags are closed in the reverse order they were opened. Note that a <p> is closed automatically when a block element such as <div> starts.',
        bn: 'একটি শেষের ট্যাগের সঙ্গে মিলে যাওয়া শুরুর ট্যাগ নেই। যে ক্রমে ট্যাগ খোলা হয়েছে তার উল্টো ক্রমে বন্ধ হয়েছে কি না দেখুন। মনে রাখবেন <div>-এর মতো ব্লক এলিমেন্ট শুরু হলে <p> নিজে থেকেই বন্ধ হয়ে যায়।'
      };
    }
    if (/Unexpected character "EOF"/.test(message)) {
      return {
        en: 'The page ends inside a tag or an attribute value. Look for a missing “>” or a missing closing quote.',
        bn: 'পেজটি একটি ট্যাগ বা অ্যাট্রিবিউট ভ্যালুর মাঝখানে শেষ হয়েছে। “>” বা শেষের কোটেশন বাদ পড়েছে কি না দেখুন।'
      };
    }
    return undefined;
  }
  if (/Unclosed|Unknown word|Missed semicolon|Unexpected PostCSS|could not be understood/i.test(message)) {
    if (language === 'css' && SCSS_SIGNS.test(input)) return { en: 'This looks like SCSS (variables, nesting, mixins or // comments). Choose “SCSS” as the language.', bn: 'এটি SCSS-এর মতো দেখাচ্ছে (ভেরিয়েবল, নেস্টিং, মিক্সিন বা // কমেন্ট)। ভাষা হিসেবে “SCSS” বেছে নিন।' };
    if (language === 'css' && LESS_SIGNS.test(input)) return { en: 'This looks like Less (@variables or mixins). Choose “Less” as the language.', bn: 'এটি Less-এর মতো দেখাচ্ছে (@ভেরিয়েবল বা মিক্সিন)। ভাষা হিসেবে “Less” বেছে নিন।' };
    return {
      en: 'Look for a stray “{” or “}”, a missing “;” between declarations, or a rule nested inside another rule (plain CSS does not allow that outside @media-style at-rules; choose SCSS if you use nesting).',
      bn: 'বাড়তি “{” বা “}”, ঘোষণার মাঝে “;” বাদ পড়া, বা এক রুলের ভেতরে আরেক রুল আছে কি না দেখুন (প্লেইন CSS-এ তা চলে না; নেস্টিং ব্যবহার করলে SCSS বেছে নিন)।'
    };
  }
  return undefined;
}

function cleanMessage(raw: string): string {
  const first = raw.split('\n')[0] ?? raw;
  return first
    .replace(/^(?:CssSyntaxError|SyntaxError):\s*/, '')
    .replace(/\s*\(\d+:\d+\)\s*$/, '')
    .replace(/\s*For more info see \S+/, '')
    .trim();
}

interface PrettierError {
  message?: string;
  loc?: { start?: { line: number; column: number } };
  name?: string;
}

function failure(language: CodeLanguage, input: string, error: unknown): CodeFailure {
  const e = (error ?? {}) as PrettierError;
  const start = e.loc?.start;
  let message = cleanMessage(typeof e.message === 'string' ? e.message : String(error));
  if (e.name === 'UnexpectedNodeError' || /^Unexpected PostCSS node/.test(message)) message = 'This style sheet could not be understood (a malformed or unsupported construct).';
  if (!start) {
    return { ok: false, message: message || 'The code could not be processed.', hint: hintFor(language, message, input) };
  }
  const offset = offsetOf(input, start.line, start.column);
  if (message === 'Unexpected token') {
    const ch = input[offset];
    if (ch && /\S/.test(ch)) message = `Unexpected token “${ch}”`;
  }
  return { ok: false, message, hint: hintFor(language, message, input), line: start.line, column: start.column, frame: frameAt(input, offset) };
}

function lostCode(before: string, after: string): CodeFailure | null {
  const changed = changedWords(before, after);
  if (changed.length === 0) return null;
  const shown = changed
    .slice(0, 3)
    .map((c) => `“${c.word}” (${c.before} → ${c.after})`)
    .join(', ');
  return {
    ok: false,
    message: `The formatter's result does not contain the same words as your code (${shown}${changed.length > 3 ? `, and ${changed.length - 3} more` : ''}), so formatting it could have lost part of your code. Nothing is shown rather than a wrong result.`,
    hint: {
      en: 'This usually means a bracket or quote is out of place in a way the parser quietly tolerates. Check the code near the words listed.',
      bn: 'সাধারণত এর মানে কোনো বন্ধনী বা কোটেশন এমন জায়গায় আছে যা পার্সার চুপচাপ মেনে নিয়েছে। উল্লিখিত শব্দগুলোর আশেপাশের কোড দেখুন।'
    }
  };
}

async function checkEmbedded(prettier: PrettierModule, plugs: Plugin[], input: string, settings: FormatSettings): Promise<string[]> {
  const warnings: string[] = [];
  for (const block of findEmbeddedBlocks(input)) {
    if (block.code.trim() === '') continue;
    let parser: 'babel' | 'css' | null = null;
    if (block.kind === 'script' && isJavaScriptType(block.type)) parser = 'babel';
    else if (block.kind === 'style' && isCssType(block.type)) parser = 'css';
    if (!parser) continue;
    const label = block.kind === 'script' ? '<script>' : '<style>';
    if (parser === 'css') {
      const problem = findUnbalanced(block.code, false, block.line);
      if (problem) {
        warnings.push(`The ${label} block starting on line ${block.line} was left as written. ${problem.message}`);
        continue;
      }
    }
    try {
      await prettier.format(block.code, { ...prettierOptions(parser === 'babel' ? 'javascript' : 'css', settings), plugins: plugs });
    } catch (error) {
      const e = error as PrettierError;
      const at = e.loc?.start ? ` on line ${block.line + e.loc.start.line - 1}` : '';
      warnings.push(`The ${label} block starting on line ${block.line} was left as written because it has a syntax error${at}: ${cleanMessage(String(e.message ?? error))}.`);
    }
  }
  return warnings;
}

export async function formatCode(language: CodeLanguage, source: string, partial: Partial<FormatSettings> = {}): Promise<CodeResult> {
  const settings: FormatSettings = { ...defaultFormatSettings, ...partial };
  const input = normalize(source);
  const warnings: string[] = [];

  if (language !== 'html' && language !== 'javascript') {
    const problem = findUnbalanced(input, language !== 'css');
    if (problem) {
      const { line, column } = lineColumn(input, problem.offset);
      return { ok: false, message: problem.message, hint: { en: 'Fix this bracket first: a style sheet with unbalanced brackets cannot be formatted safely.', bn: 'আগে এই বন্ধনীটি ঠিক করুন: বন্ধনী মিলছে না এমন স্টাইল শিট নিরাপদে ফরম্যাট করা যায় না।' }, line, column, frame: frameAt(input, problem.offset) };
    }
  }

  const prettier: PrettierModule = await import('prettier/standalone');
  const plugs = await plugins(language, settings.embedded);
  let output: string;
  try {
    output = await prettier.format(input, { ...prettierOptions(language, settings), plugins: plugs });
  } catch (error) {
    return failure(language, input, error);
  }

  if (language !== 'javascript') {
    const lost = lostCode(input, output);
    if (lost) return lost;
  }
  if (language === 'html') {
    const { problems } = tokenizeHtml(input);
    for (const p of problems.slice(0, 3)) warnings.push(p.message);
    if (settings.embedded) warnings.push(...(await checkEmbedded(prettier, plugs, input, settings)));
  }
  return { ok: true, output, warnings, unchanged: output.trimEnd() === input.trimEnd() };
}

function lineColumn(text: string, offset: number): { line: number; column: number } {
  const before = text.slice(0, offset);
  const line = before.split('\n').length;
  return { line, column: offset - (before.lastIndexOf('\n') + 1) + 1 };
}
