import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { formatCode } from './format';
import { safeMinifyCss } from './css-safe-min';

describe('safeMinifyCss', () => {
  it('removes comments and the whitespace that cannot matter', () => {
    expect(safeMinifyCss('a {\n  color: red;\n  margin: 0 auto;\n}\n\n/* gone */\nb , c { x: y }')).toBe('a{color: red;margin: 0 auto}b,c{x: y}');
  });
  it('removes the last semicolon of a block and doubled semicolons', () => {
    expect(safeMinifyCss('a { color: red;; margin: 0; }')).toBe('a{color: red;margin: 0}');
  });
  it('keeps one space where the meaning depends on it', () => {
    expect(safeMinifyCss('a :hover { x: y } a:hover { x: y } a > b { x: y }')).toBe('a :hover{x: y}a:hover{x: y}a > b{x: y}');
    expect(safeMinifyCss('a { width: calc( 1px  +  2px ); margin: 0   -1px }')).toBe('a{width: calc(1px + 2px);margin: 0 -1px}');
  });
  it('does not touch strings and unquoted urls', () => {
    const css = 'a::after { content: "a   b  /* not a comment */"; background: url( data:image/png;base64,AA== ) }';
    expect(safeMinifyCss(css)).toBe('a::after{content: "a   b  /* not a comment */";background: url( data:image/png;base64,AA== )}');
    expect(safeMinifyCss("a { content: 'it\\'s  ok' }")).toBe("a{content: 'it\\'s  ok'}");
  });
  it('keeps the space of an empty custom property value', () => {
    expect(safeMinifyCss(':root { --off: ; --on: initial }')).toBe(':root{--off: ;--on: initial}');
  });
  it('passes modern syntax through unchanged apart from whitespace', () => {
    expect(safeMinifyCss('.a { color: red; &:hover { color: blue } }\n@media (width >= 600px) { .b { color: green } }\n@scope (.x) to (.y) { img { border: 0 } }')).toBe(
      '.a{color: red;&:hover{color: blue}}@media (width >= 600px){.b{color: green}}@scope (.x) to (.y){img{border: 0}}'
    );
  });
  it('handles the comment modes', () => {
    const css = '/*! one */ a { b: c } /*! two */ d { e: f } /* three */';
    expect(safeMinifyCss(css, 'important')).toBe('/*! one */\na{b: c}/*! two */\nd{e: f}');
    expect(safeMinifyCss(css, 'first')).toBe('/*! one */\na{b: c}d{e: f}');
    expect(safeMinifyCss(css, 'none')).toBe('a{b: c}d{e: f}');
  });
  it('treats an unterminated comment as running to the end', () => {
    expect(safeMinifyCss('a { b: c } /* never closed')).toBe('a{b: c}');
  });
  it('is idempotent', () => {
    const once = safeMinifyCss('/*! k */ .a { &:hover { x: "a  b" } }\n@media (width >= 1px) { b { c: d ; } }');
    expect(safeMinifyCss(once)).toBe(once);
  });
  it('changes nothing but whitespace and comments in the project style sheets (checked through Prettier)', async () => {
    const dir = join(process.cwd(), 'src/styles');
    const bare = (css: string): string => css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^[ \t]+$/gm, '').replace(/\n{2,}/g, '\n').trim();
    for (const name of readdirSync(dir).filter((f) => f.endsWith('.css'))) {
      const css = readFileSync(join(dir, name), 'utf8');
      const a = await formatCode('css', safeMinifyCss(css, 'none'));
      const b = await formatCode('css', css);
      if (!a.ok || !b.ok) throw new Error(`${name} did not format`);
      expect(bare(a.output), name).toBe(bare(b.output));
    }
  });
});
