import { parse } from 'parse5';
import { describe, expect, it } from 'vitest';
import { escapeHtml, previewDocument, RESET_SAMPLE_BODY, RESET_SAMPLE_CSS, safeStyleText, svgDataUri } from './preview-document';

type Node = { nodeName: string; childNodes?: Node[]; attrs?: Array<{ name: string; value: string }>; value?: string };
const walk = (n: Node, visit: (n: Node) => void): void => {
  visit(n);
  for (const c of n.childNodes ?? []) walk(c, visit);
};
const find = (root: Node, name: string): Node[] => {
  const out: Node[] = [];
  walk(root, (n) => {
    if (n.nodeName === name) out.push(n);
  });
  return out;
};

describe('previewDocument', () => {
  it('writes a complete document with a policy that allows no script and no network', () => {
    const html = previewDocument({ styles: ['a{color:red}'], body: '<p>x</p>' });
    expect(html.startsWith('<!doctype html>')).toBe(true);
    expect(html).toContain('<meta charset="utf-8">');
    expect(html).toContain("default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:");
    expect(html).not.toMatch(/script-src|connect-src/);
    expect(html).toContain('<html lang="en" dir="ltr">');
  });

  it('is read by a real HTML parser without a single error, and puts the pieces where they belong', () => {
    const errors: string[] = [];
    const doc = parse(previewDocument({ styles: ['a{color:red}', 'b{color:blue}'], body: RESET_SAMPLE_BODY }), { onParseError: (e) => errors.push(e.code) }) as unknown as Node;
    expect(errors).toEqual([]);
    expect(find(doc, 'style')).toHaveLength(2);
    expect(find(doc, 'script')).toHaveLength(0);
    expect(find(doc, 'meta').some((m) => m.attrs?.some((a) => a.name === 'http-equiv' && a.value === 'Content-Security-Policy'))).toBe(true);
    // the style sheets keep their order
    expect(find(doc, 'style').map((s) => s.childNodes?.[0]?.value?.trim())).toEqual(['a{color:red}', 'b{color:blue}']);
  });

  it('keeps the language and direction, and cannot be tricked by them', () => {
    const html = previewDocument({ body: '', lang: 'ar"><script>x</script>', dir: 'rtl', bodyClass: 'a" onload="x' });
    expect(html).toContain('dir="rtl"');
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('onload="x"');
    expect(html).toContain('class="a&quot; onload=&quot;x"');
  });

  it('the sample page has no script, no event handler and no external address', () => {
    expect(RESET_SAMPLE_BODY).not.toMatch(/<script|\son[a-z]+=|https?:\/\//i);
    expect(RESET_SAMPLE_CSS).not.toMatch(/url\(|@import|https?:\/\//i);
    const errors: string[] = [];
    parse(previewDocument({ body: RESET_SAMPLE_BODY }), { onParseError: (e) => errors.push(e.code) });
    expect(errors).toEqual([]);
  });
});

describe('safeStyleText', () => {
  it('cannot end the style element or open a comment', () => {
    expect(safeStyleText('a{}</style><script>alert(1)</script>')).toBe('a{}<\\/style><script>alert(1)</script>');
    expect(safeStyleText('a{}</STYLE ><p>')).toBe('a{}<\\/STYLE ><p>');
    expect(safeStyleText('<!-- x')).toBe('<\\!-- x');
  });
  it('a hostile style sheet stays inside its element when parsed', () => {
    const errors: string[] = [];
    const evil = 'a{color:red}</style><img src=x onerror=alert(1)><style>';
    const doc = parse(previewDocument({ styles: [evil], body: '<p>ok</p>' }), { onParseError: (e) => errors.push(e.code) }) as unknown as Node;
    expect(find(doc, 'img')).toHaveLength(0);
    expect(find(doc, 'style')).toHaveLength(1);
  });
});

describe('escapeHtml and svgDataUri', () => {
  it('escapes the five characters', () => {
    expect(escapeHtml(`<a href="x" title='y'>&</a>`)).toBe('&lt;a href=&quot;x&quot; title=&#39;y&#39;&gt;&amp;&lt;/a&gt;');
  });
  it('makes a data address that has no raw angle brackets or quotes', () => {
    const uri = svgDataUri('<svg xmlns="http://www.w3.org/2000/svg"><rect width="1" height="1"/></svg>');
    expect(uri.startsWith('data:image/svg+xml,')).toBe(true);
    expect(uri).not.toMatch(/[<>" ]/);
    expect(decodeURIComponent(uri.slice('data:image/svg+xml,'.length))).toContain('<rect width="1" height="1"/>');
  });
});
