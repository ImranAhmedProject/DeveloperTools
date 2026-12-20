import { describe, expect, it } from 'vitest';
import type { OptionValues, RunResult } from '@/tools/shared/TextTool';
import { runCssFormat, runCssMinify, runHtmlFormat, runHtmlMinify, runJsFormat, runJsMinify } from './runners';
import * as S from './samples';

function success(result: RunResult) {
  if (!result.ok) throw new Error(`expected success, got error: ${JSON.stringify(result.error)}`);
  return result;
}
function failure(result: RunResult) {
  if (result.ok) throw new Error('expected an error');
  return result.error;
}
const text = (m: string | { en: string; bn: string }): string => (typeof m === 'string' ? m : m.en);
const stat = (r: ReturnType<typeof success>, label: string): string | undefined => r.stats?.find((s) => text(s.label) === label)?.value;
const noteTexts = (r: ReturnType<typeof success>): string[] => (r.notes ?? []).map((n) => text(n.text));
const lineCount = (s: string): number => s.trimEnd().split('\n').length;
const bytes = (value: string | undefined): number => Number((value ?? '').replace(/[^\d]/g, ''));

/* ------------------------------------------------------------------------------------------ formatters */

describe('runHtmlFormat', () => {
  it('formats the sample page, including the embedded style and script', async () => {
    const r = success(await runHtmlFormat(S.HTML_FORMAT_SAMPLE, {}));
    expect(r.output.startsWith('<!DOCTYPE html>\n<html lang="en">\n  <head>\n    <meta charset="utf-8" />\n')).toBe(true);
    expect(r.output).toContain('    <style>\n      body {\n        margin: 0;\n        font-family: system-ui;\n      }');
    expect(r.output).toContain('console.log("saved");');
    expect(stat(r, 'Lines')).toBe(String(lineCount(r.output)));
    expect(r.notes ?? []).toEqual([]);
  });

  it('is stable: formatting the result again changes nothing and says so', async () => {
    const first = success(await runHtmlFormat(S.HTML_FORMAT_SAMPLE, {}));
    const second = success(await runHtmlFormat(first.output, {}));
    expect(second.output).toBe(first.output);
    expect(noteTexts(second).join(' ')).toMatch(/already formatted/);
  });

  it('supports 4 spaces, tabs and a different line width', async () => {
    expect(success(await runHtmlFormat(S.HTML_FORMAT_SAMPLE, { indent: '4' })).output).toContain('\n    <head>\n        <meta');
    expect(success(await runHtmlFormat(S.HTML_FORMAT_SAMPLE, { indent: 'tab' })).output).toContain('\n\t<head>\n\t\t<meta');
    const narrow = success(await runHtmlFormat(S.HTML_FORMAT_SAMPLE, { width: 40 })).output;
    const wide = success(await runHtmlFormat(S.HTML_FORMAT_SAMPLE, { width: 200 })).output;
    expect(lineCount(narrow)).toBeGreaterThan(lineCount(wide));
  });

  it('keeps adjacent inline elements adjacent in the safe whitespace mode', async () => {
    const out = success(await runHtmlFormat('<p><span>a</span><span>b</span> <em>c</em></p>', {})).output;
    expect(out).toContain('<span>a</span><span>b</span> <em>c</em>');
  });

  it('can put every attribute on its own line, and leave embedded code alone', async () => {
    const out = success(await runHtmlFormat('<input type="text" name="q" id="q" class="wide">', { attrPerLine: true })).output;
    expect(out.split('\n').filter((l) => /^\s+\w+="/.test(l))).toHaveLength(4);
    const raw = '<script>if(a){b()}</script>';
    expect(success(await runHtmlFormat(raw, { embedded: false })).output).toContain('if(a){b()}');
    expect(success(await runHtmlFormat(raw, { embedded: true })).output).toContain('if (a) {');
  });

  it('keeps the text of <pre> exactly', async () => {
    const out = success(await runHtmlFormat('<div><pre>  a\n    b   c\n</pre></div>', {})).output;
    expect(out).toContain('  a\n    b   c\n');
  });

  it('reports a closing tag that does not match, with line, column, frame and a bilingual hint', async () => {
    const e = failure(await runHtmlFormat(S.HTML_FORMAT_INVALID, {}));
    expect(e.message).toMatch(/Unexpected closing tag "div"/);
    expect(e.line).toBe(4);
    expect(e.column).toBe(3);
    expect(e.frame).toContain('</div>');
    expect(typeof e.hint).toBe('object');
    expect(JSON.stringify(e.hint)).toMatch(/"bn":"[^"]+"/);
  });

  it('warns about a script block with a syntax error and leaves it as written', async () => {
    const r = success(await runHtmlFormat('<p>x</p>\n<script>\n  let a = ;\n</script>', {}));
    expect(noteTexts(r).join('\n')).toMatch(/line 2/i);
    expect(r.output).toContain('let a = ;');
  });
});

describe('runCssFormat', () => {
  it('formats the sample style sheet', async () => {
    const r = success(await runCssFormat(S.CSS_FORMAT_SAMPLE, { language: 'css' }));
    expect(r.output).toContain('@import url("reset.css");');
    expect(r.output).toContain(':root {\n  --brand: #0a7;\n  --space: 1rem;\n}');
    expect(r.output).toContain('box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);');
    expect(r.output).toContain('@media (min-width: 768px) {\n  .card {\n    grid-template-columns: 1fr 2fr;\n  }\n}');
    expect(stat(r, 'Lines')).toBe(String(lineCount(r.output)));
  });

  it('formats SCSS and Less as written, without compiling them', async () => {
    const scss = success(await runCssFormat(S.SCSS_FORMAT_SAMPLE, { language: 'scss' })).output;
    expect(scss).toContain('$brand: #0a7;');
    expect(scss).toContain('@mixin card($pad: 1rem) {');
    expect(scss).toContain('  .title {\n    font-size: 1.25rem;\n    a {\n      color: $brand;\n    }\n  }');
    const less = success(await runCssFormat('@brand:#0a7;.card{color:@brand;.title{font-size:1rem}}', { language: 'less' })).output;
    expect(less).toBe('@brand: #0a7;\n.card {\n  color: @brand;\n  .title {\n    font-size: 1rem;\n  }\n}\n');
  });

  it('supports indent, width and single quotes', async () => {
    expect(success(await runCssFormat('a{b:c}', { language: 'css', indent: '4' })).output).toBe('a {\n    b: c;\n}\n');
    expect(success(await runCssFormat('a{b:c}', { language: 'css', indent: 'tab' })).output).toBe('a {\n\tb: c;\n}\n');
    expect(success(await runCssFormat('a{content:"x"}', { language: 'css', singleQuote: true })).output).toBe("a {\n  content: 'x';\n}\n");
    expect(success(await runCssFormat('a{content:"x"}', { language: 'css' })).output).toBe('a {\n  content: "x";\n}\n');
    const fonts = 'a{font-family:"Helvetica Neue",Helvetica,Arial,"Segoe UI",Roboto,"Noto Sans",sans-serif,"Apple Color Emoji"}';
    expect(lineCount(success(await runCssFormat(fonts, { language: 'css', width: 40 })).output)).toBeGreaterThan(lineCount(success(await runCssFormat(fonts, { language: 'css', width: 400 })).output));
    expect(lineCount(success(await runCssFormat(fonts, { language: 'css', width: 400 })).output)).toBe(3);
  });

  it('understands modern CSS: nesting, layers, container queries, custom properties', async () => {
    const modern = '@layer base,components;@layer base{html{color:canvastext}}.card{container-type:inline-size;&:hover{color:red}.title{font-size:1rem}}@container (width>=400px){.card{padding:2rem}}@media (width>=600px){.card{margin:0}}';
    const out = success(await runCssFormat(modern, { language: 'css' })).output;
    expect(out).toContain('@layer base {\n  html {\n    color: canvastext;\n  }\n}');
    expect(out).toContain('.card {\n  container-type: inline-size;\n  &:hover {\n    color: red;\n  }\n  .title {\n    font-size: 1rem;\n  }\n}');
    expect(out).toContain('@container (width>=400px) {\n  .card {\n    padding: 2rem;\n  }\n}');
    expect(out).toContain('@media (width>=600px) {\n  .card {\n    margin: 0;\n  }\n}');
  });

  it('leaves a rule marked with prettier-ignore as written', async () => {
    const out = success(await runCssFormat('a{color:red}\n/* prettier-ignore */\n.keep   {color:blue;   margin:0}\nb{color:green}', { language: 'css' })).output;
    expect(out).toContain('.keep   {color:blue;   margin:0}');
    expect(out).toContain('a {\n  color: red;\n}');
    expect(out).toContain('b {\n  color: green;\n}');
  });

  it('refuses unbalanced brackets and says where, instead of dropping code', async () => {
    const e = failure(await runCssFormat(S.CSS_FORMAT_INVALID, { language: 'css' }));
    expect(e.message).toBe('The “{” on line 1 is never closed with “}”.');
    expect(e.line).toBe(1);
    expect(e.column).toBe(7);
    expect(e.frame).toContain('.card {');
    const dropped = failure(await runCssFormat('@media (min-width: 600px { a{color:red} }', { language: 'css' }));
    expect(dropped.message).toMatch(/never closed/);
  });
});

describe('runJsFormat', () => {
  it('formats the sample with Prettier defaults', async () => {
    const r = success(await runJsFormat(S.JS_FORMAT_SAMPLE, {}));
    expect(r.output).toContain('const users = [\n  { name: "Ada", age: 36 },\n  { name: "Linus", age: 54 },\n];');
    expect(r.output).toContain('users\n  .filter((u) => u.age > 40)');
    expect(r.output).toContain('export default greet;');
    expect(stat(r, 'Lines')).toBe(String(lineCount(r.output)));
  });

  it('is stable and says so when nothing changes', async () => {
    const first = success(await runJsFormat(S.JS_FORMAT_SAMPLE, {}));
    const second = success(await runJsFormat(first.output, {}));
    expect(second.output).toBe(first.output);
    expect(noteTexts(second).join(' ')).toMatch(/already formatted/);
  });

  it('maps every option to the right Prettier setting', async () => {
    const src = 'const o={a:1,"b-c":2};const f=(x)=>x*2;const s="it\'s";call(function(){return[1,2]});';
    const base = success(await runJsFormat(src, {})).output;
    expect(base).toContain('const o = { a: 1, "b-c": 2 };');
    expect(base).toContain('const f = (x) => x * 2;');
    expect(success(await runJsFormat(src, { semi: false })).output).not.toMatch(/;\n/);
    expect(success(await runJsFormat(src, { singleQuote: true })).output).toContain("const s = \"it's\";");
    expect(success(await runJsFormat('const s="plain";', { singleQuote: true })).output).toBe("const s = 'plain';\n");
    expect(success(await runJsFormat(src, { arrowParens: 'avoid' })).output).toContain('const f = x => x * 2;');
    expect(success(await runJsFormat(src, { bracketSpacing: false })).output).toContain('const o = {a: 1, "b-c": 2};');
    expect(success(await runJsFormat('const o={"a":1,"b":2};', { quoteProps: 'as-needed' })).output).toContain('{ a: 1, b: 2 }');
    expect(success(await runJsFormat('const o={a:1,"b":2};', { quoteProps: 'preserve' })).output).toContain('{ a: 1, "b": 2 }');
    expect(success(await runJsFormat('const o={a:1,"b-c":2};', { quoteProps: 'consistent' })).output).toContain('{ "a": 1, "b-c": 2 }');
  });

  it('applies trailing commas, indent and width', async () => {
    const src = 'const longList=[1000000001,1000000002,1000000003,1000000004,1000000005,1000000006];';
    expect(success(await runJsFormat(src, { trailingComma: 'all' })).output).toContain('1000000006,\n];');
    expect(success(await runJsFormat(src, { trailingComma: 'none' })).output).toContain('1000000006\n];');
    expect(success(await runJsFormat(src, { indent: '4' })).output).toContain('\n    1000000001,');
    expect(success(await runJsFormat(src, { indent: 'tab' })).output).toContain('\n\t1000000001,');
    expect(lineCount(success(await runJsFormat(src, { width: 200 })).output)).toBe(1);
  });

  it('formats JSX', async () => {
    const out = success(await runJsFormat(S.JSX_FORMAT_SAMPLE, {})).output;
    expect(out).toContain('<ul>');
    expect(out).toContain('<li key={i.id} onClick={() => select(i)}>');
  });

  it('keeps a statement marked with prettier-ignore as written', async () => {
    const out = success(await runJsFormat('// prettier-ignore\nconst m = [1,0,0,\n           0,1,0];\nconst x={a:1};', {})).output;
    expect(out).toContain('const m = [1,0,0,\n           0,1,0];');
    expect(out).toContain('const x = { a: 1 };');
  });

  it('reports a syntax error with line, column, a marked excerpt and a hint', async () => {
    const e = failure(await runJsFormat(S.JS_FORMAT_INVALID, {}));
    expect(e.message).toBe('Unexpected token “,”');
    expect(e.line).toBe(3);
    expect(e.column).toBe(11);
    expect(e.frame).toContain('age: 36,,');
    expect(JSON.stringify(e.hint)).toMatch(/missing bracket, comma or quote/);
  });

  it('recognises TypeScript and says that it is not supported', async () => {
    const e = failure(await runJsFormat('const a: number = 1;\ninterface User { name: string }', {}));
    expect(JSON.stringify(e.hint)).toMatch(/TypeScript/);
  });
});

/* ------------------------------------------------------------------------------------------ minifiers */

describe('runHtmlMinify', () => {
  it('minifies the sample: no comments, collapsed spaces, shortened attributes, minified style and script, <pre> untouched', async () => {
    const r = success(await runHtmlMinify(S.HTML_MINIFY_SAMPLE, {}));
    expect(r.output).not.toContain('Page styles');
    expect(r.output).not.toContain('greet the visitor');
    expect(r.output).toContain('<title>My page</title>');
    expect(r.output).toContain('<body class="home dark">');
    expect(r.output).toContain('<input type="checkbox" checked disabled>');
    expect(r.output).toContain('<style>body{margin:0;color:#fff;background:#000}');
    expect(r.output).toContain('<pre>\n  Preformatted   text\n      keeps its spaces\n    </pre>');
    expect(r.output).toContain('function greet(e){console.log("Hello, "+e)}greet("world");');
    expect(r.output).not.toContain('type="text/javascript"');
    expect(r.notes ?? []).toEqual([]);
  });

  it('reports sizes, the saving and the gzipped sizes', async () => {
    const r = success(await runHtmlMinify(S.HTML_MINIFY_SAMPLE, {}));
    const before = bytes(stat(r, 'Size before'));
    const after = bytes(stat(r, 'Size after'));
    expect(before).toBe(new TextEncoder().encode(S.HTML_MINIFY_SAMPLE).length);
    expect(after).toBe(new TextEncoder().encode(r.output).length);
    expect(Number.parseInt(stat(r, 'Saved') ?? '', 10)).toBe(Math.round(((before - after) / before) * 100));
    expect(stat(r, 'Gzipped, before → after')).toMatch(/^[\d,]+ → [\d,]+ B$/);
  });

  it('keeps comments when asked, and always keeps conditional comments', async () => {
    expect(success(await runHtmlMinify(S.HTML_MINIFY_SAMPLE, { keepComments: true })).output).toContain('<!-- Page styles -->');
    const out = success(await runHtmlMinify('<!--[if IE]><p>old</p><![endif]--><!-- gone --><!--! kept --><p>x</p>', {})).output;
    expect(out).toContain('<!--[if IE]><p>old</p><![endif]-->');
    expect(out).toContain('<!--! kept -->');
    expect(out).not.toContain('gone');
  });

  it('removes the spaces around block elements only when asked', async () => {
    const src = '<div>\n  <p>one</p>\n  <p>two</p>\n</div>';
    expect(success(await runHtmlMinify(src, {})).output).toBe('<div> <p>one</p> <p>two</p> </div>');
    expect(success(await runHtmlMinify(src, { blockSpaces: true })).output).toBe('<div><p>one</p><p>two</p></div>');
  });

  it('can leave embedded CSS, JavaScript and style attributes as written', async () => {
    const src = '<style>\n  a { color: #FFFFFF }\n</style><p style="margin: 0px">x</p><script>\n  var  a  =  1;\n</script>';
    const on = success(await runHtmlMinify(src, {})).output;
    expect(on).toContain('<style>a{color:#fff}</style>');
    expect(on).toContain('style="margin:0"');
    expect(on).toContain('<script>var a=1;</script>');
    const off = success(await runHtmlMinify(src, { embedded: false })).output;
    expect(off).toContain('a { color: #FFFFFF }');
    expect(off).toContain('var  a  =  1;');
  });

  it('honours the attribute options', async () => {
    const src = '<input class="  a   b " id="x" disabled="disabled"><p class="" id="">t</p>';
    expect(success(await runHtmlMinify(src, {})).output).toBe('<input class="a b" id="x" disabled><p class="" id="">t</p>');
    expect(success(await runHtmlMinify(src, { shortAttributes: false })).output).toContain('disabled="disabled"');
    expect(success(await runHtmlMinify(src, { unquote: true })).output).toContain('id=x');
    expect(success(await runHtmlMinify(src, { removeEmpty: true })).output).toBe('<input class="a b" id="x" disabled><p>t</p>');
  });

  it('leaves what it cannot minify as written and explains why, with line numbers', async () => {
    const r = success(await runHtmlMinify(S.HTML_MINIFY_BROKEN, {}));
    const notes = noteTexts(r).join('\n');
    expect(notes).toMatch(/line 5 is never closed/);
    expect(notes).toMatch(/Line 2: the <script> block was left as written/);
    expect(r.output).toContain('let total = ;');
    expect(notes).not.toMatch(/probably minified already/);
  });

  it('says so when the input was already minified', async () => {
    const r = success(await runHtmlMinify('<p>x</p>', {}));
    expect(noteTexts(r).join(' ')).toMatch(/not smaller/);
    expect(stat(r, 'Saved')).toBe('0%');
  });

  it('warns that white-space: pre in a style sheet may matter', async () => {
    const r = success(await runHtmlMinify('<style>.code { white-space: pre; }</style><div class="code">a   b</div>', {}));
    expect(noteTexts(r).join(' ')).toMatch(/white-space/);
  });
});

describe('runCssMinify', () => {
  it('minifies the sample and keeps the license comment', async () => {
    const r = success(await runCssMinify(S.CSS_MINIFY_SAMPLE, {}));
    expect(r.output.startsWith('/*! Site styles v1.2 | MIT license */\n.container{max-width:1200px;margin:0 auto;padding:0 16px 0 16px}')).toBe(true);
    expect(r.output).toContain('color:#fff;background-color:#06c');
    expect(r.output).toContain('transition:background-color .2s ease-in-out,border-color .2s ease-in-out');
    expect(r.output).toContain('@media (max-width:600px){.container{padding:0 8px}}');
    expect(r.output).not.toContain('/* Layout */');
    expect(r.notes ?? []).toEqual([]);
    expect(bytes(stat(r, 'Size after'))).toBeLessThan(bytes(stat(r, 'Size before')));
  });

  it('chooses which comments stay', async () => {
    const src = '/*! one */a{b:c}/* plain */\n/*! two */d{e:f}';
    const important = success(await runCssMinify(src, { comments: 'important' })).output;
    expect(important).toContain('/*! one */');
    expect(important).toContain('/*! two */');
    expect(important).not.toContain('plain');
    const first = success(await runCssMinify(src, { comments: 'first' })).output;
    expect(first).toContain('/*! one */');
    expect(first).not.toContain('two');
    expect(first).not.toContain('plain');
    expect(success(await runCssMinify(src, { comments: 'none' })).output).toBe('a{b:c}d{e:f}');
  });

  it('merges rules only when asked', async () => {
    const src = 'a{color:red}b{color:red}';
    expect(success(await runCssMinify(src, {})).output).toBe('a{color:red}b{color:red}');
    expect(success(await runCssMinify(src, { restructure: true })).output).toBe('a,b{color:red}');
  });

  it('shortens colors and zero values and drops empty rules', async () => {
    expect(success(await runCssMinify('a{color:#FFFFFF;margin:0px;padding:0.50em}b{}', {})).output).toBe('a{color:#fff;margin:0;padding:.5em}');
  });

  it('switches to a whitespace-only mode for syntax csso cannot read, and keeps everything', async () => {
    const r = success(await runCssMinify(S.CSS_MINIFY_MODERN, {}));
    expect(noteTexts(r).join('\n')).toMatch(/csso could not read/);
    expect(r.output).toContain('&:hover');
    expect(r.output).toContain('@media (width >= 600px)');
    expect(r.output).toContain('.title');
    expect(r.output).not.toContain('CSS nesting');
  });

  it('refuses unbalanced brackets with line and column', async () => {
    const e = failure(await runCssMinify(S.CSS_MINIFY_INVALID, {}));
    expect(e.message).toBe('The “{” on line 1 is never closed with “}”.');
    expect(e.line).toBe(1);
    expect(e.column).toBe(7);
  });
});

describe('runJsMinify', () => {
  const sample = (o: OptionValues = {}) => runJsMinify(S.JS_MINIFY_SAMPLE, { module: false, ...o });

  it('minifies the sample: shorter names inside functions, license comment kept, top-level names kept', async () => {
    const r = success(await sample());
    expect(r.output.startsWith('/*! My library v1.0 | MIT license */\n')).toBe(true);
    expect(r.output).toContain('function addNumbers(e,r){');
    expect(r.output).toContain('window.addNumbers=addNumbers');
    expect(r.output).toContain('console.log("The total is "+');
    expect(r.output).not.toContain('Add two numbers');
    expect(r.output).not.toContain('Greets someone');
    expect(r.notes ?? []).toEqual([]);
    expect(Number.parseInt(stat(r, 'Saved') ?? '', 10)).toBeGreaterThan(30);
  });

  it('removes console calls (and their arguments) only when asked', async () => {
    const src = 'window.f=function(){console.log(sideEffect());console.warn("x");return 1}';
    expect(success(await runJsMinify(src, {})).output).toContain('console.log');
    const r = success(await runJsMinify(src, { dropConsole: true }));
    expect(r.output).toBe('window.f=function(){return 1};');
    expect(noteTexts(r).join(' ')).toMatch(/console/);
  });

  it('chooses which comments stay', async () => {
    const src = '/*! license */\n// plain\nwindow.a=1;/* block */window.b=2;';
    expect(success(await runJsMinify(src, { comments: 'license' })).output).toBe('/*! license */\nwindow.a=1,window.b=2;');
    expect(success(await runJsMinify(src, { comments: 'none' })).output).toBe('window.a=1,window.b=2;');
    const all = success(await runJsMinify(src, { comments: 'all' })).output;
    expect(all).toContain('// plain');
    expect(all).toContain('/* block */');
  });

  it('can switch compress and mangle off', async () => {
    const src = 'function add(first, second) { var total = first + second; return total; }\nwindow.add = add;';
    const full = success(await runJsMinify(src, {})).output;
    expect(full).not.toContain('first');
    const noMangle = success(await runJsMinify(src, { mangle: false })).output;
    expect(noMangle).toContain('first');
    const none = success(await runJsMinify(src, { mangle: false, compress: false })).output;
    expect(none).toBe('function add(first,second){var total=first+second;return total}window.add=add;');
  });

  it('keeps function and class names when asked', async () => {
    const src = 'window.f=function longName(){return longName.name};class Foo{}window.Foo=Foo;';
    expect(success(await runJsMinify(src, { keepNames: true })).output).toContain('function longName()');
    expect(success(await runJsMinify(src, { keepNames: true })).output).toContain('class Foo{}');
  });

  it('renames and removes top-level names only in module or top-level mode, and warns about it', async () => {
    const src = 'function unused(){return 1}\nconst used = 2;\nwindow.v = used;';
    expect(success(await runJsMinify(src, {})).output).toContain('function unused()');
    const top = success(await runJsMinify(src, { toplevel: true }));
    expect(top.output).not.toContain('unused');
    expect(noteTexts(top).join(' ')).toMatch(/Top-level names/);
    const mod = success(await runJsMinify(src, { module: true }));
    expect(mod.output).not.toContain('unused');
    // nothing to rename when both compress and mangle are off: no warning
    expect(noteTexts(success(await runJsMinify(src, { module: true, compress: false, mangle: false }))).join(' ')).not.toMatch(/Top-level names/);
  });

  it('reads import and export in either mode, but top-level await only in module mode', async () => {
    const m = success(await runJsMinify(S.JS_MINIFY_MODULE, { module: true }));
    expect(m.output).toContain('export function price(');
    expect(m.output).toContain('export const VERSION="1.0.0"');
    expect(m.output).toMatch(/^import\{format as \w\}from"\.\/format\.js";/);
    success(await runJsMinify(S.JS_MINIFY_MODULE, { module: false }));
    const tla = 'const r = await fetch("/a");\nexport default r;';
    const e = failure(await runJsMinify(tla, { module: false }));
    expect(JSON.stringify(e.hint)).toMatch(/top-level await/);
    expect(JSON.stringify(e.hint)).toMatch(/ES module/);
    expect(success(await runJsMinify(tla, { module: true })).output).toContain('await fetch("/a")');
  });

  it('does not rewrite syntax you wrote, whatever the output syntax setting says', async () => {
    const src = 'window.f=(a)=>a?.b??1;';
    for (const ecma of ['5', '2015', '2020']) expect(success(await runJsMinify(src, { ecma })).output).toContain('=>');
  });

  it('reports a syntax error with line, column and a marked excerpt', async () => {
    const e = failure(await runJsMinify(S.JS_MINIFY_INVALID, { module: false }));
    expect(e.message).toMatch(/ends too early/);
    expect(e.line).toBe(6);
    expect(e.frame).toContain('}');
    const unexpected = failure(await runJsMinify('const a = {b: 1,,};', {}));
    expect(unexpected.message).toBe('Unexpected token “,”');
    expect(unexpected.line).toBe(1);
  });

  it('recognises JSX and TypeScript as unsupported', async () => {
    expect(JSON.stringify(failure(await runJsMinify('const a: number = 1;', {})).hint)).toMatch(/TypeScript/);
    expect(JSON.stringify(failure(await runJsMinify('const a = <div className="x">hi</div>;', {})).hint)).toMatch(/JSX and TypeScript are not supported/);
  });

  it('explains an empty result with options that exist', async () => {
    const r = success(await runJsMinify('// only a comment\n', {}));
    expect(r.output).toBe('');
    const note = noteTexts(r).join(' ');
    expect(note).toMatch(/result is empty/);
    expect(note).not.toMatch(/Whitespace only/);
  });

  it('works through the ES module sample as the screen offers it', async () => {
    const r = success(await runJsMinify(S.JS_MINIFY_MODULE, { module: true }));
    expect(bytes(stat(r, 'Size after'))).toBeLessThan(bytes(stat(r, 'Size before')));
  });
});
