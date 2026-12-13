/** Text statistics for the word and character counter. Words are whitespace-separated tokens that contain a letter or digit, like word processors count them. */

export interface TextStats {
  /** Characters as a reader sees them (grapheme clusters), so an emoji or a Bangla conjunct counts once. */
  characters: number;
  charactersNoSpaces: number;
  words: number;
  sentences: number;
  paragraphs: number;
  lines: number;
  nonEmptyLines: number;
  bytes: number;
  uniqueWords: number;
  longestWord: string;
  averageWordLength: number;
  readingSeconds: number;
  speakingSeconds: number;
  topWords: Array<{ word: string; count: number; percent: number }>;
}

export interface AnalyzeOptions {
  readingWpm?: number;
  speakingWpm?: number;
  topN?: number;
  ignoreStopWords?: boolean;
}

const STOP_WORDS = new Set(
  'a about after all also an and any are as at be been but by can could did do does for from had has have he her his how i if in into is it its me my no not of on or our she so some than that the their them then there these they this to up us was we were what when which who will with would you your'.split(' ')
);

const LETTER_OR_DIGIT = /[\p{L}\p{N}]/u;
const EDGE_PUNCTUATION = /^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu;

function graphemes(text: string): string[] {
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    return Array.from(new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(text), (s) => s.segment);
  }
  return [...text];
}

export function analyzeText(text: string, { readingWpm = 200, speakingWpm = 130, topN = 10, ignoreStopWords = false }: AnalyzeOptions = {}): TextStats {
  const chars = graphemes(text);
  const tokens = text.split(/\s+/).filter((t) => LETTER_OR_DIGIT.test(t));
  const normalized = tokens.map((t) => t.replace(EDGE_PUNCTUATION, '').toLowerCase()).filter(Boolean);

  const counts = new Map<string, number>();
  let longest = '';
  let letters = 0;
  for (const w of normalized) {
    const length = [...w].length;
    letters += length;
    if (length > [...longest].length) longest = w;
    if (ignoreStopWords && STOP_WORDS.has(w)) continue;
    counts.set(w, (counts.get(w) ?? 0) + 1);
  }
  const ranked = [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, topN);

  const lineList = text === '' ? [] : text.split(/\r\n|\r|\n/);
  const words = tokens.length;
  return {
    characters: chars.length,
    charactersNoSpaces: chars.filter((c) => !/^\s+$/u.test(c)).length,
    words,
    sentences: text.split(/(?<=[.!?।])\s+|\n+/).filter((s) => LETTER_OR_DIGIT.test(s)).length,
    paragraphs: text.split(/\n\s*\n/).filter((p) => p.trim() !== '').length,
    lines: lineList.length,
    nonEmptyLines: lineList.filter((l) => l.trim() !== '').length,
    bytes: new TextEncoder().encode(text).length,
    uniqueWords: new Set(normalized).size,
    longestWord: longest,
    averageWordLength: normalized.length === 0 ? 0 : letters / normalized.length,
    readingSeconds: Math.round((words / Math.max(1, readingWpm)) * 60),
    speakingSeconds: Math.round((words / Math.max(1, speakingWpm)) * 60),
    topWords: ranked.map(([word, count]) => ({ word, count, percent: normalized.length === 0 ? 0 : (count / normalized.length) * 100 }))
  };
}

/** "45 sec", "3 min 20 sec", "1 h 5 min". */
export function formatDuration(seconds: number): string {
  if (seconds < 1) return '0 sec';
  if (seconds < 60) return `${seconds} sec`;
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  if (minutes < 60) return rest === 0 ? `${minutes} min` : `${minutes} min ${rest} sec`;
  const hours = Math.floor(minutes / 60);
  return minutes % 60 === 0 ? `${hours} h` : `${hours} h ${minutes % 60} min`;
}
