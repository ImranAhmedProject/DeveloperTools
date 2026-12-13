import { describe, expect, it } from 'vitest';
import { DEFAULT_PRINT, minifyXml, parseXml, printXml, XML_MAX_DEPTH, type XmlDocument, type XmlPrintOptions } from './xml';

function ok(source: string): { doc: XmlDocument; warnings: string[]; stats: ReturnType<typeof parseXml> extends infer R ? (R extends { ok: true; stats: infer S } ? S : never) : never } {
  const r = parseXml(source);
  if (!r.ok) throw new Error(`expected well-formed XML, got: ${r.error.message} (${r.error.line}:${r.error.column})`);
  return { doc: r.doc, warnings: r.warnings.map((w) => w.message), stats: r.stats };
}
function fails(source: string) {
  const r = parseXml(source);
  if (r.ok) throw new Error('expected an error but the document parsed');
  return r.error;
}
const pretty = (source: string, o: Partial<XmlPrintOptions> = {}) => printXml(ok(source).doc, { ...DEFAULT_PRINT, ...o });
const mini = (source: string, o: { keepComments?: boolean; keepDeclaration?: boolean } = {}) => minifyXml(ok(source).doc, { keepComments: o.keepComments ?? true, keepDeclaration: o.keepDeclaration ?? true });

describe('parseXml: well-formed documents', () => {
  it('parses a document with a declaration, attributes, text and an empty element', () => {
    const { doc, stats } = ok('<?xml version="1.0" encoding="UTF-8"?><a><b x="1" y=\'two\'>t</b><c/></a>');
    expect(doc.declaration).toEqual({ version: '1.0', encoding: 'UTF-8', standalone: undefined });
    expect(doc.root.name).toBe('a');
    expect(stats).toMatchObject({ elements: 3, attributes: 2, textNodes: 1, maxDepth: 2 });
    const b = doc.root.children[0];
    expect(b).toMatchObject({ type: 'element', name: 'b', attrs: [{ name: 'x', value: '1', quote: '"' }, { name: 'y', value: 'two', quote: "'" }] });
  });

  it('accepts comments, processing instructions and a DOCTYPE around the root', () => {
    const { doc } = ok('<?xml version="1.0"?>\n<!DOCTYPE note SYSTEM "note.dtd">\n<!-- before -->\n<?pi data here?>\n<note/>\n<!-- after -->\n');
    expect(doc.prolog.map((n) => n.type)).toEqual(['doctype', 'comment', 'pi']);
    expect(doc.epilog.map((n) => n.type)).toEqual(['comment']);
  });

  it('accepts entities declared in the internal DTD subset, and nothing else beyond the five predefined ones', () => {
    const { doc } = ok('<!DOCTYPE a [<!ENTITY brand "ImranTech"> <!ENTITY % param "x">]><a>&brand; &amp; &lt;&gt;&quot;&apos; &#169; &#xA9;</a>');
    expect(doc.root.children[0]).toEqual({ type: 'text', value: '&brand; &amp; &lt;&gt;&quot;&apos; &#169; &#xA9;' });
    expect(fails('<!DOCTYPE a [<!ENTITY % param "x">]><a>&param;</a>').message).toMatch(/not declared/);
  });

  it('keeps CDATA sections and allows markup characters in them', () => {
    const { doc } = ok('<a><![CDATA[1 < 2 && 3 > 2]]></a>');
    expect(doc.root.children).toEqual([{ type: 'cdata', value: '1 < 2 && 3 > 2' }]);
  });

  it('accepts a byte order mark and non-Latin names and text', () => {
    const { doc } = ok('﻿<নাম আইডি="১">রহিম</নাম>');
    expect(doc.root.name).toBe('নাম');
    expect(doc.root.attrs[0]).toMatchObject({ name: 'আইডি', value: '১' });
  });

  it('accepts attribute values containing > and the other quote', () => {
    const { doc } = ok(`<a b="1 > 0" c='say "hi"'/>`);
    expect(doc.root.attrs.map((a) => a.value)).toEqual(['1 > 0', 'say "hi"']);
  });

  it('tracks namespaces and warns once about an undeclared prefix without failing', () => {
    expect(ok('<a xmlns="urn:x" xmlns:p="urn:p"><p:b p:c="1"/></a>')).toMatchObject({ warnings: [], stats: { namespaces: ['urn:x', 'urn:p'] } });
    const undeclared = ok('<s:Envelope><s:Body/><s:Body/></s:Envelope>');
    expect(undeclared.warnings).toHaveLength(1);
    expect(undeclared.warnings[0]).toMatch(/prefix “s”/);
    expect(ok('<a xml:lang="en" xmlns:xlink="urn:l"><b xlink:href="#"/></a>').warnings).toEqual([]);
  });

  it('ends a namespace declaration at the end of its element, including a self-closing one', () => {
    expect(ok('<a><b xmlns:p="urn:p"/><p:c/></a>').warnings).toHaveLength(1);
    expect(ok('<a><b xmlns:p="urn:p"><p:c/></b><p:d/></a>').warnings).toHaveLength(1);
    expect(ok('<a xmlns:p="urn:p"><b><p:c/></b><p:d/></a>').warnings).toEqual([]);
  });

  it('parses 1,000 levels of nesting and refuses one more', () => {
    const nest = (n: number) => `${'<a>'.repeat(n)}${'</a>'.repeat(n)}`;
    expect(ok(nest(XML_MAX_DEPTH)).stats.maxDepth).toBe(XML_MAX_DEPTH);
    expect(fails(nest(XML_MAX_DEPTH + 1)).message).toMatch(/nested more than/);
  });

  it('parses a large document quickly', () => {
    const body = Array.from({ length: 20000 }, (_, i) => `<item id="${i}"><name>Item ${i}</name><tags><tag>a</tag><tag>b</tag></tags></item>`).join('\n');
    const source = `<?xml version="1.0"?>\n<root>\n${body}\n</root>`;
    const t0 = performance.now();
    const doc = ok(source).doc;
    const printed = printXml(doc, DEFAULT_PRINT).text;
    expect(printed.split('\n').length).toBeGreaterThan(100000);
    expect(performance.now() - t0).toBeLessThan(3000);
  });
});

describe('parseXml: errors with exact positions and hints', () => {
  it('reports a mismatched closing tag with the position of both tags', () => {
    const e = fails('<a>\n  <b></a>\n</a>');
    expect(e.message).toMatch(/closing tag <\/a> does not match the open element <b> \(opened on line 2, column 3\)/);
    expect([e.line, e.column]).toEqual([2, 6]);
    expect(e.hint).toMatch(/should be <\/b>/);
  });

  it('reports XML case sensitivity in the hint', () => {
    expect(fails('<Item></item>').hint).toMatch(/case-sensitive/);
  });

  it('reports an element that is never closed at the place it was opened', () => {
    const e = fails('<a>\n<b>\ntext\n</a');
    expect(e.message).toMatch(/closing tag is never finished|never closed/);
    const e2 = fails('<a>\n<b>\ntext');
    expect(e2.message).toBe('The element <b> is never closed');
    expect([e2.line, e2.column]).toEqual([2, 1]);
    expect(e2.hint).toBe('Add </b> before the end of the document.');
  });

  it('reports a closing tag with no opening tag', () => {
    expect(fails('</a>').message).toMatch(/no matching opening tag/);
    expect(fails('<a/></a>').message).toMatch(/no matching opening tag/);
  });

  it('allows exactly one root element', () => {
    const e = fails('<a/>\n<b/>');
    expect(e.message).toMatch(/second root element <b>/);
    expect([e.line, e.column]).toEqual([2, 1]);
    expect(fails('').message).toMatch(/no root element/);
    expect(fails('<!-- only a comment -->').message).toMatch(/no root element/);
  });

  it('rejects text outside the root element', () => {
    expect(fails('hello <a/>').message).toMatch(/before the root/);
    const after = fails('<a/>\nstray');
    expect(after.message).toMatch(/after the root/);
    expect([after.line, after.column]).toEqual([2, 1]);
  });

  it('rejects a bare ampersand and explains the fix', () => {
    const e = fails('<a>fish & chips</a>');
    expect(e.message).toMatch(/bare “&”/);
    expect([e.line, e.column]).toEqual([1, 9]);
    expect(e.hint).toMatch(/&amp;/);
    expect(fails('<a b="x & y"/>').message).toMatch(/bare “&”/);
    expect(fails('<a>&amp</a>').message).toMatch(/bare “&”/);
  });

  it('rejects HTML entities with a numeric alternative', () => {
    const e = fails('<p>a&nbsp;b</p>');
    expect(e.message).toBe('The entity &nbsp; is not declared');
    expect(e.hint).toMatch(/&#160;/);
  });

  it('rejects character references to characters XML forbids', () => {
    expect(fails('<a>&#0;</a>').message).toMatch(/does not name a character XML allows/);
    expect(fails('<a>&#xD800;</a>').message).toMatch(/does not name a character/);
    expect(ok('<a>&#x1F600; &#9;</a>').doc.root.children).toHaveLength(1);
  });

  it('rejects HTML-style attributes', () => {
    const noValue = fails('<input disabled>');
    expect(noValue.message).toBe('The attribute “disabled” has no value');
    expect(noValue.hint).toMatch(/disabled="disabled"/);
    expect(fails('<a href=x/>').message).toMatch(/must be in quotes/);
    expect(fails('<a href="x/>').message).toMatch(/never closed/);
  });

  it('rejects duplicate attributes, "<" in values and missing spaces between attributes', () => {
    expect(fails('<a x="1" x="2"/>').message).toMatch(/appears twice/);
    expect(fails('<a x="1<2"/>').message).toMatch(/“<” is not allowed inside an attribute value/);
    expect(fails('<a x="1"y="2"/>').message).toMatch(/Expected a space/);
  });

  it('rejects an unfinished tag and a stray "<"', () => {
    expect(fails('<a b="1"').message).toMatch(/never finished/);
    const lt = fails('<a>1 < 2</a>');
    expect(lt.message).toMatch(/tag name is expected after “<”/);
    expect(lt.hint).toMatch(/&lt;/);
  });

  it('rejects bad comments, CDATA misuse and "]]>" in text', () => {
    expect(fails('<a><!-- a -- b --></a>').message).toMatch(/must not contain “--”/);
    expect(fails('<a><!-- never closed </a>').message).toMatch(/comment is never closed/);
    expect(fails('<a><!-- x ---></a>').message).toMatch(/must not end/);
    expect(fails('<![CDATA[x]]><a/>').message).toMatch(/only allowed inside an element/);
    expect(fails('<a><![CDATA[x</a>').message).toMatch(/CDATA section is never closed/);
    expect(fails('<a>x ]]> y</a>').message).toMatch(/“\]\]>” is not allowed in text/);
  });

  it('only accepts the XML declaration at the very start and in the right form', () => {
    expect(fails('\n<?xml version="1.0"?><a/>').message).toMatch(/only allowed at the very start/);
    expect(fails('<a/><?xml version="1.0"?>').message).toMatch(/only allowed at the very start/);
    expect(fails('<?xml encoding="UTF-8" version="1.0"?><a/>').message).toMatch(/declaration is malformed/);
    expect(ok('<?xml version="1.1" standalone="yes"?><a/>').doc.declaration).toMatchObject({ version: '1.1', standalone: 'yes' });
  });

  it('rejects characters XML 1.0 forbids', () => {
    const e = fails('<a>x\u0007y</a>');
    expect(e.message).toMatch(/U\+0007/);
    expect([e.line, e.column]).toEqual([1, 5]);
    expect(fails('<a>\ud800</a>').message).toMatch(/U\+D800/);
  });

  it('puts the line and column on the right line of a multi-line document', () => {
    const e = fails('<root>\n  <a>\n    <b x=1/>\n  </a>\n</root>');
    expect([e.line, e.column]).toEqual([3, 10]);
  });

  it('does not accept a DOCTYPE inside the root or twice', () => {
    expect(fails('<a><!DOCTYPE a></a>').message).toMatch(/only allowed before the root/);
    expect(fails('<!DOCTYPE a><!DOCTYPE a><a/>').message).toMatch(/only one DOCTYPE/);
  });
});

describe('printXml', () => {
  const source = '<?xml version="1.0" encoding="UTF-8"?><catalog><book id="1" lang=\'en\'><title>XML &amp; You</title><price>9.99</price></book><!-- note --><book id="2"/></catalog>';

  it('indents element-only content and keeps text-only elements on one line', () => {
    expect(pretty(source).text).toBe(
      ['<?xml version="1.0" encoding="UTF-8"?>', '<catalog>', '  <book id="1" lang=\'en\'>', '    <title>XML &amp; You</title>', '    <price>9.99</price>', '  </book>', '  <!-- note -->', '  <book id="2"/>', '</catalog>'].join('\n')
    );
  });

  it('supports 4 spaces and tabs', () => {
    expect(pretty('<a><b><c/></b></a>', { indent: '    ' }).text).toBe('<a>\n    <b>\n        <c/>\n    </b>\n</a>');
    expect(pretty('<a><b><c/></b></a>', { indent: '\t' }).text).toBe('<a>\n\t<b>\n\t\t<c/>\n\t</b>\n</a>');
  });

  it('controls how empty elements are written', () => {
    const src = '<a><b/><c></c><d>\n</d></a>';
    expect(pretty(src, { emptyElements: 'keep' }).text).toBe('<a>\n  <b/>\n  <c></c>\n  <d></d>\n</a>');
    expect(pretty(src, { emptyElements: 'self-close' }).text).toBe('<a>\n  <b/>\n  <c/>\n  <d/>\n</a>');
    expect(pretty(src, { emptyElements: 'expand' }).text).toBe('<a>\n  <b></b>\n  <c></c>\n  <d></d>\n</a>');
  });

  it('can drop comments and the declaration, sort attributes and wrap long tags', () => {
    expect(pretty(source, { keepComments: false, keepDeclaration: false }).text.startsWith('<catalog>')).toBe(true);
    expect(pretty(source, { keepComments: false }).text).not.toContain('note');
    expect(pretty('<a z="1" b="2" m="3"/>', { sortAttributes: true }).text).toBe('<a b="2" m="3" z="1"/>');
    expect(pretty('<a first="1" second="2" third="3"/>', { wrapAttributes: 20 }).text).toBe('<a\n  first="1"\n  second="2"\n  third="3"/>');
    expect(pretty('<a x="1" y="2"/>', { wrapAttributes: 80 }).text).toBe('<a x="1" y="2"/>');
  });

  it('never changes text, entities, CDATA or attribute values', () => {
    const src = '<a><t>1 &lt; 2 &amp; 3  with   spaces</t><c><![CDATA[ <raw> & ]]></c><u v="a &quot;q&quot; &#169;"/></a>';
    const out = pretty(src).text;
    expect(out).toContain('<t>1 &lt; 2 &amp; 3  with   spaces</t>');
    expect(out).toContain('<c><![CDATA[ <raw> & ]]></c>');
    expect(out).toContain('v="a &quot;q&quot; &#169;"');
  });

  it('leaves mixed content and xml:space="preserve" exactly as written, and counts them', () => {
    const mixed = '<doc><p>Hello <b>big</b> <i>world</i>!</p><pre xml:space="preserve">  keep\n   this  </pre><list><i>1</i></list></doc>';
    const r = pretty(mixed);
    expect(r.text).toContain('<p>Hello <b>big</b> <i>world</i>!</p>');
    expect(r.text).toContain('<pre xml:space="preserve">  keep\n   this  </pre>');
    expect(r.text).toContain('  <list>\n    <i>1</i>\n  </list>');
    expect(r.untouched).toBe(2);
  });

  it('keeps a lone space that is data', () => {
    expect(pretty('<a><sep> </sep></a>').text).toBe('<a>\n  <sep> </sep>\n</a>');
  });

  it('is idempotent and produces well-formed output', () => {
    const once = pretty(source).text;
    const twice = pretty(once).text;
    expect(twice).toBe(once);
    expect(parseXml(once).ok).toBe(true);
    const messy = '<a>\n\n   <b>\n   <c>1</c>\n\n</b>\n<!--x-->\n</a>';
    const m1 = pretty(messy).text;
    expect(pretty(m1).text).toBe(m1);
  });

  it('keeps the DOCTYPE and processing instructions', () => {
    const out = pretty('<?xml version="1.0"?><!DOCTYPE a [<!ENTITY e "x">]><?php echo 1;?><a>&e;</a>').text;
    expect(out).toBe('<?xml version="1.0"?>\n<!DOCTYPE a [<!ENTITY e "x">]>\n<?php echo 1;?>\n<a>&e;</a>');
  });
});

describe('minifyXml', () => {
  it('removes layout whitespace and comments but keeps data', () => {
    const src = '<?xml version="1.0"?>\n<a>\n  <!-- c -->\n  <b x="1">text</b>\n  <c></c>\n  <d>\n  </d>\n</a>\n';
    expect(mini(src, { keepComments: false })).toBe('<?xml version="1.0"?><a><b x="1">text</b><c/><d/></a>');
    expect(mini(src)).toBe('<?xml version="1.0"?><a><!-- c --><b x="1">text</b><c/><d/></a>');
    expect(mini(src, { keepComments: false, keepDeclaration: false })).toBe('<a><b x="1">text</b><c/><d/></a>');
  });

  it('keeps whitespace that is part of mixed content, xml:space="preserve" and lone-space values', () => {
    expect(mini('<p>Hello <b>big</b> <i>world</i></p>')).toBe('<p>Hello <b>big</b> <i>world</i></p>');
    expect(mini('<a>\n  <pre xml:space="preserve">\n  x\n  </pre>\n</a>')).toBe('<a><pre xml:space="preserve">\n  x\n  </pre></a>');
    expect(mini('<a><sep> </sep></a>')).toBe('<a><sep> </sep></a>');
  });

  it('gives the same result before and after pretty-printing element-only documents', () => {
    const src = '<?xml version="1.0"?><catalog><book id="1"><title>A &amp; B</title></book><book id="2"/></catalog>';
    const formatted = pretty(src).text;
    expect(mini(formatted)).toBe(mini(src));
    expect(parseXml(mini(src)).ok).toBe(true);
  });
});
