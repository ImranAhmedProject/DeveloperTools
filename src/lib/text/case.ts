/** Letter-case conversions. Identifier styles work line by line; Title and Sentence case try to leave acronyms and brand names alone. */

export type CaseKind = 'upper' | 'lower' | 'title' | 'capitalize' | 'sentence' | 'camel' | 'pascal' | 'snake' | 'constant' | 'kebab' | 'train' | 'dot' | 'path' | 'alternating' | 'toggle';

export const CASE_KINDS: readonly CaseKind[] = ['upper', 'lower', 'title', 'capitalize', 'sentence', 'camel', 'pascal', 'snake', 'constant', 'kebab', 'train', 'dot', 'path', 'alternating', 'toggle'];

/** Articles, short conjunctions and short prepositions stay lower case inside a title (but never as its first or last word). */
const SMALL_WORDS = new Set(['a', 'an', 'and', 'as', 'at', 'but', 'by', 'for', 'in', 'nor', 'of', 'on', 'or', 'per', 'the', 'to', 'up', 'via', 'vs']);

const WORD = /[\p{L}\p{M}\p{N}]+(?:['’][\p{L}\p{M}]+)*/gu;

const capitalise = (word: string): string => {
  const [first = '', ...rest] = word;
  return first.toUpperCase() + rest.join('');
};

const isMixed = (s: string): boolean => s !== s.toLowerCase() && s !== s.toUpperCase();

/** Splits identifiers and phrases into words: "HTTPServer2Go", "user_name", "some-thing" and "Hello World" all work. */
export function splitWords(text: string): string[] {
  return text
    .replace(/(\p{L})['’](\p{L})/gu, '$1$2')
    .replace(/(\p{Ll}|\p{N})(\p{Lu})/gu, '$1 $2')
    .replace(/(\p{Lu})(\p{Lu}\p{Ll})/gu, '$1 $2')
    .split(/[^\p{L}\p{M}\p{N}]+/u)
    .filter(Boolean);
}

function titleLine(line: string, smart: boolean): string {
  const mixed = isMixed(line);
  const total = [...line.matchAll(WORD)].length;
  let index = -1;
  return line.replace(WORD, (word) => {
    index++;
    if (mixed && word !== word.toLowerCase()) return word; // NASA, iPhone, McDonald: already deliberate
    const lower = word.toLowerCase();
    if (smart && index > 0 && index < total - 1 && SMALL_WORDS.has(lower)) return lower;
    return capitalise(lower);
  });
}

function sentenceCase(text: string): string {
  const keep = (w: string): boolean => /^I(?:['’][a-z]+)?$/.test(w) || (w.length >= 2 && w === w.toUpperCase() && w !== w.toLowerCase()) || /\p{Ll}\p{Lu}/u.test(w);
  const lowered = isMixed(text) ? text.replace(WORD, (w) => (keep(w) ? w : w.toLowerCase())) : text.toLowerCase();
  return lowered.replace(/(^|[.!?।]["'”’)\]]*\s+)(\p{L})/gmu, (_m, lead: string, ch: string) => lead + ch.toUpperCase());
}

function mapLines(text: string, fn: (line: string) => string): string {
  return text.split('\n').map(fn).join('\n');
}

export function convertCase(text: string, kind: CaseKind): string {
  switch (kind) {
    case 'upper':
      return text.toUpperCase();
    case 'lower':
      return text.toLowerCase();
    case 'title':
      return mapLines(text, (l) => titleLine(l, true));
    case 'capitalize':
      return mapLines(text, (l) => titleLine(l, false));
    case 'sentence':
      return sentenceCase(text);
    case 'camel':
      return mapLines(text, (l) => splitWords(l).map((w, i) => (i === 0 ? w.toLowerCase() : capitalise(w.toLowerCase()))).join(''));
    case 'pascal':
      return mapLines(text, (l) => splitWords(l).map((w) => capitalise(w.toLowerCase())).join(''));
    case 'snake':
      return mapLines(text, (l) => splitWords(l).join('_').toLowerCase());
    case 'constant':
      return mapLines(text, (l) => splitWords(l).join('_').toUpperCase());
    case 'kebab':
      return mapLines(text, (l) => splitWords(l).join('-').toLowerCase());
    case 'train':
      return mapLines(text, (l) => splitWords(l).map((w) => capitalise(w.toLowerCase())).join('-'));
    case 'dot':
      return mapLines(text, (l) => splitWords(l).join('.').toLowerCase());
    case 'path':
      return mapLines(text, (l) => splitWords(l).join('/').toLowerCase());
    case 'alternating': {
      let n = 0;
      return [...text].map((c) => (/\p{L}/u.test(c) ? (n++ % 2 === 0 ? c.toLowerCase() : c.toUpperCase()) : c)).join('');
    }
    case 'toggle':
      return [...text].map((c) => (c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase())).join('');
  }
}

/** True when the text has Bengali letters, which have no upper or lower case and therefore never change. */
export const hasCaselessScript = (text: string): boolean => /[ঀ-৿]/.test(text);
