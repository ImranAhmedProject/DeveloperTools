import { describe, expect, it } from 'vitest';
import { bitLength, bytesToDigits, digitsToBytes, formatInteger, parseInteger, type ByteFormat, type IntegerFormat } from './radix';

const FMT: ByteFormat = { separator: 'space', prefix: false, upper: false, perLine: 0 };
const bytes = (s: string) => new TextEncoder().encode(s);
const IF: IntegerFormat = { prefix: false, upper: false, group: 0, twos: 0, pad: false };

describe('bytesToDigits', () => {
  it('writes bytes as 8-bit groups or hex pairs', () => {
    expect(bytesToDigits(bytes('Hi'), 2, FMT)).toBe('01001000 01101001');
    expect(bytesToDigits(bytes('Hi'), 16, FMT)).toBe('48 69');
  });
  it('supports separators, prefixes, case and line length', () => {
    expect(bytesToDigits(bytes('Hi!'), 16, { ...FMT, separator: 'none' })).toBe('486921');
    expect(bytesToDigits(bytes('Hi!'), 16, { ...FMT, separator: 'colon', upper: true })).toBe('48:69:21');
    expect(bytesToDigits(bytes('Hi!'), 16, { ...FMT, separator: 'comma', prefix: true })).toBe('0x48, 0x69, 0x21');
    expect(bytesToDigits(bytes('Hi!'), 2, { ...FMT, prefix: true })).toBe('0b01001000 0b01101001 0b00100001');
    expect(bytesToDigits(bytes('abcdef'), 16, { ...FMT, perLine: 4 })).toBe('61 62 63 64\n65 66');
    expect(bytesToDigits(bytes('ab'), 16, { ...FMT, separator: 'newline' })).toBe('61\n62');
  });
  it('encodes non-ASCII text as UTF-8 bytes', () => {
    expect(bytesToDigits(bytes('é'), 16, FMT)).toBe('c3 a9');
    expect(bytesToDigits(bytes('😀'), 16, { ...FMT, upper: true })).toBe('F0 9F 98 80');
  });
});

describe('digitsToBytes (hex)', () => {
  const hex = (s: string): string => {
    const r = digitsToBytes(s, 16);
    if (!r.ok) throw new Error(r.error.message);
    return new TextDecoder().decode(r.bytes);
  };
  it('reads the usual ways of writing hex bytes', () => {
    for (const s of ['48 65 6c 6c 6f', '48656c6c6f', '0x48, 0x65, 0x6c, 0x6c, 0x6f', '\\x48\\x65\\x6c\\x6c\\x6f', '48:65:6C:6C:6F', '%48%65%6c%6c%6f', '48\n65\n6c 6c,6f', '48 65 6C6c 6F']) expect(hex(s)).toBe('Hello');
  });
  it('reads a one-digit group only when it has a prefix', () => {
    const r = digitsToBytes('0xA 0x1', 16);
    expect(r.ok && [...r.bytes]).toEqual([10, 1]);
    expect(r.ok && r.padded).toBe(2);
    expect(digitsToBytes('4 8', 16).ok).toBe(false);
  });
  it('points at an odd group and at a wrong digit', () => {
    const odd = digitsToBytes('48 656 6c', 16);
    expect(odd.ok).toBe(false);
    if (!odd.ok) {
      expect(odd.error.message).toContain('656');
      expect(odd.error.message).toContain('3 hex digits');
      expect(odd.error.offset).toBe(3);
    }
    const bad = digitsToBytes('48 6g', 16);
    expect(bad.ok).toBe(false);
    if (!bad.ok) {
      expect(bad.error.message).toContain('“g” at position 5');
      expect(bad.error.offset).toBe(4);
    }
  });
  it('accepts empty input as zero bytes', () => {
    const r = digitsToBytes('  \n ', 16);
    expect(r.ok && r.bytes.length).toBe(0);
  });
  it('rejects stray punctuation', () => {
    const r = digitsToBytes('48 #65', 16);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.offset).toBe(3);
  });
});

describe('digitsToBytes (binary)', () => {
  const text = (s: string): string => {
    const r = digitsToBytes(s, 2);
    if (!r.ok) throw new Error(r.error.message);
    return new TextDecoder().decode(r.bytes);
  };
  it('reads groups, runs and prefixed bytes', () => {
    expect(text('01001000 01101001')).toBe('Hi');
    expect(text('0100100001101001')).toBe('Hi');
    expect(text('0b01001000, 0b01101001')).toBe('Hi');
    expect(text('01001000\n01101001')).toBe('Hi');
  });
  it('zero-pads short groups and says how many', () => {
    const r = digitsToBytes('1001000 1101001', 2);
    expect(r.ok && new TextDecoder().decode(r.bytes)).toBe('Hi');
    expect(r.ok && r.padded).toBe(2);
  });
  it('refuses runs that are not whole bytes, and other digits', () => {
    const run = digitsToBytes('0100100001', 2);
    expect(run.ok).toBe(false);
    if (!run.ok) expect(run.error.message).toContain('10 bits');
    const bad = digitsToBytes('0100 2000', 2);
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.error.message).toContain('“2” at position 6');
  });
});

describe('parseInteger', () => {
  const num = (s: string, from: Parameters<typeof parseInteger>[1] = 'auto'): string => {
    const r = parseInteger(s, from);
    if (!r.ok) throw new Error(r.message);
    return r.value.toString();
  };
  it('reads decimal, signs and prefixes', () => {
    expect(num('255')).toBe('255');
    expect(num(' -42 ')).toBe('-42');
    expect(num('+7')).toBe('7');
    expect(num('0xFF')).toBe('255');
    expect(num('0b1010')).toBe('10');
    expect(num('0o17')).toBe('15');
    expect(num('-0x10')).toBe('-16');
    expect(num('1_000_000')).toBe('1000000');
  });
  it('uses the chosen base for numbers without a prefix', () => {
    expect(num('ff', 16)).toBe('255');
    expect(num('1010', 2)).toBe('10');
    expect(num('777', 8)).toBe('511');
    expect(num('0xff', 16)).toBe('255');
    expect(num('0b1f', 16)).toBe('2847'); // 0x0b1f: valid hex, not a binary prefix
  });
  it('keeps numbers of any size exact', () => {
    expect(num('123456789012345678901234567890')).toBe('123456789012345678901234567890');
    expect(num('0xFFFFFFFFFFFFFFFFFFFF')).toBe('1208925819614629174706175');
  });
  it('explains what is wrong', () => {
    const a = parseInteger('12G', 16);
    expect(!a.ok && a.message).toContain('“G” is not a hexadecimal digit');
    const b = parseInteger('ff', 10);
    expect(!b.ok && b.hint).toContain('hexadecimal');
    const c = parseInteger('1.5', 10);
    expect(!c.ok && c.hint).toContain('whole numbers');
    const d = parseInteger('0xFF', 10);
    expect(!d.ok && d.message).toContain('starts with 0x');
    expect(parseInteger('', 'auto').ok).toBe(false);
    expect(parseInteger('0x', 'auto').ok).toBe(false);
  });
});

describe('formatInteger', () => {
  const f = (n: bigint, base: 2 | 8 | 10 | 16, o: Partial<IntegerFormat> = {}): string => {
    const r = formatInteger(n, base, { ...IF, ...o });
    if (!r.ok) throw new Error(r.message);
    return r.text;
  };
  it('writes any base', () => {
    expect(f(255n, 2)).toBe('11111111');
    expect(f(255n, 8)).toBe('377');
    expect(f(255n, 10)).toBe('255');
    expect(f(255n, 16)).toBe('ff');
    expect(f(255n, 16, { upper: true, prefix: true })).toBe('0xFF');
    expect(f(5n, 2, { prefix: true })).toBe('0b101');
    expect(f(5n, 10, { prefix: true })).toBe('5');
  });
  it('groups digits from the right and pads to whole bytes', () => {
    expect(f(255n, 2, { group: 4 })).toBe('1111 1111');
    expect(f(5n, 2, { pad: true })).toBe('00000101');
    expect(f(5n, 2, { pad: true, group: 4 })).toBe('0000 0101');
    expect(f(0xabcdefn, 16, { group: 2 })).toBe('ab cd ef');
    expect(f(0xabcden, 16, { group: 2 })).toBe('a bc de'); // groups are counted from the right
    expect(f(10n, 16, { pad: true })).toBe('0a');
  });
  it('shows negative numbers with a sign, or as two’s complement', () => {
    expect(f(-5n, 2)).toBe('-101');
    expect(f(-1n, 2, { twos: 8 })).toBe('11111111');
    expect(f(-128n, 2, { twos: 8 })).toBe('10000000');
    expect(f(-1n, 16, { twos: 32 })).toBe('ffffffff');
    expect(f(-2n, 16, { twos: 64, upper: true })).toBe('FFFFFFFFFFFFFFFE');
    expect(f(255n, 2, { twos: 8 })).toBe('11111111');
    expect(f(5n, 2, { twos: 8 })).toBe('00000101');
    expect(f(-255n, 10, { twos: 8 })).toBe('-255');
  });
  it('refuses numbers that do not fit', () => {
    const r = formatInteger(-129n, 2, { ...IF, twos: 8 });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.message).toContain('-128 to 255');
    expect(formatInteger(256n, 16, { ...IF, twos: 8 }).ok).toBe(false);
  });
  it('handles huge numbers and zero', () => {
    expect(f(2n ** 100n, 16)).toBe('10000000000000000000000000');
    expect(f(0n, 2)).toBe('0');
    expect(f(0n, 2, { pad: true })).toBe('00000000');
  });
});

describe('bitLength', () => {
  it('counts the bits of the size', () => {
    expect(bitLength(0n)).toBe(0);
    expect(bitLength(1n)).toBe(1);
    expect(bitLength(255n)).toBe(8);
    expect(bitLength(256n)).toBe(9);
    expect(bitLength(-255n)).toBe(8);
  });
});
