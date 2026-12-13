/** Position helpers for error messages: character index → line/column, a short excerpt with a caret, and unpaired-surrogate detection. */

export function positionAt(text: string, index: number): { line: number; column: number } {
  const end = Math.min(Math.max(index, 0), text.length);
  let line = 1;
  let lineStart = 0;
  for (let i = text.indexOf('\n'); i !== -1 && i < end; i = text.indexOf('\n', i + 1)) {
    line++;
    lineStart = i + 1;
  }
  return { line, column: end - lineStart + 1 };
}

/** The offending line (shortened around the error) with a caret underneath, e.g. `2 | foo %zz bar` / `  |     ^`. */
export function frameAt(text: string, index: number, width = 72): string {
  const { line, column } = positionAt(text, index);
  const raw = (text.split('\n')[line - 1] ?? '').replace(/\r$/, '').replace(/\t/g, ' ');
  const start = Math.max(0, Math.min(column - 1 - Math.floor(width / 2), Math.max(0, raw.length - width)));
  const before = start > 0 ? '…' : '';
  const after = start + width < raw.length ? '…' : '';
  const label = String(line);
  return `${label} | ${before}${raw.slice(start, start + width)}${after}\n${' '.repeat(label.length)} | ${' '.repeat(before.length + column - 1 - start)}^`;
}

const LONE_SURROGATE = /[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/;

/** Index of the first unpaired UTF-16 surrogate, or -1. Such text has no UTF-8 form. */
export function findLoneSurrogate(text: string): number {
  return text.search(LONE_SURROGATE);
}
