import { describe, expect, it } from 'vitest';
import { buildGradient, defaultSpec, gradientDeclaration, randomSpec, sortStops, spreadStops, type GradientSpec } from './gradient';

const spec = (patch: Partial<GradientSpec> = {}): GradientSpec => ({ ...defaultSpec(), ...patch });
const value = (s: GradientSpec, format: 'hex' | 'rgb' | 'hsl' = 'hex'): string => {
  const r = buildGradient(s, format);
  if (!r.ok) throw new Error(r.message);
  return r.value;
};

describe('buildGradient: shape of the output', () => {
  it('writes a linear gradient with explicit positions', () => {
    expect(value(spec())).toBe('linear-gradient(135deg, #3b82f6 0%, #8b5cf6 100%)');
  });

  it('writes radial gradients, leaving out the default size', () => {
    expect(value(spec({ kind: 'radial', shape: 'circle' }))).toBe('radial-gradient(circle at 50% 50%, #3b82f6 0%, #8b5cf6 100%)');
    expect(value(spec({ kind: 'radial', shape: 'ellipse', size: 'closest-side', x: 20, y: 80 }))).toBe(
      'radial-gradient(ellipse closest-side at 20% 80%, #3b82f6 0%, #8b5cf6 100%)'
    );
  });

  it('writes conic gradients with the start angle and center', () => {
    expect(value(spec({ kind: 'conic', angle: 90, x: 30, y: 60 }))).toBe('conic-gradient(from 90deg at 30% 60%, #3b82f6 0%, #8b5cf6 100%)');
  });

  it('writes the repeating forms', () => {
    expect(value(spec({ repeating: true, stops: [{ color: '#000', position: '0' }, { color: '#fff', position: '10' }] }))).toBe(
      'repeating-linear-gradient(135deg, #000000 0%, #ffffff 10%)'
    );
    expect(value(spec({ kind: 'radial', repeating: true })).startsWith('repeating-radial-gradient(')).toBe(true);
    expect(value(spec({ kind: 'conic', repeating: true })).startsWith('repeating-conic-gradient(')).toBe(true);
  });

  it('uses px for positions when asked, but never for conic gradients', () => {
    expect(value(spec({ unit: 'px', stops: [{ color: '#000', position: '0' }, { color: '#fff', position: '20' }] }))).toBe('linear-gradient(135deg, #000000 0px, #ffffff 20px)');
    const conic = buildGradient(spec({ kind: 'conic', unit: 'px' }));
    expect(conic.ok && conic.value).toContain('0%');
    expect(conic.ok && conic.notes.some((n) => /written in %/.test(n))).toBe(true);
  });

  it('adds the interpolation space', () => {
    expect(value(spec({ interpolation: 'oklch' }))).toBe('linear-gradient(135deg in oklch, #3b82f6 0%, #8b5cf6 100%)');
    expect(value(spec({ kind: 'radial', interpolation: 'oklab' }))).toContain('at 50% 50% in oklab,');
    const r = buildGradient(spec({ interpolation: 'oklch' }));
    expect(r.ok && r.notes.some((n) => /recent browser/.test(n))).toBe(true);
  });

  it('leaves positions out when they are empty', () => {
    expect(value(spec({ stops: [{ color: '#000', position: '' }, { color: '#fff', position: ' ' }] }))).toBe('linear-gradient(135deg, #000000, #ffffff)');
  });

  it('trims long numbers', () => {
    expect(value(spec({ angle: 33.33333, stops: [{ color: '#000', position: '33.33333' }, { color: '#fff', position: '100' }] }))).toBe('linear-gradient(33.333deg, #000000 33.333%, #ffffff 100%)');
  });
});

describe('buildGradient: colors', () => {
  it('accepts hex without #, rgb(), hsl() and keeps alpha', () => {
    const r = value(spec({ stops: [{ color: 'ff5733', position: '0' }, { color: 'rgb(0 0 0 / 50%)', position: '100' }] }));
    expect(r).toBe('linear-gradient(135deg, #ff5733 0%, #00000080 100%)');
  });

  it('writes the chosen notation', () => {
    const s = spec({ stops: [{ color: '#ff0000', position: '0' }, { color: '#0000ff80', position: '100' }] });
    expect(value(s, 'rgb')).toBe('linear-gradient(135deg, rgb(255, 0, 0) 0%, rgba(0, 0, 255, 0.502) 100%)');
    expect(value(s, 'hsl')).toBe('linear-gradient(135deg, hsl(0, 100%, 50%) 0%, hsla(240, 100%, 50%, 0.502) 100%)');
  });

  it('names the stop and the problem when a color cannot be read', () => {
    const r = buildGradient(spec({ stops: [{ color: '#000', position: '0' }, { color: '#12', position: '100' }] }));
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.message).toMatch(/^Stop 2: /);
      expect(r.problems).toHaveLength(1);
      expect(r.problems[0]).toMatchObject({ index: 1, field: 'color' });
    }
  });

  it('reports every problem, not only the first', () => {
    const r = buildGradient(spec({ stops: [{ color: 'nope', position: 'x' }, { color: '#fff', position: '1e' }] }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.problems.map((p) => `${p.index}:${p.field}`)).toEqual(['0:color', '0:position', '1:position']);
  });

  it('asks for a color when the field is empty', () => {
    const r = buildGradient(spec({ stops: [{ color: '', position: '0' }, { color: '#fff', position: '100' }] }));
    expect(r.ok === false && r.problems[0]?.message).toMatch(/Enter a color/);
  });
});

describe('buildGradient: limits and notes', () => {
  it('needs at least two stops and at most twelve', () => {
    expect(buildGradient(spec({ stops: [{ color: '#000', position: '0' }] })).ok).toBe(false);
    const many = Array.from({ length: 13 }, (_, i) => ({ color: '#000', position: String(i) }));
    expect(buildGradient(spec({ stops: many })).ok).toBe(false);
  });

  it('warns about stops that are out of order', () => {
    const r = buildGradient(spec({ stops: [{ color: '#000', position: '50' }, { color: '#888', position: '20' }, { color: '#fff', position: '100' }] }));
    expect(r.ok && r.notes.some((n) => /Stop 2 is placed before/.test(n))).toBe(true);
  });

  it('warns when a repeating gradient would not repeat', () => {
    const none = buildGradient(spec({ repeating: true }));
    expect(none.ok && none.notes.some((n) => /never repeats/.test(n))).toBe(true);
    const fine = buildGradient(spec({ repeating: true, stops: [{ color: '#000', position: '0' }, { color: '#fff', position: '20' }] }));
    expect(fine.ok && fine.notes).toEqual([]);
    const noPositions = buildGradient(spec({ repeating: true, stops: [{ color: '#000', position: '' }, { color: '#fff', position: '' }] }));
    expect(noPositions.ok && noPositions.notes.some((n) => /needs positions/.test(n))).toBe(true);
  });
});

describe('gradientDeclaration', () => {
  const s = spec();
  const v = value(s);
  it('writes background', () => {
    expect(gradientDeclaration(s, v, { property: 'background', fallback: false, format: 'hex' })).toBe(`background: ${v};`);
  });
  it('adds a solid fallback from the first stop', () => {
    expect(gradientDeclaration(s, v, { property: 'background', fallback: true, format: 'hex' })).toBe(`background: #3b82f6;\nbackground: ${v};`);
    expect(gradientDeclaration(s, v, { property: 'background-image', fallback: true, format: 'rgb' })).toBe(`background-color: rgb(59, 130, 246);\nbackground-image: ${v};`);
  });
  it('leaves the fallback out when the first color is unreadable', () => {
    const bad = spec({ stops: [{ color: '??', position: '0' }, { color: '#fff', position: '100' }] });
    expect(gradientDeclaration(bad, 'x', { property: 'background', fallback: true, format: 'hex' })).toBe('background: x;');
  });
});

describe('stop helpers', () => {
  it('sorts by position and keeps equal positions in their order', () => {
    const sorted = sortStops([
      { color: 'c', position: '100' },
      { color: 'a', position: '0' },
      { color: 'b1', position: '50' },
      { color: 'b2', position: '50' }
    ]);
    expect(sorted.map((s) => s.color)).toEqual(['a', 'b1', 'b2', 'c']);
  });

  it('does not move stops that have no position', () => {
    const sorted = sortStops([
      { color: 'x', position: '' },
      { color: 'a', position: '80' },
      { color: 'b', position: '10' }
    ]);
    expect(sorted.map((s) => s.color)).toEqual(['x', 'b', 'a']);
  });

  it('keeps an unplaced stop in the middle where it is', () => {
    const sorted = sortStops([
      { color: 'a', position: '80' },
      { color: 'x', position: '' },
      { color: 'b', position: '10' }
    ]);
    expect(sorted.map((s) => s.color)).toEqual(['b', 'x', 'a']);
  });

  it('spreads stops evenly', () => {
    const out = spreadStops([{ color: 'a', position: '' }, { color: 'b', position: '90' }, { color: 'c', position: '1' }, { color: 'd', position: '2' }]);
    expect(out.map((s) => s.position)).toEqual(['0', '33.333', '66.667', '100']);
  });
});

describe('randomSpec', () => {
  const seeded = (seed: number) => () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  it('always makes a valid gradient', () => {
    const rand = seeded(7);
    for (let i = 0; i < 200; i++) {
      const s = randomSpec(rand);
      expect(buildGradient(s).ok).toBe(true);
      expect(s.stops.length).toBeGreaterThanOrEqual(2);
      expect(s.angle % 15).toBe(0);
    }
  });
  it('is repeatable for the same random source', () => {
    expect(randomSpec(seeded(3))).toEqual(randomSpec(seeded(3)));
  });
});
