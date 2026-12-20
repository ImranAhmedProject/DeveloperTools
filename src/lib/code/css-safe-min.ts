/**
 * A deliberately simple CSS minifier that cannot lose code: it removes comments and the whitespace that cannot matter, and changes nothing
 * else (no shorter values, no merged rules). It is used when csso cannot read part of the style sheet (CSS nesting, `@media (width >= 600px)`,
 * `@scope`), because csso drops what it cannot read. Pure function (unit-tested in css-safe-min.test.ts).
 */
import { endOfString } from './balance';

export type CssComments = 'none' | 'important' | 'first';

const NO_SPACE_BEFORE = new Set([';', '}', '{', ',', ')']);
const NO_SPACE_AFTER = new Set([';', '}', '{', ',', '(']);

export function safeMinifyCss(css: string, comments: CssComments = 'important'): string {
  let out = '';
  let space = false;
  let keptFirst = false;
  const last = (): string => out[out.length - 1] ?? '';
  const emit = (text: string, firstChar: string): void => {
    if (space && out !== '' && last() !== '\n' && !NO_SPACE_AFTER.has(last()) && !NO_SPACE_BEFORE.has(firstChar)) out += ' ';
    // `--toggle: ;` is a different value from `--toggle:;`, so a space right after a colon survives
    else if (space && last() === ':' && (firstChar === ';' || firstChar === '}')) out += ' ';
    space = false;
    if (firstChar === ';' && last() === ';') return; // a doubled semicolon
    if (firstChar === '}' && last() === ';') out = out.slice(0, -1);
    out += text;
  };

  let i = 0;
  while (i < css.length) {
    const ch = css[i] as string;
    if (ch === '/' && css[i + 1] === '*') {
      const end = css.indexOf('*/', i + 2);
      const to = end < 0 ? css.length : end + 2;
      const important = css[i + 2] === '!';
      if (important && comments !== 'none' && (comments === 'important' || !keptFirst)) {
        keptFirst = true;
        emit(css.slice(i, to), '/');
        out += '\n';
        space = false;
      } else {
        space = true;
      }
      i = to;
    } else if (ch === '"' || ch === "'") {
      const to = endOfString(css, i);
      emit(css.slice(i, to), ch);
      i = to;
    } else if ((ch === 'u' || ch === 'U') && /^url\(\s*(?!["'\s])/i.test(css.slice(i, i + 16)) && (i === 0 || !/[\w-]/.test(css[i - 1] as string))) {
      const end = css.indexOf(')', i + 4);
      const to = end < 0 ? css.length : end + 1;
      emit(css.slice(i, to), 'u');
      i = to;
    } else if (/\s/.test(ch)) {
      space = true;
      i++;
    } else {
      emit(ch, ch);
      i++;
    }
  }
  return out.trim();
}
