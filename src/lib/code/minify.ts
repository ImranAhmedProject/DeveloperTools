/**
 * Minifiers for CSS (csso), JavaScript (Terser) and HTML (own implementation, see html-minify.ts). Everything runs in the browser; the libraries
 * are loaded the first time they are needed. Pure functions apart from that lazy load (unit-tested in minify.test.ts).
 */
import { frameAt } from '@/lib/text-position';
import { findUnbalanced } from './balance';
import { safeMinifyCss, type CssComments } from './css-safe-min';
import type { CodeFailure, Hint } from './format';
import { looksLikeTypeScript } from './typescript-signs';

export { minifyHtml, type HtmlMinifyOptions } from './html-minify';
export type { CssComments };

export interface MinifySuccess {
  ok: true;
  output: string;
  warnings: string[];
}
export type MinifyResult = MinifySuccess | CodeFailure;

const normalize = (text: string): string => text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
const NON_ASCII = /[^\u0000-\u007f]/;

function lineColumn(text: string, offset: number): { line: number; column: number } {
  const before = text.slice(0, offset);
  return { line: before.split('\n').length, column: offset - (before.lastIndexOf('\n') + 1) + 1 };
}

/* ------------------------------------------------------------------------------------------------ CSS */

export interface CssMinifyOptions {
  /** csso's rule merging and reordering: smaller, but only safe for CSS that does not depend on hacks or on the order of rules. */
  restructure: boolean;
  comments: CssComments;
  /** The line of the page where this style sheet starts (when it is the content of a <style> block): error positions are reported on that scale. */
  firstLine: number;
}

export const defaultCssMinifyOptions: CssMinifyOptions = { restructure: false, comments: 'important', firstLine: 1 };

export async function minifyCss(source: string, partial: Partial<CssMinifyOptions> = {}): Promise<MinifyResult> {
  const options = { ...defaultCssMinifyOptions, ...partial };
  const input = normalize(source);
  const problem = findUnbalanced(input, false, options.firstLine);
  if (problem) {
    const at = lineColumn(input, problem.offset);
    return {
      ok: false,
      message: problem.message,
      hint: { en: 'Fix this bracket first: unbalanced CSS cannot be minified safely.', bn: 'আগে এই বন্ধনীটি ঠিক করুন: বন্ধনী মিলছে না এমন CSS নিরাপদে মিনিফাই করা যায় না।' },
      line: options.firstLine - 1 + at.line,
      column: at.column,
      frame: frameAt(input, problem.offset)
    };
  }

  const { syntax } = await import('csso/dist/csso.esm');
  const parseErrors: Array<{ message: string; line: number; column: number }> = [];
  let output: string;
  try {
    const ast = syntax.parse(input, {
      context: 'stylesheet',
      // the type definitions of css-tree omit the position that the error object has at run time
      onParseError: (e) => parseErrors.push({ message: e.message, line: (e as unknown as { line: number }).line, column: (e as unknown as { column: number }).column })
    });
    const compressed = syntax.compress(ast, { restructure: options.restructure, comments: options.comments === 'none' ? false : options.comments === 'first' ? 'first-exclamation' : 'exclamation' });
    output = syntax.generate(compressed.ast);
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : String(error) };
  }

  const warnings: string[] = [];
  if (parseErrors.length > 0) {
    const first = parseErrors[0] as { message: string; line: number; column: number };
    warnings.push(
      `csso could not read ${parseErrors.length === 1 ? 'one place' : `${parseErrors.length} places`} in this CSS (first: line ${options.firstLine - 1 + first.line}, column ${first.column}: ${first.message}), and it drops what it cannot read. To keep everything, only comments and whitespace were removed and no values were shortened. Typical causes are CSS nesting, range media queries such as (width >= 600px), @scope, or old Internet Explorer hacks.`
    );
    output = safeMinifyCss(input, options.comments);
  } else if (NON_ASCII.test(output) && !NON_ASCII.test(input)) {
    warnings.push('The result contains non-ASCII characters (csso writes escapes such as \\201C as the real character). Save and serve the file as UTF-8.');
  }
  if (output === '' && input.trim() !== '') warnings.push('The result is empty: the input contained only comments or empty rules.');
  return { ok: true, output, warnings };
}

/* ------------------------------------------------------------------------------------------------ JavaScript */

export interface JsMinifyOptions {
  compress: boolean;
  mangle: boolean;
  /** Also rename and remove top-level names (safe only for code that nothing else refers to). */
  toplevel: boolean;
  /** The code is an ES module (import/export, top-level await). Implies `toplevel`. */
  module: boolean;
  dropConsole: boolean;
  /** Keep function and class names (they show up in stack traces and in `fn.name`). */
  keepNames: boolean;
  comments: 'none' | 'license' | 'all';
  ecma: '5' | '2015' | '2020';
  /** The line of the page where this script starts (when it is the content of a <script> block): error positions are reported on that scale. */
  firstLine: number;
}

export const defaultJsMinifyOptions: JsMinifyOptions = { compress: true, mangle: true, toplevel: false, module: false, dropConsole: false, keepNames: false, comments: 'license', ecma: '5', firstLine: 1 };

interface TerserError {
  message?: string;
  line?: number;
  col?: number;
  pos?: number;
}

function terserMessage(raw: string): string {
  const unexpected = /^Unexpected token: (\w+) \((.*)\)$/s.exec(raw);
  if (unexpected) {
    if (unexpected[1] === 'eof') return 'The code ends too early: a bracket, string, comment or statement is not finished.';
    return `Unexpected token “${unexpected[2]}”`;
  }
  return raw;
}

export async function minifyJs(source: string, partial: Partial<JsMinifyOptions> = {}): Promise<MinifyResult> {
  const options = { ...defaultJsMinifyOptions, ...partial };
  const input = normalize(source);
  const { minify } = await import('terser');
  const warnings: string[] = [];
  let output: string;
  try {
    const result = await minify(input, {
      ecma: Number(options.ecma) as 5 | 2015 | 2020,
      module: options.module,
      toplevel: options.toplevel,
      compress: options.compress ? { drop_console: options.dropConsole, passes: 1 } : false,
      mangle: options.mangle ? { keep_fnames: options.keepNames } : false,
      keep_fnames: options.keepNames,
      keep_classnames: options.keepNames,
      format: { comments: options.comments === 'none' ? false : options.comments === 'all' ? 'all' : 'some' }
    });
    output = result.code ?? '';
  } catch (error) {
    const e = (error ?? {}) as TerserError;
    const message = terserMessage(typeof e.message === 'string' ? e.message : String(error));
    const hint: Hint = looksLikeTypeScript(input)
      ? {
          en: 'This looks like TypeScript. Terser reads plain JavaScript only, so type annotations, interfaces and enums are not accepted. Remove the types (or compile to JavaScript) first.',
          bn: 'এটি TypeScript-এর মতো দেখাচ্ছে। Terser শুধু সাধারণ JavaScript পড়ে, তাই টাইপ অ্যানোটেশন, interface ও enum গ্রহণ করে না। আগে টাইপগুলো সরান (বা JavaScript-এ কম্পাইল করুন)।'
        }
      : options.module
        ? { en: 'Paste the code into the JavaScript Formatter for a more precise error. Terser reads plain JavaScript only: JSX and TypeScript are not supported.', bn: 'আরও নির্দিষ্ট ত্রুটি দেখতে কোডটি JavaScript Formatter-এ পেস্ট করুন। Terser শুধু সাধারণ JavaScript পড়ে: JSX ও TypeScript সমর্থিত নয়।' }
        : { en: 'Paste the code into the JavaScript Formatter for a more precise error. If the code uses top-level await, turn on “ES module”. JSX and TypeScript are not supported.', bn: 'আরও নির্দিষ্ট ত্রুটি দেখতে কোডটি JavaScript Formatter-এ পেস্ট করুন। কোডে টপ-লেভেল await থাকলে “ES module” চালু করুন। JSX ও TypeScript সমর্থিত নয়।' };
    if (typeof e.line === 'number' && typeof e.pos === 'number') {
      return { ok: false, message, hint, line: options.firstLine - 1 + e.line, column: (e.col ?? 0) + 1, frame: frameAt(input, e.pos) };
    }
    return { ok: false, message, hint };
  }
  if ((options.toplevel || options.module) && (options.compress || options.mangle)) {
    warnings.push('Top-level names were renamed and unused ones removed. That is only safe if nothing else (other scripts, inline event handlers, window.name) refers to them.');
  }
  if (options.dropConsole && options.compress) warnings.push('Calls to console.log and the other console methods were removed.');
  if (output === '' && input.trim() !== '') {
    warnings.push('The result is empty: nothing in this code has an effect that Terser can see (everything is unused or only comments). Turn off “Compress”, or make sure the code calls or exports something.');
  }
  return { ok: true, output, warnings };
}
