import { describe, expect, it } from 'vitest';
import {
  BLACK,
  WHITE,
  contrast,
  hslToRgb,
  luminance,
  mix,
  over,
  parseColor,
  ratioText,
  readableOn,
  rgbToHsl,
  rgbToHwb,
  rgbToOklch,
  hwbToRgb,
  shades,
  tints,
  toHex,
  toHsl,
  toHwb,
  toOklch,
  toRgb,
  trimNumber,
  type Rgba
} from './color';

const ok = (text: string, bare = false): { color: Rgba; format: string; notes: string[] } => {
  const r = parseColor(text, { bareHex: bare });
  if (!r.ok) throw new Error(`${text}: ${r.message}`);
  return r;
};
const err = (text: string, bare = false): { message: string; hint?: string } => {
  const r = parseColor(text, { bareHex: bare });
  if (r.ok) throw new Error(`${text} should not parse`);
  return r;
};
const rgb = (text: string): number[] => {
  const { color } = ok(text);
  return [Math.round(color.r), Math.round(color.g), Math.round(color.b)];
};

describe('trimNumber', () => {
  it('drops trailing zeros and negative zero', () => {
    expect(trimNumber(12.5, 2)).toBe('12.5');
    expect(trimNumber(12, 2)).toBe('12');
    expect(trimNumber(-0.0001, 2)).toBe('0');
    expect(trimNumber(0, 0)).toBe('0');
    expect(trimNumber(100, 0)).toBe('100');
    expect(trimNumber(0.5, 3)).toBe('0.5');
  });
});

describe('parseColor: hex', () => {
  it('reads 3, 4, 6 and 8 digits', () => {
    expect(rgb('#f80')).toEqual([255, 136, 0]);
    expect(rgb('#FF8800')).toEqual([255, 136, 0]);
    expect(ok('#f808').color.a).toBeCloseTo(0x88 / 255, 6);
    expect(ok('#ff880080').color.a).toBeCloseTo(128 / 255, 6);
    expect(ok('#ff8800').color.a).toBe(1);
  });
});

describe('parseColor: bare hex and errors', () => {
  it('needs bareHex for text without #', () => {
    expect(err('ff5733').message).toMatch(/not a color|not understood/);
    expect(ok('ff5733', true).color.r).toBe(255);
    expect(ok('f80', true).color.g).toBe(136);
  });
  it('explains hex mistakes', () => {
    expect(err('#ff573').message).toMatch(/3, 4, 6 or 8 digits.*has 5/);
    expect(err('#gg0000').message).toMatch(/“g” is not a hex digit/);
    expect(err('#').message).toMatch(/has 0/);
  });
  it('rejects empty input', () => {
    expect(err('   ').message).toMatch(/no color/i);
  });
  it('says color names are not supported rather than guessing', () => {
    const e = err('tomato');
    expect(e.message).toMatch(/not understood/);
    expect(e.hint).toMatch(/names are not supported/i);
  });
  it('knows transparent', () => {
    const r = ok('Transparent');
    expect(r.color).toEqual({ r: 0, g: 0, b: 0, a: 0 });
    expect(r.format).toBe('transparent');
  });
  it('refuses currentColor, unknown functions and broken brackets', () => {
    expect(err('currentColor').message).toMatch(/not a fixed color/);
    expect(err('lab(50% 40 59)').message).toMatch(/not supported here/);
    expect(err('color(display-p3 1 0 0)').message).toMatch(/not supported here/);
    expect(err('rgb(1, 2, 3').message).toMatch(/closing/);
  });
  it('ignores a trailing semicolon', () => {
    expect(rgb('#f80;')).toEqual([255, 136, 0]);
  });
});

describe('parseColor: rgb()', () => {
  it('reads the comma and the space syntax, with alpha', () => {
    expect(rgb('rgb(255, 87, 51)')).toEqual([255, 87, 51]);
    expect(rgb('rgb(255 87 51)')).toEqual([255, 87, 51]);
    expect(rgb('RGB( 255 , 87 , 51 )')).toEqual([255, 87, 51]);
    expect(ok('rgba(0, 0, 0, .5)').color.a).toBe(0.5);
    expect(ok('rgb(255 87 51 / 50%)').color.a).toBe(0.5);
    expect(ok('rgb(255 87 51 / 0.25)').color.a).toBe(0.25);
    expect(ok('rgb(255 87 51 / none)').color.a).toBe(0);
  });
  it('reads percentages and fractions', () => {
    expect(rgb('rgb(100%, 0%, 50%)')).toEqual([255, 0, 128]);
    expect(ok('rgb(127.5, 0, 0)').color.r).toBe(127.5);
  });
  it('clamps out-of-range values and says so', () => {
    const r = ok('rgb(300, -5, 0)');
    expect([r.color.r, r.color.g, r.color.b]).toEqual([255, 0, 0]);
    expect(r.notes.join(' ')).toMatch(/clamped/);
    expect(ok('rgb(0 0 0 / 2)').notes.join(' ')).toMatch(/alpha/);
    expect(ok('rgb(0 0 0 / 2)').color.a).toBe(1);
  });
  it('rejects wrong counts and junk with a specific message', () => {
    expect(err('rgb(1, 2)').message).toMatch(/needs 3 values.*2 were given/);
    expect(err('rgb(1 2)').message).toMatch(/needs 3 values/);
    expect(err('rgb(1, 2, 3, 4, 5)').message).toMatch(/5 were given/);
    expect(err('rgb(1, 2, x)').message).toMatch(/“x” is not a valid rgb\(\) value/);
    expect(err('rgb(1, 2, 3 / 0.5)').message).toMatch(/either commas or spaces/);
    expect(err('rgb(1 2 3 / )').message).toMatch(/nothing after/);
    expect(err('rgb(1 2 3 / 4deg)').message).toMatch(/alpha/);
    expect(err('rgb(1deg 2 3)').message).toMatch(/red value must be a number/);
    expect(err('rgb(1,,3)').message).toMatch(/empty/);
  });
});

describe('parseColor: hsl(), hwb(), oklch()', () => {
  it('reads hsl in both syntaxes and with angle units', () => {
    expect(rgb('hsl(120, 100%, 50%)')).toEqual([0, 255, 0]);
    expect(rgb('hsl(120deg 100% 50%)')).toEqual([0, 255, 0]);
    expect(rgb('hsl(0.5turn 100% 50%)')).toEqual([0, 255, 255]);
    expect(rgb('hsl(200grad 100% 50%)')).toEqual([0, 255, 255]);
    expect(rgb(`hsl(${Math.PI}rad 100% 50%)`)).toEqual([0, 255, 255]);
    expect(rgb('hsl(-120 100% 50%)')).toEqual([0, 0, 255]);
    expect(rgb('hsl(480 100% 50%)')).toEqual([0, 255, 0]);
    expect(rgb('hsl(200 50 50)')).toEqual(rgb('hsl(200, 50%, 50%)'));
    expect(ok('hsla(0, 100%, 50%, 0.5)').color.a).toBe(0.5);
  });
  it('reads hwb', () => {
    expect(rgb('hwb(0 0% 0%)')).toEqual([255, 0, 0]);
    expect(rgb('hwb(0 50% 50%)')).toEqual([128, 128, 128]);
    expect(rgb('hwb(120 20% 20%)')).toEqual([51, 204, 51]);
    expect(rgb('hwb(0 80% 40%)')).toEqual(rgb('hwb(0 66.6666% 33.3333%)'));
  });
  it('reads oklch', () => {
    expect(rgb('oklch(1 0 0)')).toEqual([255, 255, 255]);
    expect(rgb('oklch(0 0 0)')).toEqual([0, 0, 0]);
    // the published values of pure red and blue, rounded to 4–5 digits, land within two steps of the real color
    const red = ok('oklch(62.8% 0.2577 29.23)').color;
    expect(red.r).toBeGreaterThan(253);
    expect(red.g).toBeLessThan(3);
    expect(red.b).toBeLessThan(3);
    const blue = ok('oklch(0.45201 0.31321 264.052)').color;
    expect(blue.b).toBeGreaterThan(253);
    expect(blue.r).toBeLessThan(3);
    expect(blue.g).toBeLessThan(3);
  });
  it('clips oklch colors a screen cannot show and says so', () => {
    const r = ok('oklch(0.7 0.4 150)');
    expect(r.notes.join(' ')).toMatch(/outside the sRGB range/);
    for (const v of [r.color.r, r.color.g, r.color.b]) expect(v >= 0 && v <= 255).toBe(true);
  });
  it('explains problems', () => {
    expect(err('hsl(10, 50, 50deg)').message).toMatch(/lightness must be a percentage/);
    expect(err('hsl(10%, 50%, 50%)').message).toMatch(/hue must be an angle/);
    expect(err('hsl(120, 100%)').message).toMatch(/needs 3 values/);
    expect(err('oklch(1 0.1 10%)').message).toMatch(/hue must be an angle/);
    expect(ok('hsl(120, 150%, 50%)').notes.join(' ')).toMatch(/clamped/);
  });
});

describe('conversions', () => {
  it('matches known values for #ff5733', () => {
    const { color } = ok('#ff5733');
    expect(toRgb(color)).toBe('rgb(255, 87, 51)');
    expect(toRgb(color, 'space')).toBe('rgb(255 87 51)');
    expect(toHsl(color)).toBe('hsl(11, 100%, 60%)');
    expect(toHsl(color, 'space')).toBe('hsl(11 100% 60%)');
    expect(toHwb(color)).toBe('hwb(11 20% 0%)');
    expect(toHex(color)).toBe('#ff5733');
    expect(toHex(color, { upper: true })).toBe('#FF5733');
  });
  it('writes alpha', () => {
    const { color } = ok('#ff573380');
    expect(toRgb(color)).toBe('rgba(255, 87, 51, 0.502)');
    expect(toRgb(color, 'space')).toBe('rgb(255 87 51 / 0.502)');
    expect(toHsl(color)).toBe('hsla(11, 100%, 60%, 0.502)');
    expect(toHex(color)).toBe('#ff573380');
    expect(toHex(color, { alpha: 'never' })).toBe('#ff5733');
    expect(toHex({ ...color, a: 1 }, { alpha: 'always' })).toBe('#ff5733ff');
    expect(toHex({ ...color, a: 0 })).toBe('#ff573300');
  });
  it('shortens hex only when every pair repeats', () => {
    expect(toHex(ok('#ffffff').color, { short: true })).toBe('#fff');
    expect(toHex(ok('#ff8800').color, { short: true })).toBe('#f80');
    expect(toHex(ok('#ff8801').color, { short: true })).toBe('#ff8801');
    expect(toHex(ok('#ffffff88').color, { short: true })).toBe('#fff8');
    expect(toHex(ok('#ffffff81').color, { short: true })).toBe('#ffffff81');
  });
  it('knows the oklch of red, white and black', () => {
    expect(toOklch(ok('#ff0000').color)).toBe('oklch(0.628 0.258 29.2)');
    expect(toOklch(ok('#ffffff').color)).toBe('oklch(1 0 0)');
    expect(toOklch(ok('#000000').color)).toBe('oklch(0 0 0)');
    const blue = rgbToOklch({ r: 0, g: 0, b: 255 });
    expect(blue.l).toBeCloseTo(0.452, 3);
    expect(blue.h).toBeCloseTo(264.05, 1);
    // the published OKLCH of pure green (#00ff00): oklch(0.866 0.295 142.5)
    const green = rgbToOklch({ r: 0, g: 255, b: 0 });
    expect(green.l).toBeCloseTo(0.866, 3);
    expect(green.c).toBeCloseTo(0.295, 3);
    expect(green.h).toBeCloseTo(142.5, 1);
  });
  it('round-trips rgb ⇄ hsl and rgb ⇄ hwb exactly (before any rounding)', () => {
    let seed = 7;
    const next = (): number => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return seed / 0x7fffffff;
    };
    for (let i = 0; i < 400; i++) {
      const c = { r: next() * 255, g: next() * 255, b: next() * 255 };
      const hsl = rgbToHsl(c);
      const back = hslToRgb(hsl.h, hsl.s, hsl.l);
      expect(back.r).toBeCloseTo(c.r, 6);
      expect(back.g).toBeCloseTo(c.g, 6);
      expect(back.b).toBeCloseTo(c.b, 6);
      const hwb = rgbToHwb(c);
      const back2 = hwbToRgb(hwb.h, hwb.w, hwb.b);
      expect(back2.r).toBeCloseTo(c.r, 6);
      expect(back2.g).toBeCloseTo(c.g, 6);
      expect(back2.b).toBeCloseTo(c.b, 6);
    }
  });
  it('round-trips rgb ⇄ oklch at full precision', () => {
    let seed = 11;
    const next = (): number => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return seed / 0x7fffffff;
    };
    for (let i = 0; i < 300; i++) {
      const c = { r: next() * 255, g: next() * 255, b: next() * 255 };
      const k = rgbToOklch(c);
      const back = ok(`oklch(${k.l} ${k.c} ${k.h})`).color;
      expect(back.r).toBeCloseTo(c.r, 3);
      expect(back.g).toBeCloseTo(c.g, 3);
      expect(back.b).toBeCloseTo(c.b, 3);
    }
  });
  it('rounded text survives a trip through the other formats within one step per channel', () => {
    for (const hex of ['#ff5733', '#123456', '#abcdef', '#0a0b0c', '#808080', '#fe00fe']) {
      const { color } = ok(hex);
      const viaHsl = ok(toHsl(color, 'comma', 2)).color;
      for (const k of ['r', 'g', 'b'] as const) expect(Math.abs(viaHsl[k] - color[k])).toBeLessThan(1);
      const viaHwb = ok(toHwb(color, 2)).color;
      for (const k of ['r', 'g', 'b'] as const) expect(Math.abs(viaHwb[k] - color[k])).toBeLessThan(1);
    }
  });
});

describe('contrast', () => {
  it('is 21 for black on white and 1 for the same color', () => {
    expect(contrast(BLACK, WHITE).ratio).toBeCloseTo(21, 5);
    expect(contrast(WHITE, WHITE).ratio).toBeCloseTo(1, 5);
    expect(luminance(WHITE)).toBeCloseTo(1, 6);
    expect(luminance(BLACK)).toBe(0);
  });
  it('matches the well-known #767676 / #777777 boundary on white', () => {
    const pass = contrast(ok('#767676').color, WHITE);
    const fail = contrast(ok('#777777').color, WHITE);
    expect(pass.ratio).toBeGreaterThanOrEqual(4.5);
    expect(pass.aaNormal).toBe(true);
    expect(fail.ratio).toBeLessThan(4.5);
    expect(fail.aaNormal).toBe(false);
    expect(fail.aaLarge).toBe(true);
    expect(fail.aaaNormal).toBe(false);
    expect(ratioText(fail.ratio)).toBe('4.48');
    expect(ratioText(pass.ratio)).toBe('4.54');
  });
  it('never rounds a ratio up across a threshold', () => {
    expect(ratioText(4.499)).toBe('4.49');
    expect(ratioText(2.9951)).toBe('2.99');
    expect(ratioText(6.996)).toBe('6.99');
    expect(ratioText(4.5)).toBe('4.50');
    expect(ratioText(7)).toBe('7.00');
    expect(ratioText(4.4781)).toBe('4.48');
    expect(ratioText(21)).toBe('21.00');
  });
  it('paints see-through colors over what is behind them', () => {
    const half = over({ r: 255, g: 0, b: 0, a: 0.5 }, WHITE);
    expect([half.r, half.g, half.b, half.a]).toEqual([255, 127.5, 127.5, 1]);
    // a half-transparent black on white behaves like mid gray
    const c = contrast({ r: 0, g: 0, b: 0, a: 0.5 }, WHITE);
    expect(c.ratio).toBeCloseTo(contrast({ r: 127.5, g: 127.5, b: 127.5, a: 1 }, WHITE).ratio, 6);
    expect(over({ r: 1, g: 2, b: 3, a: 0 }, { r: 9, g: 9, b: 9, a: 0 }).a).toBe(0);
  });
  it('picks a readable label color', () => {
    expect(readableOn(ok('#ffff00').color)).toBe('black');
    expect(readableOn(ok('#001f3f').color)).toBe('white');
  });
});

describe('palettes', () => {
  it('mixes linearly', () => {
    expect(mix(BLACK, WHITE, 0.5)).toEqual({ r: 127.5, g: 127.5, b: 127.5, a: 1 });
    expect(mix(BLACK, WHITE, 2).r).toBe(255);
  });
  it('makes lighter tints and darker shades, in order', () => {
    const base = ok('#3366cc').color;
    const t = tints(base, 5);
    const s = shades(base, 5);
    expect(t).toHaveLength(5);
    expect(s).toHaveLength(5);
    for (let i = 1; i < 5; i++) {
      expect(luminance(t[i] as Rgba)).toBeGreaterThan(luminance(t[i - 1] as Rgba));
      expect(luminance(s[i] as Rgba)).toBeLessThan(luminance(s[i - 1] as Rgba));
    }
    expect(luminance(t[0] as Rgba)).toBeGreaterThan(luminance(base));
    expect(luminance(s[0] as Rgba)).toBeLessThan(luminance(base));
  });
});
