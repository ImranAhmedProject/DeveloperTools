import { describe, expect, it } from 'vitest';
import type { RunResult } from '@/tools/shared/TextTool';
import { runCaseConvert, runWhitespaceClean, toWhitespaceOptions } from './runners';

function success(result: RunResult) {
  if (!result.ok) throw new Error(`expected success, got error: ${JSON.stringify(result.error)}`);
  return result;
}
const text = (m: string | { en: string; bn: string }): string => (typeof m === 'string' ? m : m.en);
const statNames = (r: ReturnType<typeof success>) => (r.stats ?? []).map((s) => text(s.label));

describe('runCaseConvert', () => {
  it('converts with the selected style and falls back to Title Case for an unknown one', () => {
    expect(success(runCaseConvert('Hello brave new World', { kind: 'snake' })).output).toBe('hello_brave_new_world');
    expect(success(runCaseConvert('the lord of the rings', { kind: 'nonsense' })).output).toBe('The Lord of the Rings');
    expect(success(runCaseConvert('the lord of the rings', {})).output).toBe('The Lord of the Rings');
  });

  it('counts changed characters only when nothing was added or removed', () => {
    const upper = success(runCaseConvert('abc DEF', { kind: 'upper' }));
    expect(statNames(upper)).toContain('Characters changed');
    expect(upper.stats?.find((s) => text(s.label) === 'Characters changed')?.value).toBe('3');
    expect(statNames(success(runCaseConvert('abc - DEF', { kind: 'snake' })))).not.toContain('Characters changed');
  });

  it('tells the reader that Bangla has no case, in both languages', () => {
    const r = success(runCaseConvert('আমি বাংলায় লিখি', { kind: 'upper' }));
    expect(r.output).toBe('আমি বাংলায় লিখি');
    const note = r.notes?.[0]?.text;
    expect(note && typeof note !== 'string' && note.bn.length > 10 && note.en.includes('Bangla')).toBe(true);
    expect(success(runCaseConvert('plain English', { kind: 'upper' })).notes ?? []).toHaveLength(0);
  });

  it('stays fast on large input (no quadratic work)', () => {
    const big = 'The quick brown fox jumps over the lazy dog. '.repeat(5000);
    const started = performance.now();
    const r = success(runCaseConvert(big, { kind: 'upper' }));
    expect(r.output.length).toBe(big.length);
    expect(performance.now() - started).toBeLessThan(1500);
  });
});

describe('runWhitespaceClean', () => {
  const dirty = '  Hello   world \t\r\nzero​width\u0007 \r\n\r\n\r\nend  ';

  it('applies the safe defaults and reports what it did', () => {
    const r = success(runWhitespaceClean(dirty, {}));
    expect(r.output).toBe('  Hello   world\r\nzerowidth\r\n\r\n\r\nend');
    const note = text(r.notes?.[0]?.text ?? '');
    expect(note).toContain('non-breaking and other Unicode spaces replaced: 1');
    expect(note).toContain('zero-width characters removed: 1');
    expect(note).toContain('control characters removed: 1');
    expect(note).toContain('lines with trailing spaces trimmed');
  });

  it('keeps the dominant line ending unless told otherwise', () => {
    expect(success(runWhitespaceClean('a\r\nb\r\nc', {})).output).toBe('a\r\nb\r\nc');
    expect(success(runWhitespaceClean('a\r\nb\r\nc', { lineEndings: 'lf' })).output).toBe('a\nb\nc');
    expect(success(runWhitespaceClean('a\nb\nc', { lineEndings: 'crlf' })).output).toBe('a\r\nb\r\nc');
  });

  it('collapses spaces but can keep indentation', () => {
    expect(success(runWhitespaceClean('    a   b    c', { collapse: true })).output).toBe('    a b c');
    expect(success(runWhitespaceClean('    a   b', { collapse: true, keepIndent: false })).output).toBe(' a b');
  });

  it('handles tabs, blank lines and joining lines', () => {
    expect(success(runWhitespaceClean('a\tb', { tabs: 'spaces', tabSize: 2 })).output).toBe('a  b');
    expect(success(runWhitespaceClean('a\tb', { tabs: 'remove' })).output).toBe('ab');
    expect(success(runWhitespaceClean('a\n\n\n\nb', { blankLines: 'collapse' })).output).toBe('a\n\nb');
    expect(success(runWhitespaceClean('a\n\n\nb', { blankLines: 'remove' })).output).toBe('a\nb');
    expect(success(runWhitespaceClean('a \n b\n\nc', { joinLines: true })).output).toBe('a b c');
    expect(success(runWhitespaceClean('\n\n  a  \n\n', { trimEnds: true })).output).toBe('a');
  });

  it('keeps ZWNJ and ZWJ by default and warns when they are removed from Bangla text', () => {
    const bangla = 'র‍েফ ও ক‌খ';
    expect(success(runWhitespaceClean(bangla, {})).output).toBe(bangla);
    const stripped = success(runWhitespaceClean(bangla, { joiners: true }));
    expect(stripped.output).toBe('রেফ ও কখ');
    expect(stripped.notes?.some((n) => n.kind === 'warning')).toBe(true);
    const emoji = '👩‍💻';
    expect(success(runWhitespaceClean(emoji, {})).output).toBe(emoji);
  });

  it('says so when there is nothing to clean', () => {
    const r = success(runWhitespaceClean('already clean\ntext', {}));
    expect(r.output).toBe('already clean\ntext');
    expect(text(r.notes?.[0]?.text ?? '')).toContain('Nothing needed cleaning');
  });

  it('reads option values defensively', () => {
    const o = toWhitespaceOptions({ tabs: 'weird', tabSize: 999, blankLines: 42, lineEndings: 7, trailing: 'yes' });
    expect(o.tabs).toBe('keep');
    expect(o.tabSize).toBe(16);
    expect(o.blankLines).toBe('keep');
    expect(o.lineEndings).toBe('keep');
    expect(o.trailing).toBe(true);
    expect(toWhitespaceOptions({ tabSize: 0 }).tabSize).toBe(4);
  });
});
