/**
 * Grid playground logic: validates track lists and item placement and writes the CSS and HTML.
 * Pure functions, no DOM, so everything here is unit-tested.
 */
import { balanced, checkClassName, gapValue, normalizeLength, type Checked, type Declaration, type GapUnit } from './flex';

export const ALIGN_BOX = ['stretch', 'start', 'end', 'center'] as const;
export const ALIGN_SELF_BOX = ['auto', ...ALIGN_BOX] as const;
export const CONTENT = ['stretch', 'start', 'end', 'center', 'space-between', 'space-around', 'space-evenly'] as const;
export const AUTO_FLOWS = ['row', 'column', 'row dense', 'column dense'] as const;

export type AlignBox = (typeof ALIGN_BOX)[number];
export type AlignSelfBox = (typeof ALIGN_SELF_BOX)[number];
export type Content = (typeof CONTENT)[number];
export type AutoFlow = (typeof AUTO_FLOWS)[number];

export interface GridContainer {
  /** grid-template-columns as typed; empty means not set. */
  columns: string;
  rows: string;
  autoColumns: string;
  autoRows: string;
  rowGap: number;
  columnGap: number;
  justifyItems: AlignBox;
  alignItems: AlignBox;
  justifyContent: Content;
  alignContent: Content;
  autoFlow: AutoFlow;
}

/** Placement fields are kept as the text that was typed. Empty or "auto" means automatic. */
export interface GridItem {
  colStart: string;
  colEnd: string;
  rowStart: string;
  rowEnd: string;
  justifySelf: AlignSelfBox;
  alignSelf: AlignSelfBox;
}

export const MAX_ITEMS = 12;
export const MAX_REPEAT = 1000;
export const MAX_LINE = 10000;

export const defaultContainer = (): GridContainer => ({
  columns: 'repeat(3, 1fr)',
  rows: '',
  autoColumns: '',
  autoRows: '',
  rowGap: 12,
  columnGap: 12,
  justifyItems: 'stretch',
  alignItems: 'stretch',
  justifyContent: 'stretch',
  alignContent: 'stretch',
  autoFlow: 'row'
});
export const newItem = (): GridItem => ({ colStart: 'auto', colEnd: 'auto', rowStart: 'auto', rowEnd: 'auto', justifySelf: 'auto', alignSelf: 'auto' });

const fail = <T>(message: string): Checked<T> => ({ ok: false, message });
const pass = <T>(value: T): Checked<T> => ({ ok: true, value });

// ---------------------------------------------------------------------------------------------
// Track lists
// ---------------------------------------------------------------------------------------------

export interface TrackInfo {
  /** The cleaned-up value, or '' when nothing is set. */
  value: string;
  /** How many tracks the list defines, or null when it contains auto-fill or auto-fit. */
  tracks: number | null;
  /** Every line name used in the list. */
  names: string[];
}

const IDENT = /^-?[_a-zA-Z][_a-zA-Z0-9-]*$/;
const KEYWORDS = new Set(['auto', 'min-content', 'max-content']);
const FIXED_ONLY =
  'With auto-fill or auto-fit, every track must have a fixed size: a length, a percentage, or minmax() with a fixed minimum or maximum. A bare 1fr, auto, min-content or max-content is not allowed. For example: repeat(auto-fit, minmax(200px, 1fr)).';

function tokenize(text: string): { tokens: string[] } | { error: string } {
  const tokens: string[] = [];
  let cur = '';
  let paren = 0;
  let bracket = 0;
  for (const ch of text) {
    if (ch === '(') paren++;
    else if (ch === ')') {
      paren--;
      if (paren < 0) return { error: 'There is a closing parenthesis ) without an opening one.' };
    } else if (ch === '[') {
      if (bracket > 0) return { error: 'Line names can’t be nested. Write them like [sidebar-start].' };
      bracket++;
    } else if (ch === ']') {
      bracket--;
      if (bracket < 0) return { error: 'There is a closing bracket ] without an opening one.' };
    } else if (ch === ',' && paren === 0 && bracket === 0) {
      return { error: 'Separate tracks with spaces, not commas. Commas belong inside repeat() and minmax().' };
    }
    if (/\s/.test(ch) && paren === 0 && bracket === 0) {
      if (cur) tokens.push(cur);
      cur = '';
      continue;
    }
    cur += ch;
  }
  if (paren !== 0) return { error: 'A parenthesis ( is not closed.' };
  if (bracket !== 0) return { error: 'A square bracket [ is not closed.' };
  if (cur) tokens.push(cur);
  return { tokens };
}

function splitArgs(inner: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let cur = '';
  for (const ch of inner) {
    if (ch === '(' || ch === '[') depth++;
    else if (ch === ')' || ch === ']') depth--;
    if (ch === ',' && depth === 0) {
      out.push(cur.trim());
      cur = '';
    } else cur += ch;
  }
  out.push(cur.trim());
  return out;
}

/** A length, a percentage or a simple math function. Returns the cleaned text, or null. */
function lengthPercentage(tok: string): string | null {
  const v = tok.toLowerCase();
  if (v === '0') return '0';
  const n = normalizeLength(v);
  if (n) return n;
  if (/^(calc|min|max|clamp)\(/.test(v) && v.endsWith(')') && balanced(v) && /^[0-9a-z%+\-*/().,\s]+$/.test(v)) return v.replace(/\s+/g, ' ');
  return null;
}

function flexValue(tok: string): string | null {
  const m = /^(\d+\.?\d*|\.\d+)fr$/i.exec(tok);
  return m ? `${Number(m[1])}fr` : null;
}

function describeBad(tok: string): string {
  const shown = tok.length > 30 ? `${tok.slice(0, 30)}…` : tok;
  if (tok.toLowerCase() === 'subgrid') return 'subgrid only works on a grid that sits inside another grid. This tool covers a single grid, so it is not offered.';
  if (/^-/.test(tok)) return 'A track size can’t be negative.';
  if (/^(\d+\.?\d*|\.\d+)$/.test(tok)) return `“${shown}” needs a unit: px, rem, % or fr. Only 0 can be written without one.`;
  return `“${shown}” isn’t a track size. Use a length such as 200px or 12rem, a percentage, a flexible size such as 1fr, auto, min-content, max-content, minmax() or fit-content().`;
}

type TrackSize = { ok: true; text: string; fixed: boolean } | { ok: false; message: string };

function trackSize(tok: string): TrackSize {
  const v = tok.trim();
  const lower = v.toLowerCase();
  if (KEYWORDS.has(lower)) return { ok: true, text: lower, fixed: false };
  const lp = lengthPercentage(v);
  if (lp) return { ok: true, text: lp, fixed: true };
  const fr = flexValue(v);
  if (fr) return { ok: true, text: fr, fixed: false };
  const fn = /^([a-z-]+)\(([\s\S]*)\)$/i.exec(v);
  if (!fn) return { ok: false, message: describeBad(v) };
  const name = (fn[1] ?? '').toLowerCase();
  const args = splitArgs(fn[2] ?? '');
  if (name === 'minmax') {
    const [a = '', b = ''] = args;
    if (args.length !== 2 || a === '' || b === '') return { ok: false, message: 'minmax() needs two values separated by a comma, for example minmax(100px, 1fr).' };
    if (flexValue(a)) return { ok: false, message: 'The first value of minmax() can’t be in fr. Use a length, a percentage, auto, min-content or max-content.' };
    const minLp = lengthPercentage(a);
    const minKw = KEYWORDS.has(a.toLowerCase()) ? a.toLowerCase() : null;
    const min = minLp ?? minKw;
    if (!min) return { ok: false, message: `“${a.slice(0, 30)}” can’t be the first value of minmax(). Use a length, a percentage, auto, min-content or max-content.` };
    const maxLp = lengthPercentage(b);
    const maxFr = flexValue(b);
    const maxKw = KEYWORDS.has(b.toLowerCase()) ? b.toLowerCase() : null;
    const max = maxLp ?? maxFr ?? maxKw;
    if (!max) return { ok: false, message: `“${b.slice(0, 30)}” can’t be the second value of minmax(). Use a length, a percentage, a size in fr, auto, min-content or max-content.` };
    return { ok: true, text: `minmax(${min}, ${max})`, fixed: minLp !== null || maxLp !== null };
  }
  if (name === 'fit-content') {
    const lpv = args.length === 1 ? lengthPercentage(args[0] ?? '') : null;
    if (!lpv) return { ok: false, message: 'fit-content() takes one length or percentage, for example fit-content(300px).' };
    return { ok: true, text: `fit-content(${lpv})`, fixed: false };
  }
  if (name === 'repeat') return { ok: false, message: 'repeat() can’t be used here.' };
  return { ok: false, message: `${name}() can’t be used in a track list. Use repeat(), minmax(), fit-content() or calc().` };
}

type Context = 'template' | 'auto' | 'repeat-int' | 'repeat-auto';
interface Parsed {
  text: string;
  names: string[];
  tracks: number | null;
  allFixed: boolean;
}

function parseTokens(tokens: string[], ctx: Context): Checked<Parsed> {
  const out: string[] = [];
  const names: string[] = [];
  let tracks = 0;
  let autoRepeats = 0;
  let allFixed = true;
  let anyTrack = false;
  for (const tok of tokens) {
    if (tok.startsWith('[')) {
      if (ctx === 'auto') return fail('Line names can’t be used in grid-auto-rows or grid-auto-columns.');
      if (!tok.endsWith(']')) return fail(`“${tok.slice(0, 30)}” isn’t a line name. Write it like [sidebar-start].`);
      const inner = tok.slice(1, -1).trim();
      const idents = inner === '' ? [] : inner.split(/\s+/);
      if (idents.some((i) => !IDENT.test(i))) return fail('Line names use letters, digits, hyphens and underscores, and start with a letter.');
      names.push(...idents);
      out.push(`[${idents.join(' ')}]`);
      continue;
    }
    const rep = /^repeat\(([\s\S]*)\)$/i.exec(tok);
    if (rep) {
      if (ctx === 'auto') return fail('repeat() can’t be used in grid-auto-rows or grid-auto-columns. Give the sizes one after another instead.');
      if (ctx !== 'template') return fail('repeat() can’t be placed inside another repeat().');
      const args = splitArgs(rep[1] ?? '');
      if (args.length !== 2 || args[0] === '' || args[1] === '') return fail('repeat() needs a count and the tracks to repeat, separated by a comma, for example repeat(3, 1fr).');
      const countText = (args[0] ?? '').toLowerCase();
      let count = 0;
      let auto = false;
      if (/^\d+$/.test(countText)) {
        count = Number.parseInt(countText, 10);
        if (count < 1) return fail('The repeat count must be 1 or more.');
        if (count > MAX_REPEAT) return fail(`That repeat count is too large for a layout. Use ${MAX_REPEAT} or less.`);
      } else if (countText === 'auto-fill' || countText === 'auto-fit') auto = true;
      else return fail('The repeat count must be a whole number of 1 or more, or auto-fill or auto-fit.');
      const inner = tokenize(args[1] ?? '');
      if ('error' in inner) return fail(inner.error);
      const sub = parseTokens(inner.tokens, auto ? 'repeat-auto' : 'repeat-int');
      if (!sub.ok) return sub;
      names.push(...sub.value.names);
      out.push(`repeat(${countText}, ${sub.value.text})`);
      anyTrack = true;
      if (auto) autoRepeats++;
      else {
        tracks += count * (sub.value.tracks ?? 0);
        if (!sub.value.allFixed) allFixed = false;
      }
      continue;
    }
    const r = trackSize(tok);
    if (!r.ok) return fail(r.message);
    if (ctx === 'repeat-auto' && !r.fixed) return fail(FIXED_ONLY);
    out.push(r.text);
    tracks++;
    anyTrack = true;
    if (!r.fixed) allFixed = false;
  }
  if (!anyTrack) return fail('Add at least one track size, for example 1fr.');
  if (autoRepeats > 1) return fail('Only one repeat(auto-fill, …) or repeat(auto-fit, …) is allowed in a track list.');
  if (autoRepeats === 1 && !allFixed) return fail(FIXED_ONLY);
  return pass({ text: out.join(' '), names, tracks: autoRepeats > 0 ? null : tracks, allFixed });
}

/**
 * Checks grid-template-columns / -rows (kind "template") or grid-auto-columns / -rows (kind "auto").
 * An empty value is fine and means "not set". In a template, "none" means the same.
 */
export function checkTracks(text: string, kind: 'template' | 'auto'): Checked<TrackInfo> {
  const v = text.trim();
  if (v === '' || (kind === 'template' && v.toLowerCase() === 'none')) return pass({ value: '', tracks: 0, names: [] });
  const tk = tokenize(v);
  if ('error' in tk) return fail(tk.error);
  const parsed = parseTokens(tk.tokens, kind);
  if (!parsed.ok) return parsed;
  return pass({ value: parsed.value.text, tracks: parsed.value.tracks, names: parsed.value.names });
}

// ---------------------------------------------------------------------------------------------
// Item placement
// ---------------------------------------------------------------------------------------------

export type Line = { kind: 'auto' } | { kind: 'line'; n: number } | { kind: 'span'; n: number } | { kind: 'name'; name: string };
export interface CheckedLine {
  text: string;
  line: Line;
}

/**
 * One grid line of a placement: auto, a line number (negative counts from the end), span N, or a line name.
 * Pass null for names when the track list could not be read, so that names are not checked.
 */
export function checkLine(text: string, names: readonly string[] | null): Checked<CheckedLine> {
  const v = text.trim();
  if (v === '' || v.toLowerCase() === 'auto') return pass({ text: 'auto', line: { kind: 'auto' } });
  if (/^[+-]?\d+$/.test(v)) {
    const n = Number.parseInt(v, 10);
    if (n === 0) return fail('Line numbers start at 1. Use 1, 2, 3… from the start, or -1, -2… from the end.');
    if (Math.abs(n) > MAX_LINE) return fail(`That line number is too large. Use a number between -${MAX_LINE} and ${MAX_LINE}.`);
    return pass({ text: String(n), line: { kind: 'line', n } });
  }
  const span = /^span\s+(\d+)$/i.exec(v);
  if (span) {
    const n = Number.parseInt(span[1] ?? '0', 10);
    if (n < 1) return fail('A span must be 1 or more.');
    if (n > MAX_REPEAT) return fail(`That span is too large. Use ${MAX_REPEAT} or less.`);
    return pass({ text: `span ${n}`, line: { kind: 'span', n } });
  }
  if (/^span\b/i.test(v)) return fail('Write a span like span 2: the word span, a space and a whole number.');
  if (/^[+-]?\d*\.\d+$/.test(v)) return fail('Line numbers must be whole numbers.');
  if (IDENT.test(v)) {
    if (names === null || names.includes(v)) return pass({ text: v, line: { kind: 'name', name: v } });
    return fail(
      names.length > 0
        ? `“${v}” isn’t a line name in your track list. The names there are: ${names.slice(0, 6).join(', ')}.`
        : `“${v}” isn’t a line name in your track list. Add it in square brackets there, for example [${v}] 1fr. Or use a line number such as 2, span 2 or auto.`
    );
  }
  return fail('Use a line number such as 2 or -1, span 2, a line name, or auto.');
}

export interface ItemProblem {
  field: 'colStart' | 'colEnd' | 'rowStart' | 'rowEnd';
  message: string;
}

export interface CleanItem extends GridItem {
  col: { start: Line; end: Line };
  row: { start: Line; end: Line };
}

/** Cleans up every placement field of an item, or reports what is wrong with which field. */
export function checkItem(item: GridItem, colNames: readonly string[] | null, rowNames: readonly string[] | null): { ok: true; value: CleanItem } | { ok: false; problems: ItemProblem[] } {
  const problems: ItemProblem[] = [];
  const take = (field: ItemProblem['field'], text: string, names: readonly string[] | null): CheckedLine => {
    const r = checkLine(text, names);
    if (r.ok) return r.value;
    problems.push({ field, message: r.message });
    return { text, line: { kind: 'auto' } };
  };
  const cs = take('colStart', item.colStart, colNames);
  const ce = take('colEnd', item.colEnd, colNames);
  const rs = take('rowStart', item.rowStart, rowNames);
  const re = take('rowEnd', item.rowEnd, rowNames);
  if (cs.line.kind === 'span' && ce.line.kind === 'span') problems.push({ field: 'colEnd', message: 'A span on both sides is pointless: browsers ignore the end span. Use a span on one side only, for example start 2 and end span 3.' });
  if (rs.line.kind === 'span' && re.line.kind === 'span') problems.push({ field: 'rowEnd', message: 'A span on both sides is pointless: browsers ignore the end span. Use a span on one side only, for example start 2 and end span 3.' });
  if (problems.length > 0) return { ok: false, problems };
  return {
    ok: true,
    value: { ...item, colStart: cs.text, colEnd: ce.text, rowStart: rs.text, rowEnd: re.text, col: { start: cs.line, end: ce.line }, row: { start: rs.line, end: re.line } }
  };
}

/** grid-column / grid-row value: null when both are auto, "start" when the end is auto, otherwise "start / end". */
export function placement(start: string, end: string): string | null {
  if (start === 'auto' && end === 'auto') return null;
  if (end === 'auto') return start;
  return `${start} / ${end}`;
}

export function itemDeclarations(item: CleanItem): Declaration[] {
  const d: Declaration[] = [];
  const col = placement(item.colStart, item.colEnd);
  const row = placement(item.rowStart, item.rowEnd);
  if (col) d.push(['grid-column', col]);
  if (row) d.push(['grid-row', row]);
  if (item.justifySelf !== 'auto') d.push(['justify-self', item.justifySelf]);
  if (item.alignSelf !== 'auto') d.push(['align-self', item.alignSelf]);
  return d;
}

// ---------------------------------------------------------------------------------------------
// Container, output and notes
// ---------------------------------------------------------------------------------------------

export interface CleanContainer {
  container: GridContainer;
  columns: TrackInfo;
  rows: TrackInfo;
}

export interface ContainerProblem {
  field: 'columns' | 'rows' | 'autoColumns' | 'autoRows';
  message: string;
}

export function checkContainer(c: GridContainer): { ok: true; value: CleanContainer } | { ok: false; problems: ContainerProblem[] } {
  const problems: ContainerProblem[] = [];
  const take = (field: ContainerProblem['field'], text: string, kind: 'template' | 'auto'): TrackInfo => {
    const r = checkTracks(text, kind);
    if (r.ok) return r.value;
    problems.push({ field, message: r.message });
    return { value: '', tracks: 0, names: [] };
  };
  const columns = take('columns', c.columns, 'template');
  const rows = take('rows', c.rows, 'template');
  const autoColumns = take('autoColumns', c.autoColumns, 'auto');
  const autoRows = take('autoRows', c.autoRows, 'auto');
  if (problems.length > 0) return { ok: false, problems };
  return { ok: true, value: { container: { ...c, columns: columns.value, rows: rows.value, autoColumns: autoColumns.value, autoRows: autoRows.value }, columns, rows } };
}

export function containerDeclarations(c: GridContainer, gapUnit: GapUnit): Declaration[] {
  const d: Declaration[] = [['display', 'grid']];
  if (c.columns) d.push(['grid-template-columns', c.columns]);
  if (c.rows) d.push(['grid-template-rows', c.rows]);
  if (c.autoFlow !== 'row') d.push(['grid-auto-flow', c.autoFlow]);
  if (c.autoColumns) d.push(['grid-auto-columns', c.autoColumns]);
  if (c.autoRows) d.push(['grid-auto-rows', c.autoRows]);
  const gap = gapValue(c.rowGap, c.columnGap, gapUnit);
  if (gap) d.push(['gap', gap]);
  if (c.justifyItems !== 'stretch') d.push(['justify-items', c.justifyItems]);
  if (c.alignItems !== 'stretch') d.push(['align-items', c.alignItems]);
  if (c.justifyContent !== 'stretch') d.push(['justify-content', c.justifyContent]);
  if (c.alignContent !== 'stretch') d.push(['align-content', c.alignContent]);
  return d;
}

const block = (selectors: string[], decls: Declaration[]): string => `${selectors.join(',\n')} {\n${decls.map(([p, v]) => `  ${p}: ${v};`).join('\n')}\n}`;

export interface GridOptions {
  containerClass: string;
  itemPrefix: string;
  gapUnit: GapUnit;
}
export const defaultOptions = (): GridOptions => ({ containerClass: 'container', itemPrefix: 'item', gapUnit: 'px' });

export interface BuildProblem {
  /** Zero-based item index, or null for a problem outside the items. */
  item: number | null;
  field: ContainerProblem['field'] | ItemProblem['field'] | 'containerClass' | 'itemPrefix';
  message: string;
}

export type GridBuild = { ok: true; css: string; html: string; classes: (string | null)[]; notes: string[] } | { ok: false; problems: BuildProblem[] };

export function buildGrid(container: GridContainer, items: GridItem[], options: GridOptions): GridBuild {
  const problems: BuildProblem[] = [];
  const cls = checkClassName(options.containerClass, 'container class name');
  if (!cls.ok) problems.push({ item: null, field: 'containerClass', message: cls.message });
  const prefix = checkClassName(options.itemPrefix, 'class prefix for the items');
  if (!prefix.ok) problems.push({ item: null, field: 'itemPrefix', message: prefix.message });
  const cc = checkContainer(container);
  if (!cc.ok) for (const p of cc.problems) problems.push({ item: null, field: p.field, message: p.message });
  const colNames = cc.ok ? cc.value.columns.names : null;
  const rowNames = cc.ok ? cc.value.rows.names : null;
  const clean: CleanItem[] = [];
  items.forEach((it, i) => {
    const r = checkItem(it, colNames, rowNames);
    if (r.ok) clean.push(r.value);
    else for (const p of r.problems) problems.push({ item: i, field: p.field, message: p.message });
  });
  if (problems.length > 0 || !cc.ok || !cls.ok || !prefix.ok) return { ok: false, problems };

  const rules: string[] = [block([`.${cls.value}`], containerDeclarations(cc.value.container, options.gapUnit))];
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
  return { ok: true, css: rules.join('\n\n') + '\n', html: html + '\n', classes, notes: gridNotes(cc.value, clean) };
}

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

function list(numbers: number[]): string {
  const names = numbers.map((n) => `item ${n}`);
  if (names.length <= 2) return names.join(' and ');
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

const hasFlexTrack = (value: string): boolean => /\d(\.\d+)?fr\b/.test(value);

/** Context-sensitive explanations of things that are easy to trip over. */
export function gridNotes(cc: CleanContainer, items: CleanItem[]): string[] {
  const notes: string[] = [];
  const c = cc.container;

  // Items that point past the grid that the template defines.
  for (const axis of ['col', 'row'] as const) {
    const info = axis === 'col' ? cc.columns : cc.rows;
    if (info.tracks === null || info.tracks === 0) continue;
    const word = axis === 'col' ? 'column' : 'row';
    const auto = axis === 'col' ? 'grid-auto-columns' : 'grid-auto-rows';
    const beyond: number[] = [];
    items.forEach((it, i) => {
      const { start, end } = it[axis];
      const tooFar = (l: Line): boolean => (l.kind === 'line' && l.n > (info.tracks ?? 0) + 1) || (l.kind === 'span' && l.n > (info.tracks ?? 0));
      if (tooFar(start) || tooFar(end)) beyond.push(i + 1);
    });
    if (beyond.length > 0) notes.push(`${cap(list(beyond))} ${beyond.length === 1 ? 'reaches' : 'reach'} past the ${info.tracks} ${word}${info.tracks === 1 ? '' : 's'} that the template defines. The browser adds extra ${word}s for ${beyond.length === 1 ? 'it' : 'them'}, sized by ${auto} (auto unless you set it).`);
  }

  // Start after end, or both on the same line.
  const swapped: string[] = [];
  const same: string[] = [];
  items.forEach((it, i) => {
    for (const [axis, word] of [['col', 'column'], ['row', 'row']] as const) {
      const { start, end } = it[axis];
      if (start.kind === 'line' && end.kind === 'line' && Math.sign(start.n) === Math.sign(end.n)) {
        if (start.n === end.n) same.push(`item ${i + 1} (${word})`);
        else if (start.n > end.n) swapped.push(`item ${i + 1} (${word})`);
      }
    }
  });
  if (swapped.length > 0) notes.push(`The end line comes before the start line for ${swapped.join(', ')}. Browsers swap the two lines, so the item still spans the tracks between them.`);
  if (same.length > 0) notes.push(`The start and end are the same line for ${same.join(', ')}. The end is ignored and the item spans a single track.`);

  const fixedSpaceFlex: string[] = [];
  if (c.justifyContent !== 'stretch' && hasFlexTrack(cc.columns.value)) fixedSpaceFlex.push('justify-content (your columns use fr)');
  if (c.alignContent !== 'stretch' && hasFlexTrack(cc.rows.value)) fixedSpaceFlex.push('align-content (your rows use fr)');
  if (fixedSpaceFlex.length > 0) notes.push(`Tracks sized in fr take up all the free space, so there is nothing left to distribute: ${fixedSpaceFlex.join(' and ')} has no visible effect. Use fixed or auto-sized tracks to see it.`);

  if (c.autoFlow.endsWith('dense')) notes.push('dense packing can fill earlier gaps with later items, so the order on screen no longer matches the order in the HTML. Keyboard focus and screen readers follow the HTML (WCAG 1.3.2 Meaningful Sequence and 2.4.3 Focus Order). Use it only when the order does not matter.');
  return notes;
}

export interface GridPreset {
  id: string;
  container: Partial<GridContainer>;
  items: Partial<GridItem>[];
}

const several = (n: number, patch: Partial<GridItem> = {}): Partial<GridItem>[] => Array.from({ length: n }, () => ({ ...patch }));

export const GRID_PRESETS: GridPreset[] = [
  { id: 'equal', container: { columns: 'repeat(3, 1fr)', columnGap: 16, rowGap: 16 }, items: several(6) },
  { id: 'cards', container: { columns: 'repeat(auto-fit, minmax(200px, 1fr))', columnGap: 16, rowGap: 16 }, items: several(6) },
  {
    id: 'page',
    container: { columns: '200px 1fr', rows: 'auto 1fr auto', columnGap: 12, rowGap: 12 },
    items: [{ colStart: '1', colEnd: '-1' }, {}, {}, { colStart: '1', colEnd: '-1' }]
  },
  {
    id: 'tile',
    container: { columns: 'repeat(4, 1fr)', autoRows: 'minmax(60px, auto)', columnGap: 12, rowGap: 12 },
    items: [{ colStart: 'span 2', rowStart: 'span 2' }, ...several(6)]
  },
  { id: 'center', container: { columns: '1fr', rows: '1fr', columnGap: 0, rowGap: 0, justifyItems: 'center', alignItems: 'center' }, items: several(1) }
];

export function applyPreset(p: GridPreset): { container: GridContainer; items: GridItem[] } {
  return { container: { ...defaultContainer(), ...p.container }, items: p.items.map((i) => ({ ...newItem(), ...i })) };
}
