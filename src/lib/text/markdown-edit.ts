/**
 * Pure helpers behind the Markdown editor toolbar.
 *
 * Every action returns ONE text edit (replace `from..to` with `insert`) plus the selection to restore afterwards.
 * The editor applies that edit through the browser's own undo history, so Ctrl+Z still works after a toolbar click.
 * Toggle actions (bold, italic, strike, code, quote and the three list kinds) undo themselves when applied twice.
 */

export type MarkdownAction = 'bold' | 'italic' | 'strike' | 'code' | 'link' | 'heading' | 'quote' | 'bullets' | 'numbers' | 'tasks' | 'codeblock' | 'table' | 'rule';

export interface TextEdit {
  from: number;
  to: number;
  insert: string;
  selectStart: number;
  selectEnd: number;
}

/** Placeholder words the toolbar inserts into the document. The page passes them in the reader's language. */
export interface EditLabels {
  text: string;
  code: string;
  column: string;
  cell: string;
}

export const DEFAULT_LABELS: EditLabels = { text: 'text', code: 'code', column: 'Column', cell: 'Cell' };

export function applyEdit(value: string, edit: TextEdit): string {
  return value.slice(0, edit.from) + edit.insert + value.slice(edit.to);
}

// A "word" for the caret-without-selection case. Marks (\p{M}) matter: Bangla vowel signs and conjuncts are combining marks.
const WORD_CHAR = /[\p{L}\p{M}\p{N}_]/u;

function expandToWord(value: string, start: number, end: number): [number, number] {
  if (start !== end) return [start, end];
  let s = start;
  let e = end;
  while (s > 0 && WORD_CHAR.test(value.charAt(s - 1))) s--;
  while (e < value.length && WORD_CHAR.test(value.charAt(e))) e++;
  return [s, e];
}

function starsBefore(value: string, index: number): number {
  let n = 0;
  while (index - n - 1 >= 0 && value.charAt(index - n - 1) === '*') n++;
  return n;
}

function starsAfter(value: string, index: number): number {
  let n = 0;
  while (index + n < value.length && value.charAt(index + n) === '*') n++;
  return n;
}

/** Bold and italic share the asterisk, so `***x***` is both. A run of k asterisks means: k odd → italic, k ≥ 2 → bold. */
function emphasis(value: string, rawStart: number, rawEnd: number, kind: 'bold' | 'italic', labels: EditLabels): TextEdit {
  const [start, end] = expandToWord(value, rawStart, rawEnd);
  const selected = value.slice(start, end);
  const onlyStars = /^\*+$/.test(selected);
  const innerLead = onlyStars ? 0 : (/^\*+/.exec(selected)?.[0].length ?? 0);
  const innerTrail = onlyStars ? 0 : (/\*+$/.exec(selected)?.[0].length ?? 0);
  const outerLead = starsBefore(value, start);
  const outerTrail = starsAfter(value, end);
  const lead = outerLead + innerLead;
  const trail = outerTrail + innerTrail;

  if (lead === 0 || lead !== trail) {
    const mark = kind === 'bold' ? '**' : '*';
    const text = selected || labels.text;
    return { from: start, to: end, insert: mark + text + mark, selectStart: start + mark.length, selectEnd: start + mark.length + text.length };
  }

  const next = kind === 'bold' ? (lead >= 2 ? lead - 2 : lead + 2) : lead % 2 === 1 ? lead - 1 : lead + 1;
  const from = start - outerLead;
  const to = end + outerTrail;
  const content = value.slice(start + innerLead, end - innerTrail);
  const mark = '*'.repeat(next);
  return { from, to, insert: mark + content + mark, selectStart: from + next, selectEnd: from + next + content.length };
}

/** Strike-through (~~) and inline code (`): the marker is added around the selection, or removed when it is already there. */
function toggleMarker(value: string, rawStart: number, rawEnd: number, mark: string, placeholder: string): TextEdit {
  const [start, end] = expandToWord(value, rawStart, rawEnd);
  const selected = value.slice(start, end);
  const m = mark.length;
  if (start >= m && value.slice(start - m, start) === mark && value.slice(end, end + m) === mark) {
    return { from: start - m, to: end + m, insert: selected, selectStart: start - m, selectEnd: end - m };
  }
  if (selected.length >= 2 * m && selected.startsWith(mark) && selected.endsWith(mark)) {
    const inner = selected.slice(m, selected.length - m);
    return { from: start, to: end, insert: inner, selectStart: start, selectEnd: start + inner.length };
  }
  const text = selected || placeholder;
  return { from: start, to: end, insert: mark + text + mark, selectStart: start + m, selectEnd: start + m + text.length };
}

function link(value: string, rawStart: number, rawEnd: number, labels: EditLabels): TextEdit {
  const [start, end] = expandToWord(value, rawStart, rawEnd);
  const selected = value.slice(start, end);
  if (/^(?:https?:\/\/|mailto:)\S+$/i.test(selected)) {
    const text = labels.text;
    return { from: start, to: end, insert: `[${text}](${selected})`, selectStart: start + 1, selectEnd: start + 1 + text.length };
  }
  const text = selected || labels.text;
  const url = 'https://';
  const urlStart = start + 1 + text.length + 2;
  return { from: start, to: end, insert: `[${text}](${url})`, selectStart: urlStart, selectEnd: urlStart + url.length };
}

// ---- line-based actions -------------------------------------------------------------------------------------------

/** Whole lines touched by the selection. A selection that ends right after a line break does not include the next line. */
function lineBlock(value: string, start: number, end: number): { from: number; to: number; lines: string[] } {
  const from = start === 0 ? 0 : value.lastIndexOf('\n', start - 1) + 1;
  const lastChar = end > start && value.charAt(end - 1) === '\n' ? end - 1 : end;
  const nl = value.indexOf('\n', lastChar);
  const to = nl === -1 ? value.length : nl;
  return { from, to, lines: value.slice(from, to).split('\n') };
}

function blockEdit(from: number, original: string, lines: string[], collapsed: boolean): TextEdit {
  const insert = lines.join('\n');
  const to = from + original.length;
  return collapsed ? { from, to, insert, selectStart: from + insert.length, selectEnd: from + insert.length } : { from, to, insert, selectStart: from, selectEnd: from + insert.length };
}

const HEADING = /^\s{0,3}#{1,6}\s+/;
const QUOTE = /^\s{0,3}>[ \t]?/;
const LIST_MARKER = /^(\s*)(?:[-*+]|\d{1,9}[.)])\s+(?:\[[ xX]\]\s+)?/;

type ListKind = 'task' | 'bullet' | 'number' | 'none';

function listKind(line: string): ListKind {
  if (/^\s*[-*+]\s+\[[ xX]\]\s/.test(line)) return 'task';
  if (/^\s*[-*+]\s/.test(line)) return 'bullet';
  if (/^\s*\d{1,9}[.)]\s/.test(line)) return 'number';
  return 'none';
}

function heading(lines: string[]): string[] {
  const level = /^\s{0,3}(#{1,6})\s/.exec(lines[0] ?? '')?.[1].length ?? 0;
  // none → H1 → H2 → H3 → H4 → none
  const next = level === 0 ? 1 : level >= 4 ? 0 : level + 1;
  return lines.map((line) => {
    if (line.trim() === '' && lines.length > 1) return line;
    const text = line.replace(HEADING, '');
    return next === 0 ? text : `${'#'.repeat(next)} ${text}`;
  });
}

function quote(lines: string[]): string[] {
  const filled = lines.filter((l) => l.trim() !== '');
  const allQuoted = filled.length > 0 && filled.every((l) => QUOTE.test(l));
  if (allQuoted) return lines.map((l) => l.replace(QUOTE, ''));
  return lines.map((l) => (l.trim() === '' ? (lines.length > 1 ? '>' : '> ') : `> ${l}`));
}

function list(lines: string[], kind: Exclude<ListKind, 'none'>): string[] {
  const filled = lines.filter((l) => l.trim() !== '');
  const remove = filled.length > 0 && filled.every((l) => listKind(l) === kind);
  let n = 0;
  return lines.map((line) => {
    if (line.trim() === '' && lines.length > 1) return line;
    const m = LIST_MARKER.exec(line);
    const indent = m ? (m[1] ?? '') : (/^\s*/.exec(line)?.[0] ?? '');
    const rest = m ? line.slice(m[0].length) : line.slice(indent.length);
    if (remove) return indent + rest;
    n++;
    const prefix = kind === 'task' ? '- [ ] ' : kind === 'bullet' ? '- ' : `${n}. `;
    return indent + prefix + rest;
  });
}

// ---- block insertion ----------------------------------------------------------------------------------------------

function newlinesAtEnd(text: string): number {
  let n = 0;
  while (n < text.length && text.charAt(text.length - 1 - n) === '\n') n++;
  return n;
}

function newlinesAtStart(text: string): number {
  let n = 0;
  while (n < text.length && text.charAt(n) === '\n') n++;
  return n;
}

/** Inserts `block` so that it is separated from the text around it by `gap` line breaks (2 = one blank line). */
function insertBlock(value: string, start: number, end: number, block: string, gap: 1 | 2): { edit: Omit<TextEdit, 'selectStart' | 'selectEnd'>; blockStart: number } {
  const before = value.slice(0, start);
  const after = value.slice(end);
  const needBefore = before === '' ? 0 : Math.max(0, gap - newlinesAtEnd(before));
  const onlyBreaksLeft = /^\n*$/.test(after);
  const needAfter = onlyBreaksLeft ? Math.max(0, 1 - newlinesAtStart(after)) : Math.max(0, gap - newlinesAtStart(after));
  return {
    edit: { from: start, to: end, insert: '\n'.repeat(needBefore) + block + '\n'.repeat(needAfter) },
    blockStart: start + needBefore
  };
}

function longestBacktickRun(text: string): number {
  let longest = 0;
  for (const m of text.matchAll(/`+/g)) longest = Math.max(longest, m[0].length);
  return longest;
}

function codeBlock(value: string, start: number, end: number, labels: EditLabels): TextEdit {
  const body = value.slice(start, end) || labels.code;
  const fence = '`'.repeat(Math.max(3, longestBacktickRun(body) + 1));
  const block = `${fence}\n${body}\n${fence}`;
  const { edit, blockStart } = insertBlock(value, start, end, block, 1);
  const bodyStart = blockStart + fence.length + 1;
  return { ...edit, selectStart: bodyStart, selectEnd: bodyStart + body.length };
}

function table(value: string, start: number, end: number, labels: EditLabels): TextEdit {
  const head = [1, 2, 3].map((i) => `${labels.column} ${i}`);
  const row = `| ${labels.cell} | ${labels.cell} | ${labels.cell} |`;
  const block = [`| ${head.join(' | ')} |`, '| --- | --- | --- |', row, row].join('\n');
  const { edit, blockStart } = insertBlock(value, start, end, block, 2);
  return { ...edit, selectStart: blockStart + 2, selectEnd: blockStart + 2 + head[0]!.length };
}

function rule(value: string, start: number, end: number): TextEdit {
  const { edit, blockStart } = insertBlock(value, start, end, '---', 2);
  return { ...edit, selectStart: blockStart + 3, selectEnd: blockStart + 3 };
}

/** The edit that a toolbar button makes, given the textarea's current selection. */
export function markdownEdit(value: string, selStart: number, selEnd: number, action: MarkdownAction, labels: EditLabels = DEFAULT_LABELS): TextEdit {
  const start = Math.max(0, Math.min(selStart, selEnd, value.length));
  const end = Math.min(value.length, Math.max(selStart, selEnd));
  switch (action) {
    case 'bold':
      return emphasis(value, start, end, 'bold', labels);
    case 'italic':
      return emphasis(value, start, end, 'italic', labels);
    case 'strike':
      return toggleMarker(value, start, end, '~~', labels.text);
    case 'code':
      return toggleMarker(value, start, end, '`', labels.code);
    case 'link':
      return link(value, start, end, labels);
    case 'codeblock':
      return codeBlock(value, start, end, labels);
    case 'table':
      return table(value, start, end, labels);
    case 'rule':
      return rule(value, start, end);
    default: {
      const block = lineBlock(value, start, end);
      const original = value.slice(block.from, block.to);
      const collapsed = start === end;
      const lines = action === 'heading' ? heading(block.lines) : action === 'quote' ? quote(block.lines) : list(block.lines, action === 'bullets' ? 'bullet' : action === 'numbers' ? 'number' : 'task');
      return blockEdit(block.from, original, lines, collapsed);
    }
  }
}
