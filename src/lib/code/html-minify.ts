/**
 * An HTML minifier that only makes changes that cannot alter how the page parses or looks with ordinary CSS: it removes comments, collapses
 * whitespace, shortens attributes and (optionally) minifies the embedded CSS, JavaScript and JSON. It never omits tags, never lower-cases
 * or reorders anything, never decodes character references. Changes that depend on the page's CSS are opt-in (see `blockSpaces`).
 *
 * It is a tokenizer plus a small element stack, not a full HTML parser, so it is deliberately conservative: when it cannot be sure, it keeps
 * what was written. Unit-tested in html-minify.test.ts, including against a real HTML parser.
 */
import type { MinifyResult } from './minify';
import { minifyCss, minifyJs } from './minify';
import { isCssType, isJavaScriptType, isJsonType, lineOf, tokenizeHtml, type HtmlAttribute, type HtmlToken } from './html-tokens';

export interface HtmlMinifyOptions {
  keepComments: boolean;
  /**
   * Also remove spaces next to block-level elements (<div>, <p>, <li> …). Smaller, and invisible with the browser's default styles, but it
   * changes the page when your CSS makes such elements inline (for example `li { display: inline-block }`).
   */
  blockSpaces: boolean;
  /** Minify <style>, <script>, JSON scripts and simple style="" attributes. */
  embedded: boolean;
  /** Boolean attributes, redundant type attributes, extra spaces in class. */
  shortAttributes: boolean;
  /** Remove the quotes around attribute values where HTML allows it. */
  unquote: boolean;
  /** Remove empty class, style, id and event-handler attributes. */
  removeEmpty: boolean;
}

export const defaultHtmlMinifyOptions: HtmlMinifyOptions = { keepComments: false, blockSpaces: false, embedded: true, shortAttributes: true, unquote: false, removeEmpty: false };

const VOID = new Set(['area', 'base', 'basefont', 'bgsound', 'br', 'col', 'embed', 'frame', 'hr', 'img', 'input', 'keygen', 'link', 'meta', 'param', 'source', 'track', 'wbr']);

/** Elements that start a new line (or cell) around their content, with the browser's default styles. */
const BLOCK = new Set([
  'address', 'article', 'aside', 'blockquote', 'body', 'br', 'caption', 'center', 'col', 'colgroup', 'dd', 'details', 'dialog', 'dir', 'div', 'dl', 'dt', 'fieldset', 'figcaption', 'figure', 'footer', 'form',
  'frameset', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'head', 'header', 'hgroup', 'hr', 'html', 'legend', 'li', 'listing', 'main', 'menu', 'nav', 'ol', 'optgroup', 'option', 'p', 'plaintext', 'pre', 'search',
  'section', 'summary', 'table', 'tbody', 'td', 'tfoot', 'th', 'thead', 'tr', 'ul', 'xmp'
]);

/** Elements that are not rendered themselves: spaces next to them belong to the content around them. */
const TRANSPARENT = new Set(['script', 'style', 'template', 'meta', 'link', 'base', 'title', 'datalist']);

/** Whitespace-only text directly inside these is never rendered (it is not even kept by the parser in most of them). */
const DROP_BLANK_IN = new Set(['', 'html', 'head', 'table', 'thead', 'tbody', 'tfoot', 'tr', 'colgroup', 'select', 'optgroup']);

const BOOLEAN_ATTRS = new Set([
  'allowfullscreen', 'async', 'autofocus', 'autoplay', 'checked', 'controls', 'default', 'defer', 'disabled', 'formnovalidate', 'hidden', 'inert', 'ismap', 'itemscope', 'loop', 'multiple', 'muted',
  'nomodule', 'novalidate', 'open', 'playsinline', 'readonly', 'required', 'reversed', 'selected'
]);

const CLOSES_P = new Set(['address', 'article', 'aside', 'blockquote', 'details', 'div', 'dl', 'fieldset', 'figcaption', 'figure', 'footer', 'form', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'header', 'hgroup', 'hr', 'main', 'menu', 'nav', 'ol', 'p', 'pre', 'section', 'table', 'ul']);
const TABLE_PARTS = ['td', 'th', 'tr', 'tbody', 'thead', 'tfoot'];
const AUTO_CLOSE: Record<string, readonly string[]> = {
  li: ['li'], dt: ['dt', 'dd'], dd: ['dt', 'dd'], tr: ['td', 'th', 'tr'], td: ['td', 'th'], th: ['td', 'th'],
  thead: TABLE_PARTS, tbody: TABLE_PARTS, tfoot: TABLE_PARTS, option: ['option'], optgroup: ['option', 'optgroup']
};

const WS = /[ \t\n\f\r]+/g;
const PRE_WHITESPACE = /white-space\s*:\s*(?:pre|pre-wrap|pre-line|break-spaces)/i;

interface Frame {
  name: string;
  preserve: boolean;
  foreign: boolean;
}

type Item =
  | { kind: 'text'; text: string; preserve: boolean; parent: string }
  | { kind: 'tag'; out: string; boundary: boolean; transparent: boolean }
  | { kind: 'verbatim'; out: string; boundary: boolean; transparent: boolean };

/** Removes the whitespace of a JSON text that is outside strings, after checking that it is valid JSON. Null when it is not valid. */
export function minifyJsonText(text: string): string | null {
  try {
    JSON.parse(text);
  } catch {
    return null;
  }
  let out = '';
  let inString = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i] as string;
    if (inString) {
      out += ch;
      if (ch === '\\') out += text[++i] ?? '';
      else if (ch === '"') inString = false;
    } else if (ch === '"') {
      inString = true;
      out += ch;
    } else if (ch !== ' ' && ch !== '\t' && ch !== '\n' && ch !== '\r') {
      out += ch;
    }
  }
  return out;
}

function autoClose(stack: Frame[], name: string): void {
  const closers = AUTO_CLOSE[name];
  for (;;) {
    const top = stack[stack.length - 1]?.name;
    if (top === undefined) return;
    if ((closers && closers.includes(top)) || (top === 'p' && CLOSES_P.has(name))) stack.pop();
    else return;
  }
}

const quoteFor = (value: string, preferred: '"' | "'"): string => {
  if (!value.includes(preferred)) return preferred;
  return preferred === '"' ? "'" : '"';
};

/** Inline `style` values with quotes or character references are left alone: re-writing them could clash with the attribute's own quotes. */
async function minifyStyleAttribute(value: string): Promise<string | null> {
  if (/["'&<>\\]/.test(value) || value.trim() === '') return null;
  const { syntax } = await import('csso/dist/csso.esm');
  let failed = false;
  try {
    const ast = syntax.parse(value, { context: 'declarationList', onParseError: () => (failed = true) });
    if (failed) return null;
    const out = syntax.generate(syntax.compress(ast, { restructure: false, comments: false }).ast);
    return /["'&<>]/.test(out) ? null : out;
  } catch {
    return null;
  }
}

interface AttrContext {
  tag: string;
  rel: string | null;
  options: HtmlMinifyOptions;
}

async function serializeAttribute(attr: HtmlAttribute, ctx: AttrContext): Promise<string | null> {
  const { options } = ctx;
  const lower = attr.name.toLowerCase();
  let value = attr.value;

  if (options.shortAttributes && value !== null) {
    if (BOOLEAN_ATTRS.has(lower) && (value === '' || value.toLowerCase() === lower)) value = null;
    else if (lower === 'class') value = value.replace(WS, ' ').trim();
    else if (lower === 'type' && ctx.tag === 'script' && /^(?:text|application)\/(?:x-)?javascript$/i.test(value.trim())) return null;
    else if (lower === 'type' && (ctx.tag === 'style' || (ctx.tag === 'link' && /stylesheet/i.test(ctx.rel ?? ''))) && value.trim().toLowerCase() === 'text/css') return null;
    else if (lower === 'language' && ctx.tag === 'script' && /^javascript$/i.test(value.trim())) return null;
  }
  if (options.removeEmpty && value !== null && value.trim() === '' && (lower === 'class' || lower === 'style' || lower === 'id' || lower.startsWith('on'))) return null;
  if (options.embedded && lower === 'style' && value !== null) value = (await minifyStyleAttribute(value)) ?? value;

  if (value === null) return attr.name;
  if (options.unquote && value !== '' && /^[^\s"'=<>`]+$/.test(value) && !value.endsWith('/')) return `${attr.name}=${value}`;
  const quote = attr.quote === '' ? '"' : attr.quote;
  const q = quoteFor(value, quote);
  return `${attr.name}=${q}${value}${q}`;
}

export async function minifyHtml(source: string, partial: Partial<HtmlMinifyOptions> = {}): Promise<MinifyResult> {
  const options = { ...defaultHtmlMinifyOptions, ...partial };
  const input = source.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const { tokens, problems } = tokenizeHtml(input);
  const warnings: string[] = problems.slice(0, 3).map((p) => p.message);
  const items: Item[] = [];
  const stack: Frame[] = [];
  const fullDocument = /<!doctype|<html[\s>]/i.test(input);

  const pushText = (text: string): void => {
    const preserve = stack.some((f) => f.preserve);
    const parent = stack[stack.length - 1]?.name ?? (fullDocument ? '' : 'body');
    const prev = items[items.length - 1];
    if (prev && prev.kind === 'text' && prev.preserve === preserve && prev.parent === parent) prev.text += text;
    else items.push({ kind: 'text', text, preserve, parent });
  };

  for (let k = 0; k < tokens.length; k++) {
    const tok: HtmlToken = tokens[k] as HtmlToken;
    switch (tok.type) {
      case 'text':
        pushText(tok.raw);
        break;
      case 'comment': {
        const conditional = /^<!--\s*(?:\[if\b|<!\[endif\])/i.test(tok.raw) || tok.raw.startsWith('<!--!');
        if (options.keepComments || conditional || !tok.closed) items.push({ kind: 'verbatim', out: tok.raw, boundary: false, transparent: true });
        break;
      }
      case 'doctype':
        items.push({ kind: 'verbatim', out: tok.raw.replace(WS, ' ').replace(/ >$/, '>'), boundary: true, transparent: false });
        break;
      case 'other':
        items.push({ kind: 'verbatim', out: tok.raw, boundary: false, transparent: true });
        break;
      case 'start': {
        autoClose(stack, tok.name);
        const written = tok.raw.slice(1, 1 + tok.name.length);
        const foreign = stack.some((f) => f.foreign) || tok.name === 'svg' || tok.name === 'math';
        const isVoid = !foreign && VOID.has(tok.name);
        const selfClose = tok.selfClosing && !isVoid;
        const rel = tok.attrs.find((a) => a.name.toLowerCase() === 'rel')?.value ?? null;
        const attrs: string[] = [];
        for (const attr of tok.attrs) {
          const out = await serializeAttribute(attr, { tag: tok.name, rel, options });
          if (out !== null) attrs.push(out);
        }
        const lastUnquoted = tok.attrs.length > 0 && attrs.length > 0 && /=[^"']*$/.test(attrs[attrs.length - 1] as string) && !/["']$/.test(attrs[attrs.length - 1] as string);
        const out = `<${written}${attrs.length ? ` ${attrs.join(' ')}` : ''}${selfClose ? (lastUnquoted ? ' />' : '/>') : '>'}`;
        items.push({ kind: 'tag', out, boundary: BLOCK.has(tok.name), transparent: TRANSPARENT.has(tok.name) });
        if (!isVoid && !(selfClose && foreign)) {
          const style = tok.attrs.find((a) => a.name.toLowerCase() === 'style')?.value ?? '';
          stack.push({ name: tok.name, preserve: tok.name === 'pre' || tok.name === 'listing' || PRE_WHITESPACE.test(style), foreign });
        }
        break;
      }
      case 'end': {
        const at = stack.map((f) => f.name).lastIndexOf(tok.name);
        if (at >= 0) stack.length = at;
        const written = tok.raw.slice(2, 2 + tok.name.length);
        items.push({ kind: 'tag', out: `</${written}>`, boundary: BLOCK.has(tok.name), transparent: TRANSPARENT.has(tok.name) });
        break;
      }
      case 'raw': {
        const open = tokens[k - 1];
        const type = open?.type === 'start' ? (open.attrs.find((a) => a.name.toLowerCase() === 'type')?.value ?? null)?.trim().toLowerCase() ?? null : null;
        const line = lineOf(input, tok.start);
        let out = tok.raw;
        if (tok.name === 'title') {
          out = tok.raw.replace(WS, ' ').trim();
        } else if (options.embedded && tok.name === 'style' && isCssType(type)) {
          const r = await minifyCss(tok.raw, { restructure: false, comments: 'none', firstLine: line });
          if (r.ok) {
            out = r.output;
            warnings.push(...r.warnings.map((w) => `Line ${line}: <style> block: ${w}`));
          } else {
            warnings.push(`Line ${line}: the <style> block was left as written (${r.message}${r.line && !/\bline \d+/.test(r.message) ? `, line ${r.line}` : ''}).`);
          }
        } else if (options.embedded && tok.name === 'script' && isJavaScriptType(type) && tok.raw.trim() !== '') {
          const r = await minifyJs(tok.raw, { module: type === 'module', toplevel: false, comments: 'license', ecma: '5', firstLine: line });
          if (r.ok) {
            out = r.output;
            warnings.push(...r.warnings.map((w) => `Line ${line}: <script> block: ${w}`));
          } else {
            warnings.push(`Line ${line}: the <script> block was left as written (${r.message}${r.line && !/\bline \d+/.test(r.message) ? `, line ${r.line}` : ''}).`);
          }
        } else if (options.embedded && tok.name === 'script' && isJsonType(type)) {
          const min = minifyJsonText(tok.raw);
          if (min === null) warnings.push(`Line ${line}: the <script type="${type}"> block is not valid JSON, so it was left as written.`);
          else out = min;
        }
        items.push({ kind: 'verbatim', out, boundary: false, transparent: true });
        break;
      }
    }
  }

  if (PRE_WHITESPACE.test(input)) {
    warnings.push('This page uses “white-space: pre” (or pre-wrap, pre-line) in its CSS. Whitespace inside elements that use it was collapsed, because only <pre>, <textarea> and inline style attributes are recognised. Check those elements.');
  }

  /* whitespace */
  const isBoundary = (i: number, step: 1 | -1): boolean => {
    for (let j = i + step; j >= 0 && j < items.length; j += step) {
      const item = items[j] as Item;
      if (item.kind === 'text') return false;
      if (item.transparent) continue;
      return item.boundary;
    }
    return true; // start or end of the document
  };
  const out: string[] = [];
  items.forEach((item, i) => {
    if (item.kind !== 'text') {
      out.push(item.out);
      return;
    }
    if (item.preserve) {
      out.push(item.text);
      return;
    }
    let text = item.text.replace(WS, ' ');
    if (text === ' ' && DROP_BLANK_IN.has(item.parent)) return;
    if (options.blockSpaces || i === 0 || i === items.length - 1) {
      if (options.blockSpaces ? isBoundary(i, -1) : i === 0) text = text.replace(/^ /, '');
      if (options.blockSpaces ? isBoundary(i, 1) : i === items.length - 1) text = text.replace(/ $/, '');
    }
    if (text !== '') out.push(text);
  });
  return { ok: true, output: out.join(''), warnings };
}
