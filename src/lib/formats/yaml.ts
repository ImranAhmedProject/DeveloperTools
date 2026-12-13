/**
 * YAML formatting and YAML ⇄ JSON conversion on top of the `yaml` package (YAML 1.2, core schema).
 *
 * - Nothing is executed or instantiated: unknown tags (`!Ref`, `!!python/object`…) are ignored with a warning.
 * - Comments, anchors and scalar styles survive formatting. Words such as yes/no/on/off are plain text in YAML 1.2 but
 *   booleans in YAML 1.1, so the formatter keeps them exactly as written.
 * - Conversions keep the key order, keep integers beyond 2^53 exact, refuse recursive aliases and stop when alias
 *   expansion would produce an unreasonable amount of data.
 */
import { Document, isAlias, isMap, isNode, isScalar, isSeq, parseAllDocuments, Scalar, visit, type Alias, type Node as YamlNode, type Pair, type YAMLMap, type YAMLParseError } from 'yaml';
import { minifyJson, parseJson, printJson, type JsonEntry, type JsonNode } from '@/lib/json';
import { positionAt } from '@/lib/text-position';

export interface YamlError {
  message: string;
  hint?: string;
  code: string;
  /** Where the problem is. Missing when it concerns the document as a whole (for example, too large to convert). */
  offset?: number;
  line?: number;
  column?: number;
}
export interface YamlNote {
  kind: 'info' | 'warning';
  text: string;
}

/** Most values a conversion will build. Aliases are expanded into copies in JSON, so a small file can describe a huge one. */
export const YAML_MAX_VALUES = 500_000;

const HINTS: Record<string, string> = {
  TAB_AS_INDENT: 'YAML does not allow tab characters as indentation. Indent with spaces.',
  BAD_INDENT: 'Lines that belong together must be indented by the same number of spaces. A [ ] or { } that opens on one line must be closed with ] or }.',
  DUPLICATE_KEY: 'A mapping cannot contain the same key twice. Rename or remove one of them.',
  MISSING_CHAR: 'A character is missing here, such as a closing quote or bracket, or the “:” after a key.',
  BAD_ALIAS: 'An alias (*name) must refer to an anchor (&name) that is defined earlier in the document.',
  BLOCK_AS_IMPLICIT_KEY: 'A key must be on one line and followed by “:”. Check for a missing or extra colon.',
  MULTILINE_IMPLICIT_KEY: 'A key must be on one line and followed by “:”. For a multi-line key start it with “? ”.',
  BLOCK_IN_FLOW: 'Inside [ ] or { } write the values in flow style, or move the block out of the brackets.',
  UNEXPECTED_TOKEN: 'This character is not expected here. Check the indentation and punctuation just before it.',
  BAD_DIRECTIVE: 'Directives such as %YAML must appear before the “---” line.',
  BAD_DQ_ESCAPE: 'Inside double quotes a backslash starts an escape such as \\n, \\t or \\". Write \\\\ for a literal backslash, or use single quotes.',
  BAD_SCALAR_START: 'A plain value cannot start with @ or a backtick. Put the value in quotes.',
  KEY_OVER_1024_CHARS: 'Keys longer than 1024 characters are not allowed. Start a long key with “? ”.',
  MULTIPLE_ANCHORS: 'A value can have only one anchor (&name).',
  MULTIPLE_DOCS: 'Separate documents with a line that contains only “---”.',
  TAG_RESOLVE_FAILED: 'The value does not match the type named by its tag.'
};
const GENERIC_HINT = 'Check the indentation and punctuation around the position shown.';

// `uniqueKeys` is off because the library checks it by comparing every key with every earlier key, which takes seconds
// for a mapping with tens of thousands of keys. `findDuplicateKey` does the same check in one pass.
const PARSE_OPTIONS = { prettyErrors: false, version: '1.2' as const, uniqueKeys: false };

function clip(text: string, max = 40): string {
  const one = text.replace(/\s+/g, ' ').trim();
  return one.length > max ? `${one.slice(0, max)}…` : one;
}

type DocList = Document.Parsed[];

function toError(input: string, err: YAMLParseError, docs: DocList): YamlError {
  let offset = err.pos?.[0] ?? 0;
  let message = err.message.split('\n')[0] ?? err.message;
  let atQuote = false;

  if (err.code === 'MISSING_CHAR' && /^Missing closing/.test(message)) {
    // The library reports an unterminated quote where the text ends. The useful place is where the quote opens.
    const quote: { start?: number } = {};
    for (const doc of docs) {
      visit(doc, {
        Scalar: (_key, node) => {
          if ((node.type === 'QUOTE_DOUBLE' || node.type === 'QUOTE_SINGLE') && node.range?.[1] === offset) {
            quote.start = node.range[0];
            return visit.BREAK;
          }
          return undefined;
        }
      });
      if (quote.start !== undefined) break;
    }
    if (quote.start !== undefined) {
      offset = quote.start;
      atQuote = true;
      message = `The ${input[offset] === "'" ? 'single' : 'double'}-quoted text that starts here is never closed`;
    }
  }

  if (!atQuote) {
    // Put the caret on the first visible character of the line instead of on its indentation.
    let p = offset;
    while (input[p] === ' ') p++;
    if (p < input.length && input[p] !== '\n' && input[p] !== '\r') offset = p;
  }
  const { line, column } = positionAt(input, offset);
  return { message, hint: HINTS[err.code] ?? GENERIC_HINT, code: err.code, offset, line, column };
}

/** Unexpected failure while parsing, writing or converting: report it instead of crashing the tool. */
function unexpected(error: unknown): { ok: false; error: YamlError } {
  const message = error instanceof RangeError ? 'The structure is nested too deeply to process' : error instanceof Error ? (error.message.split('\n')[0] ?? 'Unknown error') : String(error);
  return { ok: false, error: { message, hint: error instanceof RangeError ? 'Flatten the nesting, or split the data into smaller pieces.' : GENERIC_HINT, code: 'UNEXPECTED' } };
}

/** A float kept as written, so that its digits reach the JSON unchanged (a 64-bit float would round them). */
class ExactFloat {
  text: string;
  constructor(text: string) {
    this.text = text;
  }
}

const FLOAT_TAG = 'tag:yaml.org,2002:float';

/** Wraps the library's float tags (not the .inf/.nan one) so that they produce an `ExactFloat`. */
function withExactFloat<T>(tag: T): T {
  const t = tag as unknown as { tag?: string; test?: RegExp; resolve?: (...args: unknown[]) => unknown } | null;
  if (typeof t !== 'object' || t === null || t.tag !== FLOAT_TAG || !t.test || !t.resolve || t.test.test('.inf')) return tag;
  const resolve = t.resolve;
  return {
    ...t,
    resolve: (str: string, ...rest: unknown[]) => {
      const out = resolve(str, ...rest);
      const node = isScalar(out) ? out : new Scalar(out);
      node.value = new ExactFloat(str.replace(/_/g, ''));
      return node;
    }
  } as unknown as T;
}

/** A YAML float written the way JSON allows (`.5` → `0.5`, `5.` → `5.0`, `+1e3` → `1e3`), with every digit kept. */
function jsonNumber(text: string): string {
  const m = /^([-+]?)(\d*)(?:\.(\d*))?(?:[eE]([-+]?\d+))?$/.exec(text);
  if (!m) return String(Number(text));
  const int = (m[2] ?? '').replace(/^0+(?=\d)/, '') || '0';
  return `${m[1] === '-' ? '-' : ''}${int}${m[3] !== undefined ? `.${m[3] || '0'}` : ''}${m[4] !== undefined ? `e${m[4]}` : ''}`;
}

/** The first key that appears twice in the same mapping, found in one pass. */
function findDuplicateKey(doc: Document.Parsed, merge: boolean): { key: string; offset: number } | undefined {
  const found: { key?: string; offset?: number } = {};
  visit(doc, {
    Map: (_key, map) => {
      const seen = new Set<unknown>();
      for (const pair of map.items) {
        const key = pair.key;
        if (!isScalar(key) || (merge && key.value === '<<')) continue;
        if (seen.has(key.value)) {
          found.key = key.source ?? String(key.value);
          found.offset = key.range?.[0] ?? 0;
          return visit.BREAK;
        }
        seen.add(key.value);
      }
      return undefined;
    }
  });
  return found.offset === undefined ? undefined : { key: found.key ?? '', offset: found.offset };
}

type Parsed = { ok: true; docs: DocList; notes: YamlNote[] } | { ok: false; error: YamlError };

function parse(input: string, o: { merge?: boolean; bigint?: boolean; exactFloats?: boolean }): Parsed {
  let list: DocList;
  try {
    const docs = parseAllDocuments(input, {
      ...PARSE_OPTIONS,
      merge: o.merge ?? false,
      intAsBigInt: o.bigint ?? false,
      ...(o.exactFloats ? { customTags: (tags: unknown[]) => tags.map((tag) => withExactFloat(tag)) } : {})
    } as Parameters<typeof parseAllDocuments>[1]);
    list = Array.isArray(docs) ? [...docs] : [docs];
  } catch (error) {
    return unexpected(error);
  }
  for (const doc of list) {
    const err = doc.errors[0];
    if (err) return { ok: false, error: toError(input, err, list) };
  }

  for (const doc of list) {
    const duplicate = findDuplicateKey(doc, o.merge ?? false);
    if (duplicate) {
      const { line, column } = positionAt(input, duplicate.offset);
      const name = clip(duplicate.key);
      return { ok: false, error: { message: name ? `The key “${name}” appears more than once in the same mapping` : 'A key appears more than once in the same mapping', hint: HINTS.DUPLICATE_KEY, code: 'DUPLICATE_KEY', offset: duplicate.offset, line, column } };
    }
  }

  // An alias to an anchor that does not exist is not a parse error in the library: it only fails later, when the
  // document is written or converted. Find it now, in one pass, so the error can point at it.
  for (const doc of list) {
    const seen = new Set<string>();
    const found: { name?: string; offset?: number } = {};
    visit(doc, {
      Node: (_key, node) => {
        if (isAlias(node)) {
          if (!seen.has(node.source)) {
            found.name = node.source;
            found.offset = node.range?.[0] ?? 0;
            return visit.BREAK;
          }
        } else if (isNode(node) && 'anchor' in node && typeof node.anchor === 'string' && node.anchor) {
          seen.add(node.anchor);
        }
        return undefined;
      }
    });
    if (found.name !== undefined && found.offset !== undefined) {
      const { line, column } = positionAt(input, found.offset);
      return { ok: false, error: { message: `The alias *${found.name} refers to an anchor that is not defined`, hint: HINTS.BAD_ALIAS, code: 'BAD_ALIAS', offset: found.offset, line, column } };
    }
  }

  const notes: YamlNote[] = [];
  const warnings = list.flatMap((d) => d.warnings);
  for (const w of warnings.slice(0, 3)) {
    const { line } = positionAt(input, w.pos?.[0] ?? 0);
    notes.push({ kind: 'warning', text: `Line ${line}: ${w.message.split('\n')[0]}. The value is kept as plain data; nothing is executed.` });
  }
  if (warnings.length > 3) notes.push({ kind: 'warning', text: `${warnings.length - 3} more warning${warnings.length - 3 === 1 ? '' : 's'} of the same kind.` });
  return { ok: true, docs: list, notes };
}

/* ------------------------------------------------------------------------------------------------ format */

export interface YamlFormatOptions {
  indent: 2 | 4;
  /** Indent list items under their key (`key:\n  - a`) instead of aligning them with it. */
  indentSeq: boolean;
  sortKeys: boolean;
  /** Fold plain text longer than this many characters; 0 never folds. */
  lineWidth: number;
  /** Write every list and mapping in block style (turns `[a, b]` and `{a: 1}` into indented lines). */
  blockStyle: boolean;
}
export type YamlFormat = { ok: true; text: string; documents: number; notes: YamlNote[] } | { ok: false; error: YamlError };

/** Where every node sits in document order, and which anchor each alias refers to. */
interface AnchorScan {
  maps: YAMLMap[];
  /** Position (document order) of every node and of every mapping entry. */
  at: Map<unknown, number>;
  /** Position just after the last node inside a mapping. */
  end: Map<YAMLMap, number>;
  /** Every alias, in document order. */
  aliases: Alias[];
  /** The node each alias refers to: the latest anchor of that name before the alias. */
  target: Map<Alias, YamlNode>;
}

function scanAnchors(doc: Document.Parsed): AnchorScan {
  const scan: AnchorScan = { maps: [], at: new Map(), end: new Map(), aliases: [], target: new Map() };
  const anchors = new Map<string, YamlNode>();
  let n = 0;
  const walk = (node: unknown): void => {
    if (!isNode(node)) return;
    scan.at.set(node, n++);
    if (isAlias(node)) {
      const to = anchors.get(node.source);
      if (to) {
        scan.aliases.push(node);
        scan.target.set(node, to);
      }
      return;
    }
    if ('anchor' in node && typeof node.anchor === 'string' && node.anchor) anchors.set(node.anchor, node);
    if (isMap(node)) {
      scan.maps.push(node);
      for (const pair of node.items) {
        scan.at.set(pair, n);
        walk(pair.key);
        walk(pair.value);
      }
      scan.end.set(node, n);
    } else if (isSeq(node)) {
      for (const item of node.items) walk(item);
    }
  };
  walk(doc.contents);
  return scan;
}

export interface SortOutcome {
  /** False when the keys were left in their original order because sorting would have changed what an alias refers to. */
  sorted: boolean;
  /** Mappings in which an entry that defines an anchor was kept in front of the entries that use it. */
  adjusted: number;
}

const keyOf = (pair: Pair): string => (isScalar(pair.key) ? (pair.key.source ?? String(pair.key.value)) : '');

/** Comments that tell editors and tools how to read the file; they only work at the very top (the text after the `#`). */
const TOP_OF_FILE_COMMENT = /^\s*(yaml-language-server:|-\*-|vim?:|ex:)/;

/**
 * Sorts every mapping by key, as text. Comments stay with the entry below them, except a schema or editor-mode comment
 * (`# yaml-language-server: $schema=…`) at the very top of the document, which stays at the top.
 */
function sortMaps(doc: Document.Parsed): SortOutcome {
  const root = isMap(doc.contents) ? doc.contents : undefined;
  const firstKey = root?.items[0] && isNode(root.items[0].key) ? root.items[0].key : undefined;
  const top = firstKey?.commentBefore?.split('\n').some((line) => TOP_OF_FILE_COMMENT.test(line)) ? firstKey.commentBefore : undefined;
  const outcome = sortEntries(doc);
  if (top && outcome.sorted && root) {
    const now = root.items[0];
    const nowKey = now && isNode(now.key) ? now.key : undefined;
    if (nowKey && nowKey !== firstKey && firstKey) {
      firstKey.commentBefore = undefined;
      nowKey.commentBefore = nowKey.commentBefore ? `${top}\n${nowKey.commentBefore}` : top;
    }
  }
  return outcome;
}

/**
 * An alias (`*name`) has to come after its anchor (`&name`), and `x-defaults: &defaults` sorts after `services:` that uses it.
 * So an entry that defines an anchor is pulled forward to just before the first entry that needs it. If even that would
 * change which anchor an alias refers to (an anchor name defined twice), nothing is moved.
 */
function sortEntries(doc: Document.Parsed): SortOutcome {
  let hasAlias = false;
  visit(doc, {
    Alias: () => {
      hasAlias = true;
      return visit.BREAK;
    }
  });
  if (!hasAlias) {
    visit(doc, {
      Map: (_key, map) => {
        map.items.sort((a, b) => {
          const x = keyOf(a);
          const y = keyOf(b);
          return x < y ? -1 : x > y ? 1 : 0;
        });
      }
    });
    return { sorted: true, adjusted: 0 };
  }

  const scan = scanAnchors(doc);
  const saved: Array<[YAMLMap, Pair[]]> = [];
  let adjusted = 0;
  for (const map of scan.maps) {
    const original = map.items.slice() as Pair[];
    saved.push([map, original]);
    const count = original.length;
    if (count < 2) continue;
    const keys = original.map(keyOf);
    const order = original.map((_, i) => i).sort((i, j) => (keys[i]! < keys[j]! ? -1 : keys[i]! > keys[j]! ? 1 : i - j));

    // deps[i] lists the entries that define an anchor which entry i (anywhere inside it) uses.
    const starts = original.map((pair) => scan.at.get(pair) ?? 0);
    const entryAt = (position: number): number => {
      let lo = 0;
      let hi = count - 1;
      while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if (starts[mid]! <= position) lo = mid;
        else hi = mid - 1;
      }
      return lo;
    };
    const from = scan.at.get(map) ?? 0;
    const to = scan.end.get(map) ?? 0;
    let low = 0;
    let high = scan.aliases.length;
    while (low < high) {
      const mid = (low + high) >> 1;
      if ((scan.at.get(scan.aliases[mid]) ?? 0) < from) low = mid + 1;
      else high = mid;
    }
    const deps: number[][] = [];
    for (let k = low; k < scan.aliases.length; k++) {
      const alias = scan.aliases[k]!;
      const a = scan.at.get(alias) ?? 0;
      if (a >= to) break;
      const target = scan.target.get(alias);
      const t = target === undefined ? -1 : (scan.at.get(target) ?? -1);
      if (t <= from || t >= a) continue; // defined outside this mapping (or inside the alias's own entry): nothing to keep in order here
      const user = entryAt(a);
      const definer = entryAt(t);
      if (user !== definer) (deps[user] ??= []).push(definer);
    }

    let result = order;
    if (deps.length > 0) {
      const rank = new Int32Array(count);
      order.forEach((entry, position) => void (rank[entry] = position));
      const state = new Uint8Array(count); // 0 not placed, 1 on the stack, 2 placed
      const next = new Int32Array(count);
      const placed: number[] = [];
      for (const list of deps) list?.sort((x, y) => rank[x]! - rank[y]!);
      for (const first of order) {
        if (state[first] !== 0) continue;
        const stack = [first];
        state[first] = 1;
        while (stack.length > 0) {
          const top = stack[stack.length - 1]!;
          const needs = deps[top];
          let descended = false;
          while (needs && next[top]! < needs.length) {
            const d = needs[next[top]!++]!;
            if (state[d] === 0) {
              state[d] = 1;
              stack.push(d);
              descended = true;
              break;
            }
          }
          if (descended) continue;
          stack.pop();
          state[top] = 2;
          placed.push(top);
        }
      }
      result = placed;
      if (result.some((entry, position) => entry !== order[position])) adjusted++;
    }
    map.items = result.map((i) => original[i]!);
  }

  // Safety net: every alias must still find the very anchor it found before.
  const after = scanAnchors(doc);
  const same = after.aliases.length === scan.aliases.length && after.aliases.every((alias) => after.target.get(alias) === scan.target.get(alias));
  if (!same) {
    for (const [map, items] of saved) map.items = items;
    return { sorted: false, adjusted: 0 };
  }
  return { sorted: true, adjusted };
}

/**
 * The library writes numbers, booleans and null from their parsed value, which turns 0123 into 123, 12345678901234567890
 * into 12345678901234567000 and ~ into null. A formatter must not touch values, so each of them is swapped for a harmless
 * word before writing; `restoreSpelling` puts the original text back afterwards.
 */
function keepSpelling(doc: Document.Parsed, token: string, originals: string[]): void {
  visit(doc, {
    Scalar: (_key, node) => {
      const v = node.value;
      const plain = node.type === undefined || node.type === 'PLAIN';
      const literal = typeof v === 'number' || typeof v === 'bigint' || typeof v === 'boolean' || v === null;
      if (!plain || node.tag !== undefined || !literal || typeof node.source !== 'string' || node.source === '') return;
      node.value = `${token}${originals.length}${token}`;
      node.format = undefined;
      node.minFractionDigits = undefined;
      originals.push(node.source);
    }
  });
}

export function formatYaml(input: string, o: YamlFormatOptions): YamlFormat {
  const parsed = parse(input, {});
  if (!parsed.ok) return parsed;
  if (parsed.docs.length === 0) {
    // Only whitespace and comments: keep the comments, tidy the line ends.
    const text = input
      .replace(/^﻿/, '')
      .split(/\r\n?|\n/)
      .map((line) => line.trimEnd())
      .join('\n')
      .replace(/^\n+/, '')
      .replace(/\n+$/, '');
    return { ok: true, text: text ? `${text}\n` : '', documents: 0, notes: [] };
  }
  let token = '__yamlfmt__';
  while (input.includes(token)) token += '_';
  const originals: string[] = [];
  const pieces: string[] = [];
  const notes = [...parsed.notes];
  let kept = 0;
  let unsorted = 0;
  try {
    parsed.docs.forEach((doc, index) => {
      if (o.sortKeys) {
        const outcome = sortMaps(doc);
        if (!outcome.sorted) unsorted++;
        kept += outcome.adjusted;
      }
      if (o.blockStyle) {
        visit(doc, {
          Map: (_key, node) => void (node.flow = false),
          Seq: (_key, node) => void (node.flow = false)
        });
      }
      keepSpelling(doc, token, originals);
      let text = doc.toString({ indent: o.indent, indentSeq: o.indentSeq, lineWidth: o.lineWidth, flowCollectionPadding: false });
      // A document that holds only comments is written with a stray leading space.
      if (doc.contents === null) text = text.replace(/^ (?=#)/gm, '');
      if (index > 0 && !text.startsWith('---')) text = `---\n${text}`;
      pieces.push(text);
    });
  } catch (error) {
    return unexpected(error);
  }
  const joined = pieces.join('');
  const text = originals.length === 0 ? joined : joined.replace(new RegExp(`${token}(\\d+)${token}`, 'g'), (_all, i: string) => originals[Number(i)] ?? '');
  if (unsorted > 0) {
    notes.push({
      kind: 'warning',
      text: `The keys were left in their original order${parsed.docs.length > 1 ? ` in ${unsorted === 1 ? 'one document' : `${unsorted} documents`}` : ''}: the same anchor name (&name) is defined more than once, so sorting would make an alias (*name) point at a different value. Give each anchor its own name to sort this file.`
    });
  }
  if (kept > 0) {
    notes.push({
      kind: 'info',
      text: `Keys are sorted A–Z, except in ${kept === 1 ? 'one mapping' : `${kept} mappings`} where an entry that defines an anchor (&name) stays in front of the entries that use it: YAML needs an anchor to come before its aliases (*name).`
    });
  }
  return { ok: true, text, documents: parsed.docs.length, notes };
}

/* ------------------------------------------------------------------------------------------------ YAML → JSON */

export interface YamlToJsonOptions {
  indent: number | '\t' | 0;
  sortKeys: boolean;
  /** Resolve `<<: *anchor` merge keys (YAML 1.1 behaviour used by docker-compose, Ansible and many CI files). */
  merge: boolean;
}
export type YamlToJson = { ok: true; json: string; documents: number; notes: YamlNote[] } | { ok: false; error: YamlError };

class ConvertFailure extends Error {
  hint?: string;
  constructor(message: string, hint?: string) {
    super(message);
    this.hint = hint;
  }
}

interface Stats {
  nonFinite: number;
  duplicateKeys: number;
  complexKeys: number;
  binary: number;
  values: number;
}
interface Context {
  stats: Stats;
  /** Objects on the path from the root to the value being converted; meeting one again means a recursive alias. */
  ancestors: Set<object>;
}

const str = (s: string): JsonNode => ({ kind: 'string', raw: JSON.stringify(s), value: s });

function base64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

function keyText(key: unknown, ctx: Context): string {
  if (typeof key === 'string') return key;
  if (key === null || key === undefined) return 'null';
  if (key instanceof ExactFloat) return jsonNumber(key.text);
  if (typeof key === 'object' && !(key instanceof Date)) {
    ctx.stats.complexKeys++;
    return minifyJson(toJsonNode(key, { stats: ctx.stats, ancestors: new Set() }));
  }
  return String(key instanceof Date ? key.toISOString() : key);
}

function toJsonNode(value: unknown, ctx: Context): JsonNode {
  if (++ctx.stats.values > YAML_MAX_VALUES) {
    throw new ConvertFailure(
      `Once its aliases are expanded this YAML holds more than ${YAML_MAX_VALUES.toLocaleString('en-US')} values, so it is not converted`,
      'JSON has no aliases, so every *alias becomes a full copy. A “billion laughs” pattern makes a small file describe a huge one. Use each large anchor fewer times.'
    );
  }
  if (value === null || value === undefined) return { kind: 'null' };
  switch (typeof value) {
    case 'boolean':
      return { kind: 'boolean', value };
    case 'string':
      return str(value);
    case 'bigint':
      return { kind: 'number', raw: value.toString() };
    case 'number':
      if (!Number.isFinite(value)) {
        ctx.stats.nonFinite++;
        return { kind: 'null' };
      }
      return { kind: 'number', raw: String(value) };
    case 'object':
      break;
    default:
      return str(String(value));
  }
  const obj = value as object;
  if (obj instanceof ExactFloat) return { kind: 'number', raw: jsonNumber(obj.text) };
  if (obj instanceof Date) return str(obj.toISOString());
  if (obj instanceof Uint8Array) {
    ctx.stats.binary++;
    return str(base64(obj));
  }
  if (ctx.ancestors.has(obj)) throw new ConvertFailure('This YAML contains an alias that refers to a structure containing itself', 'JSON cannot represent a recursive structure. Remove the alias that points back to one of its own parents.');
  ctx.ancestors.add(obj);
  try {
    if (obj instanceof Map) {
      const entries: JsonEntry[] = [];
      const index = new Map<string, number>();
      for (const [k, v] of obj) {
        const key = keyText(k, ctx);
        const entry: JsonEntry = { key, keyRaw: JSON.stringify(key), value: toJsonNode(v, ctx) };
        const at = index.get(key);
        if (at !== undefined) {
          ctx.stats.duplicateKeys++;
          entries[at] = entry;
        } else {
          index.set(key, entries.length);
          entries.push(entry);
        }
      }
      return { kind: 'object', entries };
    }
    if (Array.isArray(obj) || obj instanceof Set) return { kind: 'array', items: [...(obj as Iterable<unknown>)].map((v) => toJsonNode(v, ctx)) };
    return str(String(obj));
  } finally {
    ctx.ancestors.delete(obj);
  }
}

/** Plain yes/no/on/off values: text in YAML 1.2, booleans for YAML 1.1 parsers. Counts values, not keys. */
function countYaml11Words(docs: DocList): number {
  let count = 0;
  for (const doc of docs) {
    if (doc.directives?.yaml.version === '1.1') continue;
    visit(doc, {
      Scalar: (key, node) => {
        if (key !== 'key' && node.type === 'PLAIN' && typeof node.value === 'string' && /^(?:yes|no|on|off)$/i.test(node.value)) count++;
      }
    });
  }
  return count;
}

export function yamlToJson(input: string, o: YamlToJsonOptions): YamlToJson {
  const parsed = parse(input, { merge: o.merge, bigint: true, exactFloats: true });
  if (!parsed.ok) return parsed;
  const stats: Stats = { nonFinite: 0, duplicateKeys: 0, complexKeys: 0, binary: 0, values: 0 };
  const notes = [...parsed.notes];
  let root: JsonNode;
  try {
    // The library's own alias limit is switched off: it counts references, not the size of what they expand to.
    // `toJsonNode` enforces a limit on the values actually produced instead.
    const nodes = parsed.docs.map((d) => toJsonNode(d.toJS({ mapAsMap: true, maxAliasCount: -1 }), { stats, ancestors: new Set() }));
    root = nodes.length === 0 ? { kind: 'null' } : nodes.length === 1 ? (nodes[0] as JsonNode) : { kind: 'array', items: nodes };
  } catch (error) {
    if (error instanceof ConvertFailure) return { ok: false, error: { message: error.message, hint: error.hint, code: 'CONVERT' } };
    return unexpected(error);
  }
  if (parsed.docs.length === 0) notes.push({ kind: 'info', text: 'The input holds no data (it is empty or only comments), so the result is null.' });
  if (parsed.docs.length > 1) notes.push({ kind: 'info', text: `The input has ${parsed.docs.length} YAML documents (separated by ---), so the JSON result is an array with one item per document.` });
  const words = countYaml11Words(parsed.docs);
  if (words > 0) notes.push({ kind: 'info', text: `${words} plain value${words === 1 ? '' : 's'} written as yes, no, on or off ${words === 1 ? 'is' : 'are'} read as text (YAML 1.2). Parsers that follow YAML 1.1, such as PyYAML, Ansible and docker-compose, read ${words === 1 ? 'it' : 'them'} as booleans.` });
  if (stats.nonFinite > 0) notes.push({ kind: 'warning', text: `${stats.nonFinite} value${stats.nonFinite === 1 ? ' is' : 's are'} .inf, -.inf or .nan, which JSON cannot represent; written as null.` });
  if (stats.binary > 0) notes.push({ kind: 'info', text: `${stats.binary} !!binary value${stats.binary === 1 ? '' : 's'} written as base64 text.` });
  if (stats.duplicateKeys > 0) notes.push({ kind: 'warning', text: `${stats.duplicateKeys} key${stats.duplicateKeys === 1 ? '' : 's'} became identical text after conversion (for example 1 and "1"); the last value was kept.` });
  if (stats.complexKeys > 0) notes.push({ kind: 'warning', text: `${stats.complexKeys} mapping key${stats.complexKeys === 1 ? ' is' : 's are'} a list or mapping; JSON keys must be text, so ${stats.complexKeys === 1 ? 'it was' : 'they were'} written as JSON text.` });
  const json = o.indent === 0 ? minifyJson(root, o.sortKeys) : printJson(root, { indent: o.indent, sortKeys: o.sortKeys });
  return { ok: true, json, documents: parsed.docs.length, notes };
}

/* ------------------------------------------------------------------------------------------------ JSON → YAML */

export interface JsonToYamlOptions {
  indent: 2 | 4;
  indentSeq: boolean;
  sortKeys: boolean;
  lineWidth: number;
  /** Put quotes around strings that YAML 1.1 parsers read as something else: yes, no, on, off, y, n, 1:30, dates… */
  quoteAmbiguous: boolean;
}
export type JsonToYaml =
  | { ok: true; text: string; notes: YamlNote[] }
  | { ok: false; error: { message: string; hint?: string; line?: number; column?: number; offset?: number } };

const YAML11_WORD = /^(?:y|n|yes|no|on|off)$/i;
const SEXAGESIMAL = /^[-+]?(?:0|[1-9][0-9_]*)(?::[0-5]?[0-9])+(?:\.[0-9_]*)?$/;
const TIMESTAMP = /^\d{4}-\d\d?-\d\d?(?:(?:[Tt]|[ \t]+)\d\d?:\d\d:\d\d(?:\.\d*)?(?:[ \t]*(?:Z|[-+]\d\d?(?::\d\d)?))?)?$/;
const UNDERSCORED_NUMBER = /^[-+]?(?:[0-9][0-9_]*\.?[0-9_]*|0[bB][01_]+|0[xX][0-9a-fA-F_]+)$/;
const YAML11_SYMBOL = /^(?:<<|=)$/;
const LINE_SEPARATORS = /[\u0085\u2028\u2029]/;
const INTEGER = /^-?\d+$/;

/** True when a YAML 1.1 parser would read this text as something other than a string, or as a line break. */
function ambiguousInYaml11(text: string): boolean {
  return YAML11_WORD.test(text) || SEXAGESIMAL.test(text) || TIMESTAMP.test(text) || YAML11_SYMBOL.test(text) || (text.includes('_') && UNDERSCORED_NUMBER.test(text)) || LINE_SEPARATORS.test(text);
}

/** The digits that carry the value of a numeric literal: no sign, point, exponent, leading or trailing zeros. */
function significantDigits(literal: string): string {
  return (literal.toLowerCase().split('e')[0] ?? '').replace(/^-/, '').replace('.', '').replace(/^0+/, '').replace(/0+$/, '');
}

export function jsonToYaml(input: string, o: JsonToYamlOptions): JsonToYaml {
  const parsed = parseJson(input);
  if (!parsed.ok) return { ok: false, error: { message: parsed.error.message, hint: parsed.error.hint, line: parsed.error.line, column: parsed.error.column, offset: parsed.error.offset } };
  const notes: YamlNote[] = [];
  let rounded = 0;
  let outOfRange = 0;
  let duplicates = 0;

  const build = (node: JsonNode): unknown => {
    switch (node.kind) {
      case 'null':
        return null;
      case 'boolean':
        return node.value;
      case 'string':
        return node.value;
      case 'number': {
        if (INTEGER.test(node.raw)) {
          const n = Number(node.raw);
          return Number.isSafeInteger(n) ? n : BigInt(node.raw);
        }
        const n = Number(node.raw);
        if (!Number.isFinite(n)) {
          // Too large for a 64-bit float (for example 1e999): keep the text as it is.
          outOfRange++;
          return node.raw;
        }
        if (significantDigits(node.raw) !== significantDigits(String(n))) {
          rounded++;
          return n;
        }
        // 1.0 and 2.50 stay floats with their trailing zeros instead of turning into the integers 1 and 2.5.
        const fraction = /^-?\d+\.(\d+)$/.exec(node.raw)?.[1];
        if (fraction && !String(n).includes('e')) {
          const scalar = new Scalar(n);
          scalar.minFractionDigits = fraction.length;
          return scalar;
        }
        return n;
      }
      case 'array':
        return node.items.map(build);
      case 'object': {
        const map = new Map<string, unknown>();
        for (const e of node.entries) {
          if (map.has(e.key)) duplicates++;
          map.set(e.key, build(e.value));
        }
        return map;
      }
    }
  };

  let doc: Document;
  try {
    doc = new Document(build(parsed.node), { sortMapEntries: o.sortKeys });
    if (o.quoteAmbiguous) {
      visit(doc, {
        Scalar: (_key, node) => {
          if (typeof node.value === 'string' && ambiguousInYaml11(node.value)) node.type = Scalar.QUOTE_DOUBLE;
        }
      });
    }
  } catch (error) {
    const failure = unexpected(error);
    return { ok: false, error: { message: failure.error.message, hint: failure.error.hint } };
  }
  if (duplicates > 0) notes.push({ kind: 'warning', text: `${duplicates} duplicate key${duplicates === 1 ? '' : 's'} in the JSON: YAML cannot repeat a key, so only the last value of each is kept.` });
  if (rounded > 0) notes.push({ kind: 'warning', text: `${rounded} decimal number${rounded === 1 ? ' has' : 's have'} more precision than a 64-bit float holds and ${rounded === 1 ? 'was' : 'were'} rounded. Integers of any size are written exactly.` });
  if (outOfRange > 0) notes.push({ kind: 'warning', text: `${outOfRange} number${outOfRange === 1 ? ' is' : 's are'} outside the range of a 64-bit float (for example 1e999) and ${outOfRange === 1 ? 'was' : 'were'} written as quoted text.` });
  for (const w of parsed.warnings) if (w.kind !== 'duplicate-key') notes.push({ kind: 'warning', text: w.message });
  try {
    let text = doc.toString({ indent: o.indent, indentSeq: o.indentSeq, lineWidth: o.lineWidth, flowCollectionPadding: false });
    // The library writes these three line-break characters as they are, even inside double quotes. A YAML 1.1 parser
    // would take them for line ends, so they are written as escapes. Strings that hold them are always double-quoted.
    if (o.quoteAmbiguous) text = text.replace(/\u0085/g, '\\N').replace(/\u2028/g, '\\L').replace(/\u2029/g, '\\P');
    return { ok: true, text, notes };
  } catch (error) {
    const failure = unexpected(error);
    return { ok: false, error: { message: failure.error.message, hint: failure.error.hint } };
  }
}
