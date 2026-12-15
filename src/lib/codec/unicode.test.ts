import { describe, expect, it } from 'vitest';
import { describeChar, escapeText, inspectText, unescapeText, type EscapeStyle } from './unicode';

describe('escapeText', () => {
  it('lists code points', () => {
    expect(escapeText('A😀é', 'u+', false)).toBe('U+0041 U+1F600 U+00E9');
  });
  it('writes JavaScript escapes with surrogate pairs, or ES6 code point escapes', () => {
    expect(escapeText('A😀é', 'js', false)).toBe('\\u0041\\uD83D\\uDE00\\u00E9');
    expect(escapeText('A😀é', 'es6', false)).toBe('\\u{41}\\u{1F600}\\u{E9}');
  });
  it('writes HTML character references', () => {
    expect(escapeText('A😀', 'html-hex', false)).toBe('&#x41;&#x1F600;');
    expect(escapeText('A😀', 'html-dec', false)).toBe('&#65;&#128512;');
  });
  it('writes CSS and Python escapes', () => {
    expect(escapeText('é😀', 'css', false)).toBe('\\E9 \\1F600 ');
    expect(escapeText('Aé€😀', 'python', false)).toBe('\\x41\\xE9\\u20AC\\U0001F600');
  });
  it('can keep plain ASCII as it is, and protects the characters that would be confused with an escape', () => {
    expect(escapeText('Hi é!', 'js', true)).toBe('Hi \\u00E9!');
    expect(escapeText('a\\b é', 'js', true)).toBe('a\\\\b \\u00E9');
    expect(escapeText('a<b> é', 'html-hex', true)).toBe('a&#x3C;b&#x3E; &#xE9;');
    expect(escapeText('line\nbreak', 'js', true)).toBe('line\\u000Abreak');
    expect(escapeText('x😀', 'es6', true)).toBe('x\\u{1F600}');
  });
  it('keeps every style reversible', () => {
    const text = 'Hi 😀 বাংলা é \\ <&> "q" \n tab\t';
    for (const style of ['js', 'es6', 'python'] as EscapeStyle[]) {
      for (const only of [false, true]) expect(unescapeText(escapeText(text, style, only), { css: false, controls: true }).text).toBe(text);
    }
    for (const style of ['html-hex', 'html-dec'] as EscapeStyle[]) expect(unescapeText(escapeText(text, style, false), { css: false, controls: false }).text).toBe(text);
    expect(unescapeText(escapeText(text, 'u+', false), { css: false, controls: false }).text).toBe(text);
  });
});

describe('unescapeText', () => {
  const plain = { css: false, controls: false };
  const un = (s: string, o = plain) => unescapeText(s, o).text;
  it('reads every escape form', () => {
    expect(un('\\u0048\\u0069')).toBe('Hi');
    expect(un('\\uD83D\\uDE00')).toBe('😀');
    expect(un('\\u{1F600}')).toBe('😀');
    expect(un('\\U0001F600')).toBe('😀');
    expect(un('\\x41')).toBe('A');
    expect(un('U+0048 U+0069')).toBe('Hi');
    expect(un('U+0048, U+0069;U+0021')).toBe('Hi!');
    expect(un('U+0048 U+0020 U+0069')).toBe('H i');
    expect(un('&#x1F600;')).toBe('😀');
    expect(un('&#128512;')).toBe('😀');
  });
  it('leaves everything else alone', () => {
    expect(un('plain text, C:\\users\\xyz and \\u12 and U+12')).toBe('plain text, C:\\users\\xyz and \\u12 and U+12');
  });
  it('counts the escapes it replaced', () => {
    expect(unescapeText('\\u0041 and &#66; and U+0043', plain).replaced).toBe(3);
  });
  it('reads CSS escapes only when asked, with the optional space', () => {
    expect(un('\\f101 x')).toBe('\\f101 x');
    expect(un('\\f101 x', { css: true, controls: false })).toBe('\uf101x');
    expect(un('\\1F600', { css: true, controls: false })).toBe('😀');
  });
  it('reads \\n, \\t and \\\\ when asked, so an escaped backslash stays text', () => {
    const c = { css: false, controls: true };
    expect(un('a\\nb\\tc', c)).toBe('a\nb\tc');
    expect(un('\\\\u0041', c)).toBe('\\u0041');
    expect(un('say \\"hi\\"', c)).toBe('say "hi"');
  });
  it('reports lone surrogates and code points beyond Unicode', () => {
    const lone = unescapeText('\\uD83D x', plain);
    expect(lone.lone).toEqual([0]);
    const paired = unescapeText('\\uD83D\\uDE00', plain);
    expect(paired.lone).toEqual([]);
    const out = unescapeText('U+110000 &#x110000;', plain);
    expect(out.text).toBe('\ufffd \ufffd');
    expect(out.outOfRange).toEqual(['U+110000', '&#x110000;']);
  });
});

describe('describeChar / inspectText', () => {
  it('describes a letter, an emoji and a Bangla letter', () => {
    const a = describeChar('A');
    expect([a.cp, a.category, a.script, a.utf8, a.utf16]).toEqual([0x41, 'Lu', 'Latin', [0x41], [0x41]]);
    const e = describeChar('😀');
    expect([e.cp, e.category, e.script, e.utf8, e.utf16]).toEqual([0x1f600, 'So', 'Common', [0xf0, 0x9f, 0x98, 0x80], [0xd83d, 0xde00]]);
    const b = describeChar('অ');
    expect([b.cp, b.category, b.script]).toEqual([0x985, 'Lo', 'Bengali']);
    expect(describeChar('٣').category).toBe('Nd');
    expect(describeChar('\u0301').script).toBe('Inherited');
  });
  it('names the invisible characters', () => {
    expect(describeChar('\u200b').name).toBe('ZERO WIDTH SPACE');
    expect(describeChar('\u202e').bidi).toBe(true);
    expect(describeChar('\ufeff').invisible).toBe(true);
    expect(describeChar('a').invisible).toBe(false);
  });
  it('describes a lone surrogate', () => {
    const c = describeChar('\ud83d');
    expect([c.category, c.script, c.utf8]).toEqual(['Cs', 'None', [0xef, 0xbf, 0xbd]]);
  });
  it('builds one line per character with a summary', () => {
    const r = inspectText('Aবা\u200b😀');
    expect(r.total).toBe(5);
    expect(r.shown).toBe(5);
    expect(r.invisible).toBe(1);
    expect(r.bidi).toBe(0);
    expect(r.astral).toBe(1);
    expect(r.scripts).toEqual(['Latin', 'Bengali']);
    expect(r.utf8Bytes).toBe(1 + 3 + 3 + 3 + 4); // A, ব, া, zero width space, 😀
    expect(r.lines[0]).toMatch(/^U\+0041 +41 +0041 +Lu Uppercase letter +Latin +A$/);
    expect(r.lines[3]).toContain('ZERO WIDTH SPACE');
    expect(r.lines[4]).toContain('F0 9F 98 80');
  });
  it('counts bidirectional controls and stops at the limit', () => {
    const r = inspectText('a\u202eb', 2);
    expect(r.bidi).toBe(1);
    expect(r.shown).toBe(2);
    expect(r.total).toBe(3);
  });
});
