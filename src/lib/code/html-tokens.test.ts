import { describe, expect, it } from 'vitest';
import { findEmbeddedBlocks, isCssType, isJavaScriptType, isJsonType, tokenizeHtml } from './html-tokens';

const join = (html: string): string => tokenizeHtml(html).tokens.map((t) => t.raw).join('');
const types = (html: string): string[] => tokenizeHtml(html).tokens.map((t) => (t.type === 'start' || t.type === 'end' || t.type === 'raw' ? `${t.type}:${t.name}` : t.type));

describe('tokenizeHtml', () => {
  it('gives the input back exactly, whatever it contains', () => {
    const samples = [
      '',
      'plain text',
      '<!doctype html><html lang="en"><head><title>A &amp; B</title></head><body><p class=x>hi<br/>there</p></body></html>',
      '<div\n  class="a"\n  data-x=\'y>z\'\n>text</div>',
      'a < b and c > d',
      '<!-- comment --><p>x</p><!-- unterminated',
      '<p>unterminated tag <a href="x',
      '<script>if (a < b && c > d) { document.write("</div>") }</script>',
      '<style>a > b { content: "<" }</style><textarea>  <b>keep</b>\n</textarea>',
      '<svg><path d="M0 0"/><![CDATA[ x ]]></svg><?xml version="1.0"?>'
    ];
    for (const s of samples) expect(join(s)).toBe(s);
  });

  it('reads attributes with every quoting style, and a ">" inside a quoted value', () => {
    const [tag] = tokenizeHtml(`<a href="x>y" title='it"s' data-n=5 hidden DISABLED = "d">`).tokens;
    expect(tag).toMatchObject({ type: 'start', name: 'a', selfClosing: false });
    if (tag?.type !== 'start') throw new Error('not a start tag');
    expect(tag.attrs).toEqual([
      { name: 'href', value: 'x>y', quote: '"' },
      { name: 'title', value: 'it"s', quote: "'" },
      { name: 'data-n', value: '5', quote: '' },
      { name: 'hidden', value: null, quote: '' },
      { name: 'DISABLED', value: 'd', quote: '"' }
    ]);
  });

  it('lower-cases tag names and recognises self-closing tags', () => {
    expect(types('<BR/><Img src=a />')).toEqual(['start:br', 'start:img']);
    const tokens = tokenizeHtml('<br/><input value=a/>').tokens;
    expect(tokens[0]).toMatchObject({ selfClosing: true });
    // a slash inside an unquoted value belongs to the value
    expect(tokens[1]).toMatchObject({ selfClosing: false, attrs: [{ name: 'value', value: 'a/' }] });
  });

  it('keeps raw-text elements as one piece and does not see tags inside them', () => {
    expect(types('<script>if (a<b) x("</p>")</script><p>')).toEqual(['start:script', 'raw:script', 'end:script', 'start:p']);
    expect(types('<TEXTAREA><b></TEXTAREA>')).toEqual(['start:textarea', 'raw:textarea', 'end:textarea']);
    expect(types('<title>A <b> B</title>')).toEqual(['start:title', 'raw:title', 'end:title']);
  });

  it('treats comments, doctype and processing instructions as their own tokens', () => {
    expect(types('<!DOCTYPE html><!-- c --><?php x ?>text')).toEqual(['doctype', 'comment', 'other', 'text']);
  });

  it('reports unterminated constructs and leaves the rest as written', () => {
    const a = tokenizeHtml('<p>ok</p><!-- never closed <b>x</b>');
    expect(a.problems).toHaveLength(1);
    expect(a.problems[0]?.message).toMatch(/comment on line 1 is never closed/);
    const b = tokenizeHtml('<p>ok</p>\n<a href="oops>text</a>');
    expect(b.problems[0]?.message).toMatch(/tag on line 2 is never closed/);
    expect(b.tokens.map((t) => t.raw).join('')).toBe('<p>ok</p>\n<a href="oops>text</a>');
  });

  it('warns about a <script> without </script>', () => {
    const r = tokenizeHtml('<script>let a = 1;');
    expect(r.problems[0]?.message).toMatch(/no <\/script>/);
  });
});

describe('findEmbeddedBlocks', () => {
  it('finds script and style content with its line number and type', () => {
    const html = '<p>x</p>\n<style>\na{color:red}\n</style>\n<script type="module">\nlet a = 1\n</script>\n<script>var b</script>';
    const blocks = findEmbeddedBlocks(html);
    expect(blocks.map((b) => [b.kind, b.type, b.line])).toEqual([
      ['style', null, 2],
      ['script', 'module', 5],
      ['script', null, 8]
    ]);
    expect(blocks[0]?.code).toBe('\na{color:red}\n');
  });

  it('ignores script tags inside comments and skips empty blocks', () => {
    expect(findEmbeddedBlocks('<!-- <script>bad()</script> --><script></script>')).toEqual([]);
  });
});

describe('type helpers', () => {
  it('recognises JavaScript, JSON and CSS types', () => {
    for (const t of [null, '', 'module', 'text/javascript', 'application/javascript', 'application/x-javascript', 'text/ecmascript', 'text/javascript1.5', 'text/javascript; charset=utf-8']) expect(isJavaScriptType(t), String(t)).toBe(true);
    for (const t of ['text/template', 'text/babel', 'text/x-handlebars-template', 'application/json', 'text/jsx']) expect(isJavaScriptType(t), t).toBe(false);
    for (const t of ['application/json', 'application/ld+json', 'importmap', 'application/vnd.api+json']) expect(isJsonType(t), t).toBe(true);
    expect(isJsonType(null)).toBe(false);
    expect(isJsonType('text/plain')).toBe(false);
    expect(isCssType(null)).toBe(true);
    expect(isCssType('text/css')).toBe(true);
    expect(isCssType('text/less')).toBe(false);
  });
});
