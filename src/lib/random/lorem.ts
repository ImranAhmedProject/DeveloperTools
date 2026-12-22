import { pooled, randomBelow, randomInt, type Rng } from './random';

/** The vocabulary of the classic "Lorem ipsum" text (adapted from Cicero, "De finibus bonorum et malorum", 45 BC, which is in the public domain). */
export const LOREM_WORDS: readonly string[] = [...new Set(
  (
    'lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua enim ad minim veniam quis nostrud ' +
    'exercitation ullamco laboris nisi aliquip ex ea commodo consequat duis aute irure in reprehenderit voluptate velit esse cillum fugiat nulla pariatur excepteur ' +
    'sint occaecat cupidatat non proident sunt culpa qui officia deserunt mollit anim id est laborum at vero eos accusamus iusto odio dignissimos ducimus blanditiis ' +
    'praesentium voluptatum deleniti atque corrupti quos dolores quas molestias excepturi obcaecati cupiditate provident similique mollitia animi dolorum fuga harum ' +
    'quidem rerum facilis expedita distinctio nam libero tempore cum soluta nobis eligendi optio cumque nihil impedit quo minus quod maxime placeat facere possimus ' +
    'omnis voluptas assumenda repellendus temporibus autem quibusdam officiis debitis aut necessitatibus saepe eveniet voluptates repudiandae recusandae itaque earum ' +
    'hic tenetur sapiente delectus reiciendis voluptatibus maiores alias consequatur perferendis doloribus asperiores repellat'
  ).split(' ')
)];

/** The famous opening, used when "Start with Lorem ipsum" is on. */
export const CLASSIC_OPENING = 'lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua'.split(' ');

export type LoremUnit = 'paragraphs' | 'sentences' | 'words';
export type LoremFormat = 'text' | 'html';

export const LOREM_LIMITS: Record<LoremUnit, number> = { paragraphs: 200, sentences: 1000, words: 10_000 };

export interface LoremSettings {
  unit: LoremUnit;
  count: number;
  startWithLorem: boolean;
  format: LoremFormat;
}

const capitalize = (w: string): string => w.charAt(0).toUpperCase() + w.slice(1);

/** `n` words that never repeat the word just before. */
function randomWords(n: number, rng: Rng, after?: string): string[] {
  const out: string[] = [];
  let previous = after;
  for (let i = 0; i < n; i++) {
    let w = LOREM_WORDS[randomBelow(LOREM_WORDS.length, rng)] as string;
    while (w === previous) w = LOREM_WORDS[randomBelow(LOREM_WORDS.length, rng)] as string;
    out.push(w);
    previous = w;
  }
  return out;
}

/** Writes words as a sentence: capital letter, a comma or two inside longer ones, full stop. */
function toSentence(words: string[], rng: Rng): string {
  const parts = words.slice();
  if (parts.length >= 8) {
    const commas = randomInt(1, 2, rng);
    const positions = new Set<number>();
    for (let i = 0; i < commas; i++) positions.add(randomInt(3, parts.length - 3, rng));
    for (const p of positions) parts[p - 1] = `${parts[p - 1] as string},`;
  }
  parts[0] = capitalize(parts[0] as string);
  return `${parts.join(' ')}.`;
}

function sentence(rng: Rng): string {
  return toSentence(randomWords(randomInt(6, 15, rng), rng), rng);
}

export function generateLorem(s: LoremSettings, rng: Rng = pooled()): string {
  const count = Math.max(1, Math.min(LOREM_LIMITS[s.unit], Math.floor(s.count) || 1));
  if (s.unit === 'words') {
    const words: string[] = [];
    if (s.startWithLorem) {
      for (let i = 0; i < count && i < CLASSIC_OPENING.length; i++) words.push(CLASSIC_OPENING[i] as string);
    }
    words.push(...randomWords(count - words.length, rng, words[words.length - 1]));
    const text = words.join(' ');
    return s.format === 'html' ? `<p>${text}</p>` : text;
  }
  const sentences: string[] = [];
  const makeSentences = (n: number, first: boolean): string[] => {
    const out: string[] = [];
    for (let i = 0; i < n; i++) {
      out.push(first && i === 0 && s.startWithLorem ? 'Lorem ipsum dolor sit amet, consectetur adipiscing elit.' : sentence(rng));
    }
    return out;
  };
  if (s.unit === 'sentences') {
    sentences.push(...makeSentences(count, true));
    const text = sentences.join(' ');
    return s.format === 'html' ? `<p>${text}</p>` : text;
  }
  const paragraphs: string[] = [];
  for (let p = 0; p < count; p++) paragraphs.push(makeSentences(randomInt(3, 7, rng), p === 0).join(' '));
  return s.format === 'html' ? paragraphs.map((p) => `<p>${p}</p>`).join('\n') : paragraphs.join('\n\n');
}
