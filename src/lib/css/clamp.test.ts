import { describe, expect, it } from 'vitest';
import { CLAMP_PRESETS, computeClamp, declaration, defaultClamp, PROPERTY_PATTERN, sizeAt, sizeRatio, tableWidths, toPxValue, type ClampInput } from './clamp';

const input = (patch: Partial<ClampInput> = {}): ClampInput => ({ ...defaultClamp(), ...patch });
const solve = (patch: Partial<ClampInput> = {}) => {
  const r = computeClamp(input(patch));
  if (!r.ok) throw new Error(r.message);
  return r;
};

describe('computeClamp', () => {
  it('matches the well-known 16px → 32px example (320 → 1280)', () => {
    expect(solve({ min: 1, max: 2, unit: 'rem' }).value).toBe('clamp(1rem, 0.6667rem + 1.6667vw, 2rem)');
  });

  it('accepts px input and writes rem', () => {
    expect(solve({ min: 16, max: 32, unit: 'px' }).value).toBe('clamp(1rem, 0.6667rem + 1.6667vw, 2rem)');
  });

  it('writes px when asked', () => {
    const r = solve({ min: 16, max: 32, unit: 'px', output: 'px' });
    expect(r.value).toBe('clamp(16px, 10.667px + 1.6667vw, 32px)');
    expect(r.notes.some((n) => /ignores the visitor/.test(n))).toBe(true);
  });

  it('uses the root font size to move between rem and px', () => {
    // 1rem = 10px: 1.6rem → 16px, 3.2rem → 32px
    expect(solve({ min: 1.6, max: 3.2, unit: 'rem', rootPx: 10, output: 'px' }).value).toBe('clamp(16px, 10.667px + 1.6667vw, 32px)');
    expect(solve({ min: 16, max: 32, unit: 'px', rootPx: 10, output: 'rem' }).value).toBe('clamp(1.6rem, 1.0667rem + 1.6667vw, 3.2rem)');
  });

  it('leaves out a zero intercept', () => {
    // 0 at 0 would need minWidth 0; use a line through the origin: 3.2px at 320 → 12.8px at 1280 (slope 1vw)
    expect(solve({ min: 3.2, max: 12.8, unit: 'px', output: 'px' }).value).toBe('clamp(3.2px, 1vw, 12.8px)');
  });

  it('writes a negative intercept with a minus sign in front', () => {
    const r = solve({ min: 16, max: 96, unit: 'px', minWidth: 400, maxWidth: 800, output: 'px' });
    // slope = 80/400 = 0.2 px/px = 20vw; intercept = 16 - 0.2*400 = -64px
    expect(r.value).toBe('clamp(16px, -64px + 20vw, 96px)');
  });

  it('writes the smaller value first when the size shrinks', () => {
    const r = solve({ min: 2, max: 1, unit: 'rem' });
    // 32px at 320 shrinking to 16px at 1280: intercept = 32 + 5.3333 = 37.3333px = 2.3333rem
    expect(r.value).toBe('clamp(1rem, 2.3333rem - 1.6667vw, 2rem)');
    expect(r.notes.some((n) => /smaller as the width grows/.test(n))).toBe(true);
  });

  it('returns a plain value when min equals max', () => {
    const r = solve({ min: 1.5, max: 1.5 });
    expect(r.value).toBe('1.5rem');
    expect(r.fixed).toBe(true);
    expect(r.notes[0]).toMatch(/not needed/);
  });

  it('can measure against a container', () => {
    const r = solve({ relativeTo: 'cqi' });
    expect(r.value).toBe('clamp(1rem, 0.6667rem + 1.6667cqi, 2rem)');
    expect(r.notes.some((n) => /container-type/.test(n))).toBe(true);
  });

  it.each([
    [{ min: Number.NaN }, /smallest size/, 'min'],
    [{ max: Number.NaN }, /largest size/, 'max'],
    [{ rootPx: 0 }, /root font size/, 'rootPx'],
    [{ minWidth: 0 }, /narrow width/, 'minWidth'],
    [{ maxWidth: Number.NaN }, /wide width as a number/, 'maxWidth'],
    [{ minWidth: 800, maxWidth: 800 }, /must be larger/, 'maxWidth'],
    [{ minWidth: 800, maxWidth: 320 }, /must be larger/, 'maxWidth']
  ] as Array<[Partial<ClampInput>, RegExp, string]>)('explains %j', (patch, message, field) => {
    const r = computeClamp(input(patch));
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.message).toMatch(message);
      expect(r.field).toBe(field);
    }
  });
});

describe('sizeAt (what a browser computes from the written numbers)', () => {
  it('equals min at the narrow width and max at the wide width, within rounding', () => {
    const r = solve({ min: 1, max: 2 });
    expect(toPxValue(r.solved, sizeAt(r.solved, 320))).toBeCloseTo(16, 1);
    expect(toPxValue(r.solved, sizeAt(r.solved, 1280))).toBeCloseTo(32, 1);
  });
  it('stays at the bounds outside the range', () => {
    const r = solve({ min: 1, max: 2 });
    expect(toPxValue(r.solved, sizeAt(r.solved, 100))).toBe(16);
    expect(toPxValue(r.solved, sizeAt(r.solved, 4000))).toBe(32);
  });
  it('is halfway at the middle width', () => {
    const r = solve({ min: 16, max: 32, unit: 'px', output: 'px' });
    expect(sizeAt(r.solved, 800)).toBeCloseTo(24, 2);
  });
  it('works for shrinking sizes', () => {
    const r = solve({ min: 32, max: 16, unit: 'px', output: 'px' });
    expect(sizeAt(r.solved, 320)).toBeCloseTo(32, 1);
    expect(sizeAt(r.solved, 1280)).toBeCloseTo(16, 1);
    expect(sizeAt(r.solved, 800)).toBeCloseTo(24, 1);
  });
  it('honours a different root size', () => {
    const r = solve({ min: 1.6, max: 3.2, unit: 'rem', rootPx: 10 });
    expect(toPxValue(r.solved, sizeAt(r.solved, 320))).toBeCloseTo(16, 1);
    expect(toPxValue(r.solved, sizeAt(r.solved, 1280))).toBeCloseTo(32, 1);
  });
});

describe('helpers', () => {
  it('computes the size ratio for the zoom warning', () => {
    expect(sizeRatio(input({ min: 1, max: 3 }))).toBe(3);
    expect(sizeRatio(input({ min: 3, max: 1 }))).toBe(3);
    expect(sizeRatio(input({ min: 0, max: 3 }))).toBeNull();
  });
  it('lists table widths sorted, unique and including both chosen widths', () => {
    expect(tableWidths(320, 1280)).toEqual([320, 375, 414, 768, 1024, 1280, 1440, 1920]);
    expect(tableWidths(500, 1000)).toEqual([320, 375, 414, 500, 768, 1000, 1024, 1280, 1440, 1920]);
  });
  it('writes declarations and accepts custom properties', () => {
    expect(declaration(' font-size ', 'clamp(1rem, 2vw, 2rem)')).toBe('font-size: clamp(1rem, 2vw, 2rem);');
    expect(PROPERTY_PATTERN.test('--fluid-space')).toBe(true);
    expect(PROPERTY_PATTERN.test('padding-block')).toBe(true);
    expect(PROPERTY_PATTERN.test('font size')).toBe(false);
    expect(PROPERTY_PATTERN.test('1abc')).toBe(false);
  });
  it('presets all compute', () => {
    for (const p of CLAMP_PRESETS) expect(computeClamp(input(p.input)).ok, p.id).toBe(true);
  });
});
