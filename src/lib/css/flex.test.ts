import { describe, expect, it } from 'vitest';
import {
  applyPreset,
  buildFlex,
  checkClassName,
  checkFactor,
  checkItem,
  checkOrder,
  checkSize,
  containerDeclarations,
  defaultContainer,
  defaultOptions,
  FLEX_PRESETS,
  flexNotes,
  flexShorthand,
  gapValue,
  newItem,
  type FlexItem
} from './flex';

const item = (patch: Partial<FlexItem> = {}): FlexItem => ({ ...newItem(), ...patch });

describe('checkSize', () => {
  it('accepts keywords, lengths and percentages', () => {
    expect(checkSize('auto', 'width')).toEqual({ ok: true, value: 'auto' });
    expect(checkSize(' AUTO ', 'width')).toEqual({ ok: true, value: 'auto' });
    expect(checkSize('200px', 'flex-basis')).toEqual({ ok: true, value: '200px' });
    expect(checkSize('12.50rem', 'width')).toEqual({ ok: true, value: '12.5rem' });
    expect(checkSize('.5em', 'height')).toEqual({ ok: true, value: '0.5em' });
    expect(checkSize('33.3%', 'flex-basis')).toEqual({ ok: true, value: '33.3%' });
    expect(checkSize('min-content', 'width')).toEqual({ ok: true, value: 'min-content' });
    expect(checkSize('50vw', 'width')).toEqual({ ok: true, value: '50vw' });
  });
  it('writes a zero with a unit for flex-basis only', () => {
    expect(checkSize('0', 'flex-basis')).toEqual({ ok: true, value: '0px' });
    expect(checkSize('0', 'width')).toEqual({ ok: true, value: '0' });
    expect(checkSize('0%', 'flex-basis')).toEqual({ ok: true, value: '0%' });
  });
  it('accepts simple math functions and fit-content()', () => {
    expect(checkSize('calc(100% - 2rem)', 'width')).toEqual({ ok: true, value: 'calc(100% - 2rem)' });
    expect(checkSize('clamp(10rem, 30vw, 20rem)', 'flex-basis')).toEqual({ ok: true, value: 'clamp(10rem, 30vw, 20rem)' });
    expect(checkSize('fit-content(300px)', 'width')).toEqual({ ok: true, value: 'fit-content(300px)' });
    expect(checkSize('fit-content( 20% )', 'width')).toEqual({ ok: true, value: 'fit-content(20%)' });
  });
  it('explains what is wrong', () => {
    expect(checkSize('', 'width')).toMatchObject({ ok: false, message: expect.stringContaining('Enter auto') });
    expect(checkSize('120', 'width')).toMatchObject({ ok: false, message: expect.stringContaining('Add a unit') });
    expect(checkSize('-5px', 'width')).toMatchObject({ ok: false, message: expect.stringContaining('negative') });
    expect(checkSize('-.5px', 'width')).toMatchObject({ ok: false, message: expect.stringContaining('negative') });
    expect(checkSize('banana', 'width')).toMatchObject({ ok: false, message: expect.stringContaining('isn’t a size') });
    expect(checkSize('calc(1px', 'width').ok).toBe(false);
    expect(checkSize('calc(1px);color:red', 'width').ok).toBe(false);
    expect(checkSize('10 px', 'width').ok).toBe(false);
    expect(checkSize('fit-content(banana)', 'width').ok).toBe(false);
  });
  it('shortens very long bad input in the message', () => {
    const r = checkSize('x'.repeat(200), 'width');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.message.length).toBeLessThan(120);
  });
});

describe('checkFactor / checkOrder / checkClassName', () => {
  it('parses flex factors', () => {
    expect(checkFactor('1')).toEqual({ ok: true, value: '1' });
    expect(checkFactor('0.5')).toEqual({ ok: true, value: '0.5' });
    expect(checkFactor('2.0')).toEqual({ ok: true, value: '2' });
    expect(checkFactor('')).toMatchObject({ ok: false });
    expect(checkFactor('abc')).toMatchObject({ ok: false, message: expect.stringContaining('isn’t a number') });
    expect(checkFactor('-1')).toMatchObject({ ok: false, message: expect.stringContaining('negative') });
    expect(checkFactor('Infinity').ok).toBe(false);
  });
  it('parses order', () => {
    expect(checkOrder('2')).toEqual({ ok: true, value: '2' });
    expect(checkOrder('-1')).toEqual({ ok: true, value: '-1' });
    expect(checkOrder('+3')).toEqual({ ok: true, value: '3' });
    expect(checkOrder('-0')).toEqual({ ok: true, value: '0' });
    expect(checkOrder('1.5').ok).toBe(false);
    expect(checkOrder('').ok).toBe(false);
    expect(checkOrder('99999999').ok).toBe(false);
  });
  it('checks class names', () => {
    expect(checkClassName('box', 'x')).toEqual({ ok: true, value: 'box' });
    expect(checkClassName(' my-box_2 ', 'x')).toEqual({ ok: true, value: 'my-box_2' });
    expect(checkClassName('2box', 'x').ok).toBe(false);
    expect(checkClassName('a b', 'x').ok).toBe(false);
    expect(checkClassName('a"b', 'x').ok).toBe(false);
    expect(checkClassName('', 'x').ok).toBe(false);
  });
});

describe('flexShorthand', () => {
  it('omits the default', () => expect(flexShorthand('0', '1', 'auto')).toBeNull());
  it('uses the keyword forms', () => {
    expect(flexShorthand('1', '1', 'auto')).toBe('auto');
    expect(flexShorthand('0', '0', 'auto')).toBe('none');
  });
  it('uses the single-number form only when it means the same', () => {
    expect(flexShorthand('1', '1', '0%')).toBe('1');
    expect(flexShorthand('2', '1', '0%')).toBe('2');
    expect(flexShorthand('1', '1', '0px')).toBe('1 1 0px');
    expect(flexShorthand('1', '0', '0%')).toBe('1 0 0%');
  });
  it('writes all three values otherwise', () => {
    expect(flexShorthand('0', '0', '200px')).toBe('0 0 200px');
    expect(flexShorthand('2', '1', 'auto')).toBe('2 1 auto');
    expect(flexShorthand('1', '1', '200px')).toBe('1 1 200px');
    expect(flexShorthand('0.5', '2', '30%')).toBe('0.5 2 30%');
  });
});

describe('gapValue', () => {
  it('is absent when both gaps are 0', () => expect(gapValue(0, 0, 'px')).toBeNull());
  it('writes one value when they are equal', () => {
    expect(gapValue(12, 12, 'px')).toBe('12px');
    expect(gapValue(12, 12, 'rem')).toBe('0.75rem');
  });
  it('writes row-gap then column-gap', () => {
    expect(gapValue(8, 24, 'px')).toBe('8px 24px');
    expect(gapValue(0, 16, 'px')).toBe('0 16px');
    expect(gapValue(16, 0, 'rem')).toBe('1rem 0');
    expect(gapValue(10, 13, 'rem')).toBe('0.625rem 0.8125rem');
  });
});

describe('containerDeclarations', () => {
  it('only has display: flex by default', () => expect(containerDeclarations(defaultContainer(), 'px')).toEqual([['display', 'flex']]));
  it('lists everything that differs from the default, in a fixed order', () => {
    const d = containerDeclarations({ direction: 'column-reverse', wrap: 'wrap', justify: 'space-between', alignItems: 'center', alignContent: 'flex-end', rowGap: 8, columnGap: 8 }, 'px');
    expect(d.map(([p]) => p)).toEqual(['display', 'flex-direction', 'flex-wrap', 'justify-content', 'align-items', 'align-content', 'gap']);
  });
  it('skips align-content when the items do not wrap', () => {
    const d = containerDeclarations({ ...defaultContainer(), alignContent: 'center' }, 'px');
    expect(d).toEqual([['display', 'flex']]);
    expect(containerDeclarations({ ...defaultContainer(), wrap: 'wrap', alignContent: 'center' }, 'px')).toContainEqual(['align-content', 'center']);
  });
  it('skips values that equal the default', () => {
    expect(containerDeclarations({ ...defaultContainer(), wrap: 'wrap', alignContent: 'stretch' }, 'px').map(([p]) => p)).toEqual(['display', 'flex-wrap']);
  });
});

describe('checkItem', () => {
  it('cleans up valid input', () => {
    const r = checkItem(item({ grow: ' 1 ', basis: '0', width: ' 100PX ', order: '+2' }));
    expect(r).toEqual({ ok: true, value: item({ grow: '1', basis: '0px', width: '100px', order: '2' }) });
  });
  it('reports every wrong field', () => {
    const r = checkItem(item({ grow: 'x', shrink: '-1', basis: '12', width: 'wide', height: '', order: '1.5' }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.problems.map((p) => p.field)).toEqual(['grow', 'shrink', 'basis', 'width', 'height', 'order']);
  });
});

describe('buildFlex', () => {
  const opts = defaultOptions();
  it('writes the minimal container for the default state', () => {
    const r = buildFlex(defaultContainer(), [item(), item(), item()], opts);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.css).toBe('.container {\n  display: flex;\n}\n');
    expect(r.html).toBe('<div class="container">\n  <div>1</div>\n  <div>2</div>\n  <div>3</div>\n</div>\n');
    expect(r.classes).toEqual([null, null, null]);
  });
  it('writes item rules only for items that differ and groups identical ones', () => {
    const r = buildFlex({ ...defaultContainer(), justify: 'center', columnGap: 16 }, [item({ grow: '1', basis: '0%' }), item(), item({ grow: '1', basis: '0%' }), item({ order: '-1', alignSelf: 'flex-end' })], opts);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.css).toBe(
      ['.container {', '  display: flex;', '  justify-content: center;', '  gap: 0 16px;', '}', '', '.item-1,', '.item-3 {', '  flex: 1;', '}', '', '.item-4 {', '  align-self: flex-end;', '  order: -1;', '}', ''].join('\n')
    );
    expect(r.html).toContain('<div class="item-1">1</div>');
    expect(r.html).toContain('  <div>2</div>');
    expect(r.html).toContain('<div class="item-3">3</div>');
    expect(r.classes).toEqual(['item-1', null, 'item-3', 'item-4']);
  });
  it('uses the chosen class names and gap unit', () => {
    const r = buildFlex({ ...defaultContainer(), rowGap: 24, columnGap: 24 }, [item({ width: '10rem' })], { containerClass: 'row', itemPrefix: 'box', gapUnit: 'rem' });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.css).toContain('.row {');
    expect(r.css).toContain('gap: 1.5rem;');
    expect(r.css).toContain('.box-1 {\n  width: 10rem;\n}');
    expect(r.html).toContain('<div class="row">');
  });
  it('returns problems with item numbers and refuses to write CSS', () => {
    const r = buildFlex(defaultContainer(), [item(), item({ basis: '12' }), item({ grow: '-1', order: 'x' })], { containerClass: '9x', itemPrefix: 'item', gapUnit: 'px' });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.problems).toEqual([
      { item: null, field: 'containerClass', message: expect.any(String) },
      { item: 1, field: 'basis', message: expect.stringContaining('Add a unit') },
      { item: 2, field: 'grow', message: expect.stringContaining('negative') },
      { item: 2, field: 'order', message: expect.stringContaining('whole number') }
    ]);
  });
  it('cannot be tricked into writing CSS or HTML through a class name', () => {
    expect(buildFlex(defaultContainer(), [item()], { containerClass: 'a"><script>', itemPrefix: 'item', gapUnit: 'px' }).ok).toBe(false);
    expect(buildFlex(defaultContainer(), [item()], { containerClass: 'a', itemPrefix: 'x{}', gapUnit: 'px' }).ok).toBe(false);
  });
  it('every preset builds', () => {
    for (const p of FLEX_PRESETS) {
      const { container, items } = applyPreset(p);
      const r = buildFlex(container, items, opts);
      expect(r.ok, p.id).toBe(true);
    }
  });
  it('the presets produce the expected CSS', () => {
    const build = (id: string) => {
      const p = FLEX_PRESETS.find((x) => x.id === id);
      if (!p) throw new Error(id);
      const { container, items } = applyPreset(p);
      const r = buildFlex(container, items, defaultOptions());
      if (!r.ok) throw new Error('failed');
      return r.css;
    };
    expect(build('center')).toBe('.container {\n  display: flex;\n  justify-content: center;\n  align-items: center;\n}\n');
    expect(build('equal')).toContain('.item-1,\n.item-2,\n.item-3 {\n  flex: 1;\n}');
    expect(build('cards')).toContain('flex-wrap: wrap;');
    expect(build('cards')).toContain('flex: 1 1 200px;');
    expect(build('sidebar')).toContain('.item-1 {\n  flex: 0 0 200px;\n}');
    expect(build('sidebar')).toContain('.item-2 {\n  flex: 1;\n}');
    expect(build('stack')).toContain('flex-direction: column;');
  });
});

describe('flexNotes', () => {
  const c = defaultContainer();
  it('has nothing to say about a plain layout', () => expect(flexNotes(c, [item(), item()])).toEqual([]));
  it('says that stretch does not stretch an item with a fixed cross size', () => {
    const n = flexNotes(c, [item(), item({ height: '80px' }), item({ height: '120px' })]);
    expect(n).toHaveLength(1);
    expect(n[0]).toContain('Item 2 and item 3 have a height set');
    expect(n[0]).toContain('does not stretch them');
  });
  it('uses width as the cross size in a column', () => {
    const n = flexNotes({ ...c, direction: 'column' }, [item({ width: '100px' }), item({ height: '50px' })]);
    expect(n).toHaveLength(1);
    expect(n[0]).toContain('Item 1 has a width set');
  });
  it('does not complain when the item aligns itself or the container does not stretch', () => {
    expect(flexNotes(c, [item({ height: '80px', alignSelf: 'center' })])).toEqual([]);
    expect(flexNotes({ ...c, alignItems: 'center' }, [item({ height: '80px' })])).toEqual([]);
    expect(flexNotes({ ...c, alignItems: 'center' }, [item({ height: '80px', alignSelf: 'stretch' })])).toHaveLength(1);
  });
  it('explains that flex-basis wins over width in a row and over height in a column', () => {
    expect(flexNotes(c, [item({ basis: '200px', width: '100px' })])[0]).toContain('flex-basis and a width');
    expect(flexNotes({ ...c, alignItems: 'center' }, [item({ basis: '200px', height: '100px' })])).toEqual([]);
    expect(flexNotes({ ...c, direction: 'column', alignItems: 'center' }, [item({ basis: '200px', height: '100px' })])[0]).toContain('flex-basis and a height');
  });
  it('explains justify-content with growing items', () => {
    expect(flexNotes({ ...c, justify: 'center' }, [item({ grow: '1' })]).some((n) => n.includes('justify-content usually has no visible effect'))).toBe(true);
    expect(flexNotes({ ...c, justify: 'center' }, [item()]).some((n) => n.includes('justify-content usually'))).toBe(false);
    expect(flexNotes(c, [item({ grow: '1' })])).toEqual([]);
  });
  it('warns about visual order only when order or a reverse direction is used', () => {
    expect(flexNotes({ ...c, direction: 'row-reverse' }, [item()])[0]).toContain('WCAG 1.3.2');
    expect(flexNotes(c, [item({ order: '2' })])[0]).toContain('Focus Order');
    expect(flexNotes({ ...c, wrap: 'wrap-reverse' }, [item()])).toEqual([]);
  });
});
