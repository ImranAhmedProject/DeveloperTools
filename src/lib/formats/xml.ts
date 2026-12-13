/**
 * A small, strict XML 1.0 parser (well-formedness only), pretty-printer and minifier.
 *
 * - Errors carry an exact offset (→ line/column) and a plain-language hint.
 * - Text, attribute values, comments, CDATA and processing instructions are kept exactly as written (entities are
 *   never decoded or re-encoded), so formatting cannot change what a document means.
 * - It does not validate against a DTD or schema, does not fetch external entities and never expands entities.
 */
import { positionAt } from '@/lib/text-position';

export interface XmlAttr {
  name: string;
  /** As written (entity references are not decoded). */
  value: string;
  quote: '"' | "'";
}
export interface XmlElement {
  type: 'element';
  name: string;
  attrs: XmlAttr[];
  children: XmlNode[];
  /** Written as `<a/>` (no content). */
  selfClosing: boolean;
}
export interface XmlText {
  type: 'text';
  value: string;
}
export interface XmlComment {
  type: 'comment';
  value: string;
}
export interface XmlCdata {
  type: 'cdata';
  value: string;
}
export interface XmlPi {
  type: 'pi';
  target: string;
  value: string;
}
export interface XmlDoctype {
  type: 'doctype';
  raw: string;
}
export type XmlNode = XmlElement | XmlText | XmlComment | XmlCdata | XmlPi | XmlDoctype;

export interface XmlDeclaration {
  version: string;
  encoding?: string;
  standalone?: string;
}
export interface XmlDocument {
  declaration: XmlDeclaration | null;
  /** Comments, processing instructions and the DOCTYPE before the root element. */
  prolog: XmlNode[];
  root: XmlElement;
  /** Comments and processing instructions after the root element. */
  epilog: XmlNode[];
}
export interface XmlError {
  message: string;
  hint?: string;
  offset: number;
  line: number;
  column: number;
}
export interface XmlWarning {
  message: string;
  line: number;
  column: number;
}
export interface XmlStats {
  elements: number;
  attributes: number;
  textNodes: number;
  comments: number;
  cdata: number;
  processingInstructions: number;
  maxDepth: number;
  namespaces: string[];
}
export type XmlParse = { ok: true; doc: XmlDocument; warnings: XmlWarning[]; stats: XmlStats } | { ok: false; error: XmlError };

export const XML_MAX_DEPTH = 1000;

const NAME_START = ':A-Z_a-z\\u00C0-\\u00D6\\u00D8-\\u00F6\\u00F8-\\u02FF\\u0370-\\u037D\\u037F-\\u1FFF\\u200C-\\u200D\\u2070-\\u218F\\u2C00-\\u2FEF\\u3001-\\uD7FF\\uF900-\\uFDCF\\uFDF0-\\uFFFD\\u{10000}-\\u{EFFFF}';
const NAME_CHAR = `${NAME_START}\\-.0-9\\u00B7\\u0300-\\u036F\\u203F-\\u2040`;
const NAME_SRC = `[${NAME_START}][${NAME_CHAR}]*`;
const NAME = new RegExp(NAME_SRC, 'uy');
const REFERENCE = new RegExp(`&(#[0-9]+|#x[0-9a-fA-F]+|${NAME_SRC});`, 'uy');
const DECLARATION = /<\?xml\s+version\s*=\s*(["'])(1\.[0-9]+)\1(?:\s+encoding\s*=\s*(["'])([A-Za-z][A-Za-z0-9._-]*)\3)?(?:\s+standalone\s*=\s*(["'])(yes|no)\5)?\s*\?>/y;
/** Characters XML 1.0 forbids anywhere (C0 controls except tab, LF and CR, and U+FFFE/U+FFFF) plus unpaired surrogates. */
const FORBIDDEN = /[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]|[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/;
const PREDEFINED = new Set(['amp', 'lt', 'gt', 'quot', 'apos']);
const XML_SPACE = /[ \t\r\n]/;

class XmlSyntaxError extends Error {
  constructor(
    message: string,
    readonly offset: number,
    readonly hint?: string
  ) {
    super(message);
  }
}

const isXmlChar = (code: number): boolean => code === 9 || code === 10 || code === 13 || (code >= 0x20 && code <= 0xd7ff) || (code >= 0xe000 && code <= 0xfffd) || (code >= 0x10000 && code <= 0x10ffff);
const describeChar = (ch: string): string => (ch === '' ? 'the end of the document' : /\s/.test(ch) ? 'a space' : `“${ch}”`);

export function parseXml(source: string): XmlParse {
  try {
    return parseOrThrow(source);
  } catch (error) {
    if (error instanceof XmlSyntaxError) {
      const { line, column } = positionAt(source, error.offset);
      return { ok: false, error: { message: error.message, hint: error.hint, offset: error.offset, line, column } };
    }
    throw error;
  }
}

function parseOrThrow(text: string): XmlParse {
  const n = text.length;
  const bad = text.search(FORBIDDEN);
  if (bad !== -1) {
    const code = text.codePointAt(bad) ?? 0;
    throw new XmlSyntaxError(`Invalid character U+${code.toString(16).toUpperCase().padStart(4, '0')}: XML 1.0 does not allow it anywhere in a document`, bad, 'Remove the character. Control characters usually come from copying text out of a binary file or a terminal.');
  }

  const fail = (message: string, offset: number, hint?: string): never => {
    throw new XmlSyntaxError(message, offset, hint);
  };
  const skipSpace = (from: number): number => {
    let k = from;
    while (k < n && XML_SPACE.test(text[k] ?? '')) k++;
    return k;
  };

  const stats: XmlStats = { elements: 0, attributes: 0, textNodes: 0, comments: 0, cdata: 0, processingInstructions: 0, maxDepth: 0, namespaces: [] };
  const namespaces = new Set<string>();
  const warnings: XmlWarning[] = [];
  const declaredEntities = new Set<string>();
  const prefixScope = new Map<string, number>([
    ['xml', 1],
    ['xmlns', 1]
  ]);
  const warnedPrefixes = new Set<string>();
  const warn = (message: string, offset: number): void => {
    const { line, column } = positionAt(text, offset);
    warnings.push({ message, line, column });
  };

  const checkReferences = (s: string, base: number): void => {
    for (let k = s.indexOf('&'); k !== -1; k = s.indexOf('&', k + 1)) {
      REFERENCE.lastIndex = k;
      const m = REFERENCE.exec(s);
      if (!m || m[1] === undefined) fail('A bare “&” is not allowed in XML', base + k, 'Write &amp; for an ampersand. A reference such as &lt; must end with a semicolon.');
      const body = (m as RegExpExecArray)[1] as string;
      if (body.startsWith('#')) {
        const code = body[1] === 'x' ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
        if (!isXmlChar(code)) fail(`The character reference &${body}; does not name a character XML allows`, base + k);
      } else if (!PREDEFINED.has(body) && !declaredEntities.has(body)) {
        fail(`The entity &${body}; is not declared`, base + k, 'XML only predefines &amp; &lt; &gt; &quot; and &apos;. HTML names such as &nbsp; or &copy; need a numeric reference instead (&#160; and &#169;) or a DTD that declares them.');
      }
    }
  };

  const checkPrefix = (name: string, offset: number): void => {
    const colon = name.indexOf(':');
    if (colon <= 0) return;
    const prefix = name.slice(0, colon);
    if ((prefixScope.get(prefix) ?? 0) === 0 && !warnedPrefixes.has(prefix)) {
      warnedPrefixes.add(prefix);
      warn(`The namespace prefix “${prefix}” is used but never declared (xmlns:${prefix}="…"). The document is still well-formed, but namespace-aware tools will reject it.`, offset);
    }
  };

  let i = text.charCodeAt(0) === 0xfeff ? 1 : 0;
  let declaration: XmlDocument['declaration'] = null;

  if (text.startsWith('<?xml', i) && /[\s?]/.test(text[i + 5] ?? '')) {
    DECLARATION.lastIndex = i;
    const m = DECLARATION.exec(text);
    if (!m) fail('The XML declaration is malformed', i, 'It must look like <?xml version="1.0" encoding="UTF-8"?>: version first, then the optional encoding and standalone, each with quotes.');
    const found = m as RegExpExecArray;
    declaration = { version: found[2] ?? '1.0', encoding: found[4], standalone: found[6] };
    i += found[0].length;
  }

  const prolog: XmlNode[] = [];
  const epilog: XmlNode[] = [];
  const stack: Array<{ el: XmlElement; offset: number }> = [];
  let root: XmlElement | null = null;
  let sawDoctype = false;
  const sink = (): XmlNode[] => (stack.length > 0 ? (stack[stack.length - 1] as { el: XmlElement }).el.children : root ? epilog : prolog);

  while (i < n) {
    const lt = text.indexOf('<', i);
    const end = lt === -1 ? n : lt;
    if (end > i) {
      const segment = text.slice(i, end);
      if (stack.length === 0) {
        const m = /[^ \t\r\n]/.exec(segment);
        if (m) {
          fail(root ? 'Text after the root element is not allowed' : 'Text before the root element is not allowed', i + m.index, root ? 'A document has exactly one root element. Wrap everything in a single parent element.' : 'Start the document with the root element (or an XML declaration).');
        }
      } else {
        const cdataEnd = segment.indexOf(']]>');
        if (cdataEnd !== -1) fail('The sequence “]]>” is not allowed in text', i + cdataEnd, 'Write ]]&gt; instead.');
        checkReferences(segment, i);
        stats.textNodes++;
        (stack[stack.length - 1] as { el: XmlElement }).el.children.push({ type: 'text', value: segment });
      }
    }
    if (lt === -1) break;
    i = lt;

    if (text.startsWith('<!--', i)) {
      const close = text.indexOf('-->', i + 4);
      if (close === -1) fail('This comment is never closed', i, 'End it with -->.');
      const body = text.slice(i + 4, close);
      const dashes = body.indexOf('--');
      if (dashes !== -1) fail('A comment must not contain “--”', i + 4 + dashes, 'XML forbids two hyphens inside a comment. Put a space between them or remove one.');
      if (body.endsWith('-')) fail('A comment must not end with “-->” preceded by a hyphen', close - 1, 'Add a space before the closing -->.');
      stats.comments++;
      sink().push({ type: 'comment', value: body });
      i = close + 3;
    } else if (text.startsWith('<![CDATA[', i)) {
      if (stack.length === 0) fail('A CDATA section is only allowed inside an element', i);
      const close = text.indexOf(']]>', i + 9);
      if (close === -1) fail('This CDATA section is never closed', i, 'End it with ]]>.');
      stats.cdata++;
      sink().push({ type: 'cdata', value: text.slice(i + 9, close) });
      i = close + 3;
    } else if (text.startsWith('<!DOCTYPE', i)) {
      if (root || stack.length > 0) fail('A DOCTYPE is only allowed before the root element', i);
      if (sawDoctype) fail('A document can have only one DOCTYPE', i);
      sawDoctype = true;
      let k = i + 9;
      let depth = 0;
      for (; k < n; k++) {
        const ch = text[k];
        if (ch === '"' || ch === "'") {
          const close = text.indexOf(ch, k + 1);
          if (close === -1) fail('A quote in the DOCTYPE is never closed', k);
          k = close;
        } else if (text.startsWith('<!--', k)) {
          const close = text.indexOf('-->', k + 4);
          if (close === -1) fail('A comment in the DOCTYPE is never closed', k);
          k = close + 2;
        } else if (ch === '[') depth++;
        else if (ch === ']') depth--;
        else if (ch === '>' && depth <= 0) break;
      }
      if (k >= n) fail('The DOCTYPE is never closed', i, 'End it with >.');
      const raw = text.slice(i, k + 1);
      for (const m of raw.matchAll(/<!ENTITY\s+([^\s%][^\s]*)\s/g)) if (m[1]) declaredEntities.add(m[1]);
      prolog.push({ type: 'doctype', raw });
      i = k + 1;
    } else if (text.startsWith('<?', i)) {
      const close = text.indexOf('?>', i + 2);
      if (close === -1) fail('This processing instruction is never closed', i, 'End it with ?>.');
      NAME.lastIndex = i + 2;
      const m = NAME.exec(text);
      if (!m || m.index !== i + 2 || i + 2 + m[0].length > close) fail('A processing instruction needs a name right after “<?”', i + 2);
      const target = (m as RegExpExecArray)[0];
      if (target.toLowerCase() === 'xml') fail('The XML declaration is only allowed at the very start of the document', i, 'Remove this line or move it to the first line, with nothing (not even a blank line) before it.');
      stats.processingInstructions++;
      sink().push({ type: 'pi', target, value: text.slice(i + 2 + target.length, close).replace(/^[ \t\r\n]+/, '') });
      i = close + 2;
    } else if (text.startsWith('</', i)) {
      const close = text.indexOf('>', i + 2);
      if (close === -1) fail('This closing tag is never finished', i, 'End it with >.');
      const name = text.slice(i + 2, close).replace(/[ \t\r\n]+$/, '');
      const top = stack[stack.length - 1];
      if (!top) fail(`The closing tag </${name}> has no matching opening tag`, i, 'Remove it, or add the opening tag it belongs to.');
      const open = top as { el: XmlElement; offset: number };
      if (name !== open.el.name) {
        const opened = positionAt(text, open.offset);
        fail(`The closing tag </${name}> does not match the open element <${open.el.name}> (opened on line ${opened.line}, column ${opened.column})`, i, `Close elements in the reverse order they were opened: this should be </${open.el.name}>. XML names are case-sensitive.`);
      }
      for (const a of open.el.attrs) if (a.name.startsWith('xmlns:')) prefixScope.set(a.name.slice(6), (prefixScope.get(a.name.slice(6)) ?? 1) - 1);
      stack.pop();
      i = close + 1;
    } else if (text.startsWith('<!', i)) {
      fail('Unsupported markup declaration', i, 'Only comments (<!-- -->), CDATA sections (<![CDATA[ ]]>) and one DOCTYPE are allowed here.');
    } else {
      NAME.lastIndex = i + 1;
      const m = NAME.exec(text);
      if (!m || m.index !== i + 1) {
        fail(`A tag name is expected after “<”, but found ${describeChar(text[i + 1] ?? '')}`, i, 'If you meant a literal less-than sign, write &lt;.');
      }
      const name = (m as RegExpExecArray)[0];
      let j = i + 1 + name.length;
      const attrs: XmlAttr[] = [];
      let selfClosing = false;
      for (;;) {
        const ws = skipSpace(j);
        if (text[ws] === '>') {
          j = ws + 1;
          break;
        }
        if (text.startsWith('/>', ws)) {
          selfClosing = true;
          j = ws + 2;
          break;
        }
        if (ws >= n) fail(`The tag <${name}> is never finished`, i, 'End it with > or />.');
        if (ws === j) fail(`Expected a space, “>” or “/>” in <${name}>, but found ${describeChar(text[ws] ?? '')}`, ws, 'Attributes must be separated from the tag name and from each other by white space.');
        NAME.lastIndex = ws;
        const am = NAME.exec(text);
        if (!am || am.index !== ws) fail(`“${text[ws] ?? ''}” cannot start an attribute name in <${name}>`, ws, 'Attribute names must start with a letter, “_” or “:”.');
        const attrName = (am as RegExpExecArray)[0];
        let k = skipSpace(ws + attrName.length);
        if (text[k] !== '=') fail(`The attribute “${attrName}” has no value`, ws, `XML requires every attribute to have a quoted value, for example ${attrName}="${attrName}". HTML-style bare attributes are not allowed.`);
        k = skipSpace(k + 1);
        const quote = text[k];
        if (quote !== '"' && quote !== "'") fail(`The value of “${attrName}” must be in quotes`, k, `Write ${attrName}="…" or ${attrName}='…'.`);
        const valueEnd = text.indexOf(quote as string, k + 1);
        if (valueEnd === -1) fail(`The value of “${attrName}” is never closed`, k, 'Add the closing quote.');
        const value = text.slice(k + 1, valueEnd);
        const lessThan = value.indexOf('<');
        if (lessThan !== -1) fail('“<” is not allowed inside an attribute value', k + 1 + lessThan, 'Write &lt; instead.');
        checkReferences(value, k + 1);
        if (attrs.some((a) => a.name === attrName)) fail(`The attribute “${attrName}” appears twice in <${name}>`, ws, 'Remove one of them.');
        attrs.push({ name: attrName, value, quote: quote as '"' | "'" });
        j = valueEnd + 1;
      }

      if (stack.length >= XML_MAX_DEPTH) fail(`The document is nested more than ${XML_MAX_DEPTH} levels deep`, i, 'Deeply nested documents are not supported here.');
      if (stack.length === 0 && root) fail(`A second root element <${name}> starts here, but a document can have only one root`, i, `Wrap <${root.name}> and <${name}> in one parent element.`);

      // Namespace declarations apply to the element that carries them.
      for (const a of attrs) {
        if (a.name === 'xmlns' || a.name.startsWith('xmlns:')) {
          if (a.value !== '') namespaces.add(a.value);
          if (a.name.startsWith('xmlns:')) prefixScope.set(a.name.slice(6), (prefixScope.get(a.name.slice(6)) ?? 0) + 1);
        }
      }
      checkPrefix(name, i + 1);
      for (const a of attrs) if (!a.name.startsWith('xmlns')) checkPrefix(a.name, i);

      const el: XmlElement = { type: 'element', name, attrs, children: [], selfClosing };
      // A self-closing element has no closing tag to end its namespace scope, so end it here.
      if (selfClosing) for (const a of attrs) if (a.name.startsWith('xmlns:')) prefixScope.set(a.name.slice(6), (prefixScope.get(a.name.slice(6)) ?? 1) - 1);
      stats.elements++;
      stats.attributes += attrs.length;
      if (stack.length === 0) root = el;
      else (stack[stack.length - 1] as { el: XmlElement }).el.children.push(el);
      if (!selfClosing) {
        stack.push({ el, offset: i });
        if (stack.length > stats.maxDepth) stats.maxDepth = stack.length;
      } else if (stats.maxDepth < stack.length + 1) {
        stats.maxDepth = stack.length + 1;
      }
      i = j;
    }
  }

  const unclosed = stack[stack.length - 1];
  if (unclosed) fail(`The element <${unclosed.el.name}> is never closed`, unclosed.offset, `Add </${unclosed.el.name}> before the end of the document.`);
  if (!root) fail('The document has no root element', Math.min(n, i), 'An XML document needs one element that contains everything else, for example <root>…</root>.');

  stats.namespaces = [...namespaces];
  return { ok: true, doc: { declaration, prolog, root: root as XmlElement, epilog }, warnings, stats };
}

/* ------------------------------------------------------------------------------------------------ printing */

export interface XmlPrintOptions {
  /** One indentation step: spaces or a tab. */
  indent: string;
  /** `keep` leaves `<a/>` and `<a></a>` as written. */
  emptyElements: 'keep' | 'self-close' | 'expand';
  /** Put each attribute on its own line when the tag is longer than this many characters (0 = never). */
  wrapAttributes: number;
  sortAttributes: boolean;
  keepComments: boolean;
  keepDeclaration: boolean;
}

export const DEFAULT_PRINT: XmlPrintOptions = { indent: '  ', emptyElements: 'keep', wrapAttributes: 0, sortAttributes: false, keepComments: true, keepDeclaration: true };

const attrText = (a: XmlAttr): string => `${a.name}=${a.quote}${a.value}${a.quote}`;
const orderedAttrs = (el: XmlElement, sort: boolean): XmlAttr[] => (sort ? [...el.attrs].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0)) : el.attrs);
const isBlank = (s: string): boolean => !/[^ \t\r\n]/.test(s);
const hasPreserve = (el: XmlElement): boolean => el.attrs.some((a) => a.name === 'xml:space' && a.value === 'preserve');

export function declarationText(d: XmlDeclaration): string {
  return `<?xml version="${d.version}"${d.encoding ? ` encoding="${d.encoding}"` : ''}${d.standalone ? ` standalone="${d.standalone}"` : ''}?>`;
}

function leafText(node: XmlNode, keepComments: boolean): string {
  switch (node.type) {
    case 'text':
      return node.value;
    case 'comment':
      return keepComments ? `<!--${node.value}-->` : '';
    case 'cdata':
      return `<![CDATA[${node.value}]]>`;
    case 'pi':
      return `<?${node.target}${node.value ? ` ${node.value}` : ''}?>`;
    case 'doctype':
      return node.raw;
    case 'element':
      return '';
  }
}

/**
 * Compact serialization of one element. With `trim` (the minifier), whitespace-only text is dropped only where it is
 * layout: between child elements, or containing a line break. Whitespace inside mixed content (`a <b>b</b> <i>c</i>`)
 * or a lone space such as `<sep> </sep>` is data and stays.
 */
function serialize(el: XmlElement, o: Pick<XmlPrintOptions, 'emptyElements' | 'sortAttributes' | 'keepComments'>, trim: boolean, inPreserve: boolean): string {
  const preserve = inPreserve || hasPreserve(el);
  const attrs = orderedAttrs(el, o.sortAttributes).map((a) => ` ${attrText(a)}`).join('');
  const mixed = el.children.some((c) => (c.type === 'text' && !isBlank(c.value)) || c.type === 'cdata');
  const hasElement = el.children.some((c) => c.type === 'element');
  const droppable = (c: XmlNode): boolean => trim && !preserve && !mixed && c.type === 'text' && isBlank(c.value) && (hasElement || c.value.includes('\n'));
  const kept = el.children.filter((c) => !droppable(c) && !(c.type === 'comment' && !o.keepComments));
  if (kept.length === 0) {
    if (o.emptyElements === 'expand' || (o.emptyElements === 'keep' && !el.selfClosing && !trim)) return `<${el.name}${attrs}></${el.name}>`;
    return `<${el.name}${attrs}/>`;
  }
  let inner = '';
  for (const c of kept) inner += c.type === 'element' ? serialize(c, o, trim, preserve) : leafText(c, o.keepComments);
  return `<${el.name}${attrs}>${inner}</${el.name}>`;
}

export function minifyXml(doc: XmlDocument, o: Pick<XmlPrintOptions, 'keepComments' | 'keepDeclaration'>): string {
  const opts = { emptyElements: 'self-close' as const, sortAttributes: false, keepComments: o.keepComments };
  const parts: string[] = [];
  if (doc.declaration && o.keepDeclaration) parts.push(declarationText(doc.declaration));
  for (const n of doc.prolog) parts.push(leafText(n, o.keepComments));
  parts.push(serialize(doc.root, opts, true, false));
  for (const n of doc.epilog) parts.push(leafText(n, o.keepComments));
  return parts.filter((p) => p !== '').join('');
}

export interface PrintResult {
  text: string;
  /** Elements whose text and tags were left exactly as written because they mix text with child elements, or are xml:space="preserve". */
  untouched: number;
}

export function printXml(doc: XmlDocument, options: XmlPrintOptions): PrintResult {
  const o = options;
  const lines: string[] = [];
  let untouched = 0;

  const openTag = (el: XmlElement, depth: number, close: '>' | '/>'): string => {
    const pad = o.indent.repeat(depth);
    const attrs = orderedAttrs(el, o.sortAttributes);
    const single = `${pad}<${el.name}${attrs.map((a) => ` ${attrText(a)}`).join('')}${close}`;
    if (o.wrapAttributes > 0 && attrs.length > 1 && single.length > o.wrapAttributes) {
      const inner = o.indent.repeat(depth + 1);
      return `${pad}<${el.name}\n${attrs.map((a) => `${inner}${attrText(a)}`).join('\n')}${close}`;
    }
    return single;
  };

  const emit = (node: XmlNode, depth: number, preserved: boolean): void => {
    const pad = o.indent.repeat(depth);
    if (node.type !== 'element') {
      const t = leafText(node, o.keepComments);
      if (t !== '') lines.push(pad + t);
      return;
    }
    const el = node;
    const preserve = preserved || hasPreserve(el);
    const kids = el.children.filter((c) => !(c.type === 'comment' && !o.keepComments));
    const compactOpts = { emptyElements: o.emptyElements, sortAttributes: o.sortAttributes, keepComments: o.keepComments };
    const onlyBlank = kids.every((c) => c.type === 'text' && isBlank(c.value));

    if (kids.length === 0 || (onlyBlank && !preserve && kids.some((c) => c.type === 'text' && c.value.includes('\n')))) {
      const selfClose = o.emptyElements === 'self-close' || (o.emptyElements === 'keep' && el.selfClosing);
      lines.push(selfClose ? openTag(el, depth, '/>') : `${openTag(el, depth, '>')}</${el.name}>`);
      return;
    }
    const hasText = kids.some((c) => (c.type === 'text' && !isBlank(c.value)) || c.type === 'cdata');
    const hasMarkup = kids.some((c) => c.type === 'element' || c.type === 'comment' || c.type === 'pi');
    if (preserve || (hasText && hasMarkup)) {
      untouched++;
      lines.push(pad + serialize(el, compactOpts, false, preserved));
      return;
    }
    if (hasText || onlyBlank) {
      // Text only: keep it on one line, exactly as written.
      const tag = openTag(el, depth, '>');
      lines.push(`${tag}${kids.map((c) => leafText(c, o.keepComments)).join('')}</${el.name}>`);
      return;
    }
    lines.push(openTag(el, depth, '>'));
    for (const c of kids) if (!(c.type === 'text' && isBlank(c.value))) emit(c, depth + 1, preserve);
    lines.push(`${pad}</${el.name}>`);
  };

  if (doc.declaration && o.keepDeclaration) lines.push(declarationText(doc.declaration));
  for (const n of doc.prolog) emit(n, 0, false);
  emit(doc.root, 0, false);
  for (const n of doc.epilog) emit(n, 0, false);
  return { text: lines.join('\n'), untouched };
}
