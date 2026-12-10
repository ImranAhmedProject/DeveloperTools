/**
 * A small, strict JSON parser (RFC 8259) that keeps the original text of numbers and strings, so formatting never changes a value
 * (JSON.parse would turn 12345678901234567890 into 12345678901234567000 and 1.50 into 1.5). Errors carry line/column and a hint.
 */

export type JsonNode =
  | { kind: 'object'; entries: JsonEntry[] }
  | { kind: 'array'; items: JsonNode[] }
  | { kind: 'string'; raw: string; value: string }
  | { kind: 'number'; raw: string }
  | { kind: 'boolean'; value: boolean }
  | { kind: 'null' };

export interface JsonEntry {
  key: string;
  /** The key exactly as written, including its quotes. */
  keyRaw: string;
  value: JsonNode;
}

export interface JsonError {
  message: string;
  hint?: string;
  /** 0-based offset into the input. */
  offset: number;
  /** 1-based. */
  line: number;
  /** 1-based, in UTF-16 code units. */
  column: number;
}

export interface JsonWarning {
  kind: 'duplicate-key';
  message: string;
  line: number;
  column: number;
}

export type ParseResult = { ok: true; node: JsonNode; warnings: JsonWarning[] } | { ok: false; error: JsonError };

export const MAX_DEPTH = 1000;

export function positionOf(text: string, offset: number): { line: number; column: number } {
  let line = 1;
  let lineStart = 0;
  const end = Math.min(offset, text.length);
  for (let i = 0; i < end; i++) {
    if (text.charCodeAt(i) === 10) {
      line++;
      lineStart = i + 1;
    }
  }
  return { line, column: end - lineStart + 1 };
}

class ParseFailure extends Error {
  constructor(
    message: string,
    readonly offset: number,
    readonly hint?: string
  ) {
    super(message);
  }
}

const isDigit = (c: string | undefined): boolean => c !== undefined && c >= '0' && c <= '9';
const isIdentStart = (c: string | undefined): boolean => c !== undefined && /[A-Za-z_$]/.test(c);

function describe(c: string | undefined): string {
  if (c === undefined) return 'end of input';
  if (c === '\n') return 'a line break';
  if (c === '\t') return 'a tab';
  if (c === ' ') return 'a space';
  if (c === '\u00a0') return 'a non-breaking space (U+00A0)';
  if (c === '\u201c' || c === '\u201d') return `a curly quote (${c})`;
  if (c < ' ' || c === '\u2028' || c === '\u2029') return `a control character (U+${c.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0')})`;
  return `'${c}'`;
}

class Parser {
  private i = 0;
  readonly warnings: JsonWarning[] = [];

  constructor(private readonly s: string) {}

  parse(): JsonNode {
    if (this.s.charCodeAt(0) === 0xfeff) this.i = 1;
    this.skipWs();
    if (this.i >= this.s.length) throw new ParseFailure('The input is empty.', this.i, 'Paste or type some JSON.');
    const node = this.value(0);
    this.skipWs();
    if (this.i < this.s.length) {
      const c = this.s[this.i];
      if (c === ',' ) throw new ParseFailure('Unexpected ‘,’ after the end of the JSON value.', this.i, 'A JSON document holds a single value. To keep several values, wrap them in an array [ … ].');
      throw new ParseFailure(`Unexpected ${describe(c)} after the end of the JSON value.`, this.i, 'A JSON document holds a single value. Remove the extra text or wrap the values in an array [ … ].');
    }
    return node;
  }

  private skipWs(): void {
    const s = this.s;
    for (;;) {
      const c = s.charCodeAt(this.i);
      if (c === 32 || c === 9 || c === 10 || c === 13) this.i++;
      else return;
    }
  }

  private comment(): void {
    const c = this.s[this.i];
    const n = this.s[this.i + 1];
    if (c === '/' && (n === '/' || n === '*')) throw new ParseFailure('Comments are not allowed in JSON.', this.i, 'Remove the comment, or use “Try to fix” to strip comments automatically.');
  }

  private value(depth: number): JsonNode {
    if (depth > MAX_DEPTH) throw new ParseFailure(`Nesting is deeper than ${MAX_DEPTH} levels.`, this.i, 'Flatten the structure or split the document.');
    const s = this.s;
    const c = s[this.i];
    switch (c) {
      case '{':
        return this.object(depth);
      case '[':
        return this.array(depth);
      case '"':
        return this.string();
      case 't':
        return this.literal('true', { kind: 'boolean', value: true });
      case 'f':
        return this.literal('false', { kind: 'boolean', value: false });
      case 'n':
        return this.literal('null', { kind: 'null' });
      case undefined:
        throw new ParseFailure('Unexpected end of input.', this.i, 'A value is missing. Check for a missing value, closing brace } or bracket ].');
      default:
        break;
    }
    if (c === '-' || isDigit(c)) return this.number();
    if (c === "'") throw new ParseFailure('Strings must use double quotes, not single quotes.', this.i, 'Replace the single quotes with double quotes, or use “Try to fix”.');
    if (c === '\u201c' || c === '\u201d') throw new ParseFailure('Curly quotes are not valid in JSON.', this.i, 'Replace the curly quotes with straight double quotes (").');
    if (c === '/') this.comment();
    if (c === '}' || c === ']') throw new ParseFailure(`Unexpected ‘${c}’ — a value is missing.`, this.i, 'Check for a trailing comma or a missing value before this character.');
    if (c === ',') throw new ParseFailure('Unexpected ‘,’ — a value is missing before it.', this.i, 'Remove the extra comma or add the missing value.');
    if (c === ':') throw new ParseFailure('Unexpected ‘:’ — a property name is missing before it.', this.i);
    if (isIdentStart(c)) {
      const word = /^[A-Za-z_$][\w$]*/.exec(s.slice(this.i, this.i + 40))?.[0] ?? c;
      if (word === 'undefined' || word === 'NaN' || word === 'Infinity') throw new ParseFailure(`${word} is not a valid JSON value.`, this.i, 'Use null, a number or a string instead.');
      if (word === 'True' || word === 'False' || word === 'None' || word === 'Null' || word === 'TRUE' || word === 'FALSE' || word === 'NULL') throw new ParseFailure(`‘${word}’ is not valid JSON — literals must be lower-case.`, this.i, 'Use true, false or null in lower case.');
      throw new ParseFailure(`Unexpected word ‘${word}’.`, this.i, 'Text values must be wrapped in double quotes.');
    }
    if (c === '+' || c === '.') throw new ParseFailure(`A number cannot start with ‘${c}’.`, this.i, c === '+' ? 'Remove the leading plus sign.' : 'Write a leading zero, e.g. 0.5.');
    throw new ParseFailure(`Unexpected ${describe(c)}.`, this.i, c === '\u00a0' ? 'Replace it with a normal space.' : undefined);
  }

  private literal<T extends JsonNode>(word: string, node: T): T {
    if (this.s.startsWith(word, this.i)) {
      const after = this.s[this.i + word.length];
      if (after === undefined || !/[\w$]/.test(after)) {
        this.i += word.length;
        return node;
      }
    }
    const found = /^[A-Za-z_$][\w$]*/.exec(this.s.slice(this.i, this.i + 40))?.[0] ?? this.s[this.i];
    throw new ParseFailure(`Unexpected word ‘${found}’.`, this.i, `Did you mean ${word}? Text values must be wrapped in double quotes.`);
  }

  private number(): JsonNode {
    const s = this.s;
    const start = this.i;
    let j = this.i;
    if (s[j] === '-') j++;
    if (s[j] === '0') {
      j++;
      if (isDigit(s[j])) throw new ParseFailure('Numbers cannot have leading zeros.', start, 'Remove the extra zero (JSON has no octal numbers).');
      if (s[j] === 'x' || s[j] === 'X') throw new ParseFailure('Hexadecimal numbers are not valid JSON.', start, 'Write the value in decimal.');
    } else if (isDigit(s[j])) {
      while (isDigit(s[j])) j++;
    } else {
      throw new ParseFailure('A minus sign must be followed by a digit.', j, undefined);
    }
    if (s[j] === '.') {
      j++;
      if (!isDigit(s[j])) throw new ParseFailure('A decimal point must be followed by at least one digit.', j, 'Write 1.0 instead of 1.');
      while (isDigit(s[j])) j++;
    }
    if (s[j] === 'e' || s[j] === 'E') {
      j++;
      if (s[j] === '+' || s[j] === '-') j++;
      if (!isDigit(s[j])) throw new ParseFailure('An exponent must have at least one digit.', j, undefined);
      while (isDigit(s[j])) j++;
    }
    this.i = j;
    return { kind: 'number', raw: s.slice(start, j) };
  }

  /** Reads a string starting at the opening quote; returns the node with `raw` including quotes. */
  private string(): Extract<JsonNode, { kind: 'string' }> {
    const s = this.s;
    const start = this.i;
    let j = this.i + 1;
    for (;;) {
      if (j >= s.length) throw new ParseFailure('This string is never closed.', start, 'Add the closing double quote ".');
      const c = s.charCodeAt(j);
      if (c === 34) break;
      if (c === 92) {
        const e = s[j + 1];
        if (e === undefined) throw new ParseFailure('This string is never closed.', start, 'Add the closing double quote ".');
        if (e === 'u') {
          const hex = s.slice(j + 2, j + 6);
          if (!/^[0-9a-fA-F]{4}$/.test(hex)) throw new ParseFailure('Invalid \\u escape — it needs exactly four hexadecimal digits.', j, 'Example: \\u00e9');
          j += 6;
          continue;
        }
        if ('"\\/bfnrt'.includes(e)) {
          j += 2;
          continue;
        }
        throw new ParseFailure(`Invalid escape sequence ‘\\${e}’.`, j, 'Valid escapes: \\" \\\\ \\/ \\b \\f \\n \\r \\t \\uXXXX. To write a literal backslash, use \\\\.');
      }
      if (c < 32) {
        throw new ParseFailure(c === 10 ? 'A line break inside a string is not allowed.' : `A control character (U+${c.toString(16).toUpperCase().padStart(4, '0')}) inside a string must be escaped.`, j, c === 10 ? 'Write \\n for a line break inside a string.' : c === 9 ? 'Write \\t for a tab inside a string.' : undefined);
      }
      j++;
    }
    const raw = s.slice(start, j + 1);
    this.i = j + 1;
    let value: string;
    try {
      value = JSON.parse(raw) as string;
    } catch {
      throw new ParseFailure('This string contains an invalid escape sequence.', start);
    }
    return { kind: 'string', raw, value };
  }

  private object(depth: number): JsonNode {
    const s = this.s;
    const open = this.i;
    this.i++;
    const entries: JsonEntry[] = [];
    const seen = new Set<string>();
    this.skipWs();
    if (s[this.i] === '}') {
      this.i++;
      return { kind: 'object', entries };
    }
    for (;;) {
      this.skipWs();
      const c = s[this.i];
      if (c === '}') throw new ParseFailure('Trailing comma — a property is expected after the comma.', this.i, 'Remove the comma after the last property, or use “Try to fix”.');
      if (c === undefined) throw new ParseFailure('Unexpected end of input — this object is never closed.', open, 'Add the missing closing brace }.');
      if (c !== '"') {
        if (c === "'") throw new ParseFailure('Property names must use double quotes, not single quotes.', this.i, 'Replace the single quotes with double quotes, or use “Try to fix”.');
        if (c === '/') this.comment();
        if (isIdentStart(c) || isDigit(c)) throw new ParseFailure('Property names must be wrapped in double quotes.', this.i, 'Write "name": value instead of name: value, or use “Try to fix”.');
        throw new ParseFailure(`Expected a property name in double quotes but found ${describe(c)}.`, this.i);
      }
      const keyStart = this.i;
      const keyNode = this.string();
      this.skipWs();
      if (s[this.i] !== ':') {
        const f = s[this.i];
        throw new ParseFailure(`Expected ‘:’ after the property name but found ${describe(f)}.`, f === undefined ? open : this.i, 'Separate a name and its value with a colon.');
      }
      this.i++;
      this.skipWs();
      const value = this.value(depth + 1);
      if (seen.has(keyNode.value)) {
        const p = positionOf(s, keyStart);
        this.warnings.push({ kind: 'duplicate-key', message: `Duplicate key “${keyNode.value}”. Most parsers keep only the last value.`, line: p.line, column: p.column });
      }
      seen.add(keyNode.value);
      entries.push({ key: keyNode.value, keyRaw: keyNode.raw, value });
      this.skipWs();
      const d = s[this.i];
      if (d === ',') {
        this.i++;
        continue;
      }
      if (d === '}') {
        this.i++;
        return { kind: 'object', entries };
      }
      if (d === undefined) throw new ParseFailure('Unexpected end of input — this object is never closed.', open, 'Add the missing closing brace }.');
      if (d === '/') this.comment();
      if (d === ']') throw new ParseFailure('Unexpected ‘]’ — this object was opened with { and must end with }.', this.i, 'Check that brackets and braces are paired correctly.');
      throw new ParseFailure(`Expected ‘,’ or ‘}’ but found ${describe(d)}.`, this.i, d === '"' || isDigit(d) || isIdentStart(d) || d === '{' || d === '[' ? 'A comma is probably missing between two properties.' : undefined);
    }
  }

  private array(depth: number): JsonNode {
    const s = this.s;
    const open = this.i;
    this.i++;
    const items: JsonNode[] = [];
    this.skipWs();
    if (s[this.i] === ']') {
      this.i++;
      return { kind: 'array', items };
    }
    for (;;) {
      this.skipWs();
      const c = s[this.i];
      if (c === ']') throw new ParseFailure('Trailing comma — a value is expected after the comma.', this.i, 'Remove the comma after the last item, or use “Try to fix”.');
      if (c === undefined) throw new ParseFailure('Unexpected end of input — this array is never closed.', open, 'Add the missing closing bracket ].');
      items.push(this.value(depth + 1));
      this.skipWs();
      const d = s[this.i];
      if (d === ',') {
        this.i++;
        continue;
      }
      if (d === ']') {
        this.i++;
        return { kind: 'array', items };
      }
      if (d === undefined) throw new ParseFailure('Unexpected end of input — this array is never closed.', open, 'Add the missing closing bracket ].');
      if (d === '/') this.comment();
      if (d === '}') throw new ParseFailure('Unexpected ‘}’ — this array was opened with [ and must end with ].', this.i, 'Check that brackets and braces are paired correctly.');
      throw new ParseFailure(`Expected ‘,’ or ‘]’ but found ${describe(d)}.`, this.i, d === '"' || isDigit(d) || isIdentStart(d) || d === '{' || d === '[' ? 'A comma is probably missing between two items.' : undefined);
    }
  }
}

export function parseJson(text: string): ParseResult {
  const parser = new Parser(text);
  try {
    const node = parser.parse();
    return { ok: true, node, warnings: parser.warnings };
  } catch (e) {
    if (e instanceof ParseFailure) {
      const { line, column } = positionOf(text, e.offset);
      return { ok: false, error: { message: e.message, hint: e.hint, offset: e.offset, line, column } };
    }
    if (e instanceof RangeError) {
      return { ok: false, error: { message: 'The structure is too deeply nested to process.', hint: 'Flatten the structure or split the document.', offset: 0, line: 1, column: 1 } };
    }
    throw e;
  }
}

/** A small excerpt of the offending line with a caret under the error column, e.g. for the validator result. */
export function codeFrame(text: string, error: Pick<JsonError, 'line' | 'column'>, context = 1): string {
  const lines = text.split('\n');
  const from = Math.max(1, error.line - context);
  const to = Math.min(lines.length, error.line + context);
  const width = String(to).length;
  const out: string[] = [];
  for (let n = from; n <= to; n++) {
    const raw = (lines[n - 1] ?? '').replace(/\r$/, '');
    const shown = raw.length > 160 ? `${raw.slice(0, 160)}…` : raw;
    out.push(`${String(n).padStart(width)} | ${shown}`);
    if (n === error.line) out.push(`${' '.repeat(width)} | ${' '.repeat(Math.max(0, Math.min(error.column - 1, 160)))}^`);
  }
  return out.join('\n');
}
