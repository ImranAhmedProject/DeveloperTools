import { describe, expect, it } from 'vitest';
import { convertibleRanges, rewriteCss } from './scan';
import { convertCss, convertOne, convertValues, formatNumber, referenceRows, type UnitOptions } from './units';

const O: UnitOptions = { base: 16, precision: 4, keepAtMost: 0 };
const pieces = (css: string): string[] => convertibleRanges(css).map(([a, b]) => css.slice(a, b));
const kinds = (css: string): string[] => convertibleRanges(css).map(([, , k]) => k);

describe('convertibleRanges', () => {
  it('returns only declaration values', () => {
    expect(pieces('a { margin: 0 16px; color: red }')).toEqual([' 0 16px', ' red ']);
  });
  it('never includes selectors, even ones that look like numbers or colors', () => {
    const css = '#fade, .w-10px:hover { top: 10px } .col-2px { left: 2px }';
    expect(pieces(css).join('|')).toBe(' 10px | 2px ');
    expect(pieces(css).join('')).not.toMatch(/fade|col-/);
  });
  it('skips comments, strings and url()', () => {
    const css = `a { width: 10px /* 20px */; content: "30px"; background: url(img-40px.png) 50px; font-family: 'a:60px' }`;
    const text = pieces(css).join('|');
    expect(text).toContain('10px');
    expect(text).toContain('50px');
    for (const bad of ['20px', '30px', '40px', '60px']) expect(text).not.toContain(bad);
  });
  it('skips a quoted url() and an unterminated comment', () => {
    expect(pieces(`a { background: url( "x-9px.png" ) 7px }`).join('')).toContain('7px');
    expect(pieces(`a { background: url( "x-9px.png" ) 7px }`).join('')).not.toContain('9px');
    expect(pieces('a { width: 5px } /* 6px').join('')).not.toContain('6px');
  });
  it('includes media and container conditions but not other at-rule heads', () => {
    expect(pieces('@media (min-width: 48px) { a { width: 1px } }').join('|')).toMatch(/48px.*1px/);
    expect(pieces('@container card (min-width: 20px) { a { top: 2px } }').join('|')).toContain('20px');
    expect(pieces('@font-face { font-family: x; src: url(a.woff2); }').join('')).not.toContain('@font-face');
    expect(pieces('@keyframes a10px { from { top: 3px } }').join('|')).not.toContain('a10px');
    expect(pieces('@keyframes a10px { from { top: 3px } }').join('|')).toContain('3px');
  });
  it('tells media conditions apart from ordinary values', () => {
    expect(kinds('@media (min-width: 48px) { a { width: 1px } } @container (min-width: 5px) { b { top: 2px } }')).toEqual(['media', 'value', 'value', 'value']);
  });
  it('handles nesting and custom properties', () => {
    expect(pieces('.a { --gap: 12px; &:hover { margin: 4px } }').join('|')).toBe(' 12px| 4px ');
  });
  it('handles text without braces', () => {
    expect(pieces('margin: 8px; padding: 4px').join('|')).toBe(' 8px| 4px');
    expect(pieces('')).toEqual([]);
    expect(pieces('no colon here')).toEqual([]);
  });
});

describe('rewriteCss', () => {
  it('replaces matches in values only and counts them', () => {
    const r = rewriteCss('.a10px { top: 10px; content: "10px" }', /\b(\d+)px\b/g, (m) => `${m[1]}!`);
    expect(r.text).toBe('.a10px { top: 10!; content: "10px" }');
    expect(r.changed).toBe(1);
  });
  it('leaves a match alone when the replacer returns null', () => {
    const r = rewriteCss('a { top: 1px; left: 2px }', /(\d+)px/g, (m) => (m[1] === '1' ? null : 'X'));
    expect(r.text).toBe('a { top: 1px; left: X }');
    expect(r.changed).toBe(1);
    expect(r.skipped).toBe(1);
  });
  it('returns the text unchanged when nothing is convertible', () => {
    expect(rewriteCss('/* 1px */', /1px/g, () => 'X').text).toBe('/* 1px */');
  });
});

describe('formatNumber and convertOne', () => {
  it('trims zeros and avoids negative zero', () => {
    expect(formatNumber(1.5, 4)).toBe('1.5');
    expect(formatNumber(1, 4)).toBe('1');
    expect(formatNumber(0.333333, 2)).toBe('0.33');
    expect(formatNumber(-0.00001, 2)).toBe('0');
    expect(formatNumber(12, 0)).toBe('12');
  });
  it('converts both ways with the chosen base', () => {
    expect(convertOne(24, 'px-to-rem', O)?.text).toBe('1.5rem');
    expect(convertOne(24, 'px-to-rem', { ...O, base: 10 })?.text).toBe('2.4rem');
    expect(convertOne(-8, 'px-to-rem', O)?.text).toBe('-0.5rem');
    expect(convertOne(0, 'px-to-rem', O)?.text).toBe('0rem');
    expect(convertOne(1.5, 'rem-to-px', O)?.text).toBe('24px');
    expect(convertOne(0.3125, 'rem-to-px', O)?.text).toBe('5px');
  });
  it('rounds to the chosen precision', () => {
    expect(convertOne(10, 'px-to-rem', { ...O, precision: 2 })?.text).toBe('0.63rem');
    expect(convertOne(10, 'px-to-rem', { ...O, precision: 0 })?.text).toBe('1rem');
  });
  it('keeps hairlines when asked, and never rounds a real value to zero', () => {
    expect(convertOne(1, 'px-to-rem', { ...O, keepAtMost: 1 })).toBeNull();
    expect(convertOne(0.5, 'px-to-rem', { ...O, keepAtMost: 1 })).toBeNull();
    expect(convertOne(2, 'px-to-rem', { ...O, keepAtMost: 1 })?.text).toBe('0.125rem');
    expect(convertOne(0.001, 'px-to-rem', { ...O, precision: 2 })).toBeNull();
    expect(convertOne(Number.NaN, 'px-to-rem', O)).toBeNull();
  });
});

describe('convertValues', () => {
  it('converts bare numbers and px values on plain lines', () => {
    const r = convertValues('16\n24px\n12px 20px\n\n8, 40', 'px-to-rem', O);
    expect(r.lines.map((l) => l.output)).toEqual(['1rem', '1.5rem', '0.75rem 1.25rem', '', '0.5rem, 2.5rem']);
    expect(r.changed).toBe(6);
  });
  it('only touches explicit px on lines that are not plain numbers', () => {
    const r = convertValues('margin: 0 16px\nfont: 16px/1.5 Arial\nline-height: 1.5', 'px-to-rem', O);
    expect(r.lines.map((l) => l.output)).toEqual(['margin: 0 1rem', 'font: 1rem/1.5 Arial', 'line-height: 1.5']);
  });
  it('leaves other units alone and counts them as skipped', () => {
    const r = convertValues('1.5rem\n50%\n2em 16px', 'px-to-rem', O);
    expect(r.lines.map((l) => l.output)).toEqual(['1.5rem', '50%', '2em 1rem']);
    expect(r.changed).toBe(1);
    expect(r.skipped).toBe(3);
  });
  it('goes the other way', () => {
    const r = convertValues('1.5\n2rem 0.5rem\nPADDING: 0.25REM', 'rem-to-px', { ...O, precision: 2 });
    expect(r.lines.map((l) => l.output)).toEqual(['24px', '32px 8px', 'PADDING: 4px']);
  });
  it('accepts negative and fractional numbers and Windows line breaks', () => {
    const r = convertValues('-16px\r\n.5rem', 'px-to-rem', O);
    expect(r.lines[0]?.output).toBe('-1rem');
    expect(r.lines[1]?.output).toBe('.5rem');
  });
  it('counts a kept hairline as skipped', () => {
    const r = convertValues('1px 2px', 'px-to-rem', { ...O, keepAtMost: 1 });
    expect(r.lines[0]?.output).toBe('1px 0.125rem');
    expect(r.skipped).toBe(1);
  });
});

describe('convertCss', () => {
  const css = `/* sizes: 10px */
.btn10px:hover {
  padding: 8px 16px;
  border: 1px solid #ccc;
  margin: -4px auto 0;
  font: 14px/1.4 "Font 12px", sans-serif;
  background: url(a-20px.png) no-repeat;
}
@media (min-width: 768px) { .a { width: calc(100% - 32px) } }`;
  it('rewrites lengths in declaration values and media conditions only', () => {
    const r = convertCss(css, 'px-to-rem', { ...O, keepAtMost: 1 });
    expect(r.text).toContain('padding: 0.5rem 1rem;');
    expect(r.text).toContain('border: 1px solid #ccc;');
    expect(r.text).toContain('margin: -0.25rem auto 0;');
    expect(r.text).toContain('font: 0.875rem/1.4 "Font 12px", sans-serif;');
    expect(r.text).toContain('url(a-20px.png)');
    expect(r.text).toContain('/* sizes: 10px */');
    expect(r.text).toContain('.btn10px:hover');
    expect(r.text).toContain('@media (min-width: 48rem)');
    expect(r.text).toContain('calc(100% - 2rem)');
    // padding ×2, margin, font, media condition, calc → 6; the 1px border is kept
    expect(r.changed).toBe(6);
    expect(r.skipped).toBe(1);
  });
  it('converts media conditions with the browser default of 16px, whatever the page root size is', () => {
    const css = '@media (min-width: 768px) { .a { width: 320px } } @container (min-width: 320px) { .b { top: 16px } }';
    const r = convertCss(css, 'px-to-rem', { base: 10, precision: 4, keepAtMost: 0 });
    expect(r.text).toBe('@media (min-width: 48rem) { .a { width: 32rem } } @container (min-width: 32rem) { .b { top: 1.6rem } }');
    const back = convertCss('@media (min-width: 48rem) { .a { width: 32rem } }', 'rem-to-px', { base: 10, precision: 2, keepAtMost: 0 });
    expect(back.text).toBe('@media (min-width: 768px) { .a { width: 320px } }');
  });
  it('converts back', () => {
    const forth = convertCss('a { padding: 0.5rem 1rem; top: 1.5REM }', 'rem-to-px', { ...O, precision: 2 });
    expect(forth.text).toBe('a { padding: 8px 16px; top: 24px }');
    expect(forth.changed).toBe(3);
  });
  it('round-trips whole-number sizes', () => {
    const sheet = 'a { width: 120px; height: 36px; margin: 0 24px }';
    const there = convertCss(sheet, 'px-to-rem', O).text;
    expect(convertCss(there, 'rem-to-px', { ...O, precision: 4 }).text).toBe(sheet);
  });
  it('leaves text without declarations alone', () => {
    expect(convertCss('10px', 'px-to-rem', O).text).toBe('10px');
  });
});

describe('referenceRows', () => {
  it('uses the base', () => {
    expect(referenceRows(16).find((r) => r.px === 16)?.rem).toBe('1');
    expect(referenceRows(10).find((r) => r.px === 24)?.rem).toBe('2.4');
    expect(referenceRows(16)[0]).toEqual({ px: 8, rem: '0.5' });
  });
});
