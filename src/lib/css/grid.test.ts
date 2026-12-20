import { describe, expect, it } from 'vitest';
import {
  applyPreset,
  buildGrid,
  checkContainer,
  checkItem,
  checkLine,
  checkTracks,
  containerDeclarations,
  defaultContainer,
  defaultOptions,
  GRID_PRESETS,
  gridNotes,
  newItem,
  placement,
  type GridItem
} from './grid';

const item = (patch: Partial<GridItem> = {}): GridItem => ({ ...newItem(), ...patch });
const tracks = (text: string, kind: 'template' | 'auto' = 'template') => checkTracks(text, kind);
const value = (text: string, kind: 'template' | 'auto' = 'template') => {
  const r = tracks(text, kind);
  if (!r.ok) throw new Error(`expected ok for "${text}": ${r.message}`);
  return r.value;
};
const message = (text: string, kind: 'template' | 'auto' = 'template') => {
  const r = tracks(text, kind);
  if (r.ok) throw new Error(`expected an error for "${text}" but got "${r.value.value}"`);
  return r.message;
};

describe('checkTracks: valid lists', () => {
  it('treats empty and none as not set', () => {
    expect(value('')).toEqual({ value: '', tracks: 0, names: [] });
    expect(value('   ')).toEqual({ value: '', tracks: 0, names: [] });
    expect(value('none')).toEqual({ value: '', tracks: 0, names: [] });
    expect(value('NONE')).toEqual({ value: '', tracks: 0, names: [] });
  });
  it('reads plain tracks and counts them', () => {
    expect(value('1fr 2fr')).toEqual({ value: '1fr 2fr', tracks: 2, names: [] });
    expect(value('200px 1fr')).toMatchObject({ value: '200px 1fr', tracks: 2 });
    expect(value('auto 1fr auto')).toMatchObject({ value: 'auto 1fr auto', tracks: 3 });
    expect(value('min-content max-content auto')).toMatchObject({ tracks: 3 });
    expect(value('10% 0 2rem')).toMatchObject({ value: '10% 0 2rem' });
  });
  it('cleans up case, spacing and numbers', () => {
    expect(value('  200PX   1FR ').value).toBe('200px 1fr');
    expect(value('.5fr 1.50fr').value).toBe('0.5fr 1.5fr');
    expect(value('REPEAT(3, 1FR)').value).toBe('repeat(3, 1fr)');
    expect(value('repeat(3,1fr)').value).toBe('repeat(3, 1fr)');
    expect(value('minmax( 100px ,1fr )').value).toBe('minmax(100px, 1fr)');
  });
  it('counts repeat() tracks', () => {
    expect(value('repeat(3, 1fr)').tracks).toBe(3);
    expect(value('repeat(2, 1fr 2fr)').tracks).toBe(4);
    expect(value('100px repeat(2, 1fr) 100px').tracks).toBe(4);
  });
  it('reads functions', () => {
    expect(value('minmax(100px, 1fr) 2fr').value).toBe('minmax(100px, 1fr) 2fr');
    expect(value('minmax(auto, 300px)').value).toBe('minmax(auto, 300px)');
    expect(value('minmax(min-content, max-content)').value).toBe('minmax(min-content, max-content)');
    expect(value('fit-content(300px) 1fr').value).toBe('fit-content(300px) 1fr');
    expect(value('calc(100% - 200px) 1fr').value).toBe('calc(100% - 200px) 1fr');
    expect(value('clamp(10rem, 20%, 30rem) 1fr').tracks).toBe(2);
  });
  it('accepts auto-fill and auto-fit with fixed sizes and counts no tracks', () => {
    expect(value('repeat(auto-fit, minmax(200px, 1fr))')).toEqual({ value: 'repeat(auto-fit, minmax(200px, 1fr))', tracks: null, names: [] });
    expect(value('repeat(auto-fill, 100px)').tracks).toBeNull();
    expect(value('repeat(auto-fill, minmax(100px, 300px))').tracks).toBeNull();
    expect(value('repeat(auto-fill, minmax(auto, 100px))').tracks).toBeNull();
    expect(value('100px repeat(auto-fill, 50px) 100px').tracks).toBeNull();
  });
  it('collects line names and keeps their case', () => {
    expect(value('[full-start] minmax(1rem, 1fr) [content-start] minmax(0, 60rem) [content-end] minmax(1rem, 1fr) [full-end]').names).toEqual(['full-start', 'content-start', 'content-end', 'full-end']);
    expect(value('[Sidebar] 1fr').names).toEqual(['Sidebar']);
    expect(value('[a b] 1fr [c]').value).toBe('[a b] 1fr [c]');
    expect(value('repeat(2, [a] 1fr [b])')).toMatchObject({ value: 'repeat(2, [a] 1fr [b])', names: ['a', 'b'], tracks: 2 });
  });
  it('accepts a list for grid-auto-rows / columns', () => {
    expect(value('100px auto', 'auto')).toMatchObject({ value: '100px auto', tracks: 2 });
    expect(value('minmax(50px, auto)', 'auto').value).toBe('minmax(50px, auto)');
    expect(value('', 'auto').value).toBe('');
  });
});

describe('checkTracks: errors', () => {
  it('asks for a unit', () => {
    expect(message('10')).toContain('needs a unit');
    expect(message('1fr 20')).toContain('“20” needs a unit');
    expect(message('1.5')).toContain('needs a unit');
  });
  it('refuses negative sizes', () => {
    expect(message('-1fr')).toContain('negative');
    expect(message('-10px')).toContain('negative');
  });
  it('refuses commas between tracks', () => expect(message('1fr, 2fr')).toContain('not commas'));
  it('finds unbalanced brackets', () => {
    expect(message('repeat(3, 1fr')).toContain('not closed');
    expect(message('repeat(3, 1fr))')).toContain('closing parenthesis');
    expect(message('[a 1fr')).toContain('square bracket');
    expect(message('a] 1fr')).toContain('closing bracket');
    expect(message('[[a]] 1fr')).toContain('can’t be nested');
  });
  it('explains minmax() mistakes', () => {
    expect(message('minmax(1fr, 2fr)')).toContain('first value of minmax() can’t be in fr');
    expect(message('minmax(100px)')).toContain('two values');
    expect(message('minmax(100px, )')).toContain('two values');
    expect(message('minmax(100px, 200px, 300px)')).toContain('two values');
    expect(message('minmax(banana, 1fr)')).toContain('first value');
    expect(message('minmax(100px, banana)')).toContain('second value');
    expect(message('minmax(10, 1fr)')).toContain('first value');
  });
  it('explains repeat() mistakes', () => {
    expect(message('repeat(0, 1fr)')).toContain('1 or more');
    expect(message('repeat(-1, 1fr)')).toContain('whole number of 1 or more');
    expect(message('repeat(1.5, 1fr)')).toContain('whole number of 1 or more');
    expect(message('repeat(1001, 1fr)')).toContain('too large');
    expect(message('repeat(3)')).toContain('count and the tracks');
    expect(message('repeat(3, )')).toContain('count and the tracks');
    expect(message('repeat(fill, 1fr)')).toContain('auto-fill or auto-fit');
    expect(message('repeat(3, repeat(2, 1fr))')).toContain('inside another repeat()');
    expect(message('repeat(3, [a])')).toContain('at least one track');
  });
  it('enforces the fixed-size rule for auto-fill and auto-fit', () => {
    expect(message('repeat(auto-fill, 1fr)')).toContain('fixed size');
    expect(message('repeat(auto-fit, auto)')).toContain('fixed size');
    expect(message('repeat(auto-fit, minmax(auto, 1fr))')).toContain('fixed size');
    expect(message('repeat(auto-fit, min-content)')).toContain('fixed size');
    expect(message('repeat(auto-fit, fit-content(100px))')).toContain('fixed size');
    expect(message('repeat(auto-fit, minmax(100px, 1fr)) 1fr')).toContain('fixed size');
    expect(message('auto repeat(auto-fit, 100px)')).toContain('fixed size');
    expect(message('repeat(auto-fit, 100px) repeat(auto-fill, 100px)')).toContain('Only one');
  });
  it('explains other mistakes', () => {
    expect(message('banana')).toContain('isn’t a track size');
    expect(message('foo(1)')).toContain('foo() can’t be used in a track list');
    expect(message('fit-content()')).toContain('fit-content()');
    expect(message('fit-content(1fr)')).toContain('fit-content()');
    expect(message('[1a] 1fr')).toContain('Line names use letters');
    expect(message('[a]')).toContain('at least one track');
    expect(message('1fr [a')).toContain('square bracket');
    expect(message('10px20px')).toContain('isn’t a track size');
    expect(message('subgrid')).toContain('inside another grid');
  });
  it('limits what grid-auto-rows accepts', () => {
    expect(message('repeat(2, 1fr)', 'auto')).toContain('grid-auto');
    expect(message('[a] 1fr', 'auto')).toContain('grid-auto');
    expect(message('none', 'auto')).toContain('isn’t a track size');
  });
  it('shortens very long bad input in the message', () => expect(message('x'.repeat(300)).length).toBeLessThan(250));
});

describe('checkLine', () => {
  const ok = (text: string, names: readonly string[] | null = []) => {
    const r = checkLine(text, names);
    if (!r.ok) throw new Error(`expected ok for "${text}": ${r.message}`);
    return r.value;
  };
  const bad = (text: string, names: readonly string[] | null = []) => {
    const r = checkLine(text, names);
    if (r.ok) throw new Error(`expected an error for "${text}"`);
    return r.message;
  };
  it('reads auto, numbers and spans', () => {
    expect(ok('')).toEqual({ text: 'auto', line: { kind: 'auto' } });
    expect(ok(' AUTO ').text).toBe('auto');
    expect(ok('2')).toEqual({ text: '2', line: { kind: 'line', n: 2 } });
    expect(ok('-1')).toEqual({ text: '-1', line: { kind: 'line', n: -1 } });
    expect(ok('+3').text).toBe('3');
    expect(ok('span 2')).toEqual({ text: 'span 2', line: { kind: 'span', n: 2 } });
    expect(ok('SPAN   3').text).toBe('span 3');
  });
  it('reads line names that exist', () => {
    expect(ok('content-start', ['content-start'])).toEqual({ text: 'content-start', line: { kind: 'name', name: 'content-start' } });
    expect(ok('anything', null).line).toEqual({ kind: 'name', name: 'anything' });
  });
  it('explains mistakes', () => {
    expect(bad('0')).toContain('start at 1');
    expect(bad('99999')).toContain('too large');
    expect(bad('span 0')).toContain('1 or more');
    expect(bad('span')).toContain('span 2');
    expect(bad('span 2.5')).toContain('span 2');
    expect(bad('span x')).toContain('span 2');
    expect(bad('2.5')).toContain('whole numbers');
    expect(bad('foo')).toContain('[foo] 1fr');
    expect(bad('foo', ['a', 'b'])).toContain('a, b');
    expect(bad('1 / 3')).toContain('Use a line number');
  });
});

describe('placement', () => {
  it('writes the shortest value', () => {
    expect(placement('auto', 'auto')).toBeNull();
    expect(placement('2', 'auto')).toBe('2');
    expect(placement('span 2', 'auto')).toBe('span 2');
    expect(placement('1', '-1')).toBe('1 / -1');
    expect(placement('auto', 'span 2')).toBe('auto / span 2');
    expect(placement('1', 'span 2')).toBe('1 / span 2');
    expect(placement('auto', '3')).toBe('auto / 3');
  });
});

describe('checkItem', () => {
  it('cleans up valid input', () => {
    const r = checkItem(item({ colStart: ' 1 ', colEnd: 'SPAN 2', rowStart: '', rowEnd: '' }), [], []);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value).toMatchObject({ colStart: '1', colEnd: 'span 2', rowStart: 'auto', rowEnd: 'auto' });
  });
  it('reports every wrong field', () => {
    const r = checkItem(item({ colStart: '0', colEnd: 'x', rowStart: '2.5', rowEnd: 'span' }), [], []);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.problems.map((p) => p.field)).toEqual(['colStart', 'colEnd', 'rowStart', 'rowEnd']);
  });
  it('refuses a span on both sides', () => {
    const r = checkItem(item({ colStart: 'span 2', colEnd: 'span 3' }), [], []);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.problems).toEqual([{ field: 'colEnd', message: expect.stringContaining('ignore the end span') }]);
    const r2 = checkItem(item({ rowStart: 'span 2', rowEnd: 'span 3' }), [], []);
    expect(r2.ok).toBe(false);
  });
  it('checks names against the right axis', () => {
    expect(checkItem(item({ colStart: 'a' }), ['a'], []).ok).toBe(true);
    expect(checkItem(item({ rowStart: 'a' }), ['a'], []).ok).toBe(false);
  });
});

describe('checkContainer', () => {
  it('cleans up the four track fields', () => {
    const r = checkContainer({ ...defaultContainer(), columns: 'REPEAT(3,1FR)', rows: 'none', autoRows: ' minmax(60px,auto) ' });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value.container).toMatchObject({ columns: 'repeat(3, 1fr)', rows: '', autoRows: 'minmax(60px, auto)', autoColumns: '' });
  });
  it('reports which field is wrong', () => {
    const r = checkContainer({ ...defaultContainer(), columns: 'repeat(0, 1fr)', rows: '10', autoColumns: 'repeat(2, 1fr)', autoRows: '1fr' });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.problems.map((p) => p.field)).toEqual(['columns', 'rows', 'autoColumns']);
  });
});

describe('containerDeclarations', () => {
  it('writes the default container', () => {
    expect(containerDeclarations(defaultContainer(), 'px')).toEqual([
      ['display', 'grid'],
      ['grid-template-columns', 'repeat(3, 1fr)'],
      ['gap', '12px']
    ]);
  });
  it('lists everything that differs from the default, in a fixed order', () => {
    const d = containerDeclarations(
      { columns: '1fr 2fr', rows: 'auto 1fr', autoColumns: '100px', autoRows: '50px', rowGap: 8, columnGap: 16, justifyItems: 'center', alignItems: 'end', justifyContent: 'space-between', alignContent: 'center', autoFlow: 'column dense' },
      'rem'
    );
    expect(d.map(([p]) => p)).toEqual(['display', 'grid-template-columns', 'grid-template-rows', 'grid-auto-flow', 'grid-auto-columns', 'grid-auto-rows', 'gap', 'justify-items', 'align-items', 'justify-content', 'align-content']);
    expect(d).toContainEqual(['gap', '0.5rem 1rem']);
  });
  it('skips what is not set', () => {
    expect(containerDeclarations({ ...defaultContainer(), columns: '', rowGap: 0, columnGap: 0 }, 'px')).toEqual([['display', 'grid']]);
  });
});

describe('buildGrid', () => {
  const opts = defaultOptions();
  const items6 = Array.from({ length: 6 }, () => item());
  it('writes the default state', () => {
    const r = buildGrid(defaultContainer(), items6, opts);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.css).toBe('.container {\n  display: grid;\n  grid-template-columns: repeat(3, 1fr);\n  gap: 12px;\n}\n');
    expect(r.html).toBe(['<div class="container">', ...[1, 2, 3, 4, 5, 6].map((n) => `  <div>${n}</div>`), '</div>', ''].join('\n'));
    expect(r.notes).toEqual([]);
  });
  it('writes item rules, grouping identical ones', () => {
    const r = buildGrid(defaultContainer(), [item({ colStart: 'span 2' }), item(), item({ colStart: 'span 2' }), item({ colStart: '1', colEnd: '-1', alignSelf: 'center' })], opts);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.css).toBe(
      [
        '.container {',
        '  display: grid;',
        '  grid-template-columns: repeat(3, 1fr);',
        '  gap: 12px;',
        '}',
        '',
        '.item-1,',
        '.item-3 {',
        '  grid-column: span 2;',
        '}',
        '',
        '.item-4 {',
        '  grid-column: 1 / -1;',
        '  align-self: center;',
        '}',
        ''
      ].join('\n')
    );
    expect(r.classes).toEqual(['item-1', null, 'item-3', 'item-4']);
    expect(r.html).toContain('<div class="item-1">1</div>');
    expect(r.html).toContain('  <div>2</div>');
  });
  it('uses the chosen class names and gap unit', () => {
    const r = buildGrid(defaultContainer(), [item({ rowStart: '2' })], { containerClass: 'layout', itemPrefix: 'cell', gapUnit: 'rem' });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.css).toContain('.layout {');
    expect(r.css).toContain('gap: 0.75rem;');
    expect(r.css).toContain('.cell-1 {\n  grid-row: 2;\n}');
    expect(r.html).toContain('<div class="layout">');
  });
  it('accepts line names that the template defines', () => {
    const r = buildGrid({ ...defaultContainer(), columns: '[main-start] 1fr [main-end]' }, [item({ colStart: 'main-start', colEnd: 'main-end' })], opts);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.css).toContain('grid-column: main-start / main-end;');
  });
  it('returns problems with their fields and refuses to write CSS', () => {
    const r = buildGrid({ ...defaultContainer(), columns: 'repeat(0, 1fr)', rows: '10' }, [item(), item({ colStart: '0' })], { containerClass: '9x', itemPrefix: 'item', gapUnit: 'px' });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.problems.map((p) => [p.item, p.field])).toEqual([
      [null, 'containerClass'],
      [null, 'columns'],
      [null, 'rows'],
      [1, 'colStart']
    ]);
  });
  it('does not blame line names when the template itself could not be read', () => {
    const r = buildGrid({ ...defaultContainer(), columns: '[a 1fr' }, [item({ colStart: 'a' })], opts);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.problems.map((p) => p.field)).toEqual(['columns']);
  });
  it('cannot be tricked into writing CSS or HTML through a class name or a track list', () => {
    expect(buildGrid(defaultContainer(), [item()], { containerClass: 'a"><script>', itemPrefix: 'item', gapUnit: 'px' }).ok).toBe(false);
    expect(buildGrid(defaultContainer(), [item()], { containerClass: 'a', itemPrefix: 'x{}', gapUnit: 'px' }).ok).toBe(false);
    expect(buildGrid({ ...defaultContainer(), columns: '1fr; color: red' }, [item()], opts).ok).toBe(false);
    expect(buildGrid({ ...defaultContainer(), columns: '1fr } body { display: none' }, [item()], opts).ok).toBe(false);
    expect(buildGrid({ ...defaultContainer(), columns: 'calc(1px);color:red' }, [item()], opts).ok).toBe(false);
  });
  it('every preset builds', () => {
    for (const p of GRID_PRESETS) {
      const { container, items } = applyPreset(p);
      expect(buildGrid(container, items, opts).ok, p.id).toBe(true);
    }
  });
  it('the presets produce the expected CSS', () => {
    const build = (id: string) => {
      const p = GRID_PRESETS.find((x) => x.id === id);
      if (!p) throw new Error(id);
      const { container, items } = applyPreset(p);
      const r = buildGrid(container, items, defaultOptions());
      if (!r.ok) throw new Error('failed');
      return r.css;
    };
    expect(build('equal')).toBe('.container {\n  display: grid;\n  grid-template-columns: repeat(3, 1fr);\n  gap: 16px;\n}\n');
    expect(build('cards')).toContain('grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));');
    expect(build('page')).toContain('grid-template-columns: 200px 1fr;');
    expect(build('page')).toContain('grid-template-rows: auto 1fr auto;');
    expect(build('page')).toContain('.item-1,\n.item-4 {\n  grid-column: 1 / -1;\n}');
    expect(build('tile')).toContain('grid-auto-rows: minmax(60px, auto);');
    expect(build('tile')).toContain('.item-1 {\n  grid-column: span 2;\n  grid-row: span 2;\n}');
    expect(build('center')).toContain('justify-items: center;');
    expect(build('center')).toContain('grid-template-rows: 1fr;');
  });
});

describe('gridNotes', () => {
  const notesFor = (c: Partial<ReturnType<typeof defaultContainer>>, items: GridItem[]) => {
    const cc = checkContainer({ ...defaultContainer(), ...c });
    if (!cc.ok) throw new Error('bad container');
    const clean = items.map((it) => {
      const r = checkItem(it, cc.value.columns.names, cc.value.rows.names);
      if (!r.ok) throw new Error('bad item');
      return r.value;
    });
    return gridNotes(cc.value, clean);
  };
  it('has nothing to say about a plain grid', () => expect(notesFor({}, [item(), item()])).toEqual([]));
  it('says when an item reaches past the defined tracks', () => {
    const n = notesFor({}, [item({ colStart: '5' }), item(), item({ colStart: 'span 4' })]);
    expect(n).toHaveLength(1);
    expect(n[0]).toContain('Item 1 and item 3 reach past the 3 columns');
    expect(n[0]).toContain('grid-auto-columns');
  });
  it('does not complain about the last line, negative lines or spans that fit', () => {
    expect(notesFor({}, [item({ colStart: '4' }), item({ colStart: '-1' }), item({ colStart: 'span 3' }), item({ colStart: '1', colEnd: '4' })])).toEqual([]);
  });
  it('checks rows too, but only when rows are defined', () => {
    expect(notesFor({ rows: '' }, [item({ rowStart: '9' })])).toEqual([]);
    const n = notesFor({ rows: '1fr 1fr' }, [item({ rowStart: '4' })]);
    expect(n[0]).toContain('past the 2 rows');
    expect(n[0]).toContain('grid-auto-rows');
  });
  it('stays quiet about implicit tracks when the template uses auto-fill or auto-fit', () => {
    expect(notesFor({ columns: 'repeat(auto-fit, minmax(100px, 1fr))' }, [item({ colStart: '9' })])).toEqual([]);
  });
  it('explains swapped and equal lines', () => {
    expect(notesFor({}, [item({ colStart: '3', colEnd: '1' })])[0]).toContain('item 1 (column)');
    expect(notesFor({}, [item({ colStart: '3', colEnd: '1' })])[0]).toContain('swap');
    expect(notesFor({}, [item({ rowStart: '2', rowEnd: '2' })])[0]).toContain('item 1 (row)');
    expect(notesFor({}, [item({ colStart: '1', colEnd: '-1' })])).toEqual([]);
  });
  it('explains justify-content and align-content next to fr tracks', () => {
    expect(notesFor({ justifyContent: 'center' }, [item()])[0]).toContain('justify-content (your columns use fr)');
    expect(notesFor({ justifyContent: 'center', columns: '100px 100px' }, [item()])).toEqual([]);
    expect(notesFor({ alignContent: 'center', rows: '1fr 1fr' }, [item()])[0]).toContain('align-content (your rows use fr)');
    expect(notesFor({ justifyContent: 'center', alignContent: 'end', rows: '1fr' }, [item()])[0]).toContain('justify-content (your columns use fr) and align-content (your rows use fr)');
  });
  it('warns about dense packing', () => {
    expect(notesFor({ autoFlow: 'row dense' }, [item()])[0]).toContain('WCAG 1.3.2');
    expect(notesFor({ autoFlow: 'column' }, [item()])).toEqual([]);
  });
});
