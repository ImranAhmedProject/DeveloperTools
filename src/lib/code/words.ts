/**
 * A formatter may move whitespace and punctuation around, but it must never add or drop words. Counting the words of the text before
 * and after is a cheap way to notice a formatter that silently dropped code (Prettier's CSS parser does that for some broken input).
 *
 * Numbers and character references are removed first because formatters rewrite them on purpose (`1E+3` → `1e3`, `.5` → `0.5`, `&quot;` → `"`);
 * units and identifiers stay.
 */
/** Character references: Prettier turns `&quot;` inside an attribute into a plain quote (and swaps the quote style), which is the same text. */
const ENTITY = /&(?:#x[0-9a-f]+|#\d+|[a-z][a-z0-9]*);/gi;
const NUMBER = /(?<![\p{L}\p{N}_$#.])(?:0[xob][0-9a-f_]+n?|\d[\d_]*\.?\d*(?:e[+-]?\d+)?|\.\d[\d_]*(?:e[+-]?\d+)?)/giu;
const WORD = /[\p{L}_$][\p{L}\p{N}_$]*/gu;

export function wordCounts(text: string): Map<string, number> {
  const counts = new Map<string, number>();
  for (const match of text.replace(ENTITY, ' ').replace(NUMBER, ' ').toLowerCase().matchAll(WORD)) counts.set(match[0], (counts.get(match[0]) ?? 0) + 1);
  return counts;
}

export interface WordChange {
  word: string;
  before: number;
  after: number;
}

/** Words whose number of occurrences differs between `before` and `after`, most frequent first (empty when the text only moved around). */
export function changedWords(before: string, after: string): WordChange[] {
  const a = wordCounts(before);
  const b = wordCounts(after);
  const out: WordChange[] = [];
  for (const [word, n] of a) {
    const m = b.get(word) ?? 0;
    if (m !== n) out.push({ word, before: n, after: m });
  }
  for (const [word, m] of b) if (!a.has(word)) out.push({ word, before: 0, after: m });
  return out.sort((x, y) => Math.max(y.before, y.after) - Math.max(x.before, x.after) || x.word.localeCompare(y.word));
}
