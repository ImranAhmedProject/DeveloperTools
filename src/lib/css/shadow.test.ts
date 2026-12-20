import { describe, expect, it } from 'vitest';
import { buildShadow, layerAlpha, newLayer, parseBoxShadow, shadowDeclaration, SHADOW_PRESETS, splitTopLevel, withAlpha } from './shadow';

const value = (layers: Parameters<typeof buildShadow>[0], format: 'hex' | 'rgb' | 'hsl' = 'hex', unit: 'px' | 'rem' = 'px'): string => {
  const r = buildShadow(layers, format, unit);
  if (!r.ok) throw new Error(r.message);
  return r.value;
};

describe('buildShadow', () => {
  it('writes x, y, blur, spread and color', () => {
    expect(value([newLayer({ x: 2, y: 4, blur: 8, spread: 1, color: '#000000' })])).toBe('2px 4px 8px 1px #000000');
  });

  it('leaves out blur and spread when they are zero', () => {
    expect(value([newLayer({ x: 6, y: 6, blur: 0, spread: 0, color: '#111827' })])).toBe('6px 6px #111827');
  });

  it('keeps blur when only the spread is set', () => {
    expect(value([newLayer({ x: 0, y: 0, blur: 0, spread: 3, color: '#3b82f6' })])).toBe('0 0 0 3px #3b82f6');
  });

  it('writes zero without a unit and keeps negative values', () => {
    expect(value([newLayer({ x: 0, y: -2, blur: 4, spread: -1, color: '#000' })])).toBe('0 -2px 4px -1px #000000');
  });

  it('adds inset first', () => {
    expect(value([newLayer({ x: 0, y: 2, blur: 4, inset: true, color: '#00000033' })])).toBe('inset 0 2px 4px #00000033');
  });

  it('joins layers with commas, in order', () => {
    expect(value([newLayer({ x: 0, y: 1, blur: 2, color: '#000' }), newLayer({ x: 0, y: 4, blur: 8, color: '#fff' })])).toBe('0 1px 2px #000000, 0 4px 8px #ffffff');
  });

  it('can write rem', () => {
    expect(value([newLayer({ x: 8, y: 16, blur: 4, spread: 0, color: '#000' })], 'hex', 'rem')).toBe('0.5rem 1rem 0.25rem #000000');
    expect(value([newLayer({ x: 0, y: 0, blur: 0, spread: 0, color: '#000' })], 'hex', 'rem')).toBe('0 0 #000000');
  });

  it('writes the chosen color notation and keeps alpha', () => {
    const l = [newLayer({ x: 0, y: 4, blur: 8, color: '#00000080' })];
    expect(value(l, 'rgb')).toBe('0 4px 8px rgba(0, 0, 0, 0.502)');
    expect(value(l, 'hsl')).toBe('0 4px 8px hsla(0, 0%, 0%, 0.502)');
  });

  it('trims long decimals', () => {
    expect(value([newLayer({ x: 1.23456, y: 0, blur: 0, color: '#000' })])).toBe('1.235px 0 #000000');
  });

  it('names the layer with a bad color', () => {
    const r = buildShadow([newLayer(), newLayer({ color: '#12' })]);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.message).toMatch(/^Layer 2: /);
      expect(r.problems).toEqual([{ index: 1, message: expect.stringContaining('3, 4, 6 or 8') }]);
    }
  });

  it('refuses negative blur, empty and oversized lists', () => {
    expect(buildShadow([newLayer({ blur: -1 })]).ok).toBe(false);
    expect(buildShadow([]).ok).toBe(false);
    expect(buildShadow(Array.from({ length: 9 }, () => newLayer())).ok).toBe(false);
    expect(buildShadow([newLayer({ x: Number.NaN })]).ok).toBe(false);
  });

  it('notes invisible shadows and mixed inset layers', () => {
    const invisible = buildShadow([newLayer({ color: '#00000000' })]);
    expect(invisible.ok && invisible.notes.some((n) => /fully transparent/.test(n))).toBe(true);
    const mixed = buildShadow([newLayer({ inset: true }), newLayer()]);
    expect(mixed.ok && mixed.notes.some((n) => /Inset layers/.test(n))).toBe(true);
  });
});

describe('shadowDeclaration', () => {
  it('writes one layer on one line', () => {
    expect(shadowDeclaration('0 4px 8px #000000')).toBe('box-shadow: 0 4px 8px #000000;');
  });
  it('writes several layers one per line, without splitting rgb() commas', () => {
    expect(shadowDeclaration('0 1px 2px rgba(0, 0, 0, 0.5), 0 4px 8px #fff')).toBe('box-shadow:\n  0 1px 2px rgba(0, 0, 0, 0.5),\n  0 4px 8px #fff;');
  });
});

describe('splitTopLevel', () => {
  it('ignores commas inside parentheses', () => {
    expect(splitTopLevel('a rgb(1, 2, 3), b', ',')).toEqual(['a rgb(1, 2, 3)', ' b']);
  });
});

describe('parseBoxShadow', () => {
  const parse = (s: string) => {
    const r = parseBoxShadow(s);
    if (!r.ok) throw new Error(r.message);
    return r;
  };

  it('reads a full declaration', () => {
    expect(parse('box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);').layers).toEqual([{ x: 0, y: 4, blur: 6, spread: -1, color: 'rgba(0, 0, 0, 0.1)', inset: false }]);
  });

  it('reads inset in front or at the end', () => {
    expect(parse('inset 1px 2px #000').layers[0]).toMatchObject({ inset: true, x: 1, y: 2, color: '#000' });
    expect(parse('1px 2px 3px #000 inset').layers[0]).toMatchObject({ inset: true, blur: 3 });
  });

  it('reads the color in front of the lengths too', () => {
    expect(parse('#abc 1px 2px').layers[0]).toMatchObject({ x: 1, y: 2, color: '#abc' });
  });

  it('reads several layers', () => {
    const r = parse('0 1px 2px rgb(0 0 0 / 10%), 0 8px 16px hsl(220 20% 20% / 30%)');
    expect(r.layers).toHaveLength(2);
    expect(r.layers[1]).toMatchObject({ y: 8, blur: 16, color: 'hsl(220 20% 20% / 30%)' });
  });

  it('converts rem, em and pt to px and says so', () => {
    const r = parse('0.25rem 0.5em 6pt #000');
    expect(r.layers[0]).toMatchObject({ x: 4, y: 8, blur: 8 });
    expect(r.notes.length).toBeGreaterThan(0);
  });

  it('assumes black when no color is given and says so', () => {
    const r = parse('2px 2px');
    expect(r.layers[0]?.color).toBe('#000000');
    expect(r.notes.some((n) => /No color was given/.test(n))).toBe(true);
  });

  it('ignores !important and a trailing semicolon', () => {
    expect(parse('0 0 4px #000 !important;').layers[0]).toMatchObject({ blur: 4 });
  });

  it.each([
    ['', /Paste a box-shadow value/],
    ['none', /no shadow/],
    ['0 0 var(--blur) #000', /var\(\)/],
    ['5px #000', /at least a horizontal and a vertical/],
    ['1px 2px 3px 4px 5px #000', /at most four lengths/],
    ['1px 2px #000 #fff', /Could not read/],
    ['1px 2px -3px #000', /negative/],
    ['1px 2px #12', /digits/],
    ['1px 2px #000,', /empty/],
    ['inset inset 1px 2px', /twice/],
    ['1px #000 2px', /lengths together/],
    ['1px 2px tomato', /not supported|understood/i]
  ])('explains %j', (input, message) => {
    const r = parseBoxShadow(input);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.message).toMatch(message);
  });

  it('refuses more layers than the tool allows', () => {
    const r = parseBoxShadow(Array.from({ length: 9 }, () => '0 0 1px #000').join(', '));
    expect(r.ok).toBe(false);
  });

  it('round-trips what buildShadow writes', () => {
    const layers = [newLayer({ x: 1, y: 2, blur: 3, spread: 4, color: '#11223344', inset: true }), newLayer({ x: -5, y: 0, blur: 0, spread: 0, color: '#ff0000' })];
    const text = value(layers);
    const back = parse(text).layers;
    expect(back).toEqual(layers);
  });
});

describe('alpha helpers', () => {
  it('reads and writes the alpha of a layer color', () => {
    expect(layerAlpha(newLayer({ color: '#00000080' }))).toBeCloseTo(0.502, 3);
    expect(layerAlpha(newLayer({ color: 'rgb(0 0 0 / 25%)' }))).toBeCloseTo(0.25, 3);
    expect(layerAlpha(newLayer({ color: '??' }))).toBeNull();
    expect(withAlpha(newLayer({ color: '#ff0000' }), 0.5).color).toBe('#ff000080');
    expect(withAlpha(newLayer({ color: '#ff000040' }), 1).color).toBe('#ff0000');
    expect(withAlpha(newLayer({ color: '??' }), 0.5).color).toBe('??');
    expect(withAlpha(newLayer({ color: '#fff' }), 5).color).toBe('#ffffff');
  });
});

describe('presets', () => {
  it('all build into valid CSS', () => {
    for (const p of SHADOW_PRESETS) {
      expect(buildShadow(p.layers).ok, p.id).toBe(true);
    }
  });
  it('round-trip through the parser', () => {
    for (const p of SHADOW_PRESETS) {
      const r = buildShadow(p.layers);
      if (!r.ok) throw new Error(p.id);
      const back = parseBoxShadow(r.value);
      expect(back.ok && back.layers, p.id).toEqual(p.layers);
    }
  });
});
