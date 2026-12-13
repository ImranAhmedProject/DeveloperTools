/** Whitespace and invisible-character cleanup with a per-category report of what changed. */

export interface WhitespaceOptions {
  /** Remove spaces and tabs at the end of every line. */
  trailing: boolean;
  /** Remove spaces and tabs at the start of every line (this removes indentation). */
  leading: boolean;
  /** Replace runs of spaces by one space. */
  collapse: boolean;
  /** With `collapse`: leave a line's indentation alone. */
  keepIndent: boolean;
  tabs: 'keep' | 'spaces' | 'remove';
  tabSize: number;
  blankLines: 'keep' | 'collapse' | 'remove';
  /** Non-breaking space and other Unicode spaces → normal space. */
  unicodeSpaces: boolean;
  /** Zero-width space, word joiner and byte-order mark. */
  zeroWidth: boolean;
  /** ZWNJ and ZWJ: these are meaningful in Bangla, Persian and emoji sequences. */
  joiners: boolean;
  /** Other control characters (not tab, line feed or carriage return). */
  controls: boolean;
  lineEndings: 'keep' | 'lf' | 'crlf';
  /** Replace line breaks by a single space. */
  joinLines: boolean;
  /** Remove blank lines and spaces at the very start and end of the text. */
  trimEnds: boolean;
}

export const DEFAULT_WHITESPACE: WhitespaceOptions = {
  trailing: true,
  leading: false,
  collapse: false,
  keepIndent: true,
  tabs: 'keep',
  tabSize: 4,
  blankLines: 'keep',
  unicodeSpaces: true,
  zeroWidth: true,
  joiners: false,
  controls: true,
  lineEndings: 'keep',
  joinLines: false,
  trimEnds: false
};

export type WhitespaceKey = 'trailing' | 'leading' | 'collapse' | 'tabs' | 'blankLines' | 'unicodeSpaces' | 'zeroWidth' | 'joiners' | 'controls' | 'lineEndings' | 'joinLines';

export interface WhitespaceResult {
  text: string;
  report: Array<{ key: WhitespaceKey; count: number }>;
}

const UNICODE_SPACES = /[   -   　]/g;
const ZERO_WIDTH = /[​⁠﻿]/g;
const JOINERS = /[‌‍]/g;
const CONTROLS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

const count = (text: string, re: RegExp): number => (text.match(re) ?? []).length;

export function cleanWhitespace(input: string, options: Partial<WhitespaceOptions> = {}): WhitespaceResult {
  const o: WhitespaceOptions = { ...DEFAULT_WHITESPACE, ...options };
  const tally = new Map<WhitespaceKey, number>();
  const add = (key: WhitespaceKey, n: number) => {
    if (n > 0) tally.set(key, (tally.get(key) ?? 0) + n);
  };

  const crlf = count(input, /\r\n/g);
  const dominantCrlf = crlf > 0 && crlf >= count(input.replace(/\r\n/g, ''), /\n/g);
  let text = input.replace(/\r\n?/g, '\n');
  const strayCr = count(input.replace(/\r\n/g, ''), /\r/g);

  if (o.unicodeSpaces) {
    add('unicodeSpaces', count(text, UNICODE_SPACES));
    text = text.replace(UNICODE_SPACES, ' ');
  }
  if (o.zeroWidth) {
    add('zeroWidth', count(text, ZERO_WIDTH));
    text = text.replace(ZERO_WIDTH, '');
  }
  if (o.joiners) {
    add('joiners', count(text, JOINERS));
    text = text.replace(JOINERS, '');
  }
  if (o.controls) {
    add('controls', count(text, CONTROLS));
    text = text.replace(CONTROLS, '');
  }
  if (o.tabs !== 'keep') {
    add('tabs', count(text, /\t/g));
    text = text.replace(/\t/g, o.tabs === 'spaces' ? ' '.repeat(Math.max(1, Math.min(16, o.tabSize))) : '');
  }

  let lines = text.split('\n');
  lines = lines.map((line) => {
    let next = line;
    if (o.leading) {
      const trimmed = next.replace(/^[ \t]+/, '');
      if (trimmed !== next) add('leading', 1);
      next = trimmed;
    }
    if (o.trailing) {
      const trimmed = next.replace(/[ \t]+$/, '');
      if (trimmed !== next) add('trailing', 1);
      next = trimmed;
    }
    if (o.collapse) {
      const indent = o.keepIndent ? (/^[ \t]*/.exec(next)?.[0] ?? '') : '';
      const body = next.slice(indent.length);
      const collapsed = body.replace(/[ \t]{2,}/g, ' ');
      add('collapse', count(body, /[ \t]{2,}/g));
      next = indent + collapsed;
    }
    return next;
  });

  if (o.blankLines !== 'keep') {
    const before = lines.length;
    const kept: string[] = [];
    for (const line of lines) {
      const blank = line.trim() === '';
      if (blank && (o.blankLines === 'remove' || (kept.length > 0 && (kept[kept.length - 1] as string).trim() === ''))) continue;
      kept.push(line);
    }
    add('blankLines', before - kept.length);
    lines = kept;
  }

  if (o.trimEnds) {
    while (lines.length > 0 && (lines[0] as string).trim() === '') lines.shift();
    while (lines.length > 0 && (lines[lines.length - 1] as string).trim() === '') lines.pop();
    if (lines.length > 0) {
      lines[0] = (lines[0] as string).replace(/^[ \t]+/, '');
      lines[lines.length - 1] = (lines[lines.length - 1] as string).replace(/[ \t]+$/, '');
    }
  }

  let output: string;
  if (o.joinLines) {
    add('joinLines', Math.max(0, lines.length - 1));
    output = lines.map((l) => l.trim()).filter(Boolean).join(' ');
  } else {
    const eol = o.lineEndings === 'crlf' ? '\r\n' : o.lineEndings === 'lf' ? '\n' : dominantCrlf ? '\r\n' : '\n';
    output = lines.join(eol);
    if (o.lineEndings === 'lf') add('lineEndings', crlf + strayCr);
    if (o.lineEndings === 'crlf') add('lineEndings', count(text, /\n/g) - crlf);
  }
  return { text: output, report: [...tally].map(([key, n]) => ({ key, count: n })) };
}
