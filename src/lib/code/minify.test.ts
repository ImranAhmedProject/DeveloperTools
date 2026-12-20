import { describe, expect, it } from 'vitest';
import { minifyCss, minifyJs, type MinifyResult } from './minify';

const ok = (r: MinifyResult): { output: string; warnings: string[] } => {
  if (!r.ok) throw new Error(`expected success, got: ${r.message}`);
  return r;
};
const bad = (r: MinifyResult) => {
  if (r.ok) throw new Error(`expected failure, got: ${r.output}`);
  return r;
};

describe('minifyCss', () => {
  it('minifies, shortens colours and zeros and removes comments', async () => {
    const r = ok(await minifyCss('/* c */\na {\n  color: #FFFFFF;\n  margin: 0px 0px 0px 0px;\n  background: url( "x.png" );\n}\n\n.b { width: calc( 1px + 2px ) }'));
    expect(r.output).toBe('a{color:#fff;margin:0 0 0 0;background:url(x.png)}.b{width:calc(1px + 2px)}');
    expect(r.warnings).toEqual([]);
  });
  it('keeps /*! */ comments unless told otherwise', async () => {
    const css = '/*! license */ a { b: c } /*! second */ d { e: f } /* plain */';
    expect(ok(await minifyCss(css)).output).toBe('/*! license */\na{b:c}\n/*! second */\nd{e:f}');
    expect(ok(await minifyCss(css, { comments: 'first' })).output).toBe('/*! license */\na{b:c}d{e:f}');
    expect(ok(await minifyCss(css, { comments: 'none' })).output).toBe('a{b:c}d{e:f}');
  });
  it('merges rules only when asked to', async () => {
    const css = 'a { color: red } b { color: red } .c { margin: 0 } .d { margin: 0 }';
    expect(ok(await minifyCss(css)).output).toBe('a{color:red}b{color:red}.c{margin:0}.d{margin:0}');
    expect(ok(await minifyCss(css, { restructure: true })).output).toBe('a,b{color:red}.c,.d{margin:0}');
  });
  it('keeps modern syntax it understands', async () => {
    const r = ok(await minifyCss('@layer base, components; @layer base { a:is(.b, .c):has(> img) { color: oklch(0.7 0.1 200 / 50%); inset: 0 } }'));
    expect(r.output).toBe('@layer base,components;@layer base{a:is(.b,.c):has(>img){color:oklch(.7 .1 200/50%);inset:0}}');
    expect(r.warnings).toEqual([]);
  });
  it('falls back to removing only whitespace and comments when csso cannot read the CSS, and says so', async () => {
    const nested = ok(await minifyCss('.a { color: red; .b { color: blue } }\n/* c */\n@media (width >= 600px) { .c { margin: 0px } }'));
    expect(nested.output).toBe('.a{color: red;.b{color: blue}}@media (width >= 600px){.c{margin: 0px}}');
    expect(nested.warnings).toHaveLength(1);
    expect(nested.warnings[0]).toMatch(/csso could not read 2 places .* line 1, column \d+/);
    expect(nested.warnings[0]).toMatch(/no values were shortened/);
  });
  it('refuses unbalanced brackets and points at them', async () => {
    const r = bad(await minifyCss('a { color: red }\nb {\n  color: blue;\n'));
    expect(r.message).toBe('The “{” on line 2 is never closed with “}”.');
    expect([r.line, r.column]).toEqual([2, 3]);
    expect(r.frame).toBe('2 | b {\n  |   ^');
  });
  it('mentions UTF-8 when an escape became a real character', async () => {
    const r = ok(await minifyCss('a::after { content: "\\201C" }'));
    expect(r.output).toBe('a::after{content:"“"}');
    expect(r.warnings[0]).toMatch(/UTF-8/);
    expect(ok(await minifyCss('a::after { content: "“" }')).warnings).toEqual([]);
  });
  it('explains an empty result', async () => {
    const r = ok(await minifyCss('/* only a comment */'));
    expect(r.output).toBe('');
    expect(r.warnings[0]).toMatch(/result is empty/);
  });
  it('is idempotent', async () => {
    const once = ok(await minifyCss('a { color: #FF0000; margin: 0px } /*! k */ b { c: d }')).output;
    expect(ok(await minifyCss(once)).output).toBe(once);
  });
});

describe('minifyJs', () => {
  const SRC = '/*! license */\n// note\nfunction add(first, second) {\n  console.log("adding");\n  return first + second;\n}\nconst unused = 1;\nadd(1, 2);\n';
  it('minifies, mangles local names and keeps license comments', async () => {
    const r = ok(await minifyJs(SRC));
    expect(r.output).toBe('/*! license */\nfunction add(d,n){return console.log("adding"),d+n}const unused=1;add(1,2);');
    expect(r.warnings).toEqual([]);
  });
  it('can remove whitespace only', async () => {
    expect(ok(await minifyJs(SRC, { compress: false, mangle: false })).output).toBe('/*! license */\nfunction add(first,second){console.log("adding");return first+second}const unused=1;add(1,2);');
  });
  it('handles the comment modes', async () => {
    const src = '/*! license */\n// note\nlet a = 1; export { a };';
    expect(ok(await minifyJs(src, { module: true, mangle: false, comments: 'none' })).output).toBe('let a=1;export{a};');
    expect(ok(await minifyJs(src, { module: true, mangle: false, comments: 'all' })).output).toBe('/*! license */\n// note\nlet a=1;export{a};');
  });
  it('renames and removes top-level names only when asked to, and warns about it', async () => {
    const src = 'function foo(a){return a+1} var bar = foo(2); console.log(bar)';
    expect(ok(await minifyJs(src)).output).toBe('function foo(o){return o+1}var bar=foo(2);console.log(bar);');
    const top = ok(await minifyJs(src, { toplevel: true }));
    expect(top.output).toBe('var o=2+1;console.log(o);');
    expect(top.warnings[0]).toMatch(/Top-level names/);
  });
  it('removes console calls when asked to', async () => {
    const r = ok(await minifyJs('function f(a, b) { console.log(a); return a + b } export default f;', { module: true, mangle: false, dropConsole: true }));
    expect(r.output).toBe('function f(a,b){return a+b}export default f;');
    expect(r.warnings.join(' ')).toMatch(/console/);
  });
  it('keeps function and class names on request', async () => {
    const src = 'function foo(){} class Bar{}; console.log(foo.name, Bar.name)';
    expect(ok(await minifyJs(src, { toplevel: true, keepNames: true })).output).toContain('function foo(){}');
  });
  it('understands ES modules', async () => {
    expect(ok(await minifyJs('await fetch("x"); export {};', { module: true })).output).toBe('await fetch("x");export{};');
  });
  it('reports a syntax error with line, column, frame and a useful hint', async () => {
    const r = bad(await minifyJs('let a = 1;\nlet b = ;'));
    expect(r.message).toBe('Unexpected token “;”');
    expect([r.line, r.column]).toEqual([2, 9]);
    expect(r.frame).toBe('2 | let b = ;\n  |         ^');
    expect(JSON.stringify(r.hint)).toMatch(/ES module/);
    const eof = bad(await minifyJs('function f( {'));
    expect(eof.message).toMatch(/ends too early/);
    expect(JSON.stringify(bad(await minifyJs('let x: number = 1;', { module: true })).hint)).not.toMatch(/turn on “ES module”/);
  });
  it('says when everything was removed as unused', async () => {
    const r = ok(await minifyJs('const a = 1; let f = x => x + a;', { module: true }));
    expect(r.output).toBe('');
    expect(r.warnings.join(' ')).toMatch(/result is empty/);
  });
  it('is idempotent', async () => {
    const once = ok(await minifyJs(SRC)).output;
    expect(ok(await minifyJs(once)).output).toBe(once);
  });
});
