/**
 * Flexbox playground logic: validates what the person typed and writes the CSS and HTML.
 * Pure functions, no DOM, so everything here is unit-tested.
 */

export const DIRECTIONS = ['row', 'row-reverse', 'column', 'column-reverse'] as const;
export const WRAPS = ['nowrap', 'wrap', 'wrap-reverse'] as const;
export const JUSTIFY = ['flex-start', 'flex-end', 'center', 'space-between', 'space-around', 'space-evenly'] as const;
export const ALIGN_ITEMS = ['stretch', 'flex-start', 'flex-end', 'center', 'baseline'] as const;
export const ALIGN_CONTENT = ['stretch', 'flex-start', 'flex-end', 'center', 'space-between', 'space-around', 'space-evenly'] as const;
export const ALIGN_SELF = ['auto', ...ALIGN_ITEMS] as const;

export type Direction = (typeof DIRECTIONS)[number];
export type Wrap = (typeof WRAPS)[number];
export type Justify = (typeof JUSTIFY)[number];
export type AlignItems = (typeof ALIGN_ITEMS)[number];
export type AlignContent = (typeof ALIGN_CONTENT)[number];
export type AlignSelf = (typeof ALIGN_SELF)[number];
export type GapUnit = 'px' | 'rem';

export interface FlexContainer {
  direction: Direction;
  wrap: Wrap;
  justify: Justify;
  alignItems: AlignItems;
  alignContent: AlignContent;
  rowGap: number;
  columnGap: number;
}

/** Item fields are kept as the text that was typed, so the form can show half-typed values. */
export interface FlexItem {
  grow: string;
  shrink: string;
  basis: string;
  width: string;
  height: string;
  alignSelf: AlignSelf;
  order: string;
}

export const MAX_ITEMS = 12;
export const MAX_GAP = 200;

export const defaultContainer = (): FlexContainer => ({ direction: 'row', wrap: 'nowrap', justify: 'flex-start', alignItems: 'stretch', alignContent: 'stretch', rowGap: 0, columnGap: 0 });
export const newItem = (): FlexItem => ({ grow: '0', shrink: '1', basis: 'auto', width: 'auto', height: 'auto', alignSelf: 'auto', order: '0' });

export type Checked<T> = { ok: true; value: T } | { ok: false; message: string };
const pass = <T>(value: T): Checked<T> => ({ ok: true, value });
const fail = <T>(message: string): Checked<T> => ({ ok: false, message });

const LENGTH_UNITS = 'px|rem|em|%|vw|vh|vmin|vmax|ch|ex|cm|mm|in|pt|pc|cqw|cqh|cqi|cqb|svw|svh|lvw|lvh|dvw|dvh';
const LENGTH = new RegExp(`^(\\d+\\.?\\d*|\\.\\d+)(${LENGTH_UNITS})$`);
const SIZE_KEYWORDS = new Set(['auto', 'min-content', 'max-content', 'fit-content']);

export function balanced(text: string): boolean {
  let depth = 0;
  for (const ch of text) {
    if (ch === '(') depth++;
    else if (ch === ')') {
      depth--;
      if (depth < 0) return false;
    }
  }
  return depth === 0;
}

const trimNum = (n: number): string => String(Number(n.toFixed(4)));

/** A length or percentage as the person typed it, cleaned up. Used for sizes and track sizes. */
export function normalizeLength(v: string): string | null {
  const m = LENGTH.exec(v);
  if (!m) return null;
  return `${Number(m[1])}${m[2]}`;
}

/** flex-basis, width or height: auto, a keyword, a length, a percentage or a simple math function. */
export function checkSize(text: string, kind: 'flex-basis' | 'width' | 'height'): Checked<string> {
  const v = text.trim().toLowerCase();
  if (v === '') return fail('Enter auto or a size such as 200px, 20rem or 50%.');
  if (SIZE_KEYWORDS.has(v)) return pass(v);
  if (/^-\s*\d/.test(v) || /^-\./.test(v)) return fail('A size can’t be negative.');
  if (v === '0') return pass(kind === 'flex-basis' ? '0px' : '0');
  const len = normalizeLength(v);
  if (len) return pass(len);
  if (/^(\d+\.?\d*|\.\d+)$/.test(v)) return fail('Add a unit, for example 120px, 10rem or 50%. Only 0 can be written without one.');
  if (/^(calc|min|max|clamp)\(.+\)$/.test(v) && balanced(v) && /^[0-9a-z%+\-*/().,\s]+$/.test(v)) return pass(v);
  const fit = /^fit-content\(\s*([^()]+?)\s*\)$/.exec(v);
  if (fit) {
    const inner = fit[1] === '0' ? '0' : normalizeLength(fit[1] ?? '');
    if (inner) return pass(`fit-content(${inner})`);
  }
  return fail(`“${v.slice(0, 30)}” isn’t a size. Use auto, a length such as 200px or 20rem, or a percentage.`);
}

export function checkFactor(text: string): Checked<string> {
  const v = text.trim();
  if (v === '') return fail('Enter a number, for example 1.');
  const n = Number(v);
  if (!Number.isFinite(n)) return fail(`“${v.slice(0, 20)}” isn’t a number.`);
  if (n < 0) return fail('This can’t be negative.');
  return pass(String(n));
}

export function checkOrder(text: string): Checked<string> {
  const v = text.trim();
  if (!/^[+-]?\d+$/.test(v)) return fail('Order must be a whole number, for example -1, 0 or 2.');
  const n = Number.parseInt(v, 10);
  if (Math.abs(n) > 1_000_000) return fail('That number is too large. Use a smaller whole number.');
  return pass(String(n === 0 ? 0 : n));
}

const CLASS_NAME = /^-?[_a-zA-Z][_a-zA-Z0-9-]*$/;
export function checkClassName(text: string, what: string): Checked<string> {
  const v = text.trim();
  if (v === '') return fail(`Enter a ${what}, for example “box”.`);
  if (!CLASS_NAME.test(v)) return fail('Use letters, digits, hyphens and underscores, and start with a letter.');
  return pass(v);
}

export interface FieldProblem {
  field: 'grow' | 'shrink' | 'basis' | 'width' | 'height' | 'order';
  message: string;
}

/** Cleans up every field of an item, or reports what is wrong with which field. */
export function checkItem(item: FlexItem): { ok: true; value: FlexItem } | { ok: false; problems: FieldProblem[] } {
  const problems: FieldProblem[] = [];
  const take = <T>(field: FieldProblem['field'], r: Checked<T>, fallback: T): T => {
    if (r.ok) return r.value;
    problems.push({ field, message: r.message });
    return fallback;
  };
  const value: FlexItem = {
    grow: take('grow', checkFactor(item.grow), item.grow),
    shrink: take('shrink', checkFactor(item.shrink), item.shrink),
    basis: take('basis', checkSize(item.basis, 'flex-basis'), item.basis),
    width: take('width', checkSize(item.width, 'width'), item.width),
    height: take('height', checkSize(item.height, 'height'), item.height),
    alignSelf: item.alignSelf,
    order: take('order', checkOrder(item.order), item.order)
  };
  return problems.length > 0 ? { ok: false, problems } : { ok: true, value };
}

/** The shortest correct value for the flex shorthand, or null when it equals the default (0 1 auto). */
export function flexShorthand(grow: string, shrink: string, basis: string): string | null {
  if (grow === '0' && shrink === '1' && basis === 'auto') return null;
  if (grow === '1' && shrink === '1' && basis === 'auto') return 'auto';
  if (grow === '0' && shrink === '0' && basis === 'auto') return 'none';
  if (shrink === '1' && basis === '0%') return grow;
  return `${grow} ${shrink} ${basis}`;
}

export function gapValue(rowGap: number, columnGap: number, unit: GapUnit): string | null {
  if (rowGap === 0 && columnGap === 0) return null;
  const f = (n: number): string => (n === 0 ? '0' : unit === 'px' ? `${trimNum(n)}px` : `${trimNum(n / 16)}rem`);
  return rowGap === columnGap ? f(rowGap) : `${f(rowGap)} ${f(columnGap)}`;
}

export type Declaration = readonly [property: string, value: string];

export function containerDeclarations(c: FlexContainer, gapUnit: GapUnit): Declaration[] {
  const d: Declaration[] = [['display', 'flex']];
  if (c.direction !== 'row') d.push(['flex-direction', c.direction]);
  if (c.wrap !== 'nowrap') d.push(['flex-wrap', c.wrap]);
  if (c.justify !== 'flex-start') d.push(['justify-content', c.justify]);
  if (c.alignItems !== 'stretch') d.push(['align-items', c.alignItems]);
  // align-content has no effect on a container whose items stay on one line.
  if (c.wrap !== 'nowrap' && c.alignContent !== 'stretch') d.push(['align-content', c.alignContent]);
  const gap = gapValue(c.rowGap, c.columnGap, gapUnit);
  if (gap) d.push(['gap', gap]);
  return d;
}

/** The declarations for one item, which must already have passed checkItem. */
export function itemDeclarations(item: FlexItem): Declaration[] {
  const d: Declaration[] = [];
  const flex = flexShorthand(item.grow, item.shrink, item.basis);
  if (flex) d.push(['flex', flex]);
  if (item.width !== 'auto') d.push(['width', item.width]);
  if (item.height !== 'auto') d.push(['height', item.height]);
  if (item.alignSelf !== 'auto') d.push(['align-self', item.alignSelf]);
  if (item.order !== '0') d.push(['order', item.order]);
  return d;
}

const block = (selectors: string[], decls: Declaration[]): string => `${selectors.join(',\n')} {\n${decls.map(([p, v]) => `  ${p}: ${v};`).join('\n')}\n}`;

export interface FlexOptions {
  containerClass: string;
  itemPrefix: string;
  gapUnit: GapUnit;
}
export const defaultOptions = (): FlexOptions => ({ containerClass: 'container', itemPrefix: 'item', gapUnit: 'px' });

export interface BuildProblem {
  /** Zero-based item index, or null for a problem outside the items. */
  item: number | null;
  field: FieldProblem['field'] | 'containerClass' | 'itemPrefix';
  message: string;
}

export type FlexBuild = { ok: true; css: string; html: string; classes: (string | null)[]; items: FlexItem[]; notes: string[] } | { ok: false; problems: BuildProblem[] };

export function buildFlex(container: FlexContainer, items: FlexItem[], options: FlexOptions): FlexBuild {
  const problems: BuildProblem[] = [];
  const cls = checkClassName(options.containerClass, 'container class name');
  if (!cls.ok) problems.push({ item: null, field: 'containerClass', message: cls.message });
  const prefix = checkClassName(options.itemPrefix, 'class prefix for the items');
  if (!prefix.ok) problems.push({ item: null, field: 'itemPrefix', message: prefix.message });
  const clean: FlexItem[] = [];
  items.forEach((it, i) => {
    const r = checkItem(it);
    if (r.ok) clean.push(r.value);
    else {
      clean.push(it);
      for (const p of r.problems) problems.push({ item: i, field: p.field, message: p.message });
    }
  });
  if (problems.length > 0 || !cls.ok || !prefix.ok) return { ok: false, problems };

  const rules: string[] = [block([`.${cls.value}`], containerDeclarations(container, options.gapUnit))];
  const groups = new Map<string, { selectors: string[]; decls: Declaration[] }>();
  const classes: (string | null)[] = [];
  clean.forEach((it, i) => {
    const decls = itemDeclarations(it);
    if (decls.length === 0) {
      classes.push(null);
      return;
    }
    const name = `${prefix.value}-${i + 1}`;
    classes.push(name);
    const key = decls.map(([p, v]) => `${p}:${v}`).join(';');
    const g = groups.get(key);
    if (g) g.selectors.push(`.${name}`);
    else groups.set(key, { selectors: [`.${name}`], decls });
  });
  for (const g of groups.values()) rules.push(block(g.selectors, g.decls));

  const html = [`<div class="${cls.value}">`, ...clean.map((_, i) => (classes[i] ? `  <div class="${classes[i]}">${i + 1}</div>` : `  <div>${i + 1}</div>`)), '</div>'].join('\n');
  return { ok: true, css: rules.join('\n\n') + '\n', html: html + '\n', classes, items: clean, notes: flexNotes(container, clean) };
}

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const isColumn = (d: Direction): boolean => d === 'column' || d === 'column-reverse';

function list(numbers: number[]): string {
  const names = numbers.map((n) => `item ${n}`);
  if (names.length <= 2) return names.join(' and ');
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

/** Context-sensitive explanations of things that are easy to trip over. Items must already be cleaned. */
export function flexNotes(c: FlexContainer, items: FlexItem[]): string[] {
  const notes: string[] = [];
  const column = isColumn(c.direction);
  const mainProp: 'width' | 'height' = column ? 'height' : 'width';
  const crossProp: 'width' | 'height' = column ? 'width' : 'height';

  const stuck: number[] = [];
  const overridden: number[] = [];
  items.forEach((it, i) => {
    const effective = it.alignSelf === 'auto' ? c.alignItems : it.alignSelf;
    if (effective === 'stretch' && it[crossProp] !== 'auto') stuck.push(i + 1);
    if (it.basis !== 'auto' && it[mainProp] !== 'auto') overridden.push(i + 1);
  });
  if (stuck.length > 0) notes.push(`${cap(list(stuck))} ${stuck.length === 1 ? 'has' : 'have'} a ${crossProp} set, so align-items: stretch does not stretch ${stuck.length === 1 ? 'it' : 'them'}. Set the ${crossProp} to auto to let ${stuck.length === 1 ? 'it' : 'them'} fill the line.`);
  if (overridden.length > 0) notes.push(`${cap(list(overridden))} ${overridden.length === 1 ? 'has' : 'have'} both a flex-basis and a ${mainProp}. When flex-basis is not auto it is used instead of ${mainProp} for the starting size, so the ${mainProp} has no effect here. Keep one of them.`);

  if (c.justify !== 'flex-start' && items.some((it) => Number(it.grow) > 0)) notes.push('An item with flex-grow above 0 takes up the free space on its line, so justify-content usually has no visible effect on that line.');

  const reordered = items.some((it) => it.order !== '0') || c.direction.endsWith('reverse');
  if (reordered) notes.push('row-reverse, column-reverse and order change only how the items look. Keyboard focus and screen readers still follow the order in the HTML, which can be confusing (WCAG 1.3.2 Meaningful Sequence and 2.4.3 Focus Order). Keep the HTML in a sensible reading order and use these only for decoration.');
  return notes;
}

export interface FlexPreset {
  id: string;
  container: Partial<FlexContainer>;
  items: Partial<FlexItem>[];
}

const several = (n: number, patch: Partial<FlexItem> = {}): Partial<FlexItem>[] => Array.from({ length: n }, () => ({ ...patch }));

export const FLEX_PRESETS: FlexPreset[] = [
  { id: 'center', container: { justify: 'center', alignItems: 'center' }, items: several(1) },
  { id: 'navbar', container: { justify: 'space-between', alignItems: 'center', columnGap: 16 }, items: several(4) },
  { id: 'equal', container: { columnGap: 16 }, items: several(3, { grow: '1', basis: '0%' }) },
  { id: 'cards', container: { wrap: 'wrap', rowGap: 16, columnGap: 16 }, items: several(6, { grow: '1', basis: '200px' }) },
  { id: 'sidebar', container: { columnGap: 24 }, items: [{ grow: '0', shrink: '0', basis: '200px' }, { grow: '1', basis: '0%' }] },
  { id: 'stack', container: { direction: 'column', rowGap: 12 }, items: several(3) }
];

export function applyPreset(p: FlexPreset): { container: FlexContainer; items: FlexItem[] } {
  return { container: { ...defaultContainer(), ...p.container }, items: p.items.map((i) => ({ ...newItem(), ...i })) };
}
