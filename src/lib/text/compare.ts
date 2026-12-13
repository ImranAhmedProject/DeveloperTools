/** Line-by-line comparison: aligned rows, and list (set) comparison. */

export interface CompareOptions {
  ignoreCase?: boolean;
  trim?: boolean;
}

const lineKey = (line: string, { ignoreCase, trim }: CompareOptions): string => {
  let key = trim ? line.trim() : line;
  if (ignoreCase) key = key.toLowerCase();
  return key;
};

const splitLines = (text: string): string[] => (text === '' ? [] : text.replace(/\r\n?/g, '\n').replace(/\n$/, '').split('\n'));

export interface RowComparison {
  rows: Array<{ n: number; a: string | null; b: string | null; equal: boolean }>;
  same: number;
  different: number;
  /** Rows that exist only in the longer text. */
  missing: number;
}

/** Row 1 against row 1, row 2 against row 2, and so on. */
export function compareRows(a: string, b: string, options: CompareOptions = {}): RowComparison {
  const left = splitLines(a);
  const right = splitLines(b);
  const total = Math.max(left.length, right.length);
  const rows: RowComparison['rows'] = [];
  let same = 0;
  let different = 0;
  let missing = 0;
  for (let i = 0; i < total; i++) {
    const x = i < left.length ? (left[i] as string) : null;
    const y = i < right.length ? (right[i] as string) : null;
    const equal = x !== null && y !== null && lineKey(x, options) === lineKey(y, options);
    if (x === null || y === null) missing++;
    else if (equal) same++;
    else different++;
    rows.push({ n: i + 1, a: x, b: y, equal });
  }
  return { rows, same, different, missing };
}

export interface ListComparison {
  onlyA: string[];
  onlyB: string[];
  both: string[];
  /** Unique entries in each list, and how many repeated lines were ignored. */
  uniqueA: number;
  uniqueB: number;
  duplicatesA: number;
  duplicatesB: number;
}

/** Treats each text as a set of lines: which lines are only in A, only in B, or in both. Order follows each list's first occurrence. */
export function compareLists(a: string, b: string, options: CompareOptions & { ignoreEmpty?: boolean } = {}): ListComparison {
  const { ignoreEmpty = true } = options;
  const unique = (text: string) => {
    const seen = new Map<string, string>();
    let total = 0;
    for (const line of splitLines(text)) {
      const key = lineKey(line, options);
      if (ignoreEmpty && key.trim() === '') continue;
      total++;
      if (!seen.has(key)) seen.set(key, options.trim ? line.trim() : line);
    }
    return { seen, duplicates: total - seen.size };
  };
  const left = unique(a);
  const right = unique(b);
  const onlyA: string[] = [];
  const both: string[] = [];
  const onlyB: string[] = [];
  for (const [key, value] of left.seen) (right.seen.has(key) ? both : onlyA).push(value);
  for (const [key, value] of right.seen) if (!left.seen.has(key)) onlyB.push(value);
  return { onlyA, onlyB, both, uniqueA: left.seen.size, uniqueB: right.seen.size, duplicatesA: left.duplicates, duplicatesB: right.duplicates };
}
