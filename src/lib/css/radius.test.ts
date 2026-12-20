import { describe, expect, it } from 'vitest';
import { buildRadius, cornerRadii, effectiveRadii, parseBorderRadius, RADIUS_PRESETS, radiusDeclaration, shorthand, uniform } from './radius';

describe('shorthand', () => {
  it('uses one value when all are equal', () => expect(shorthand([8, 8, 8, 8], 'px')).toEqual(['8px']));
  it('uses two values for opposite pairs', () => expect(shorthand([8, 4, 8, 4], 'px')).toEqual(['8px', '4px']));
  it('uses three values when only the last two corners match', () => expect(shorthand([1, 2, 3, 2], 'px')).toEqual(['1px', '2px', '3px']));
  it('keeps four values when nothing matches', () => expect(shorthand([1, 2, 3, 4], 'px')).toEqual(['1px', '2px', '3px', '4px']));
  it('does not wrongly shorten a, b, a, c', () => expect(shorthand([1, 2, 1, 3], 'px')).toEqual(['1px', '2px', '1px', '3px']));
  it('writes zero without a unit and percent with %', () => expect(shorthand([0, 50, 0, 50], '%')).toEqual(['0', '50%']));
});

describe('buildRadius', () => {
  it('writes a single value', () => expect(buildRadius(uniform(12), 'px')).toBe('12px'));
  it('writes per-corner values', () => expect(buildRadius(cornerRadii(16, 16, 0, 0), 'px')).toBe('16px 16px 0 0'));
  it('uses three values when bottom-left equals top-right', () => expect(buildRadius(cornerRadii(4, 8, 2, 8), 'px')).toBe('4px 8px 2px'));
  it('writes the elliptical form with a slash', () => {
    const blob = RADIUS_PRESETS.find((p) => p.id === 'blob');
    expect(blob && buildRadius(blob.radii, '%')).toBe('30% 70% 70% 30% / 30% 30% 70% 70%');
  });
  it('leaves out the slash when both axes match', () => expect(buildRadius(cornerRadii(1, 2, 3, 4), '%')).toBe('1% 2% 3% 4%'));
  it('shortens each side of the slash independently', () => {
    const r = { tl: { h: 10, v: 5 }, tr: { h: 10, v: 5 }, br: { h: 10, v: 5 }, bl: { h: 10, v: 5 } };
    expect(buildRadius(r, 'px')).toBe('10px / 5px');
  });
  it('trims long decimals', () => expect(buildRadius(uniform(1.23456), 'px')).toBe('1.235px'));
  it('wraps in a declaration', () => expect(radiusDeclaration('8px')).toBe('border-radius: 8px;'));
});

describe('effectiveRadii', () => {
  it('leaves radii that fit alone', () => {
    const e = effectiveRadii(uniform(12), 'px', 200, 100);
    expect(e.factor).toBe(1);
    expect(e.px.tl).toEqual({ h: 12, v: 12 });
  });
  it('shrinks all radii by the same factor when a side is too short', () => {
    // 100px radii on a 200 x 100 box: left side needs 200 but only 100 is available → factor 0.5
    const e = effectiveRadii(uniform(100), 'px', 200, 100);
    expect(e.factor).toBeCloseTo(0.5, 6);
    expect(e.px.tl.h).toBeCloseTo(50, 6);
    expect(e.px.br.v).toBeCloseTo(50, 6);
  });
  it('turns a pill value into half the shorter side', () => {
    const e = effectiveRadii(uniform(9999), 'px', 240, 80);
    expect(e.px.tl.h).toBeCloseTo(40, 3);
    expect(e.px.tl.v).toBeCloseTo(40, 3);
  });
  it('uses the width for horizontal and the height for vertical percentages', () => {
    const e = effectiveRadii(uniform(50), '%', 200, 100);
    expect(e.factor).toBe(1);
    expect(e.px.tl).toEqual({ h: 100, v: 50 });
  });
  it('scales 100% down to 50% (the browser does the same)', () => {
    const e = effectiveRadii(uniform(100), '%', 200, 100);
    expect(e.factor).toBeCloseTo(0.5, 6);
    expect(e.px.tl.h).toBeCloseTo(100, 6);
  });
  it('is fine with zero radii and tiny boxes', () => {
    expect(effectiveRadii(uniform(0), 'px', 0, 0).factor).toBe(1);
  });
});

describe('parseBorderRadius', () => {
  const parse = (s: string) => {
    const r = parseBorderRadius(s);
    if (!r.ok) throw new Error(r.message);
    return r;
  };
  it('reads one to four values', () => {
    expect(parse('8px').radii).toEqual(uniform(8));
    expect(parse('1px 2px').radii).toEqual(cornerRadii(1, 2, 1, 2));
    expect(parse('1px 2px 3px').radii).toEqual(cornerRadii(1, 2, 3, 2));
    expect(parse('1px 2px 3px 4px').radii).toEqual(cornerRadii(1, 2, 3, 4));
  });
  it('reads the slash form', () => {
    const r = parse('border-radius: 10px 20px / 30px 40px 50px;');
    expect(r.radii).toEqual({ tl: { h: 10, v: 30 }, tr: { h: 20, v: 40 }, br: { h: 10, v: 50 }, bl: { h: 20, v: 40 } });
  });
  it('detects the unit and converts rem and em', () => {
    expect(parse('50%').unit).toBe('%');
    const r = parse('0.5rem 1em');
    expect(r.unit).toBe('px');
    expect(r.radii.tl.h).toBe(8);
    expect(r.radii.tr.h).toBe(16);
    expect(r.notes.length).toBe(1);
  });
  it('accepts 0 without a unit next to either unit', () => {
    expect(parse('0 50%').unit).toBe('%');
    expect(parse('0 10px').unit).toBe('px');
    expect(parse('0').unit).toBe('px');
  });
  it('round-trips with buildRadius', () => {
    for (const p of RADIUS_PRESETS) {
      const text = buildRadius(p.radii, p.unit);
      const back = parse(text);
      expect(back.radii, p.id).toEqual(p.radii);
      expect(back.unit === p.unit || p.radii.tl.h === 0, p.id).toBe(true);
    }
  });
  it.each([
    ['', /Paste a border-radius/],
    ['1px 2px 3px 4px 5px', /at most four/],
    ['10 20', /needs a unit/],
    ['-4px', /negative/],
    ['10px 50%', /mixes px and %/],
    ['4px / 5px / 6px', /only one/],
    ['var(--r)', /var\(\)/],
    ['abc', /Could not read/],
    ['4px /', /Missing/]
  ])('explains %j', (input, message) => {
    const r = parseBorderRadius(input);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.message).toMatch(message);
  });
});
