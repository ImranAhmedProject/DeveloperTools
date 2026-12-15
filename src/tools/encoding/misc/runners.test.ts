import { describe, expect, it } from 'vitest';
import type { RunResult } from '@/tools/shared/TextTool';
import { runRadix, runUnicode } from './runners';

const ok = (r: RunResult) => {
  if (!r.ok) throw new Error(typeof r.error.message === 'string' ? r.error.message : r.error.message.en);
  return r;
};
const stat = (r: RunResult, en: string): string | undefined => {
  const res = ok(r);
  return res.stats?.find((s) => (typeof s.label === 'string' ? s.label : s.label.en) === en)?.value;
};
const notes = (r: RunResult): string[] => ok(r).notes?.map((n) => (typeof n.text === 'string' ? n.text : n.text.en)) ?? [];

describe('binary converter', () => {
  it('text → binary', () => {
    const r = ok(runRadix(2, 'Hi', { mode: 'text' }));
    expect(r.output).toBe('01001000 01101001');
    expect(stat(r, 'Bytes (UTF-8)')).toBe('2');
    expect(stat(r, 'Bits')).toBe('16');
  });
  it('uses the chosen separator, prefix and line length', () => {
    expect(ok(runRadix(2, 'Hi', { mode: 'text', separator: 'none' })).output).toBe('0100100001101001');
    expect(ok(runRadix(2, 'Hi', { mode: 'text', separator: 'comma', prefix: true })).output).toBe('0b01001000, 0b01101001');
    expect(ok(runRadix(2, 'Hello', { mode: 'text', perLine: '2' })).output.split('\n')).toHaveLength(3);
  });
  it('binary → text, with Bangla and emoji', () => {
    const bin = ok(runRadix(2, 'হ্যালো 👋', { mode: 'text' })).output;
    const back = ok(runRadix(2, bin, { mode: 'bytes' }));
    expect(back.output).toBe('হ্যালো 👋');
    expect(stat(back, 'Decoded as')).toBe('UTF-8');
  });
  it('warns when the bytes are not UTF-8, and when groups were padded', () => {
    const bad = runRadix(2, '11111111 11111110', { mode: 'bytes' });
    expect(ok(bad).output).toBe('��');
    expect(notes(bad)[0]).toContain('not valid UTF-8');
    expect(notes(runRadix(2, '1001000 1101001', { mode: 'bytes' }))[0]).toContain('2 groups had fewer than 8 bits');
  });
  it('reports the line, column and a frame of an invalid digit', () => {
    const r = runRadix(2, '01001000\n0110 2001', { mode: 'bytes' });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect([r.error.line, r.error.column]).toEqual([2, 6]);
      expect(r.error.frame).toContain('2 |');
      expect(String(r.error.message)).toContain('not a binary digit');
    }
  });
  it('converts numbers between bases and shows every base for a single number', () => {
    const r = runRadix(2, '255', { mode: 'number', from: 'auto', to: '2' });
    expect(ok(r).output).toBe('11111111');
    expect([stat(r, 'Decimal'), stat(r, 'Binary'), stat(r, 'Octal'), stat(r, 'Hexadecimal'), stat(r, 'Bits needed')]).toEqual(['255', '11111111', '377', 'FF', '8']);
  });
  it('converts several numbers, keeping one result per line, with prefixes of any base', () => {
    const r = ok(runRadix(2, '255\n0b1010\n0xFF\n\n-42, 7', { mode: 'number', from: 'auto', to: '2' }));
    expect(r.output).toBe('11111111\n1010\n11111111\n\n-101010 111');
    expect(r.stats?.[0]?.value).toBe('5');
    expect(notes(runRadix(2, '-42', { mode: 'number', to: '2' }))[0]).toContain('minus sign');
  });
  it('writes two’s complement, groups and padding', () => {
    expect(ok(runRadix(2, '-1', { mode: 'number', to: '2', twos: '8' })).output).toBe('11111111');
    expect(ok(runRadix(2, '5', { mode: 'number', to: '2', pad: true, group: '4' })).output).toBe('0000 0101');
    expect(ok(runRadix(2, '-42', { mode: 'number', to: '2', twos: '16', group: '4' })).output).toBe('1111 1111 1101 0110');
  });
  it('names the number that cannot be read, with its line and column', () => {
    const r = runRadix(2, '10\n12 x7', { mode: 'number', from: '10', to: '2' });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect([r.error.line, r.error.column]).toEqual([2, 4]);
      expect(String(r.error.message)).toContain('“x7”');
    }
    const range = runRadix(2, '300', { mode: 'number', to: '2', twos: '8' });
    expect(range.ok).toBe(false);
  });
});

describe('hexadecimal converter', () => {
  it('text → hex with options', () => {
    expect(ok(runRadix(16, 'Hi!', { mode: 'text' })).output).toBe('48 69 21');
    expect(ok(runRadix(16, 'Hi!', { mode: 'text', separator: 'colon', upper: true })).output).toBe('48:69:21');
    expect(ok(runRadix(16, 'Hi!', { mode: 'text', separator: 'comma', prefix: true })).output).toBe('0x48, 0x69, 0x21');
    expect(ok(runRadix(16, 'é', { mode: 'text', upper: true })).output).toBe('C3 A9');
  });
  it('hex → text from the usual notations', () => {
    for (const s of ['48 65 6c 6c 6f', '48656c6c6f', '0x48, 0x65, 0x6c, 0x6c, 0x6f', '\\x48\\x65\\x6c\\x6c\\x6f', '48:65:6C:6C:6F']) expect(ok(runRadix(16, s, { mode: 'bytes' })).output).toBe('Hello');
  });
  it('points at a group with an odd number of digits', () => {
    const r = runRadix(16, '48 65\n6c6 6f', { mode: 'bytes' });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect([r.error.line, r.error.column]).toEqual([2, 1]);
      expect(String(r.error.message)).toContain('3 hex digits');
    }
  });
  it('converts numbers to hex', () => {
    expect(ok(runRadix(16, '255\n65535\n3735928559', { mode: 'number', to: '16', upper: true, prefix: true })).output).toBe('0xFF\n0xFFFF\n0xDEADBEEF');
    expect(ok(runRadix(16, 'ff 0b101', { mode: 'number', from: '16', to: '10' })).output).toBe('255 45313'); // 0b101 is hexadecimal 0x0B101 here, not a binary prefix
    expect(ok(runRadix(16, '-1', { mode: 'number', to: '16', twos: '32' })).output).toBe('ffffffff');
  });
  it('stays exact for very large numbers', () => {
    const big = '123456789012345678901234567890';
    const r = ok(runRadix(16, big, { mode: 'number', to: '16' }));
    expect(BigInt(`0x${r.output}`).toString()).toBe(big);
  });
});

describe('unicode converter', () => {
  it('escapes text in the chosen style', () => {
    const r = ok(runUnicode('Hi é😀', { mode: 'escape', style: 'js', ascii: true }));
    expect(r.output).toBe('Hi \\u00E9\\uD83D\\uDE00');
    expect([stat(r, 'Characters (code points)'), stat(r, 'UTF-16 code units'), stat(r, 'UTF-8 bytes')]).toEqual(['5', '6', '9']);
    expect(ok(runUnicode('Hi', { mode: 'escape', style: 'u+' })).output).toBe('U+0048 U+0069');
    expect(ok(runUnicode('Hi é', { mode: 'escape', style: 'js', ascii: false })).output).toBe('\\u0048\\u0069\\u0020\\u00E9');
  });
  it('turns escapes back into text', () => {
    const r = ok(runUnicode('\\u0048\\u0069 \\u{1F600} U+0021 &#x41; &#66; \\n', { mode: 'unescape', controls: true }));
    expect(r.output).toBe('Hi 😀 ! A B \n');
    expect(stat(r, 'Escapes replaced')).toBe('7');
  });
  it('says when there is nothing to unescape, and warns about impossible code points', () => {
    expect(notes(runUnicode('plain text', { mode: 'unescape' }))[0]).toContain('No escapes were found');
    expect(notes(runUnicode('U+110000', { mode: 'unescape' }))[0]).toContain('above U+10FFFF');
    expect(notes(runUnicode('\\uD83D', { mode: 'unescape' }))[0]).toContain('unpaired surrogate');
  });
  it('reads CSS escapes only when asked', () => {
    expect(ok(runUnicode('\\f101', { mode: 'unescape', css: false, controls: false })).output).toBe('\\f101');
    expect(ok(runUnicode('\\f101', { mode: 'unescape', css: false })).output).toBe('\f101'); // \f is a form feed when escapes such as \n are read
    expect(ok(runUnicode('\\f101', { mode: 'unescape', css: true })).output).toBe('');
  });
  it('inspects characters and warns about invisible and bidirectional ones', () => {
    const r = ok(runUnicode('A​বা‮', { mode: 'inspect' }));
    const lines = r.output.split('\n');
    expect(lines[0]).toMatch(/^Code point +UTF-8 +UTF-16 +Category +Script +Character$/);
    expect(lines).toHaveLength(6);
    expect(r.output).toContain('ZERO WIDTH SPACE');
    expect(r.output).toContain('RIGHT-TO-LEFT OVERRIDE');
    const n = notes(runUnicode('A​বা‮', { mode: 'inspect' }));
    expect(n.some((t) => t.includes('Trojan Source'))).toBe(true);
    expect(n.some((t) => t.includes('1 invisible character'))).toBe(true);
    expect(stat(r, 'Scripts')).toBe('Latin, Bengali');
  });
  it('lists at most 2,000 characters and says how many were left out', () => {
    const r = ok(runUnicode('x'.repeat(2500), { mode: 'inspect' }));
    expect(r.output.split('\n')).toHaveLength(2002);
    expect(r.output.split('\n').at(-1)).toContain('500 more characters not listed');
    expect(stat(r, 'Characters')).toBe('2,500');
  });
});
