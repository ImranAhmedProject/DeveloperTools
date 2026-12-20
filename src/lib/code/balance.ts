/**
 * Checks that every `{`, `(` and `[` of a style sheet is closed by the matching bracket. Brackets inside comments, strings and
 * unquoted `url(…)` are ignored. Browsers repair unbalanced CSS in surprising ways (a missing `}` swallows the next rule), and Prettier's
 * CSS parser can silently drop the code after it, so formatters and minifiers refuse such input and point at the bracket instead.
 */
export interface BalanceProblem {
  /** Character index of the bracket (or comment) the message is about. */
  offset: number;
  message: string;
}

const CLOSER: Record<string, string> = { '{': '}', '(': ')', '[': ']' };

/** End index (exclusive) of the string that starts at `start`. An unterminated string ends at the line break, as in CSS. */
export function endOfString(text: string, start: number): number {
  const quote = text[start];
  for (let i = start + 1; i < text.length; i++) {
    const ch = text[i];
    if (ch === '\\') i++;
    else if (ch === quote) return i + 1;
    else if (ch === '\n') return i;
  }
  return text.length;
}

const UNQUOTED_URL = /^url\(\s*(?!["'\s])/i;

/**
 * @param lineComments true for SCSS and Less, where `// …` is a comment.
 * @param firstLine the line number of the first line of `css` in the document it was taken from (for the style block of a page).
 */
export function findUnbalanced(css: string, lineComments: boolean, firstLine = 1): BalanceProblem | null {
  const stack: Array<{ ch: string; offset: number }> = [];
  const describe = (open: { ch: string; offset: number }): string => {
    const line = firstLine - 1 + css.slice(0, open.offset).split('\n').length;
    return `The “${open.ch}” on line ${line} is never closed with “${CLOSER[open.ch]}”.`;
  };
  let i = 0;
  while (i < css.length) {
    const ch = css[i] as string;
    const next = css[i + 1];
    if (ch === '/' && next === '*') {
      const end = css.indexOf('*/', i + 2);
      if (end < 0) return { offset: i, message: 'This comment is never closed: “*/” is missing.' };
      i = end + 2;
    } else if (lineComments && ch === '/' && next === '/') {
      const end = css.indexOf('\n', i);
      i = end < 0 ? css.length : end;
    } else if (ch === '"' || ch === "'") {
      i = endOfString(css, i);
    } else if ((ch === 'u' || ch === 'U') && (i === 0 || !/[\w-]/.test(css[i - 1] as string)) && UNQUOTED_URL.test(css.slice(i, i + 16))) {
      const end = css.indexOf(')', i + 4);
      if (end < 0) return { offset: i + 3, message: 'The “(” of this url() is never closed with “)”.' };
      i = end + 1;
    } else if (ch === '{' || ch === '(' || ch === '[') {
      stack.push({ ch, offset: i });
      i++;
    } else if (ch === '}' || ch === ')' || ch === ']') {
      const open = stack.pop();
      if (!open) return { offset: i, message: `This “${ch}” has no matching “${ch === '}' ? '{' : ch === ')' ? '(' : '['}”.` };
      if (CLOSER[open.ch] !== ch) return { offset: i, message: `Found “${ch}” where “${CLOSER[open.ch]}” was expected. ${describe(open)}` };
      i++;
    } else {
      i++;
    }
  }
  const unclosed = stack[stack.length - 1];
  return unclosed ? { offset: unclosed.offset, message: describe(unclosed) } : null;
}
