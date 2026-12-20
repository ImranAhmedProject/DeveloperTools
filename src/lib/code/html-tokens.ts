/**
 * A small HTML tokenizer that keeps every character of the input: joining the `raw` of all tokens gives the input back exactly.
 * It follows the HTML tokenizer rules that matter for minifying and checking embedded code (comments, quoted attribute values that contain
 * `>`, raw-text elements such as `<script>` and `<style>`), and it does not build a tree. Pure functions (unit-tested in html-tokens.test.ts).
 */

export interface HtmlAttribute {
  name: string;
  /** Text between the quotes (or the bare value); null when the attribute has no value. Character references are not decoded. */
  value: string | null;
  quote: '"' | "'" | '';
}

export type HtmlToken =
  | { type: 'text'; raw: string; start: number }
  | { type: 'comment'; raw: string; start: number; closed: boolean }
  | { type: 'doctype'; raw: string; start: number }
  /** `<?…>` and `<![CDATA[…]]>`: kept exactly as written. */
  | { type: 'other'; raw: string; start: number }
  | { type: 'start'; name: string; attrs: HtmlAttribute[]; selfClosing: boolean; raw: string; start: number }
  | { type: 'end'; name: string; raw: string; start: number }
  /** The content of `<script>`, `<style>`, `<textarea>`, `<title>` and the other raw-text elements, up to (not including) the closing tag. */
  | { type: 'raw'; name: string; raw: string; start: number };

export interface HtmlTokenization {
  tokens: HtmlToken[];
  /** Problems that made the tokenizer leave the rest of a construct as written (an unterminated tag or comment). */
  problems: Array<{ offset: number; message: string }>;
}

/** Elements whose content is text, not markup, until the matching end tag. */
export const RAW_TEXT_ELEMENTS: ReadonlySet<string> = new Set(['script', 'style', 'textarea', 'title', 'xmp', 'iframe', 'noembed', 'noframes']);

const SPACE = /[ \t\n\f\r]/;
const LETTER = /[A-Za-z]/;

function lineOf(text: string, offset: number): number {
  let line = 1;
  for (let i = text.indexOf('\n'); i !== -1 && i < offset; i = text.indexOf('\n', i + 1)) line++;
  return line;
}

interface TagScan {
  end: number;
  name: string;
  attrs: HtmlAttribute[];
  selfClosing: boolean;
}

/** Reads a tag from the `<` at `start`; returns null when the input ends before the closing `>`. */
function scanTag(text: string, start: number, closing: boolean): TagScan | null {
  let i = start + (closing ? 2 : 1);
  const nameStart = i;
  while (i < text.length && !SPACE.test(text[i] as string) && text[i] !== '/' && text[i] !== '>') i++;
  const name = text.slice(nameStart, i).toLowerCase();
  const attrs: HtmlAttribute[] = [];
  let selfClosing = false;
  for (;;) {
    while (i < text.length && (SPACE.test(text[i] as string) || text[i] === '/')) {
      selfClosing = text[i] === '/' && text[i + 1] === '>';
      i++;
    }
    if (i >= text.length) return null;
    if (text[i] === '>') return { end: i + 1, name, attrs, selfClosing: closing ? false : selfClosing };
    selfClosing = false;
    const attrStart = i;
    i++; // the first character is always part of the name, even "="
    while (i < text.length && !SPACE.test(text[i] as string) && text[i] !== '/' && text[i] !== '>' && text[i] !== '=') i++;
    const attrName = text.slice(attrStart, i);
    let j = i;
    while (j < text.length && SPACE.test(text[j] as string)) j++;
    if (text[j] !== '=') {
      attrs.push({ name: attrName, value: null, quote: '' });
      continue;
    }
    j++;
    while (j < text.length && SPACE.test(text[j] as string)) j++;
    const q = text[j];
    if (q === '"' || q === "'") {
      const close = text.indexOf(q, j + 1);
      if (close < 0) return null;
      attrs.push({ name: attrName, value: text.slice(j + 1, close), quote: q });
      i = close + 1;
    } else {
      const valueStart = j;
      while (j < text.length && !SPACE.test(text[j] as string) && text[j] !== '>') j++;
      attrs.push({ name: attrName, value: text.slice(valueStart, j), quote: '' });
      i = j;
    }
  }
}

export function tokenizeHtml(html: string): HtmlTokenization {
  const tokens: HtmlToken[] = [];
  const problems: HtmlTokenization['problems'] = [];
  let i = 0;
  let textFrom = 0;
  const flushText = (to: number): void => {
    if (to > textFrom) tokens.push({ type: 'text', raw: html.slice(textFrom, to), start: textFrom });
  };
  const emit = (token: HtmlToken, end: number): void => {
    flushText(token.start);
    tokens.push(token);
    i = end;
    textFrom = end;
  };

  while (i < html.length) {
    const lt = html.indexOf('<', i);
    if (lt < 0) break;
    i = lt;
    const next = html[i + 1];
    if (html.startsWith('<!--', i)) {
      const close = html.indexOf('-->', i + 4);
      if (close < 0) {
        problems.push({ offset: i, message: `The comment on line ${lineOf(html, i)} is never closed: “-->” is missing. The rest of the page was left as written.` });
        emit({ type: 'comment', raw: html.slice(i), start: i, closed: false }, html.length);
      } else {
        emit({ type: 'comment', raw: html.slice(i, close + 3), start: i, closed: true }, close + 3);
      }
    } else if (next === '!' || next === '?') {
      const isCdata = html.startsWith('<![CDATA[', i);
      const close = isCdata ? html.indexOf(']]>', i) : html.indexOf('>', i);
      const end = close < 0 ? html.length : close + (isCdata ? 3 : 1);
      if (close < 0) problems.push({ offset: i, message: `The declaration on line ${lineOf(html, i)} is never closed. The rest of the page was left as written.` });
      const raw = html.slice(i, end);
      emit({ type: /^<!doctype/i.test(raw) ? 'doctype' : 'other', raw, start: i }, end);
    } else if (next === '/' && LETTER.test(html[i + 2] ?? '')) {
      const tag = scanTag(html, i, true);
      if (!tag) {
        problems.push({ offset: i, message: `The end tag on line ${lineOf(html, i)} is never closed with “>”. The rest of the page was left as written.` });
        i = html.length;
        break;
      }
      emit({ type: 'end', name: tag.name, raw: html.slice(i, tag.end), start: i }, tag.end);
    } else if (next !== undefined && LETTER.test(next)) {
      const tag = scanTag(html, i, false);
      if (!tag) {
        problems.push({ offset: i, message: `The tag on line ${lineOf(html, i)} is never closed with “>” (or an attribute value is missing its closing quote). The rest of the page was left as written.` });
        i = html.length;
        break;
      }
      emit({ type: 'start', name: tag.name, attrs: tag.attrs, selfClosing: tag.selfClosing, raw: html.slice(i, tag.end), start: i }, tag.end);
      if (RAW_TEXT_ELEMENTS.has(tag.name) && !tag.selfClosing) {
        const closer = new RegExp(`</${tag.name}(?=[\\s/>])`, 'ig');
        closer.lastIndex = i;
        const found = closer.exec(html);
        const contentEnd = found ? found.index : html.length;
        if (!found) problems.push({ offset: i, message: `The <${tag.name}> on line ${lineOf(html, tag.end - 1)} has no </${tag.name}>. Its content was left as written.` });
        if (contentEnd > i) emit({ type: 'raw', name: tag.name, raw: html.slice(i, contentEnd), start: i }, contentEnd);
      }
    } else {
      i = lt + 1; // a lone "<" (as in "a < b") is text
    }
  }
  flushText(html.length);
  return { tokens, problems };
}

export interface EmbeddedBlock {
  kind: 'script' | 'style';
  /** The `type` attribute, lower-cased and trimmed; null when absent. */
  type: string | null;
  code: string;
  /** Character index where `code` starts. */
  start: number;
  /** Line of the first character of `code` (1-based). */
  line: number;
}

/** Every `<script>` and `<style>` block with content, in document order. */
export function findEmbeddedBlocks(html: string, tokens: HtmlToken[] = tokenizeHtml(html).tokens): EmbeddedBlock[] {
  const blocks: EmbeddedBlock[] = [];
  tokens.forEach((token, index) => {
    if (token.type !== 'raw' || (token.name !== 'script' && token.name !== 'style')) return;
    const open = tokens[index - 1];
    const type = open?.type === 'start' ? (open.attrs.find((a) => a.name.toLowerCase() === 'type')?.value ?? null) : null;
    blocks.push({ kind: token.name, type: type === null ? null : type.trim().toLowerCase(), code: token.raw, start: token.start, line: lineOf(html, token.start) });
  });
  return blocks;
}

/** Script types that are JavaScript (an absent or empty type is JavaScript too, and so is `module`). */
export function isJavaScriptType(type: string | null): boolean {
  if (type === null || type === '' || type === 'module') return true;
  return /^(?:application|text)\/(?:x-)?(?:java|ecma)script(?:1\.[0-5])?\s*(?:;.*)?$/.test(type);
}

export function isJsonType(type: string | null): boolean {
  return type !== null && (/^application\/(?:[\w.+-]+\+)?json(?:;.*)?$/.test(type) || type === 'importmap' || type === 'speculationrules');
}

export function isCssType(type: string | null): boolean {
  return type === null || type === '' || type === 'text/css';
}

export { lineOf };
