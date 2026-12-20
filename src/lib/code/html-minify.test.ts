import { describe, expect, it } from 'vitest';
import { signature } from './html-signature';
import { minifyHtml, minifyJsonText, type HtmlMinifyOptions } from './html-minify';
import type { MinifyResult } from './minify';

const run = async (html: string, options: Partial<HtmlMinifyOptions> = {}): Promise<{ output: string; warnings: string[] }> => {
  const r: MinifyResult = await minifyHtml(html, options);
  if (!r.ok) throw new Error(r.message);
  return r;
};
const out = async (html: string, options: Partial<HtmlMinifyOptions> = {}): Promise<string> => (await run(html, options)).output;

const PAGE = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <title>  My   page
    </title>
    <!-- a comment -->
    <style>
      body { margin: 0px; color: #FFFFFF }
      /* gone */
    </style>
    <script type="text/javascript">
      // note
      function hello(name) { console.log("Hello " + name); }
      hello("x");
    </script>
  </head>
  <body class="  a   b ">
    <h1 id="t">Hello,   <em>world</em> !</h1>
    <ul>
      <li>One</li>
      <li>Two <a href="x.html" target=_blank disabled="disabled">link</a></li>
    </ul>
    <pre>  keep
      this  </pre>
    <input type="text" value="a" required="">
    <br />
    <svg viewBox="0 0 10 10"><path d="M0 0L10 10" /></svg>
  </body>
</html>
`;

describe('whitespace', () => {
  it('collapses runs of whitespace to one space and keeps the spaces between inline elements', async () => {
    expect(await out('<p>One   two\n\n three <b>four</b> <i>five</i></p>')).toBe('<p>One two three <b>four</b> <i>five</i></p>');
  });
  it('drops whitespace-only text where it can never be rendered (html, head, tables, select)', async () => {
    expect(await out('<html>\n<head>\n<title>t</title>\n</head>\n<body>\n<table>\n<tr>\n<td>1</td>\n<td>2</td>\n</tr>\n</table>\n<select>\n<option>a</option>\n<option>b</option>\n</select>\n</body>\n</html>')).toBe(
      '<html><head><title>t</title></head><body> <table><tr><td>1</td><td>2</td></tr></table> <select><option>a</option><option>b</option></select> </body></html>'
    );
  });
  it('keeps the space between block elements by default, because CSS may make them inline', async () => {
    expect(await out('<ul>\n  <li>a</li>\n  <li>b</li>\n</ul>')).toBe('<ul> <li>a</li> <li>b</li> </ul>');
    expect(await out('<ul>\n  <li>a</li>\n  <li>b</li>\n</ul>', { blockSpaces: true })).toBe('<ul><li>a</li><li>b</li></ul>');
  });
  it('with blockSpaces, still keeps the space between inline elements', async () => {
    expect(await out('<div>\n  <span>a</span> <span>b</span>\n  <a href="#">c</a>\n</div>', { blockSpaces: true })).toBe('<div><span>a</span> <span>b</span> <a href="#">c</a></div>');
  });
  it('with blockSpaces, trims text next to block tags only on that side', async () => {
    expect(await out('<div> text <b>bold</b> more </div> after <p> para </p>', { blockSpaces: true })).toBe('<div>text <b>bold</b> more</div>after<p>para</p>');
  });
  it('treats <script> and <style> as transparent for the spaces around them', async () => {
    expect(await out('<span>a</span> <script>1</script> <span>b</span>', { blockSpaces: true, embedded: false })).toBe('<span>a</span> <script>1</script> <span>b</span>');
  });
  it('never touches the content of <pre>, <textarea> or elements with white-space: pre in a style attribute', async () => {
    expect(await out('<pre>\n  a   b\n</pre>')).toBe('<pre>\n  a   b\n</pre>');
    expect(await out('<textarea>  x\n  y </textarea>')).toBe('<textarea>  x\n  y </textarea>');
    expect(await out('<pre><code>a  b</code>\n  <b>c</b></pre>')).toBe('<pre><code>a  b</code>\n  <b>c</b></pre>');
    const r = await run('<div style="white-space: pre">a   b</div><p>c   d</p>');
    expect(r.output).toBe('<div style="white-space:pre">a   b</div><p>c d</p>');
    expect(r.warnings.join(' ')).toMatch(/white-space: pre/);
  });
  it('trims the start and end of the document, also for fragments', async () => {
    expect(await out('\n\n  <p>a</p>  \n')).toBe('<p>a</p>');
  });
  it('removes whitespace between the doctype, <html> and <head>', async () => {
    expect(await out('<!doctype html>\n<html>\n<head></head>\n<body></body>\n</html>\n')).toBe('<!doctype html><html><head></head><body></body></html>');
  });
  it('tracks implied end tags so that table whitespace is still recognised', async () => {
    expect(await out('<table>\n<tr>\n<td>1\n<td>2\n<tr>\n<td>3\n</table>\n<p>after</p>')).toBe('<table><tr><td>1 <td>2 <tr><td>3 </table> <p>after</p>');
  });
});

describe('comments', () => {
  it('removes comments, keeps conditional comments and /*! style ones, and everything when asked to', async () => {
    const html = '<p>a<!-- gone -->b</p><!--[if IE]><p>ie</p><![endif]--><!--! keep --><!-- also gone -->';
    expect(await out(html)).toBe('<p>ab</p><!--[if IE]><p>ie</p><![endif]--><!--! keep -->');
    expect(await out(html, { keepComments: true })).toBe('<p>a<!-- gone -->b</p><!--[if IE]><p>ie</p><![endif]--><!--! keep --><!-- also gone -->');
  });
  it('merges the text on both sides of a removed comment before collapsing whitespace', async () => {
    expect(await out('<p>a <!-- x --> b</p>')).toBe('<p>a b</p>');
  });
});

describe('attributes', () => {
  it('shortens boolean attributes, trims class and drops redundant type attributes', async () => {
    expect(await out('<input disabled="disabled" checked="" required="REQUIRED" class="  a   b  " value="x">')).toBe('<input disabled checked required class="a b" value="x">');
    expect(await out('<script type="text/javascript">var a = 1;</script><style type="text/css">a{color:red}</style><link rel="stylesheet" type="text/css" href="a.css"><script type="module">export {}</script>', { embedded: false })).toBe(
      '<script>var a = 1;</script><style>a{color:red}</style><link rel="stylesheet" href="a.css"><script type="module">export {}</script>'
    );
  });
  it('leaves everything alone when shortAttributes is off', async () => {
    expect(await out('<input disabled="disabled" class="  a  b">', { shortAttributes: false })).toBe('<input disabled="disabled" class="  a  b">');
  });
  it('keeps the names, the case and the order of attributes, and the case of tags', async () => {
    expect(await out('<DIV CLASS="x" Id="y" data-B="1" data-a="2">t</DIV>')).toBe('<DIV CLASS="x" Id="y" data-B="1" data-a="2">t</DIV>');
  });
  it('handles quotes: a > inside a value, double quotes inside single quotes', async () => {
    expect(await out(`<a title='say "hi"' data-x="a>b" href=plain>x</a>`)).toBe(`<a title='say "hi"' data-x="a>b" href="plain">x</a>`);
  });
  it('unquotes only when HTML allows it', async () => {
    expect(await out('<a href="x.html" title="two words" data-e="" data-s="a/" id="main">x</a>', { unquote: true })).toBe('<a href=x.html title="two words" data-e="" data-s="a/" id=main>x</a>');
    expect(await out('<svg><path d="M0 0" /></svg>', { unquote: true })).toBe('<svg><path d="M0 0"/></svg>');
    expect(await out('<svg><path id="p" /></svg>', { unquote: true })).toBe('<svg><path id=p /></svg>');
  });
  it('removes empty class, style, id and event attributes on request, but never title or lang', async () => {
    expect(await out('<p class="" style=" " id="" onclick="" title="" lang="" data-x="">t</p>', { removeEmpty: true })).toBe('<p title="" lang="" data-x="">t</p>');
    expect(await out('<p class="">t</p>')).toBe('<p class="">t</p>');
  });
  it('minifies simple style attributes but leaves ones with quotes or character references alone', async () => {
    expect(await out('<p style="color: #FFFFFF ; margin : 0px 0px">t</p>')).toBe('<p style="color:#fff;margin:0 0">t</p>');
    expect(await out(`<p style="font-family: 'Helvetica Neue'; color: red">t</p>`)).toBe(`<p style="font-family: 'Helvetica Neue'; color: red">t</p>`);
    expect(await out('<p style="font-family: &quot;A&quot;">t</p>')).toBe('<p style="font-family: &quot;A&quot;">t</p>');
    expect(await out('<p style="color: #FFFFFF">t</p>', { embedded: false })).toBe('<p style="color: #FFFFFF">t</p>');
  });
});

describe('tags', () => {
  it('removes the slash of void elements but keeps it in SVG and MathML', async () => {
    expect(await out('<br /><img src="a.png" alt="" /><hr/><svg><circle r="1" /><g><path d="M0 0"/></g></svg><math><mspace /></math>')).toBe('<br><img src="a.png" alt=""><hr><svg><circle r="1"/><g><path d="M0 0"/></g></svg><math><mspace/></math>');
  });
  it('writes end tags without stray whitespace', async () => {
    expect(await out('<p>a</p  ><div></div\n>')).toBe('<p>a</p><div></div>');
  });
  it('keeps entities, non-ASCII text and a lone < exactly', async () => {
    expect(await out('<p>&nbsp;a &lt; b &amp; c — শব্দ  a < b</p>')).toBe('<p>&nbsp;a &lt; b &amp; c — শব্দ a < b</p>');
  });
  it('normalises the doctype whitespace only', async () => {
    expect(await out('<!DOCTYPE   html >\n<p>x</p>')).toBe('<!DOCTYPE html><p>x</p>');
  });
  it('converts Windows line breaks (the parser does the same)', async () => {
    expect(await out('<pre>a\r\nb</pre>')).toBe('<pre>a\nb</pre>');
  });
  it('title text is collapsed and trimmed', async () => {
    expect(await out('<title>\n  A   <b>  B\n</title>')).toBe('<title>A <b> B</title>');
  });
});

describe('embedded code', () => {
  it('minifies <style> and <script>', async () => {
    const r = await run('<style>\n a { color: #FFFFFF }\n /* c */\n</style><script>\n function f(longName) { return longName + 1 }\n f(1);\n</script>');
    expect(r.output).toBe('<style>a{color:#fff}</style><script>function f(f){return f+1}f(1);</script>');
    expect(r.warnings).toEqual([]);
  });
  it('treats type=module as a module', async () => {
    expect(await out('<script type="module">\n import {a} from "./a.js";\n a();\n</script>')).toBe('<script type="module">import{a as m}from"./a.js";m();</script>');
  });
  it('minifies JSON scripts by removing whitespace only, so numbers keep every digit', async () => {
    expect(await out('<script type="application/ld+json">\n{ "a" : 12345678901234567890, "b": [1, 2, "x y"] }\n</script>')).toBe('<script type="application/ld+json">{"a":12345678901234567890,"b":[1,2,"x y"]}</script>');
    expect(await out('<script type="importmap">{ "imports": { "a": "./a.js" } }</script>')).toBe('<script type="importmap">{"imports":{"a":"./a.js"}}</script>');
  });
  it('leaves unknown script types (templates) alone', async () => {
    expect(await out('<script type="text/template">\n  <div>  {{ a }}  </div>\n</script>')).toBe('<script type="text/template">\n  <div>  {{ a }}  </div>\n</script>');
  });
  it('leaves a block with an error as written and says where it is', async () => {
    const r = await run('<p>x</p>\n<script>\nlet a = ;\n</script>\n<script type="application/json">{ nope }</script>\n<style>\na {\n</style>');
    expect(r.output).toBe('<p>x</p> <script>\nlet a = ;\n</script> <script type="application/json">{ nope }</script> <style>\na {\n</style>');
    expect(r.warnings).toEqual([
      'Line 2: the <script> block was left as written (Unexpected token “;”, line 3).',
      'Line 5: the <script type="application/json"> block is not valid JSON, so it was left as written.',
      'Line 6: the <style> block was left as written (The “{” on line 7 is never closed with “}”.).'
    ]);
  });
  it('passes the CSS fallback warning on, with the line of the block', async () => {
    const r = await run('<p>x</p>\n<style>.a { .b { color: red } }</style>');
    expect(r.output).toBe('<p>x</p> <style>.a{.b{color: red}}</style>');
    expect(r.warnings[0]).toMatch(/^Line 2: <style> block: csso could not read/);
  });
  it('leaves all embedded code alone when asked to', async () => {
    expect(await out('<style> a { color: red } </style><script> var  a = 1 </script>', { embedded: false })).toBe('<style> a { color: red } </style><script> var  a = 1 </script>');
  });
});

describe('broken input', () => {
  it('keeps what it cannot understand as written and warns', async () => {
    const r = await run('<p>ok</p>\n<a href="oops>never closed');
    expect(r.output).toBe('<p>ok</p> <a href="oops>never closed');
    expect(r.warnings[0]).toMatch(/tag on line 2 is never closed/);
  });
  it('does not fail on stray end tags or unclosed elements', async () => {
    expect(await out('</div><p>a<b>b')).toBe('</div><p>a<b>b');
  });
  it('handles an empty document', async () => {
    expect(await out('   ')).toBe('');
  });
});

describe('minifyJsonText', () => {
  it('removes whitespace outside strings and rejects invalid JSON', () => {
    expect(minifyJsonText('{ "a": "b  c\\" d", "e": [ 1 , 2 ] }')).toBe('{"a":"b  c\\" d","e":[1,2]}');
    expect(minifyJsonText('{ nope }')).toBeNull();
    expect(minifyJsonText('')).toBeNull();
  });
});

describe('what a browser builds is unchanged', () => {
  const docs: Record<string, string> = {
    page: PAGE,
    inlineBlockList: '<ul style="margin:0"><li style="display:inline-block">a</li>\n<li style="display:inline-block">b</li>\n</ul>',
    tableWithOmittedTags: '<table>\n<caption>c</caption>\n<tr>\n<td>1\n<td>2\n<tr>\n<td>3\n</table>',
    nested: '<div>\n <p>One <a href="#">two</a>.</p>\n <p>Three\n <em>four</em></p>\n</div>',
    form: '<form>\n <label for=a>A</label> <input id=a name=a disabled=disabled>\n <select><option>1<option selected>2</select>\n <textarea>\n x</textarea>\n</form>',
    svgAndMath: '<svg width="10" height="10"><g><rect width="1" height="1"/><text x="1">a  b</text></g></svg> <math><mi>x</mi></math>',
    dlAndOl: '<dl><dt>a<dd>b<dt>c<dd>d</dl>\n<ol>\n <li>1\n <li>2\n</ol>',
    entities: '<p title="a&amp;b">x &nbsp; y &copy; z</p>',
    conditional: '<!--[if lt IE 9]><script src="html5.js"></script><![endif]--><p>x</p>',
    mixedCase: '<DIV Class="A"><P>x</P></DIV>',
    template: '<template><p>  a  </p></template><p>b</p>',
    details: '<details open="open"><summary>S</summary> body </details>'
  };
  for (const [name, html] of Object.entries(docs)) {
    for (const options of [{}, { blockSpaces: true }, { unquote: true, removeEmpty: true }, { embedded: false, keepComments: true }] as Array<Partial<HtmlMinifyOptions>>) {
      it(`${name} with ${JSON.stringify(options)}`, async () => {
        const result = await out(html, options);
        expect(signature(result, { trim: options.blockSpaces === true }), result).toEqual(signature(html, { trim: options.blockSpaces === true }));
        expect(await out(result, options), 'idempotent').toBe(result);
        expect(result.length).toBeLessThanOrEqual(html.length);
      });
    }
  }
});
