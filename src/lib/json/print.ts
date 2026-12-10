import type { JsonEntry, JsonNode } from './parse';

export interface PrintOptions {
  /** Number of spaces, or '\t'. */
  indent: number | '\t';
  sortKeys?: boolean;
}

/** Compares keys by Unicode code point (deterministic, locale-independent). */
function compareKeys(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function entriesOf(entries: JsonEntry[], sortKeys: boolean): JsonEntry[] {
  // Array.prototype.sort is stable, so duplicate keys keep their original relative order.
  return sortKeys ? [...entries].sort((x, y) => compareKeys(x.key, y.key)) : entries;
}

export function printJson(node: JsonNode, { indent, sortKeys = false }: PrintOptions): string {
  const unit = indent === '\t' ? '\t' : ' '.repeat(Math.max(0, Math.min(8, indent)));
  const out: string[] = [];
  const walk = (n: JsonNode, level: number): void => {
    switch (n.kind) {
      case 'string':
        out.push(n.raw);
        return;
      case 'number':
        out.push(n.raw);
        return;
      case 'boolean':
        out.push(n.value ? 'true' : 'false');
        return;
      case 'null':
        out.push('null');
        return;
      case 'array': {
        if (n.items.length === 0) {
          out.push('[]');
          return;
        }
        out.push('[\n');
        n.items.forEach((item, idx) => {
          out.push(unit.repeat(level + 1));
          walk(item, level + 1);
          out.push(idx < n.items.length - 1 ? ',\n' : '\n');
        });
        out.push(`${unit.repeat(level)}]`);
        return;
      }
      case 'object': {
        if (n.entries.length === 0) {
          out.push('{}');
          return;
        }
        const entries = entriesOf(n.entries, sortKeys);
        out.push('{\n');
        entries.forEach((e, idx) => {
          out.push(`${unit.repeat(level + 1)}${e.keyRaw}: `);
          walk(e.value, level + 1);
          out.push(idx < entries.length - 1 ? ',\n' : '\n');
        });
        out.push(`${unit.repeat(level)}}`);
        return;
      }
    }
  };
  walk(node, 0);
  return out.join('');
}

export function minifyJson(node: JsonNode, sortKeys = false): string {
  const out: string[] = [];
  const walk = (n: JsonNode): void => {
    switch (n.kind) {
      case 'string':
      case 'number':
        out.push(n.raw);
        return;
      case 'boolean':
        out.push(n.value ? 'true' : 'false');
        return;
      case 'null':
        out.push('null');
        return;
      case 'array':
        out.push('[');
        n.items.forEach((item, idx) => {
          if (idx > 0) out.push(',');
          walk(item);
        });
        out.push(']');
        return;
      case 'object': {
        out.push('{');
        entriesOf(n.entries, sortKeys).forEach((e, idx) => {
          if (idx > 0) out.push(',');
          out.push(`${e.keyRaw}:`);
          walk(e.value);
        });
        out.push('}');
        return;
      }
    }
  };
  walk(node);
  return out.join('');
}

export interface JsonStats {
  rootType: 'object' | 'array' | 'string' | 'number' | 'boolean' | 'null';
  depth: number;
  objects: number;
  arrays: number;
  keys: number;
  strings: number;
  numbers: number;
  booleans: number;
  nulls: number;
}

export function jsonStats(node: JsonNode): JsonStats {
  const s: JsonStats = { rootType: node.kind, depth: 0, objects: 0, arrays: 0, keys: 0, strings: 0, numbers: 0, booleans: 0, nulls: 0 };
  const walk = (n: JsonNode, depth: number): void => {
    if (depth > s.depth) s.depth = depth;
    switch (n.kind) {
      case 'object':
        s.objects++;
        s.keys += n.entries.length;
        for (const e of n.entries) walk(e.value, depth + 1);
        return;
      case 'array':
        s.arrays++;
        for (const item of n.items) walk(item, depth + 1);
        return;
      case 'string':
        s.strings++;
        return;
      case 'number':
        s.numbers++;
        return;
      case 'boolean':
        s.booleans++;
        return;
      case 'null':
        s.nulls++;
        return;
    }
  };
  walk(node, 0);
  return s;
}
