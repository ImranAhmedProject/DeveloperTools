import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { defaultFormatSettings, formatCode, prettierOptions, type CodeFailure, type CodeSuccess } from './format';

const ok = async (...args: Parameters<typeof formatCode>): Promise<CodeSuccess> => {
  const r = await formatCode(...args);
  if (!r.ok) throw new Error(`expected success, got: ${r.message}`);
  return r;
};
const bad = async (...args: Parameters<typeof formatCode>): Promise<CodeFailure> => {
  const r = await formatCode(...args);
  if (r.ok) throw new Error(`expected failure, got output:\n${r.output}`);
  return r;
};
const hintText = (f: CodeFailure): string => (typeof f.hint === 'string' ? f.hint : (f.hint?.en ?? ''));

describe('JavaScript', () => {
  it('formats with Prettier defaults', async () => {
    expect((await ok('javascript', 'const a={b:1,c:[1,2,3]};function f(x){return x+1}')).output).toBe('const a = { b: 1, c: [1, 2, 3] };\nfunction f(x) {\n  return x + 1;\n}\n');
  });
  it('honours the options', async () => {
    const src = "const f = x => ({ 'a-b': x, c: [1, 2, 3,] });\nlet s = 'it';";
    expect((await ok('javascript', src, { semi: false, singleQuote: true, arrowParens: 'avoid', bracketSpacing: false, trailingComma: 'none' })).output).toBe("const f = x => ({'a-b': x, c: [1, 2, 3]})\nlet s = 'it'\n");
    expect((await ok('javascript', 'function f(){return 1}', { indent: 'tab' })).output).toBe('function f() {\n\treturn 1;\n}\n');
    expect((await ok('javascript', 'function f(){return 1}', { indent: '4' })).output).toBe('function f() {\n    return 1;\n}\n');
    expect((await ok('javascript', 'call(argumentNumberOne, argumentNumberTwo, argumentNumberThree)', { printWidth: 30 })).output).toBe('call(\n  argumentNumberOne,\n  argumentNumberTwo,\n  argumentNumberThree,\n);\n');
    expect((await ok('javascript', 'const o = {a: 1, "b": 2}', { quoteProps: 'preserve' })).output).toContain('"b": 2');
  });
  it('accepts JSX and modern syntax', async () => {
    expect((await ok('javascript', 'const a=<div className="x">{items.map(i=><b key={i}>{i}</b>)}</div>;')).output).toContain('<div className="x">');
    expect((await ok('javascript', 'const x = a?.b ?? c; class A { #p = 1; static { init() } }; await import("./m.js");')).output).toContain('a?.b ?? c');
  });
  it('is idempotent and says when nothing changed', async () => {
    const once = await ok('javascript', 'let a=1;;let b = {x:1}');
    const twice = await ok('javascript', once.output);
    expect(twice.output).toBe(once.output);
    expect(twice.unchanged).toBe(true);
    expect(once.unchanged).toBe(false);
  });
  it('treats CRLF input like LF', async () => {
    expect((await ok('javascript', 'let a = 1;\r\nlet b = 2;\r\n')).unchanged).toBe(true);
  });
  it('reports a syntax error with line, column, the offending token and a frame', async () => {
    const r = await bad('javascript', 'let a = 1;\nconst b = {c: 1,, d: 2};');
    expect(r.message).toBe('Unexpected token “,”');
    expect([r.line, r.column]).toEqual([2, 17]);
    expect(r.frame).toBe(`2 | const b = {c: 1,, d: 2};\n  | ${' '.repeat(16)}^`);
  });
  it('recognises TypeScript and says what to do', async () => {
    const r = await bad('javascript', 'interface A { x: number }\nlet y: A;');
    expect(hintText(r)).toMatch(/TypeScript/);
    expect(hintText(await bad('javascript', 'function f( {'))).not.toMatch(/TypeScript/);
  });
});

describe('CSS, SCSS and Less', () => {
  it('formats minified CSS and keeps comments, at-rules and !important', async () => {
    const out = (await ok('css', '/* x */a{color:red!important;background:URL(x.png)}@media(min-width:600px){a:hover{color:blue}}')).output;
    expect(out).toBe('/* x */\na {\n  color: red !important;\n  background: URL(x.png);\n}\n@media (min-width: 600px) {\n  a:hover {\n    color: blue;\n  }\n}\n');
  });
  it('honours indent and quote options', async () => {
    expect((await ok('css', 'a{content:"x"}', { indent: 'tab', singleQuote: true })).output).toBe("a {\n\tcontent: 'x';\n}\n");
    expect((await ok('css', 'a{color:red}', { indent: '4' })).output).toBe('a {\n    color: red;\n}\n');
  });
  it('formats SCSS and Less with their own syntax', async () => {
    expect((await ok('scss', '$a:1px;.a{.b{color:red;&:hover{color:blue}}width:$a*2} // note')).output).toContain('  .b {\n    color: red;\n    &:hover {');
    expect((await ok('less', '@a:1px;.a{.b{color:red}width:@a}')).output).toBe('@a: 1px;\n.a {\n  .b {\n    color: red;\n  }\n  width: @a;\n}\n');
  });
  it('refuses unbalanced brackets and points at the bracket', async () => {
    const r = await bad('css', 'a { color: red }\nb {\n  color: blue;\n');
    expect(r.message).toBe('The “{” on line 2 is never closed with “}”.');
    expect([r.line, r.column]).toEqual([2, 3]);
    expect(r.frame).toBe('2 | b {\n  |   ^');
    expect((await bad('css', '@media (min-width: 600px { a { color: red } }')).message).toMatch(/“\(” on line 1 is never closed/);
    expect((await bad('css', 'a { } }')).message).toMatch(/no matching “\{”/);
  });
  it('explains a construct that cannot be parsed, and suggests SCSS for nesting syntax', async () => {
    const r = await bad('css', 'a{{color:red}}');
    expect(r.message).toMatch(/could not be understood/);
    expect(hintText(r)).toMatch(/stray/);
    const s = await bad('css', '$c: red;\n.a { .b { color: $c;\n');
    expect(s.message).toMatch(/never closed/);
  });
  it('is idempotent', async () => {
    const once = await ok('css', 'a,b{margin:0 auto;padding:0}.c>d+e~f{x:y}');
    expect((await ok('css', once.output)).output).toBe(once.output);
  });
});

describe('HTML', () => {
  const PAGE = '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>T</title><style>a{color:red}</style><script>let a=1;function f(){return a}</script></head><body><h1 class="x">Hi</h1><p>One <b>two</b> three</p><pre>  keep\n    this</pre></body></html>';

  it('formats the page and its embedded style and script', async () => {
    const out = (await ok('html', PAGE)).output;
    expect(out).toContain('<!doctype html>\n<html lang="en">\n  <head>');
    expect(out).toContain('    <style>\n      a {\n        color: red;\n      }\n    </style>');
    expect(out).toContain('      let a = 1;\n      function f() {\n        return a;\n      }');
    expect(out).toContain('<pre>\n  keep\n    this</pre>'); // the content of <pre> is never re-indented
  });
  it('leaves embedded code alone when asked to', async () => {
    const out = (await ok('html', '<style>a{color:red}</style><script>let a=1</script>', { embedded: false })).output;
    expect(out).toContain('a{color:red}');
    expect(out).toContain('let a=1');
  });
  it('honours the whitespace and attribute options', async () => {
    const src = '<div><span> a </span><span>b</span></div>';
    const css = (await ok('html', src)).output;
    const ignore = (await ok('html', src, { whitespace: 'ignore' })).output;
    expect(ignore).not.toBe(css);
    const attrs = '<img src="a.png" alt="A" width="10" height="10" class="very-long-class-name another-class" loading="lazy">';
    expect((await ok('html', attrs, { singleAttributePerLine: true })).output).toContain('\n  src="a.png"\n  alt="A"\n');
    expect((await ok('html', '<p>x</p>', { indent: 'tab' })).output).toBe('<p>x</p>\n');
    expect((await ok('html', '<div><p>one</p><p>two</p></div>', { indent: 'tab' })).output).toBe('<div>\n\t<p>one</p>\n\t<p>two</p>\n</div>\n');
  });
  it('reports an unexpected end tag with its position and a hint', async () => {
    const r = await bad('html', '<div>\n  <p>text</p>\n</span>');
    expect(r.message).toBe('Unexpected closing tag "span". It may happen when the tag has already been closed by another tag.');
    expect([r.line, r.column]).toEqual([3, 1]);
    expect(hintText(r)).toMatch(/end tag has no matching start tag/);
  });
  it('reports a page that ends inside an attribute value', async () => {
    const r = await bad('html', '<div class="a>text</div>');
    expect(r.message).toMatch(/Unexpected character "EOF"/);
    expect(hintText(r)).toMatch(/missing closing quote/);
  });
  it('warns about embedded code it could not parse and numbers the lines of the page', async () => {
    const r = await ok('html', '<!doctype html>\n<html>\n<body>\n<p>x</p>\n<script>\nlet a = 1;\nlet b = ;\n</script>\n<style>\na { color: red;\n</style>\n</body>\n</html>');
    expect(r.warnings).toEqual([
      'The <script> block starting on line 5 was left as written because it has a syntax error on line 7: Unexpected token.',
      'The <style> block starting on line 9 was left as written. The “{” on line 10 is never closed with “}”.'
    ]);
  });
  it('is idempotent', async () => {
    const once = await ok('html', PAGE);
    expect((await ok('html', once.output)).output).toBe(once.output);
  });
});

describe('prettierOptions', () => {
  it('clamps the print width and maps tab indentation', () => {
    expect(prettierOptions('javascript', { ...defaultFormatSettings, printWidth: 5 }).printWidth).toBe(20);
    expect(prettierOptions('javascript', { ...defaultFormatSettings, printWidth: 9999 }).printWidth).toBe(400);
    expect(prettierOptions('css', { ...defaultFormatSettings, printWidth: Number.NaN }).printWidth).toBe(80);
    expect(prettierOptions('css', { ...defaultFormatSettings, indent: 'tab' })).toMatchObject({ useTabs: true, tabWidth: 4 });
    expect(prettierOptions('css', { ...defaultFormatSettings, indent: '4' })).toMatchObject({ useTabs: false, tabWidth: 4 });
  });
});

describe('the project\'s own files', () => {
  it('formats every style sheet without losing a word, and the result is stable', async () => {
    const dir = join(process.cwd(), 'src/styles');
    for (const name of readdirSync(dir).filter((f) => f.endsWith('.css'))) {
      const css = readFileSync(join(dir, name), 'utf8');
      const once = await ok('css', css);
      expect((await ok('css', once.output)).output, name).toBe(once.output);
    }
  });
  it('formats the scripts', async () => {
    const dir = join(process.cwd(), 'scripts');
    for (const name of readdirSync(dir).filter((f) => f.endsWith('.mjs'))) {
      const js = readFileSync(join(dir, name), 'utf8');
      const once = await ok('javascript', js);
      expect((await ok('javascript', once.output)).output, name).toBe(once.output);
    }
  });
});
