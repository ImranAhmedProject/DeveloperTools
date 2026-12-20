import { describe, expect, it } from 'vitest';
import { changedWords, wordCounts } from './words';

describe('wordCounts', () => {
  it('counts identifiers and units but not numbers', () => {
    const c = wordCounts('a { margin: 10px 1.5em .5rem 1E+3 0xFF; color: #FFF }');
    expect(c.get('px')).toBe(1);
    expect(c.get('em')).toBe(1);
    expect(c.get('rem')).toBe(1);
    expect(c.get('margin')).toBe(1);
    expect(c.get('fff')).toBe(1);
    expect(c.has('e')).toBe(false);
    expect(c.has('xff')).toBe(false);
  });
  it('ignores character references, which formatters may write as plain characters', () => {
    expect(changedWords('<a data-x="{&quot;a&quot;:1}&nbsp;&#169;">', `<a data-x='{"a":1}\u00a0\u00a9'>`)).toEqual([]);
  });
  it('is case-insensitive and understands non-Latin letters', () => {
    expect(wordCounts('Color COLOR color').get('color')).toBe(3);
    expect(wordCounts('শব্দ শব্দ').size).toBeGreaterThan(0);
  });
});

describe('changedWords', () => {
  it('is empty when only whitespace, punctuation and number notation change', () => {
    expect(changedWords('a{color:red;margin:.50em 1E+3px}', 'a {\n  color: red;\n  margin: 0.5em 1e3px;\n}\n')).toEqual([]);
    expect(changedWords("const s = 'it\\'s';", 'const s = "it\'s";')).toEqual([]);
  });
  it('reports dropped and added words', () => {
    expect(changedWords('@media screen { a { color: red } }', '@media ;')).toEqual(
      expect.arrayContaining([
        { word: 'color', before: 1, after: 0 },
        { word: 'screen', before: 1, after: 0 }
      ])
    );
    expect(changedWords('a b', 'a b c')).toEqual([{ word: 'c', before: 0, after: 1 }]);
  });
});
