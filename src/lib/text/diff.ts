/** Text comparison built on the `diff` package, with the row model the UI needs (line numbers, added/removed/unchanged). */
import { createTwoFilesPatch, diffArrays, diffChars, diffWords, diffWordsWithSpace } from 'diff';

export type DiffMode = 'lines' | 'words' | 'chars';
export type DiffKind = 'same' | 'add' | 'del';

export interface DiffOptions {
  mode: DiffMode;
  ignoreCase?: boolean;
  /** Lines mode: ignore differences in spaces and tabs. Words mode: ignore whitespace entirely. */
  ignoreWhitespace?: boolean;
}

export interface DiffPart {
  kind: DiffKind;
  text: string;
}

export interface DiffRow {
  kind: DiffKind;
  oldNo?: number;
  newNo?: number;
  text: string;
}

export interface DiffOutput {
  parts: DiffPart[];
  /** Only for line mode. */
  rows: DiffRow[];
  added: number;
  removed: number;
  unchanged: number;
  identical: boolean;
}

const normalizeEol = (s: string): string => s.replace(/\r\n?/g, '\n');
const withFinalNewline = (s: string): string => (s === '' || s.endsWith('\n') ? s : `${s}\n`);

const toLines = (s: string): string[] => {
  const text = normalizeEol(s);
  if (text === '') return [];
  const lines = text.split('\n');
  if (lines[lines.length - 1] === '') lines.pop();
  return lines;
};

/** Returns null when the texts are so different that the comparison was stopped to keep the page responsive. */
export function computeDiff(original: string, modified: string, { mode, ignoreCase = false, ignoreWhitespace = false }: DiffOptions): DiffOutput | null {
  const limits = { timeout: 3000 };
  const parts: DiffPart[] = [];
  const rows: DiffRow[] = [];
  let added = 0;
  let removed = 0;
  let unchanged = 0;

  if (mode === 'lines') {
    // Whole lines are compared with a comparator, so whitespace inside a line can be ignored too (like `diff -w`)
    const normalize = (line: string): string => {
      const t = ignoreWhitespace ? line.replace(/\s+/g, ' ').trim() : line;
      return ignoreCase ? t.toLowerCase() : t;
    };
    const raw = diffArrays(toLines(original), toLines(modified), { comparator: (l: string, r: string) => normalize(l) === normalize(r), ...limits });
    if (!raw) return null;
    let oldNo = 1;
    let newNo = 1;
    for (const change of raw) {
      const kind: DiffKind = change.added ? 'add' : change.removed ? 'del' : 'same';
      parts.push({ kind, text: change.value.map((l) => `${l}\n`).join('') });
      for (const text of change.value) {
        if (kind === 'add') {
          rows.push({ kind, newNo: newNo++, text });
          added++;
        } else if (kind === 'del') {
          rows.push({ kind, oldNo: oldNo++, text });
          removed++;
        } else {
          rows.push({ kind, oldNo: oldNo++, newNo: newNo++, text });
          unchanged++;
        }
      }
    }
  } else {
    const a = normalizeEol(original);
    const b = normalizeEol(modified);
    const raw = mode === 'words' ? (ignoreWhitespace ? diffWords : diffWordsWithSpace)(a, b, { ignoreCase, ...limits }) : diffChars(a, b, { ignoreCase, ...limits });
    if (!raw) return null;
    const size = (text: string): number => (mode === 'words' ? text.split(/\s+/).filter(Boolean).length : [...text].length);
    for (const change of raw) {
      const kind: DiffKind = change.added ? 'add' : change.removed ? 'del' : 'same';
      parts.push({ kind, text: change.value });
      if (kind === 'add') added += size(change.value);
      else if (kind === 'del') removed += size(change.value);
      else unchanged += size(change.value);
    }
  }
  return { parts, rows, added, removed, unchanged, identical: parts.every((p) => p.kind === 'same') };
}

/**
 * A unified diff (the format used by `git diff` and `patch`) listing the exact differences.
 * Returns `null` when it takes longer than `timeoutMs`: very different texts are quadratic, and this runs on the page's main thread.
 */
export function unifiedPatch(original: string, modified: string, names: { original: string; modified: string } = { original: 'original.txt', modified: 'modified.txt' }, context = 3, timeoutMs = 10_000): string | null {
  const patch = createTwoFilesPatch(names.original, names.modified, withFinalNewline(normalizeEol(original)), withFinalNewline(normalizeEol(modified)), '', '', { context, timeout: timeoutMs });
  return patch ?? null;
}

/** Pairs consecutive removed and added runs so they can be shown side by side. */
export interface SideBySideRow {
  left?: DiffRow;
  right?: DiffRow;
}

export function toSideBySide(rows: DiffRow[]): SideBySideRow[] {
  const out: SideBySideRow[] = [];
  for (let i = 0; i < rows.length; ) {
    const row = rows[i] as DiffRow;
    if (row.kind === 'same') {
      out.push({ left: row, right: row });
      i++;
      continue;
    }
    const dels: DiffRow[] = [];
    const adds: DiffRow[] = [];
    while (i < rows.length && (rows[i] as DiffRow).kind === 'del') dels.push(rows[i++] as DiffRow);
    while (i < rows.length && (rows[i] as DiffRow).kind === 'add') adds.push(rows[i++] as DiffRow);
    const n = Math.max(dels.length, adds.length);
    for (let k = 0; k < n; k++) out.push({ left: dels[k], right: adds[k] });
  }
  return out;
}
