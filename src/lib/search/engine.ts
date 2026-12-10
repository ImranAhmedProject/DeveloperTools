import type { Range, SearchHit, SearchOptions, SearchRecord, SearchType } from './types';

/**
 * Search engine: pure TypeScript, no dependencies, runs in the browser on the static index.
 *
 * Matching: every query word must match somewhere in a record (AND). A word scores by where it matches —
 * exact title word > title word prefix > title substring > keyword > category > description > body text — and the best
 * field counts most. If nothing matches, a typo-tolerant pass (edit distance ≤ 1, words of 4+ letters) runs on titles and keywords.
 */

/** Characters that separate words: everything except letters, digits and combining marks (so Bangla vowel signs stay attached). */
const SPLIT = /[^\p{L}\p{N}\p{M}]+/u;

/**
 * Lower-cases and strips Latin combining accents (U+0300–U+036F) so "résumé" finds "resume". Bangla is left as it is.
 * `map[i]` is the index in the ORIGINAL string of normalised character `i` (plus an end sentinel) — used to map highlights back.
 */
export function normalizeWithMap(s: string): { text: string; map: number[] } {
  let text = '';
  const map: number[] = [];
  let at = 0;
  for (const ch of s) {
    const piece = ch.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    for (let k = 0; k < piece.length; k++) map.push(at);
    text += piece;
    at += ch.length;
  }
  map.push(at);
  return { text, map };
}

export const normalizeText = (s: string): string => normalizeWithMap(s).text;

/** Normalised, de-duplicated words of a query or a text. */
export function tokenize(s: string): string[] {
  return Array.from(new Set(normalizeText(s).split(SPLIT).filter(Boolean)));
}

const words = (s: string | undefined): string[] => (s ? normalizeText(s).split(SPLIT).filter(Boolean) : []);

interface Prepared {
  rec: SearchRecord;
  i: number;
  t: string;
  tw: string[];
  k: string;
  kw: string[];
  c: string;
  d: string;
  x: string;
}

const cache = new WeakMap<readonly SearchRecord[], Prepared[]>();

function prepare(index: readonly SearchRecord[]): Prepared[] {
  let p = cache.get(index);
  if (!p) {
    p = index.map((rec, i) => {
      const tw = words(rec.title);
      const kw = words(rec.keywords);
      return { rec, i, t: tw.join(' '), tw, k: kw.join(' '), kw, c: words(rec.category).join(' '), d: words(rec.desc).join(' '), x: words(rec.content).join(' ') };
    });
    cache.set(index, p);
  }
  return p;
}

const TYPE_RANK: Record<SearchType, number> = { tool: 0, cheatsheet: 1, doc: 2, snippet: 3, guide: 4, resource: 5 };

const wordStart = (joined: string, tok: string): boolean => joined.startsWith(tok) || joined.includes(` ${tok}`);

/** Score of one query word against one record (0 = no match). The best field wins; further matching fields add a little. */
function scoreToken(p: Prepared, tok: string): number {
  const single = tok.length === 1; // a single letter only counts at the start of a title/keyword/category word
  const hits: number[] = [];
  if (p.tw.includes(tok)) hits.push(60);
  else if (wordStart(p.t, tok)) hits.push(45);
  else if (!single && p.t.includes(tok)) hits.push(30);
  if (p.kw.includes(tok)) hits.push(28);
  else if (wordStart(p.k, tok)) hits.push(22);
  else if (!single && p.k.includes(tok)) hits.push(12);
  if (wordStart(p.c, tok)) hits.push(10);
  else if (!single && p.c.includes(tok)) hits.push(5);
  if (!single) {
    if (wordStart(p.d, tok)) hits.push(6);
    else if (p.d.includes(tok)) hits.push(3);
    if (wordStart(p.x, tok)) hits.push(3);
    else if (p.x.includes(tok)) hits.push(1);
  }
  if (hits.length === 0) return 0;
  const best = Math.max(...hits);
  return best + (hits.length - 1) * 0.5;
}

/** True when `a` and `b` differ by at most one insertion, deletion, substitution or adjacent swap. */
export function withinOneEdit(a: string, b: string): boolean {
  if (a === b) return true;
  const la = a.length;
  const lb = b.length;
  if (Math.abs(la - lb) > 1) return false;
  let i = 0;
  while (i < la && i < lb && a[i] === b[i]) i++;
  if (i === la || i === lb) return true;
  if (la === lb) {
    if (a.slice(i + 1) === b.slice(i + 1)) return true;
    return a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2);
  }
  return la > lb ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
}

function fuzzyScoreToken(p: Prepared, tok: string): number {
  if (tok.length < 4) return scoreToken(p, tok);
  const exact = scoreToken(p, tok);
  if (exact > 0) return exact;
  if (p.tw.some((w) => withinOneEdit(tok, w))) return 20;
  if (p.kw.some((w) => withinOneEdit(tok, w))) return 12;
  return 0;
}

function highlight(text: string, tokens: readonly string[]): Range[] {
  const { text: norm, map } = normalizeWithMap(text);
  const raw: Range[] = [];
  for (const tok of tokens) {
    if (!tok) continue;
    let from = 0;
    for (;;) {
      const at = norm.indexOf(tok, from);
      if (at === -1) break;
      raw.push([map[at] ?? 0, map[at + tok.length] ?? text.length]);
      from = at + tok.length;
    }
  }
  raw.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const merged: Range[] = [];
  for (const r of raw) {
    const last = merged[merged.length - 1];
    if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]);
    else merged.push([r[0], r[1]]);
  }
  return merged;
}

/** Highlight ranges of the query words inside `text` (ranges index the original string). */
export const highlightRanges = (text: string, query: string | readonly string[]): Range[] => highlight(text, typeof query === 'string' ? tokenize(query) : query);

/**
 * A short excerpt of `text` around the first query word (or null when the text does not contain one).
 * `ranges` index the returned excerpt.
 */
export function makeSnippet(text: string | undefined, query: string, max = 150): { text: string; ranges: Range[] } | null {
  if (!text) return null;
  const tokens = tokenize(query);
  const first = highlight(text, tokens)[0];
  if (!first) return null;
  let start = Math.max(0, first[0] - 40);
  if (start > 0) {
    const space = text.indexOf(' ', start);
    if (space !== -1 && space < first[0]) start = space + 1;
  }
  const end = Math.min(text.length, start + max);
  const slice = text.slice(start, end);
  const out = `${start > 0 ? '… ' : ''}${slice}${end < text.length ? ' …' : ''}`;
  const shift = start > 0 ? 2 : 0;
  const ranges = highlight(slice, tokens).map(([a, b]): Range => [a + shift, b + shift]);
  return { text: out, ranges };
}

/**
 * Searches the index. An empty query returns nothing (the interface shows suggestions instead).
 * Results are ordered by score; ties keep the order tool → cheatsheet → documentation → snippet → guide → resource, then index order.
 */
export function search(index: readonly SearchRecord[], query: string, options: SearchOptions = {}): SearchHit[] {
  const tokens = tokenize(query);
  if (tokens.length === 0) return [];
  const phrase = tokens.join(' ');
  const allowed = options.types && options.types.length > 0 ? new Set<SearchType>(options.types) : null;
  const pool = prepare(index).filter((p) => !allowed || allowed.has(p.rec.type));

  const run = (scoreOf: (p: Prepared, tok: string) => number): Array<{ p: Prepared; score: number }> => {
    const out: Array<{ p: Prepared; score: number }> = [];
    for (const p of pool) {
      let total = 0;
      let ok = true;
      for (const tok of tokens) {
        const s = scoreOf(p, tok);
        if (s <= 0) {
          ok = false;
          break;
        }
        total += s;
      }
      if (!ok) continue;
      if (p.t === phrase) total += 100;
      else if (p.t.startsWith(phrase)) total += 40;
      else if (tokens.length > 1 && p.t.includes(phrase)) total += 20;
      else if (tokens.length === 1 && p.t.includes(phrase)) total += 20;
      out.push({ p, score: total });
    }
    return out;
  };

  let scored = run(scoreToken);
  if (scored.length === 0 && tokens.some((t) => t.length >= 4)) scored = run(fuzzyScoreToken);

  scored.sort((a, b) => b.score - a.score || TYPE_RANK[a.p.rec.type] - TYPE_RANK[b.p.rec.type] || a.p.rec.title.length - b.p.rec.title.length || a.p.i - b.p.i);
  const limit = options.limit ?? 50;
  return scored.slice(0, limit).map(({ p, score }) => ({ record: p.rec, score, titleRanges: highlight(p.rec.title, tokens) }));
}

/** Number of hits per type (for the filter chips). Pass the UNFILTERED results. */
export function countByType(hits: readonly SearchHit[]): Record<SearchType, number> {
  const counts: Record<SearchType, number> = { tool: 0, doc: 0, cheatsheet: 0, snippet: 0, resource: 0, guide: 0 };
  for (const h of hits) counts[h.record.type]++;
  return counts;
}
