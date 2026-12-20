/**
 * A small, forgiving CSS scanner. It does not build a syntax tree: it only answers "which parts of this text are values that a converter
 * may rewrite?", so that px → rem or hex → rgb never touches a selector (`#fade { … }`), a class name (`.w-10px`), a comment, a string
 * (`content: "10px"`) or a `url(…)`.
 *
 * Convertible text is: the part of every declaration after its first colon (`margin: 0 16px`), and the condition of `@media` and
 * `@container` rules (`(min-width: 48px)`). Pure functions (unit-tested in scan.test.ts).
 */

/** `media` ranges are the condition of an `@media` rule: browsers evaluate rem there against their own default font size, not the page's. */
export type RangeKind = 'value' | 'media';
export type Range = readonly [start: number, end: number, kind: RangeKind];

const AT_CONDITION = /^\s*@(?:media|container)\b/i;
const AT_MEDIA = /^\s*@media\b/i;

/** Ranges (start inclusive, end exclusive) of `css` that may be rewritten, in order, never overlapping, never inside a comment, string or url(). */
export function convertibleRanges(css: string): Range[] {
  const out: Range[] = [];
  let i = 0;
  let statementStart = 0;
  // pieces of the current statement that are NOT inside comments, strings or url()
  let live: Array<readonly [number, number]> = [];
  let liveFrom = 0;

  const closeLive = (end: number): void => {
    if (end > liveFrom) live.push([liveFrom, end]);
  };
  const skip = (from: number, to: number): void => {
    closeLive(from);
    liveFrom = to;
  };
  const flush = (end: number, kind0: 'declaration' | 'prelude'): void => {
    closeLive(end);
    const text = css.slice(statementStart, end);
    let from = statementStart;
    if (kind0 === 'declaration') {
      const colon = firstColonOutsideSkips(live, css);
      if (colon < 0) {
        live = [];
        return;
      }
      from = colon + 1;
    } else if (!AT_CONDITION.test(text)) {
      live = [];
      return;
    }
    const kind: RangeKind = kind0 === 'prelude' && AT_MEDIA.test(text) ? 'media' : 'value';
    for (const [a, b] of live) {
      const start = Math.max(a, from);
      if (b > start) out.push([start, b, kind]);
    }
    live = [];
  };

  while (i < css.length) {
    const ch = css[i] as string;
    const next = css[i + 1];
    if (ch === '/' && next === '*') {
      const end = css.indexOf('*/', i + 2);
      const to = end < 0 ? css.length : end + 2;
      skip(i, to);
      i = to;
    } else if (ch === '"' || ch === "'") {
      const to = endOfString(css, i);
      skip(i, to);
      i = to;
    } else if ((ch === 'u' || ch === 'U') && /^url\(/i.test(css.slice(i, i + 4)) && (i === 0 || !/[\w-]/.test(css[i - 1] as string))) {
      const to = endOfUrl(css, i);
      skip(i, to);
      i = to;
    } else if (ch === '{') {
      flush(i, 'prelude');
      i += 1;
      statementStart = i;
      liveFrom = i;
    } else if (ch === ';' || ch === '}') {
      flush(i, 'declaration');
      i += 1;
      statementStart = i;
      liveFrom = i;
    } else {
      i += 1;
    }
  }
  flush(css.length, 'declaration');
  return out;
}

function firstColonOutsideSkips(live: ReadonlyArray<readonly [number, number]>, css: string): number {
  for (const [a, b] of live) {
    const at = css.slice(a, b).indexOf(':');
    if (at >= 0) return a + at;
  }
  return -1;
}

function endOfString(css: string, start: number): number {
  const quote = css[start];
  let i = start + 1;
  while (i < css.length) {
    const ch = css[i];
    if (ch === '\\') i += 2;
    else if (ch === quote || ch === '\n') return i + 1;
    else i += 1;
  }
  return css.length;
}

function endOfUrl(css: string, start: number): number {
  let i = start + 4;
  while (i < css.length && /\s/.test(css[i] as string)) i += 1;
  const first = css[i];
  if (first === '"' || first === "'") {
    i = endOfString(css, i);
    while (i < css.length && css[i] !== ')') i += 1;
    return Math.min(css.length, i + 1);
  }
  while (i < css.length && css[i] !== ')') i += css[i] === '\\' ? 2 : 1;
  return Math.min(css.length, i + 1);
}

export interface RewriteResult {
  text: string;
  /** How many matches the replacer changed. */
  changed: number;
  /** How many matches it left alone (it returned null). */
  skipped: number;
}

/**
 * Applies `replace` to every match of `pattern` inside the convertible parts of `css`. The replacer returns the new text, or `null` to leave
 * the match as it is. `pattern` must have the global flag.
 */
export function rewriteCss(css: string, pattern: RegExp, replace: (match: RegExpExecArray, kind: RangeKind) => string | null): RewriteResult {
  let text = '';
  let at = 0;
  let changed = 0;
  let skipped = 0;
  for (const [start, end, kind] of convertibleRanges(css)) {
    text += css.slice(at, start);
    const piece = css.slice(start, end);
    let last = 0;
    const re = new RegExp(pattern.source, pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`);
    for (let m = re.exec(piece); m !== null; m = re.exec(piece)) {
      if (m[0] === '') {
        re.lastIndex += 1;
        continue;
      }
      const replacement = replace(m, kind);
      text += piece.slice(last, m.index);
      if (replacement === null) {
        text += m[0];
        skipped += 1;
      } else {
        text += replacement;
        changed += 1;
      }
      last = m.index + m[0].length;
    }
    text += piece.slice(last);
    at = end;
  }
  text += css.slice(at);
  return { text, changed, skipped };
}
