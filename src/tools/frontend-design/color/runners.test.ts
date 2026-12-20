import { describe, expect, it } from 'vitest';
import type { OptionValues, RunResult } from '@/tools/shared/TextTool';
import { hexToRgbConfig, hslConfig, rgbToHexConfig, unitConfig } from './configs';
import { runHexToRgb, runHslConverter, runRgbToHex, runUnits } from './runners';

const good = (r: RunResult): Extract<RunResult, { ok: true }> => {
  if (!r.ok) throw new Error(`expected success, got: ${JSON.stringify(r.error)}`);
  return r;
};
const bad = (r: RunResult): Extract<RunResult, { ok: false }>['error'] => {
  if (r.ok) throw new Error(`expected an error, got: ${r.output}`);
  return r.error;
};
const text = (m: unknown): string => (typeof m === 'string' ? m : JSON.stringify(m));
const stat = (r: Extract<RunResult, { ok: true }>, en: string): string | undefined => r.stats?.find((s) => typeof s.label !== 'string' && s.label.en === en)?.value;
const notes = (r: Extract<RunResult, { ok: true }>): string => (r.notes ?? []).map((n) => text(n.text)).join(' | ');

describe('HEX → RGB', () => {
  const run = (input: string, o: OptionValues = {}) => runHexToRgb(input, { mode: 'values', style: 'comma', detail: 'rgb', showOriginal: false, ...o });

  it('converts a list in the comma style', () => {
    const r = good(run('#ff5733\n#0f0\n#00000080\nFF5733'));
    expect(r.output).toBe('rgb(255, 87, 51)\nrgb(0, 255, 0)\nrgba(0, 0, 0, 0.502)\nrgb(255, 87, 51)');
    expect(stat(r, 'Colors converted')).toBe('4');
  });
  it('supports the space style and plain numbers', () => {
    expect(good(run('#ff5733\n#00000080', { style: 'space' })).output).toBe('rgb(255 87 51)\nrgb(0 0 0 / 0.502)');
    expect(good(run('#ff5733\n#00000080', { style: 'numbers' })).output).toBe('255, 87, 51\n0, 0, 0, 0.502');
  });
  it('can show each input beside its result and keeps blank lines', () => {
    expect(good(run('#fff\n\n#000', { showOriginal: true })).output).toBe('#fff → rgb(255, 255, 255)\n\n#000 → rgb(0, 0, 0)');
  });
  it('lists every format on request', () => {
    const out = good(run('#ff5733', { detail: 'all' })).output.split('\n');
    expect(out).toEqual(['#ff5733', '#ff5733', 'rgb(255, 87, 51)', 'hsl(11, 100%, 60%)', 'hwb(11 20% 0%)', 'oklch(0.68 0.21 33.7)']);
  });
  it('marks lines it cannot read and says why, line by line', () => {
    const r = good(run('#ff5733\n#ff573\nhello'));
    expect(r.output).toBe('rgb(255, 87, 51)\n⚠ #ff573\n⚠ hello');
    expect(notes(r)).toMatch(/Line 2 was not converted.*3, 4, 6 or 8 digits.*has 5/);
    expect(notes(r)).toMatch(/Line 3/);
    expect(stat(r, 'Lines not converted')).toBe('2');
  });
  it('fails clearly when no line is a hex color', () => {
    const e = bad(run('#ff573'));
    expect(text(e.message)).toMatch(/has 5/);
    const many = bad(run('nope\nrgb(1, 2, 3)'));
    expect(text(many.message)).toMatch(/None of the 2 lines is a hex color\. Line 1/);
  });
  it('tells apart a color that is valid but not hex', () => {
    const e = bad(run('rgb(1, 2, 3)'));
    expect(text(e.message)).toMatch(/an rgb color, not a hex color/);
    expect(text(e.hint)).toMatch(/HSL Color Converter/);
  });
  it('rewrites only hex colors in values when the input is CSS', () => {
    const css = '.card {\n  color: #1a1a2e;\n  box-shadow: 0 2px 8px #0003;\n  background: url(#grad) #fff;\n  content: "#abc";\n}\n#header a:hover { color: #ff5733; } /* #123456 */';
    const r = good(runHexToRgb(css, { mode: 'css', style: 'comma' }));
    expect(r.output).toContain('color: rgb(26, 26, 46);');
    expect(r.output).toContain('box-shadow: 0 2px 8px rgba(0, 0, 0, 0.2);');
    expect(r.output).toContain('url(#grad) rgb(255, 255, 255)');
    expect(r.output).toContain('content: "#abc"');
    expect(r.output).toContain('#header a:hover { color: rgb(255, 87, 51); }');
    expect(r.output).toContain('/* #123456 */');
    // #1a1a2e, #0003, the #fff after url(), and #ff5733: four. The selector, the url fragment, the string and the comment stay.
    expect(stat(r, 'Colors converted')).toBe('4');
  });
  it('leaves an unreadable hex color in CSS as written and says so', () => {
    const r = good(runHexToRgb('a { color: #ff573; top: #fff }', { mode: 'css', style: 'comma' }));
    expect(r.output).toBe('a { color: #ff573; top: rgb(255, 255, 255) }');
    expect(notes(r)).toMatch(/1 color could not be read and was left exactly as written/);
  });
  it('explains when CSS has no hex colors', () => {
    expect(text(bad(runHexToRgb('a { color: red }', { mode: 'css' })).message)).toMatch(/No hex colors found/);
  });
  it('has samples that run with their own options', () => {
    for (const s of hexToRgbConfig.samples) {
      const r = hexToRgbConfig.run(s.text, { mode: 'values', style: 'comma', detail: 'rgb', showOriginal: false, ...s.options });
      expect(r.ok, s.label ? JSON.stringify(s.label) : 'main sample').toBe(true);
    }
  });
});

describe('RGB → HEX', () => {
  const run = (input: string, o: OptionValues = {}) => runRgbToHex(input, { mode: 'values', upper: false, short: false, alpha: 'auto', showOriginal: false, ...o });

  it('reads functions and bare channel lists', () => {
    expect(good(run('rgb(255, 87, 51)\nrgb(30 144 255)\n15, 255, 15\nrgba(0, 0, 0, 0.5)\nrgb(100% 50% 0% / 25%)\n255 87 51 / 50%')).output).toBe('#ff5733\n#1e90ff\n#0fff0f\n#00000080\n#ff800040\n#ff573380');
  });
  it('applies the case, shorthand and transparency options', () => {
    expect(good(run('rgb(255, 255, 255)\nrgb(255, 136, 0)\nrgb(255, 136, 1)', { short: true })).output).toBe('#fff\n#f80\n#ff8801');
    expect(good(run('rgb(255, 87, 51)', { upper: true })).output).toBe('#FF5733');
    expect(good(run('rgba(255, 87, 51, 0.5)', { alpha: 'never' })).output).toBe('#ff5733');
    expect(good(run('rgb(255, 87, 51)', { alpha: 'always' })).output).toBe('#ff5733ff');
  });
  it('clamps out-of-range channels and says so', () => {
    const r = good(run('rgb(300, 0, 0)'));
    expect(r.output).toBe('#ff0000');
    expect(notes(r)).toMatch(/clamped/);
  });
  it('shows each input beside its result on request', () => {
    expect(good(run('10, 20, 30', { showOriginal: true })).output).toBe('10, 20, 30 → #0a141e');
  });
  it('refuses colors that are not rgb, with a hint', () => {
    expect(text(bad(run('#ff5733')).message)).toMatch(/a hex color, not an rgb color/);
    expect(text(bad(run('hsl(0, 100%, 50%)')).message)).toMatch(/an? hsl color, not an rgb color/);
    expect(text(bad(run('transparent')).message)).toMatch(/keyword/);
  });
  it('gives the parser’s specific message for broken rgb', () => {
    expect(text(bad(run('rgb(1, 2)')).message)).toMatch(/needs 3 values/);
    expect(text(bad(run('1, 2')).message)).toMatch(/needs 3 values/);
    expect(text(bad(run('hello')).message)).toMatch(/needs 3 values/);
    expect(text(bad(run('a b c')).message)).toMatch(/“a” is not a valid rgb\(\) value/);
  });
  it('rewrites rgb() colors in CSS and ignores the rest', () => {
    const css = '.card {\n  color: rgb(26, 26, 46);\n  background: rgb(245 245 245);\n  border: 1px solid rgba(224, 224, 224, 0.8);\n}\n.badge { color: rgb(var(--r) var(--g) var(--b)); outline: hsl(0 0% 0%); content: "rgb(1,2,3)"; }';
    const r = good(runRgbToHex(css, { mode: 'css', upper: false, short: false, alpha: 'auto' }));
    expect(r.output).toContain('color: #1a1a2e;');
    expect(r.output).toContain('background: #f5f5f5;');
    expect(r.output).toContain('border: 1px solid #e0e0e0cc;');
    expect(r.output).toContain('rgb(var(--r) var(--g) var(--b))');
    expect(r.output).toContain('outline: hsl(0 0% 0%)');
    expect(r.output).toContain('content: "rgb(1,2,3)"');
    expect(stat(r, 'Colors converted')).toBe('3');
  });
  it('has samples that run with their own options', () => {
    for (const s of rgbToHexConfig.samples) {
      const r = rgbToHexConfig.run(s.text, { mode: 'values', upper: false, short: false, alpha: 'auto', showOriginal: false, ...s.options });
      expect(r.ok).toBe(true);
    }
  });
});

describe('HSL color converter', () => {
  const run = (input: string, o: OptionValues = {}) => runHslConverter(input, { target: 'hsl', syntax: 'comma', digits: 0, showOriginal: false, ...o });

  it('converts every supported format to HSL', () => {
    expect(good(run('#ff5733\nrgb(30, 144, 255)\nhsl(120 60% 40%)\nhwb(0 0% 0%)\n#0f08')).output).toBe('hsl(11, 100%, 60%)\nhsl(210, 100%, 56%)\nhsl(120, 60%, 40%)\nhsl(0, 100%, 50%)\nhsla(120, 100%, 50%, 0.533)');
  });
  it('writes the other targets', () => {
    expect(good(run('hsl(120 60% 40%)', { target: 'rgb' })).output).toBe('rgb(41, 163, 41)');
    expect(good(run('rgb(30, 144, 255)', { target: 'hex' })).output).toBe('#1e90ff');
    expect(good(run('#ff0000', { target: 'oklch' })).output).toBe('oklch(0.628 0.258 29.2)');
    expect(good(run('#ff5733', { target: 'hwb' })).output).toBe('hwb(11 20% 0%)');
    expect(good(run('#ff5733', { target: 'rgb', syntax: 'space' })).output).toBe('rgb(255 87 51)');
  });
  it('keeps decimals when asked', () => {
    expect(good(run('#ff5733', { digits: 2 })).output).toBe('hsl(10.59, 100%, 60%)');
    expect(good(run('#ff5733', { target: 'hsl', syntax: 'space', digits: 1 })).output).toBe('hsl(10.6 100% 60%)');
  });
  it('lists all formats per color', () => {
    const out = good(run('#ff0000\nhsl(340, 82%, 52%)', { target: 'all' })).output;
    expect(out.split('\n\n')).toHaveLength(2);
    expect(out.split('\n\n')[0]?.split('\n')).toEqual(['#ff0000', '#ff0000', 'rgb(255, 0, 0)', 'hsl(0, 100%, 50%)', 'hwb(0 0% 0%)', 'oklch(0.628 0.258 29.2)']);
    expect(out.split('\n\n')[1]?.split('\n')[0]).toBe('hsl(340, 82%, 52%)');
  });
  it('is honest that color names are not understood', () => {
    const e = bad(run('tomato'));
    expect(text(e.message)).toMatch(/not understood as a color/);
    expect(text(e.hint)).toMatch(/names are not supported/i);
  });
  it('mentions clipped oklch colors', () => {
    expect(notes(good(run('oklch(0.7 0.4 150)')))).toMatch(/outside the sRGB range/);
  });
  it('has samples that run with their own options', () => {
    for (const s of hslConfig.samples) {
      expect(hslConfig.run(s.text, { target: 'hsl', syntax: 'comma', digits: '0', showOriginal: false, ...s.options }).ok).toBe(true);
    }
  });
});

describe('px ⇄ rem', () => {
  const px = (input: string, o: OptionValues = {}) => runUnits('px-to-rem', input, { mode: 'values', base: 16, precision: 4, keepAtMost: 1, showOriginal: false, ...o });
  const rem = (input: string, o: OptionValues = {}) => runUnits('rem-to-px', input, { mode: 'values', base: 16, precision: 2, showOriginal: false, ...o });

  it('converts a list of px values', () => {
    const r = good(px('12\n14px\n16px\n24px 32px\n48'));
    expect(r.output).toBe('0.75rem\n0.875rem\n1rem\n1.5rem 2rem\n3rem');
    expect(stat(r, 'Converted to rem')).toBe('6');
  });
  it('uses the root font size and precision that were chosen', () => {
    expect(good(px('24', { base: 10 })).output).toBe('2.4rem');
    expect(good(px('10', { precision: 2 })).output).toBe('0.63rem');
  });
  it('shows the original beside the result', () => {
    expect(good(px('24px\n\n8', { showOriginal: true })).output).toBe('24px → 1.5rem\n\n8 → 0.5rem');
  });
  it('treats 1px as an ordinary value in a list (the hairline rule is for CSS code)', () => {
    expect(good(px('1px')).output).toBe('0.0625rem');
  });
  it('says what happened when the input is in another unit', () => {
    expect(text(bad(px('1.5rem\n2em')).message)).toMatch(/not in px/);
    expect(text(bad(px('hello')).message)).toMatch(/No px values found/);
    expect(text(bad(px('hello')).hint)).toMatch(/16 or 24px/);
  });
  it('converts rem to px and explains the root font size in a note', () => {
    const r = good(rem('0.75\n1rem\n1.25rem 2rem\n3'));
    expect(r.output).toBe('12px\n16px\n20px 32px\n48px');
    expect(notes(r)).toMatch(/1rem = 16px/);
  });
  it('rewrites a stylesheet and keeps hairlines in px', () => {
    const css = '.card {\n  width: 320px;\n  padding: 16px 24px;\n  border: 1px solid #ddd;\n  background: url(a-20px.png);\n}\n@media (min-width: 768px) { .a { top: 2px } }';
    const r = good(px(css, { mode: 'css' }));
    expect(r.output).toContain('width: 20rem;');
    expect(r.output).toContain('padding: 1rem 1.5rem;');
    expect(r.output).toContain('border: 1px solid #ddd;');
    expect(r.output).toContain('url(a-20px.png)');
    expect(r.output).toContain('(min-width: 48rem)');
    expect(r.output).toContain('top: 0.125rem');
    expect(stat(r, 'Converted to rem')).toBe('5');
    expect(stat(r, 'Kept as px')).toBe('1');
  });
  it('explains the media-query rule when the root size is not 16px', () => {
    const css = '@media (min-width: 768px) { a { width: 320px } }';
    const r = good(px(css, { mode: 'css', base: 10 }));
    expect(r.output).toBe('@media (min-width: 48rem) { a { width: 32rem } }');
    expect(notes(r)).toMatch(/@media were converted with 1rem = 16px/);
    expect(notes(good(px(css, { mode: 'css', base: 16 })))).not.toMatch(/@media were converted/);
  });
  it('converts everything in CSS when the hairline limit is 0', () => {
    expect(good(px('a { border: 1px solid }', { mode: 'css', keepAtMost: 0 })).output).toBe('a { border: 0.0625rem solid }');
  });
  it('rewrites rem in CSS back to px', () => {
    expect(good(rem('a { padding: 0.5rem 1rem; width: 20rem }', { mode: 'css' })).output).toBe('a { padding: 8px 16px; width: 320px }');
  });
  it('explains when CSS has no lengths in that unit', () => {
    expect(text(bad(px('a { width: 20rem }', { mode: 'css' })).message)).toMatch(/No px lengths found/);
    expect(text(bad(rem('a { width: 20px }', { mode: 'css' })).message)).toMatch(/No rem lengths found/);
  });
  it('clamps silly settings instead of failing', () => {
    expect(good(px('16', { base: 0 })).output).toBe('16rem');
    expect(good(px('16', { base: 'abc' })).output).toBe('1rem');
    expect(good(px('16', { base: 5000 })).output).toBe('0.08rem');
  });
  it('has samples that run with their own options', () => {
    for (const dir of ['px-to-rem', 'rem-to-px'] as const) {
      const config = unitConfig(dir);
      for (const s of config.samples) {
        const defaults = Object.fromEntries((config.options ?? []).map((d) => [d.id, d.default]));
        expect(config.run(s.text, { ...defaults, ...s.options }).ok, `${dir} ${s.label?.en ?? 'main'}`).toBe(true);
      }
    }
  });
});
