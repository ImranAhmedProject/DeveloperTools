import { describe, expect, it } from 'vitest';
import { endOfString, findUnbalanced } from './balance';

describe('findUnbalanced', () => {
  it('accepts balanced style sheets, ignoring brackets in comments, strings and urls', () => {
    expect(findUnbalanced('a { color: red } @media (min-width: 1px) { b[c="}"] { content: "{(" } }', false)).toBeNull();
    expect(findUnbalanced('/* } */ a { background: url(data:image/svg+xml;base64,PHN2Zz4=) }', false)).toBeNull();
    expect(findUnbalanced('a { background: url( "x)y" ) }', false)).toBeNull();
    expect(findUnbalanced('', false)).toBeNull();
  });
  it('finds a block that is never closed and names its line', () => {
    const p = findUnbalanced('a { color: red }\nb {\n  color: blue;\n', false);
    expect(p?.message).toBe('The “{” on line 2 is never closed with “}”.');
    expect('a { color: red }\nb {\n  color: blue;\n'.slice(p?.offset ?? 0, (p?.offset ?? 0) + 1)).toBe('{');
  });
  it('finds a closing bracket with no opener', () => {
    const p = findUnbalanced('a { color: red } }', false);
    expect(p?.message).toBe('This “}” has no matching “{”.');
    expect(p?.offset).toBe(17);
  });
  it('finds mismatched brackets and says which one is open', () => {
    const p = findUnbalanced('a { width: calc(1px + 2px } b { }', false);
    expect(p?.message).toBe('Found “}” where “)” was expected. The “(” on line 1 is never closed with “)”.');
  });
  it('finds an unclosed (  as in a media query', () => {
    expect(findUnbalanced('@media (min-width: 600px { a { color: red } }', false)?.message).toBe('The “(” on line 1 is never closed with “)”.');
  });
  it('finds an unclosed comment and an unclosed url(', () => {
    expect(findUnbalanced('a { } /* oops', false)?.message).toMatch(/comment is never closed/);
    expect(findUnbalanced('a { background: url(x.png }', false)?.message).toMatch(/url\(\) is never closed/);
  });
  it('treats // as a comment only when asked to (SCSS and Less)', () => {
    const scss = ".a { color: red } // don't {\n";
    expect(findUnbalanced(scss, true)).toBeNull();
    expect(findUnbalanced('a { b: c } // {', false)?.message).toMatch(/never closed/);
  });
  it('can number lines from the position of a style block in a page', () => {
    expect(findUnbalanced('a {\n', false, 40)?.message).toBe('The “{” on line 40 is never closed with “}”.');
  });
});

describe('endOfString', () => {
  it('handles escapes and ends an unterminated string at the line break', () => {
    expect(endOfString('"a\\"b" c', 0)).toBe(6);
    expect(endOfString("'abc\nd'", 0)).toBe(4);
    expect(endOfString('"abc', 0)).toBe(4);
  });
});
