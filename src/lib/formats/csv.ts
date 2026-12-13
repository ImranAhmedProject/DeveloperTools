/**
 * CSV (RFC 4180) reading and writing, and conversion to and from JSON.
 *
 * Reading is strict about the two things that silently corrupt data (a quote that never closes, and text glued to a
 * closing quote) and lenient about a quote in the middle of an unquoted field, like most spreadsheet exports.
 * JSON is built and printed with the number-preserving printer of src/lib/json, so `1.50` stays `1.50`.
 */
import { minifyJson, parseJson, printJson, type JsonNode } from '@/lib/json';
import { positionAt } from '@/lib/text-position';

export type Delimiter = ',' | ';' | '\t' | '|';
export const DELIMITERS: readonly Delimiter[] = [',', ';', '\t', '|'];

export interface CsvError {
  message: string;
  hint?: string;
  offset: number;
  line: number;
  column: number;
}
export interface CsvReadOptions {
  delimiter: Delimiter | 'auto';
  /** Drop blank lines and rows whose fields are all empty. */
  skipEmpty: boolean;
  /** Trim spaces around every field. */
  trim: boolean;
}
export type CsvRead = { ok: true; rows: string[][]; delimiter: Delimiter } | { ok: false; error: CsvError };

class CsvFailure extends Error {
  constructor(
    message: string,
    readonly offset: number,
    readonly hint?: string
  ) {
    super(message);
  }
}

/** Splits `text` into records using the quote rules of RFC 4180. Throws CsvFailure on an unclosed quote. */
function split(text: string, start: number, delimiter: Delimiter, limitRows = Infinity): string[][] {
  const n = text.length;
  const rows: string[][] = [];
  if (start >= n) return rows;
  const D = delimiter.charCodeAt(0);
  let i = start;
  let row: string[] = [];
  for (;;) {
    if (text.charCodeAt(i) === 34) {
      let j = i + 1;
      let segment = j;
      let value = '';
      for (;;) {
        const q = text.indexOf('"', j);
        if (q === -1) throw new CsvFailure('A quoted field is never closed', i, 'Add the closing quote, or remove the opening one. Quotes inside a quoted field are written twice ("").');
        if (text.charCodeAt(q + 1) === 34) {
          value += text.slice(segment, q + 1);
          j = q + 2;
          segment = j;
          continue;
        }
        value += text.slice(segment, q);
        j = q + 1;
        break;
      }
      const c = text.charCodeAt(j);
      if (j < n && c !== D && c !== 10 && c !== 13) {
        throw new CsvFailure(`Unexpected “${text[j] ?? ''}” right after a closing quote`, j, 'After a quoted field only a separator or a line break may follow. To put a quote inside a quoted field, write it twice ("").');
      }
      row.push(value);
      i = j;
    } else {
      let j = i;
      while (j < n) {
        const c = text.charCodeAt(j);
        if (c === D || c === 10 || c === 13) break;
        j++;
      }
      row.push(text.slice(i, j));
      i = j;
    }
    if (i >= n) {
      rows.push(row);
      break;
    }
    const c = text.charCodeAt(i);
    if (c === D) {
      i++;
      if (i >= n) {
        row.push('');
        rows.push(row);
        break;
      }
      continue;
    }
    i += c === 13 && text.charCodeAt(i + 1) === 10 ? 2 : 1;
    rows.push(row);
    row = [];
    if (i >= n || rows.length >= limitRows) break;
  }
  return rows;
}

/** Picks the delimiter whose records have the most consistent number of fields in the first lines. */
export function detectDelimiter(text: string): Delimiter {
  const start = text.charCodeAt(0) === 0xfeff ? 1 : 0;
  const sample = text.slice(start, start + 200_000);
  let best: Delimiter = ',';
  let bestScore = 0;
  for (const d of DELIMITERS) {
    let rows: string[][];
    try {
      rows = split(sample, 0, d, 100);
    } catch {
      continue;
    }
    const counts = new Map<number, number>();
    for (const r of rows) if (!(r.length === 1 && r[0] === '')) counts.set(r.length, (counts.get(r.length) ?? 0) + 1);
    let modal = 0;
    let freq = 0;
    for (const [len, f] of counts) if (f > freq || (f === freq && len > modal)) [modal, freq] = [len, f];
    const score = modal > 1 ? freq * 1000 + modal : 0;
    if (score > bestScore) {
      best = d;
      bestScore = score;
    }
  }
  return best;
}

export function readCsv(input: string, o: CsvReadOptions): CsvRead {
  const bom = input.charCodeAt(0) === 0xfeff ? 1 : 0;
  const delimiter = o.delimiter === 'auto' ? detectDelimiter(input) : o.delimiter;
  try {
    let rows = split(input, bom, delimiter);
    if (o.trim) rows = rows.map((r) => r.map((f) => f.trim()));
    if (o.skipEmpty) rows = rows.filter((r) => !r.every((f) => f.trim() === ''));
    return { ok: true, rows, delimiter };
  } catch (error) {
    if (error instanceof CsvFailure) {
      const { line, column } = positionAt(input, error.offset);
      return { ok: false, error: { message: error.message, hint: error.hint, offset: error.offset, line, column } };
    }
    throw error;
  }
}

/* ------------------------------------------------------------------------------------------------ CSV → JSON */

export interface CsvToJsonOptions {
  /** The first row holds the column names. */
  header: boolean;
  /** Turn numbers and true/false into JSON numbers and booleans (everything else stays a string). */
  infer: boolean;
  emptyAs: 'string' | 'null';
  /** 0 = compact. */
  indent: number | '\t' | 0;
}
export interface CsvToJsonResult {
  json: string;
  records: number;
  columns: number;
  notes: Array<{ kind: 'info' | 'warning'; text: string }>;
}

const NUMBER = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/;
const str = (s: string): JsonNode => ({ kind: 'string', raw: JSON.stringify(s), value: s });

/** Significant digits of a numeric literal: more than 15 cannot be held exactly by a JavaScript number. */
function digitsOf(literal: string): number {
  const mantissa = (literal.split(/[eE]/)[0] ?? '').replace(/^-/, '').replace('.', '').replace(/^0+(?=\d)/, '');
  return mantissa.length;
}

export function convertField(value: string, infer: boolean, emptyAs: 'string' | 'null'): { node: JsonNode; longNumber: boolean } {
  if (value === '') return { node: emptyAs === 'null' ? { kind: 'null' } : str(''), longNumber: false };
  if (infer) {
    if (NUMBER.test(value)) {
      if (digitsOf(value) <= 15) return { node: { kind: 'number', raw: value }, longNumber: false };
      return { node: str(value), longNumber: true };
    }
    const lower = value.toLowerCase();
    if (lower === 'true' || lower === 'false') return { node: { kind: 'boolean', value: lower === 'true' }, longNumber: false };
  }
  return { node: str(value), longNumber: false };
}

export function csvRowsToJson(rows: string[][], o: CsvToJsonOptions): CsvToJsonResult {
  const notes: CsvToJsonResult['notes'] = [];
  let longNumbers = 0;
  const conv = (value: string): JsonNode => {
    const r = convertField(value, o.infer, o.emptyAs);
    if (r.longNumber) longNumbers++;
    return r.node;
  };
  let root: JsonNode;
  let columns = 0;
  let records = 0;

  if (!o.header) {
    columns = rows.reduce((m, r) => Math.max(m, r.length), 0);
    records = rows.length;
    root = { kind: 'array', items: rows.map((r) => ({ kind: 'array', items: r.map(conv) })) };
  } else {
    const [head = [], ...body] = rows;
    const names: string[] = [];
    const seen = new Map<string, number>();
    let renamed = 0;
    let blank = 0;
    head.forEach((raw, i) => {
      let name = raw.trim();
      if (name === '') {
        name = `column_${i + 1}`;
        blank++;
      }
      const count = (seen.get(name) ?? 0) + 1;
      seen.set(name, count);
      if (count > 1) {
        let candidate = `${name}_${count}`;
        while (seen.has(candidate)) candidate += '_';
        seen.set(candidate, 1);
        name = candidate;
        renamed++;
      }
      names.push(name);
    });
    if (blank > 0) notes.push({ kind: 'info', text: `${blank} empty column name${blank === 1 ? ' was' : 's were'} replaced by column_N.` });
    if (renamed > 0) notes.push({ kind: 'warning', text: `${renamed} repeated column name${renamed === 1 ? ' was' : 's were'} made unique by adding _2, _3 …, because a JSON object cannot repeat a key.` });
    columns = names.length;
    let short = 0;
    let long = 0;
    const items: JsonNode[] = body.map((r) => {
      if (r.length < names.length) short++;
      if (r.length > names.length) long++;
      const width = Math.max(r.length, names.length);
      const entries = [];
      for (let c = 0; c < width; c++) {
        const key = names[c] ?? `column_${c + 1}`;
        entries.push({ key, keyRaw: JSON.stringify(key), value: conv(r[c] ?? '') });
      }
      return { kind: 'object' as const, entries };
    });
    if (short > 0) notes.push({ kind: 'warning', text: `${short} row${short === 1 ? ' has' : 's have'} fewer fields than the header; the missing values are written as ${o.emptyAs === 'null' ? 'null' : 'empty strings'}.` });
    if (long > 0) notes.push({ kind: 'warning', text: `${long} row${long === 1 ? ' has' : 's have'} more fields than the header; the extra values are kept under column_N keys.` });
    records = items.length;
    root = { kind: 'array', items };
  }
  if (longNumbers > 0) notes.push({ kind: 'info', text: `${longNumbers} number${longNumbers === 1 ? ' has' : 's have'} more than 15 significant digits, so ${longNumbers === 1 ? 'it was' : 'they were'} kept as text to avoid rounding.` });
  const json = o.indent === 0 ? minifyJson(root) : printJson(root, { indent: o.indent });
  return { json, records, columns, notes };
}

/* ------------------------------------------------------------------------------------------------ JSON → CSV */

export interface JsonToCsvOptions {
  delimiter: Delimiter;
  quoteAll: boolean;
  eol: '\n' | '\r\n';
  /** Turn nested objects into dotted columns (`address.city`). */
  flatten: boolean;
  /** What to do with arrays inside a record. */
  arrays: 'json' | 'join' | 'index';
  /** Write a header row (the column names). */
  header: boolean;
  /** Start the file with a UTF-8 byte order mark, which makes Excel read non-English text correctly. */
  bom: boolean;
  /** Prefix text cells starting with = + - @ (or tab / CR) with an apostrophe, so spreadsheets do not run them as formulas. */
  guard: boolean;
}
export type JsonToCsv =
  | { ok: true; csv: string; rows: number; columns: number; notes: Array<{ kind: 'info' | 'warning'; text: string }> }
  | { ok: false; error: { message: string; hint?: string; line?: number; column?: number; offset?: number } };

interface Cell {
  text: string;
  /** True for JSON strings: only those can be mistaken for spreadsheet formulas. */
  isString: boolean;
}

const jsonText = (node: JsonNode): string => minifyJson(node);

function scalar(node: JsonNode): Cell {
  switch (node.kind) {
    case 'string':
      return { text: node.value, isString: true };
    case 'number':
      return { text: node.raw, isString: false };
    case 'boolean':
      return { text: node.value ? 'true' : 'false', isString: false };
    case 'null':
      return { text: '', isString: false };
    default:
      return { text: jsonText(node), isString: true };
  }
}

export function jsonToCsv(input: string, o: JsonToCsvOptions): JsonToCsv {
  const parsed = parseJson(input);
  if (!parsed.ok) return { ok: false, error: { message: parsed.error.message, hint: parsed.error.hint, line: parsed.error.line, column: parsed.error.column, offset: parsed.error.offset } };
  const notes: Array<{ kind: 'info' | 'warning'; text: string }> = [];
  let root = parsed.node;
  if (root.kind === 'object') root = { kind: 'array', items: [root] };
  if (root.kind !== 'array') return { ok: false, error: { message: 'CSV needs a list of records, but this JSON is a single value', hint: 'Use an array of objects such as [{"name":"A"},{"name":"B"}], or an array of arrays.' } };
  const items = root.items;
  if (items.length === 0) return { ok: false, error: { message: 'The array is empty, so there is nothing to write', hint: 'Add at least one record.' } };

  let collisions = 0;
  const flattenInto = (target: Map<string, Cell>, prefix: string, node: JsonNode): void => {
    const put = (key: string, cell: Cell): void => {
      if (target.has(key)) collisions++;
      target.set(key, cell);
    };
    if (node.kind === 'object') {
      if (node.entries.length === 0) {
        // An empty record has no cells; an empty object inside a record is written as {}.
        if (prefix !== '') put(prefix, { text: '{}', isString: true });
        return;
      }
      for (const e of node.entries) {
        const key = prefix === '' ? e.key : `${prefix}.${e.key}`;
        if (e.value.kind === 'object' && o.flatten) flattenInto(target, key, e.value);
        else if (e.value.kind === 'array') arrayInto(target, key, e.value);
        else put(key, scalar(e.value));
      }
    } else put(prefix, scalar(node));
  };
  const arrayInto = (target: Map<string, Cell>, key: string, node: Extract<JsonNode, { kind: 'array' }>): void => {
    if (o.arrays === 'index' && node.items.length > 0) {
      node.items.forEach((item, i) => {
        const k = `${key}.${i}`;
        if (item.kind === 'object' && o.flatten) flattenInto(target, k, item);
        else if (item.kind === 'array') arrayInto(target, k, item);
        else target.set(k, scalar(item));
      });
    } else if (o.arrays === 'join' && node.items.length > 0 && node.items.every((x) => x.kind !== 'object' && x.kind !== 'array')) {
      target.set(key, { text: node.items.map((x) => scalar(x).text).join('; '), isString: true });
    } else {
      target.set(key, { text: jsonText(node), isString: true });
    }
  };

  const columns: string[] = [];
  const known = new Set<string>();
  const table: Array<Map<string, Cell>> = [];
  let matrix: Cell[][] | null = null;

  if (items.every((x) => x.kind === 'object')) {
    for (const item of items) {
      const cells = new Map<string, Cell>();
      if (o.flatten) flattenInto(cells, '', item);
      else if (item.kind === 'object') {
        for (const e of item.entries) {
          if (e.value.kind === 'array') arrayInto(cells, e.key, e.value);
          else cells.set(e.key, scalar(e.value));
        }
      }
      for (const key of cells.keys()) {
        if (!known.has(key)) {
          known.add(key);
          columns.push(key);
        }
      }
      table.push(cells);
    }
  } else if (items.every((x) => x.kind === 'array')) {
    matrix = items.map((item) => (item.kind === 'array' ? item.items.map(scalar) : []));
  } else if (items.every((x) => x.kind !== 'object' && x.kind !== 'array')) {
    columns.push('value');
    for (const item of items) table.push(new Map([['value', scalar(item)]]));
  } else {
    return { ok: false, error: { message: 'The array mixes objects, arrays and plain values', hint: 'Every item must be an object, or every item an array, or every item a plain value.' } };
  }
  if (collisions > 0) notes.push({ kind: 'warning', text: `${collisions} value${collisions === 1 ? ' was' : 's were'} overwritten because two keys produce the same column name (for example "a.b" and a nested "a" → "b").` });

  const needsQuote = (s: string): boolean => s.includes(o.delimiter) || s.includes('"') || s.includes('\n') || s.includes('\r') || /^\s|\s$/.test(s);
  const dangerous = /^[=+\-@\t\r]/;
  let guarded = 0;
  let risky = 0;
  const field = (cell: Cell): string => {
    let s = cell.text;
    if (cell.isString && dangerous.test(s)) {
      if (o.guard) {
        s = `'${s}`;
        guarded++;
      } else {
        risky++;
      }
    }
    return o.quoteAll || needsQuote(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };

  const lines: string[] = [];
  let rowCount: number;
  let columnCount: number;
  if (matrix) {
    columnCount = matrix.reduce((m, r) => Math.max(m, r.length), 0);
    for (const r of matrix) lines.push(r.map(field).join(o.delimiter));
    rowCount = matrix.length;
  } else {
    columnCount = columns.length;
    if (o.header) lines.push(columns.map((c) => field({ text: c, isString: true })).join(o.delimiter));
    const empty: Cell = { text: '', isString: false };
    for (const cells of table) lines.push(columns.map((c) => field(cells.get(c) ?? empty)).join(o.delimiter));
    rowCount = table.length;
  }
  if (risky > 0) notes.push({ kind: 'warning', text: `${risky} text cell${risky === 1 ? ' starts' : 's start'} with = + - or @. Excel, LibreOffice and Google Sheets may run such cells as formulas when the file is opened (CSV injection). Turn on the formula protection if this file will be opened in a spreadsheet.` });
  if (guarded > 0) notes.push({ kind: 'info', text: `${guarded} cell${guarded === 1 ? ' was' : 's were'} prefixed with an apostrophe because ${guarded === 1 ? 'it starts' : 'they start'} with = + - @ and a spreadsheet could run ${guarded === 1 ? 'it' : 'them'} as a formula.` });
  return { ok: true, csv: (o.bom ? '﻿' : '') + lines.join(o.eol), rows: rowCount, columns: columnCount, notes };
}
