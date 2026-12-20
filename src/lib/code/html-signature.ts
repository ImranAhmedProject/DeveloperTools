/**
 * Test helper (not used by the app): reduces an HTML document to the list of what a browser would build from it — elements, their attributes,
 * and text — so that a minified page can be compared with the original through a real HTML parser (parse5, the parser used by jsdom).
 */
import { parse, type DefaultTreeAdapterMap } from 'parse5';

type Node = DefaultTreeAdapterMap['node'];
type Element = DefaultTreeAdapterMap['element'];

const BOOLEAN = new Set(['allowfullscreen', 'async', 'autofocus', 'autoplay', 'checked', 'controls', 'default', 'defer', 'disabled', 'formnovalidate', 'hidden', 'inert', 'ismap', 'itemscope', 'loop', 'multiple', 'muted', 'nomodule', 'novalidate', 'open', 'playsinline', 'readonly', 'required', 'reversed', 'selected']);
const IGNORABLE_PARENTS = new Set(['html', 'head', 'table', 'thead', 'tbody', 'tfoot', 'tr', 'colgroup', 'select', 'optgroup']);
const WS = /[ \t\n\f\r]+/g;

export interface SignatureOptions {
  /** Trim text at the edges of every text node (for the "spaces around block elements" mode). */
  trim: boolean;
}

function attributes(el: Element): string {
  return el.attrs
    .map(({ name, value }) => {
      let v = value;
      if (BOOLEAN.has(name) && (v === '' || v === name)) v = '';
      if (name === 'class') v = v.replace(WS, ' ').trim();
      if (name === 'style') v = '…';
      if (el.nodeName === 'script' && name === 'type' && /^(?:text|application)\/javascript$/i.test(v)) return '';
      if (el.nodeName === 'script' && name === 'language') return '';
      if ((el.nodeName === 'style' || el.nodeName === 'link') && name === 'type' && v.toLowerCase() === 'text/css') return '';
      return ` ${name}=${JSON.stringify(v)}`;
    })
    .join('');
}

export function signature(html: string, { trim }: SignatureOptions): string[] {
  const out: string[] = [];
  let lastWasText = false;
  const push = (token: string, isText = false): void => {
    out.push(token);
    lastWasText = isText;
  };
  const walk = (node: Node, preserve: boolean, parent: string): void => {
    if (node.nodeName === '#comment') return;
    if (node.nodeName === '#text') {
      let value = (node as DefaultTreeAdapterMap['textNode']).value;
      if (!preserve) {
        value = value.replace(WS, ' ');
        if (trim) value = value.trim();
        if (value === ' ' && IGNORABLE_PARENTS.has(parent)) return;
      }
      if (value === '') return;
      // text nodes that a removed comment used to separate are one node after minifying
      if (lastWasText) out[out.length - 1] = `T${JSON.stringify((JSON.parse((out[out.length - 1] as string).slice(1)) as string) + value)}`;
      else push(`T${JSON.stringify(value)}`, true);
      return;
    }
    if (node.nodeName === '#document' || node.nodeName === '#document-fragment') {
      for (const child of (node as DefaultTreeAdapterMap['document']).childNodes) walk(child, preserve, '');
      return;
    }
    if (node.nodeName === '#documentType') {
      push('<!doctype>');
      return;
    }
    const el = node as Element;
    push(`<${el.nodeName}${attributes(el)}>`);
    if (el.nodeName === 'script' || el.nodeName === 'style') {
      const text = el.childNodes.map((c) => ('value' in c ? c.value : '')).join('');
      const type = el.attrs.find((a) => a.name === 'type')?.value ?? '';
      let code = text.trim() === '' ? '' : '[code]';
      if (/json|importmap/i.test(type)) {
        try {
          code = JSON.stringify(JSON.parse(text));
        } catch {
          code = text;
        }
      }
      push(`C${code}`);
    } else if (el.nodeName === 'title') {
      push(`T${JSON.stringify(el.childNodes.map((c) => ('value' in c ? c.value : '')).join('').replace(WS, ' ').trim())}`);
    } else {
      const keep = preserve || el.nodeName === 'pre' || el.nodeName === 'textarea' || el.nodeName === 'listing';
      const children = el.nodeName === 'template' ? (el as unknown as { content: { childNodes: Node[] } }).content.childNodes : el.childNodes;
      for (const child of children) walk(child, keep, el.nodeName);
    }
    push(`</${el.nodeName}>`);
  };
  // noscript content is markup for the browsers that have scripting off, so compare it as markup
  walk(parse(html, { scriptingEnabled: false }), false, '');
  // whitespace that ends up at the very end of the body (after </html>) is trimmed by the minifier
  for (let i = out.length - 1; i > 0; i--) {
    if (out[i] === '</body>' || out[i] === '</html>') continue;
    if (/^T"\s*"$/.test(out[i] as string)) out.splice(i, 1);
    else if (/^T".*\s"$/.test(out[i] as string) && !trim) out[i] = (out[i] as string).replace(/\s"$/, '"');
    break;
  }
  return out;
}
