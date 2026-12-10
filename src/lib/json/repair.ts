/**
 * Conservative "Try to fix": repairs the mistakes people most often make when writing JSON by hand — comments, trailing commas, single quotes,
 * unquoted keys and JavaScript-only values — and reports exactly what it changed. The result is always re-validated by the caller.
 */
export interface RepairResult {
  text: string;
  /** Human-readable list of the kinds of changes made (empty when nothing was changed). */
  changes: string[];
}

const KEEP_WORDS = new Set(['true', 'false', 'null']);
const TO_NULL = new Set(['undefined', 'NaN', 'Infinity']);

export function repairJson(input: string): RepairResult {
  const s = input.charCodeAt(0) === 0xfeff ? input.slice(1) : input;
  const changes = new Set<string>();
  const out: string[] = [];
  let i = 0;

  /** Index of the next significant character after `from`, skipping whitespace and comments. */
  const nextSignificant = (from: number): number => {
    let j = from;
    for (;;) {
      const c = s[j];
      if (c === ' ' || c === '\t' || c === '\n' || c === '\r') j++;
      else if (c === '/' && s[j + 1] === '/') {
        while (j < s.length && s[j] !== '\n') j++;
      } else if (c === '/' && s[j + 1] === '*') {
        const end = s.indexOf('*/', j + 2);
        j = end === -1 ? s.length : end + 2;
      } else return j;
    }
  };

  while (i < s.length) {
    const c = s[i] as string;
    if (c === '"') {
      let j = i + 1;
      while (j < s.length && s[j] !== '"') j += s[j] === '\\' ? 2 : 1;
      out.push(s.slice(i, j + 1));
      i = j + 1;
      continue;
    }
    if (c === "'") {
      let j = i + 1;
      let body = '';
      while (j < s.length && s[j] !== "'") {
        const d = s[j] as string;
        if (d === '\\' && j + 1 < s.length) {
          const e = s[j + 1] as string;
          body += e === "'" ? "'" : `\\${e}`;
          j += 2;
        } else if (d === '"') {
          body += '\\"';
          j++;
        } else if (d === '\n') {
          body += '\\n';
          j++;
        } else {
          body += d;
          j++;
        }
      }
      out.push(`"${body}"`);
      changes.add('Converted single-quoted strings to double quotes');
      i = j + 1;
      continue;
    }
    if (c === '/' && s[i + 1] === '/') {
      while (i < s.length && s[i] !== '\n') i++;
      changes.add('Removed comments');
      continue;
    }
    if (c === '/' && s[i + 1] === '*') {
      const end = s.indexOf('*/', i + 2);
      i = end === -1 ? s.length : end + 2;
      changes.add('Removed comments');
      continue;
    }
    if (c === ',') {
      const j = nextSignificant(i + 1);
      if (s[j] === '}' || s[j] === ']') {
        changes.add('Removed trailing commas');
        i++;
        continue;
      }
    }
    if (/[A-Za-z_$]/.test(c)) {
      let j = i + 1;
      while (j < s.length && /[\w$]/.test(s[j] as string)) j++;
      const word = s.slice(i, j);
      if (KEEP_WORDS.has(word)) {
        out.push(word);
      } else if (s[nextSignificant(j)] === ':') {
        out.push(`"${word}"`);
        changes.add('Put property names in double quotes');
      } else if (TO_NULL.has(word)) {
        out.push('null');
        changes.add('Replaced undefined / NaN / Infinity with null');
      } else {
        out.push(word);
      }
      i = j;
      continue;
    }
    if (/[0-9]/.test(c) && s[nextSignificant(i + 1)] === ':' && /^[0-9]+\s*:/.test(s.slice(i, i + 24))) {
      // Numeric property name such as {1: "a"}
      let j = i;
      while (j < s.length && /[0-9]/.test(s[j] as string)) j++;
      out.push(`"${s.slice(i, j)}"`);
      changes.add('Put property names in double quotes');
      i = j;
      continue;
    }
    out.push(c);
    i++;
  }
  return { text: out.join(''), changes: [...changes] };
}
