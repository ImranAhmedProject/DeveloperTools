import { describe, expect, it } from 'vitest';
import { CLASSIC_OPENING, generateLorem, LOREM_LIMITS, LOREM_WORDS } from './lorem';
import { generateNumbers, MAX_NUMBERS, summarize, type NumberSettings } from './numbers';
import { defaultPasswordSettings, generatePassword, generatePasswords, passwordPools, passwordSpace, planPasswords, strengthOf, type PasswordSettings } from './password';
import { formatScaled, log2Big, pooled, randomBelow, randomInt, sampleUnique, shuffle, toScaled, type Rng } from './random';
import { AWKWARD_SYMBOLS, CHARSET_CHARS, generateStrings, LOOK_ALIKE, randomString, stringBits, SYMBOLS, uniqueCharacters, type StringSettings } from './strings';

/** A fixed byte sequence. It throws when it runs out, so a test notices an unexpected extra draw. */
function scripted(...bytes: number[]): Rng {
  let i = 0;
  return (out) => {
    for (let k = 0; k < out.length; k++) {
      if (i >= bytes.length) throw new Error('the scripted byte source ran out');
      out[k] = bytes[i++] as number;
    }
  };
}

/** A repeatable pseudo-random byte source (xorshift32) for distribution tests. Not secure; for tests only. */
function seeded(seed: number): Rng {
  let x = seed >>> 0 || 1;
  return (out) => {
    for (let k = 0; k < out.length; k++) {
      x ^= x << 13;
      x >>>= 0;
      x ^= x >>> 17;
      x ^= x << 5;
      x >>>= 0;
      out[k] = (x >>> 8) & 0xff;
    }
  };
}

const chiSquare = (counts: number[], expected: number): number => counts.reduce((sum, c) => sum + (c - expected) ** 2 / expected, 0);

describe('randomBelow', () => {
  it('discards values that would make small numbers more likely', () => {
    // n = 3: 2^32 mod 3 = 1, so 4294967295 is thrown away and the next draw (7) is used.
    expect(randomBelow(3, scripted(255, 255, 255, 255, 0, 0, 0, 7))).toBe(1);
  });

  it('needs no random bytes for a range of one', () => {
    expect(randomBelow(1, scripted())).toBe(0);
  });

  it('uses 53 random bits for ranges above 2^32', () => {
    expect(randomBelow(2 ** 40, scripted(0x1f, 255, 255, 255, 255, 255, 255))).toBe(2 ** 40 - 1);
    expect(randomBelow(2 ** 53, scripted(0x1f, 255, 255, 255, 255, 255, 255))).toBe(2 ** 53 - 1);
    expect(randomBelow(2 ** 53, scripted(0xe0, 0, 0, 0, 0, 0, 5))).toBe(5); // the three top bits of the first byte are ignored
  });

  it('rejects ranges that are not whole numbers from 1 to 2^53', () => {
    for (const n of [0, -1, 1.5, Number.NaN, 2 ** 53 + 2]) expect(() => randomBelow(n)).toThrow(RangeError);
  });

  it('is uniform (chi-square test, 6 sides, p = 0.001)', () => {
    const rng = seeded(12345);
    const counts = [0, 0, 0, 0, 0, 0];
    for (let i = 0; i < 60_000; i++) {
      const v = randomBelow(6, rng);
      counts[v] = (counts[v] ?? 0) + 1;
    }
    expect(chiSquare(counts, 10_000)).toBeLessThan(20.5);
  });

  it('is uniform for a range that does not divide 2^32 (n = 1000)', () => {
    const rng = seeded(424242);
    const counts = Array.from({ length: 10 }, () => 0);
    for (let i = 0; i < 100_000; i++) {
      const bucket = Math.floor(randomBelow(1000, rng) / 100);
      counts[bucket] = (counts[bucket] ?? 0) + 1;
    }
    expect(chiSquare(counts, 10_000)).toBeLessThan(27.9); // df = 9, p = 0.001
  });
});

describe('pooled', () => {
  it('serves bytes in order and refills from the source', () => {
    let next = 1;
    const source: Rng = (out) => {
      for (let i = 0; i < out.length; i++) out[i] = next++;
    };
    const rng = pooled(source, 4);
    const out = new Uint8Array(6);
    rng(out);
    expect([...out]).toEqual([1, 2, 3, 4, 5, 6]);
    rng(out);
    expect([...out]).toEqual([7, 8, 9, 10, 11, 12]);
  });
});

describe('randomInt', () => {
  it('includes both ends and handles negative and single-value ranges', () => {
    const rng = seeded(7);
    const seen = new Set<number>();
    for (let i = 0; i < 500; i++) seen.add(randomInt(-2, 2, rng));
    expect([...seen].sort((a, b) => a - b)).toEqual([-2, -1, 0, 1, 2]);
    expect(randomInt(5, 5, scripted())).toBe(5);
  });

  it('accepts the widest range of 2^53 values and refuses wider ones', () => {
    expect(randomInt(-(2 ** 52), 2 ** 52 - 1, scripted(0x1f, 255, 255, 255, 255, 255, 255))).toBe(2 ** 52 - 1);
    expect(() => randomInt(-(2 ** 53) + 1, 2 ** 53 - 1)).toThrow(/too wide/);
  });

  it('rejects numbers JavaScript cannot hold exactly, and a minimum above the maximum', () => {
    expect(() => randomInt(0, 2 ** 53)).toThrow(RangeError);
    expect(() => randomInt(1.5, 3)).toThrow(RangeError);
    expect(() => randomInt(3, 1)).toThrow(/larger than the maximum/);
  });
});

describe('shuffle and sampleUnique', () => {
  it('keeps every element and gives every order about the same chance', () => {
    const rng = seeded(2024);
    const counts = new Map<string, number>();
    for (let i = 0; i < 12_000; i++) {
      const order = shuffle(['a', 'b', 'c'], rng).join('');
      counts.set(order, (counts.get(order) ?? 0) + 1);
    }
    expect(counts.size).toBe(6);
    expect(chiSquare([...counts.values()], 2000)).toBeLessThan(20.5);
  });

  it('draws different numbers, dense and sparse', () => {
    const rng = seeded(99);
    const dense = sampleUnique(10, 1, 10, rng);
    expect([...dense].sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    const sparse = sampleUnique(50, 1, 1_000_000_000, rng);
    expect(new Set(sparse).size).toBe(50);
    expect(sparse.every((v) => v >= 1 && v <= 1_000_000_000)).toBe(true);
    const half = sampleUnique(500, -500, 499, rng);
    expect(new Set(half).size).toBe(500);
  });

  it('refuses to draw more different numbers than exist', () => {
    expect(() => sampleUnique(7, 1, 6)).toThrow(/only 6 different values/);
  });
});

describe('decimal helpers', () => {
  it('toScaled rounds towards the inside of the range', () => {
    expect(toScaled('3.25', 2, 'ceil')).toBe(325n);
    expect(toScaled('3.251', 2, 'ceil')).toBe(326n);
    expect(toScaled('3.251', 2, 'floor')).toBe(325n);
    expect(toScaled('-3.251', 2, 'ceil')).toBe(-325n);
    expect(toScaled('-3.251', 2, 'floor')).toBe(-326n);
    expect(toScaled('-3.25', 2, 'floor')).toBe(-325n);
    expect(toScaled('5', 0, 'floor')).toBe(5n);
    expect(toScaled('.5', 1, 'floor')).toBe(5n);
    expect(toScaled('5.', 0, 'floor')).toBe(5n);
    expect(toScaled('+7', 0, 'floor')).toBe(7n);
    expect(toScaled('  12 ', 0, 'floor')).toBe(12n);
    expect(toScaled('0.1', 1, 'ceil')).toBe(1n);
    expect(toScaled('1.0000000000000000001', 2, 'ceil')).toBe(101n);
    expect(toScaled('1.0000000000000000001', 2, 'floor')).toBe(100n);
  });

  it('toScaled refuses anything that is not a plain decimal number', () => {
    for (const bad of ['', ' ', '-', '.', 'abc', '1e3', '1,5', '1 000', '--1', '1.2.3', '0x10']) expect(toScaled(bad, 2, 'floor')).toBeNull();
  });

  it('formatScaled writes the decimal point and sign correctly', () => {
    expect(formatScaled(325, 2)).toBe('3.25');
    expect(formatScaled(-325, 2)).toBe('-3.25');
    expect(formatScaled(5, 2)).toBe('0.05');
    expect(formatScaled(0, 2)).toBe('0.00');
    expect(formatScaled(-5, 0)).toBe('-5');
    expect(formatScaled(7, 0)).toBe('7');
    expect(formatScaled(-5, 1)).toBe('-0.5');
    expect(formatScaled(9007199254740991, 3)).toBe('9007199254740.991');
  });

  it('log2Big is accurate for small and huge numbers', () => {
    expect(log2Big(1n)).toBe(0);
    expect(log2Big(1024n)).toBe(10);
    expect(log2Big(2n ** 200n)).toBeCloseTo(200, 9);
    expect(log2Big(3n ** 100n)).toBeCloseTo(100 * Math.log2(3), 9);
    expect(log2Big(0n)).toBe(0);
  });
});

/* ------------------------------------------------------------------------------------------------ numbers */

const numberSettings = (patch: Partial<NumberSettings> = {}): NumberSettings => ({ min: '1', max: '6', count: 5, decimals: 0, unique: false, sort: 'none', ...patch });

describe('generateNumbers', () => {
  it('draws whole numbers inside the range', () => {
    const r = generateNumbers(numberSettings({ count: 200 }), seeded(1));
    if (!r.ok) throw new Error(r.error);
    expect(r.values).toHaveLength(200);
    expect(r.values.every((v) => /^[1-6]$/.test(v))).toBe(true);
    expect(new Set(r.values).size).toBe(6);
    expect(r.rangeSize).toBe(6);
  });

  it('works with exact decimals: 0.1 to 0.3 with one decimal place gives only 0.1, 0.2 and 0.3', () => {
    const r = generateNumbers(numberSettings({ min: '0.1', max: '0.3', decimals: 1, count: 300 }), seeded(2));
    if (!r.ok) throw new Error(r.error);
    expect(new Set(r.values)).toEqual(new Set(['0.1', '0.2', '0.3']));
  });

  it('keeps decimals that fit and pads with zeros', () => {
    const r = generateNumbers(numberSettings({ min: '-1', max: '1', decimals: 2, count: 400 }), seeded(3));
    if (!r.ok) throw new Error(r.error);
    expect(r.values.every((v) => /^-?\d\.\d\d$/.test(v))).toBe(true);
    expect(r.values.some((v) => v.startsWith('-'))).toBe(true);
    expect(r.rangeSize).toBe(201);
  });

  it('moves a minimum or maximum with extra decimals to the nearest value inside the range', () => {
    const r = generateNumbers(numberSettings({ min: '1.5', max: '6.5', count: 300 }), seeded(4));
    if (!r.ok) throw new Error(r.error);
    expect(new Set(r.values)).toEqual(new Set(['2', '3', '4', '5', '6']));
  });

  it('can draw negative ranges and very large ones', () => {
    const r = generateNumbers(numberSettings({ min: '-5', max: '-1', count: 100 }), seeded(5));
    if (!r.ok) throw new Error(r.error);
    expect(r.values.every((v) => ['-5', '-4', '-3', '-2', '-1'].includes(v))).toBe(true);
    const big = generateNumbers(numberSettings({ min: '1', max: '9007199254740991', count: 3 }), seeded(6));
    expect(big.ok).toBe(true);
  });

  it('gives different numbers when asked, in any order, and a full range is a permutation', () => {
    const r = generateNumbers(numberSettings({ count: 6, unique: true }), seeded(7));
    if (!r.ok) throw new Error(r.error);
    expect([...r.values].sort()).toEqual(['1', '2', '3', '4', '5', '6']);
  });

  it('sorts', () => {
    const asc = generateNumbers(numberSettings({ min: '1', max: '1000', count: 50, sort: 'asc' }), seeded(8));
    const desc = generateNumbers(numberSettings({ min: '1', max: '1000', count: 50, sort: 'desc' }), seeded(8));
    if (!asc.ok || !desc.ok) throw new Error('failed');
    expect(asc.scaled).toEqual([...asc.scaled].sort((a, b) => a - b));
    expect(desc.scaled).toEqual([...desc.scaled].sort((a, b) => b - a));
  });

  it('explains every kind of mistake', () => {
    const err = (patch: Partial<NumberSettings>): string => {
      const r = generateNumbers(numberSettings(patch));
      if (r.ok) throw new Error('expected an error');
      return r.error;
    };
    expect(err({ min: '9', max: '3' })).toBe('The minimum (9) is larger than the maximum (3).');
    expect(err({ min: '0.11', max: '0.19', decimals: 1 })).toMatch(/no number with 1 decimal place between 0.11 and 0.19/);
    expect(err({ min: 'abc' })).toMatch(/minimum “abc” is not a number/);
    expect(err({ max: '1,5' })).toMatch(/maximum “1,5” is not a number/);
    expect(err({ min: '' })).toBe('Enter the smallest number.');
    expect(err({ max: ' ' })).toBe('Enter the largest number.');
    expect(err({ count: 0 })).toMatch(/count must be a whole number from 1 to 10,000/);
    expect(err({ count: MAX_NUMBERS + 1 })).toMatch(/from 1 to 10,000/);
    expect(err({ decimals: 11 })).toMatch(/decimal places must be from 0 to 10/);
    expect(err({ min: '0', max: '9007199254740993' })).toMatch(/range is too large/);
    expect(err({ count: 7, unique: true })).toMatch(/7 different numbers, but only 6 are possible from 1 to 6/);
    expect(err({ min: '0', max: '1', decimals: 1, count: 12, unique: true })).toMatch(/only 11 are possible from 0 to 1 with 1 decimal place/);
  });

  it('summarizes a batch exactly', () => {
    expect(summarize([1, 2, 3], 0)).toEqual({ sum: '6', mean: '2.00', smallest: '1', largest: '3' });
    expect(summarize([105, 205, -5], 2)).toEqual({ sum: '3.05', mean: '1.0167', smallest: '-0.05', largest: '2.05' });
    expect(summarize([], 0)).toBeNull();
    expect(summarize([-30], 1)).toEqual({ sum: '-3.0', mean: '-3.000', smallest: '-3.0', largest: '-3.0' });
  });
});

/* ------------------------------------------------------------------------------------------------ strings */

const stringSettings = (patch: Partial<StringSettings> = {}): StringSettings => ({ charset: 'alphanumeric', custom: '', excludeLookAlike: false, length: 16, count: 3, noRepeat: false, prefix: '', suffix: '', ...patch });

describe('random strings', () => {
  it('picks every character with the same chance (digits, chi-square)', () => {
    const rng = seeded(31337);
    const text = randomString(Array.from('0123456789'), 50_000, rng);
    const counts = Array.from({ length: 10 }, (_, d) => text.split(String(d)).length - 1);
    expect(chiSquare(counts, 5000)).toBeLessThan(27.9);
  });

  it('can forbid repeated characters', () => {
    const rng = seeded(5);
    for (let i = 0; i < 50; i++) {
      const s = randomString(Array.from('abcdefghij'), 10, rng, true);
      expect(new Set(s).size).toBe(10);
    }
    expect(() => randomString(Array.from('abc'), 4, rng, true)).toThrow();
  });

  it('counts the bits of randomness', () => {
    expect(stringBits(62, 16, false)).toBeCloseTo(16 * Math.log2(62), 9);
    expect(stringBits(10, 10, true)).toBeCloseTo(Math.log2(3628800), 9); // 10!
    expect(stringBits(1, 5, false)).toBe(0);
  });

  it('knows its character sets', () => {
    const check = (charset: StringSettings['charset'], pattern: RegExp): void => {
      const r = generateStrings(stringSettings({ charset, length: 200 }), seeded(11));
      if (!r.ok) throw new Error(r.error);
      expect(r.values.every((v) => pattern.test(v))).toBe(true);
    };
    check('alphanumeric', /^[A-Za-z0-9]{200}$/);
    check('letters', /^[A-Za-z]{200}$/);
    check('lowercase', /^[a-z]{200}$/);
    check('uppercase', /^[A-Z]{200}$/);
    check('digits', /^\d{200}$/);
    check('hex-lower', /^[0-9a-f]{200}$/);
    check('hex-upper', /^[0-9A-F]{200}$/);
    check('base32', /^[A-Z2-7]{200}$/);
    check('base64url', /^[A-Za-z0-9_-]{200}$/);
    expect(CHARSET_CHARS.base64url).toHaveLength(64);
    expect(CHARSET_CHARS.base32).toHaveLength(32);
    expect(CHARSET_CHARS.everything).toHaveLength(62 + SYMBOLS.length);
  });

  it('uses custom characters, ignores repeats and treats emoji as single characters', () => {
    const r = generateStrings(stringSettings({ charset: 'custom', custom: 'aabb🙂🙃', length: 8, count: 20 }), seeded(12));
    if (!r.ok) throw new Error(r.error);
    expect(r.alphabet).toEqual(['a', 'b', '🙂', '🙃']);
    expect(r.notes.join(' ')).toMatch(/2 repeated characters were ignored/);
    expect(r.values.every((v) => Array.from(v).length === 8 && Array.from(v).every((c) => r.alphabet.includes(c)))).toBe(true);
    expect(r.bits).toBeCloseTo(16, 9);
  });

  it('leaves out look-alike characters', () => {
    const r = generateStrings(stringSettings({ excludeLookAlike: true, length: 300 }), seeded(13));
    if (!r.ok) throw new Error(r.error);
    expect(r.alphabet).toHaveLength(62 - LOOK_ALIKE.length);
    expect(r.values.every((v) => !/[il1Lo0O]/.test(v))).toBe(true);
    expect(r.notes.join(' ')).toMatch(/7 look-alike characters/);
  });

  it('adds a prefix and suffix around the random part', () => {
    const r = generateStrings(stringSettings({ prefix: 'id_', suffix: '-x', length: 6, count: 2 }), seeded(14));
    if (!r.ok) throw new Error(r.error);
    expect(r.values.every((v) => /^id_[A-Za-z0-9]{6}-x$/.test(v))).toBe(true);
  });

  it('explains mistakes', () => {
    const err = (patch: Partial<StringSettings>): string => {
      const r = generateStrings(stringSettings(patch));
      if (r.ok) throw new Error('expected an error');
      return r.error;
    };
    expect(err({ length: 0 })).toMatch(/length must be a whole number from 1 to 4,096/);
    expect(err({ count: 1001 })).toMatch(/count must be a whole number from 1 to 1,000/);
    expect(err({ charset: 'custom', custom: '' })).toBe('Type the characters to choose from.');
    expect(err({ charset: 'custom', custom: 'zzzz' })).toMatch(/at least 2 different characters/);
    expect(err({ charset: 'digits', length: 11, noRepeat: true })).toMatch(/at most 10 characters long/);
  });

  it('uniqueCharacters keeps the first of each and whole code points', () => {
    expect(uniqueCharacters('abcabc🙂🙂')).toEqual(['a', 'b', 'c', '🙂']);
  });

  it('never reuses a random draw between strings', () => {
    const r = generateStrings(stringSettings({ count: 200, length: 24 }), seeded(15));
    if (!r.ok) throw new Error(r.error);
    expect(new Set(r.values).size).toBe(200);
  });
});

/* ------------------------------------------------------------------------------------------------ passwords */

const passwordSettings = (patch: Partial<PasswordSettings> = {}): PasswordSettings => ({ ...defaultPasswordSettings, ...patch });

describe('passwords', () => {
  it('makes passwords of the right length with every chosen type in them', () => {
    const r = generatePasswords(passwordSettings(), 20, seeded(21));
    if (!r.ok) throw new Error(r.error);
    expect(r.passwords).toHaveLength(20);
    for (const p of r.passwords) {
      expect(Array.from(p)).toHaveLength(16);
      expect(/[a-z]/.test(p) && /[A-Z]/.test(p) && /\d/.test(p) && [...p].some((c) => SYMBOLS.includes(c))).toBe(true);
      expect([...p].every((c) => /[A-Za-z0-9]/.test(c) || SYMBOLS.includes(c))).toBe(true);
    }
    expect(new Set(r.passwords).size).toBe(20);
  });

  it('reports the strength of the settings: about 103 bits for 16 characters from 89', () => {
    const plan = planPasswords(passwordSettings());
    if (!plan.ok) throw new Error(plan.error);
    expect(plan.info.poolSize).toBe(89);
    expect(plan.info.bits).toBeGreaterThan(100);
    expect(plan.info.bits).toBeLessThan(16 * Math.log2(89) + 1e-9);
  });

  it('respects the exclusions', () => {
    const r = generatePasswords(passwordSettings({ length: 128, excludeLookAlike: true, excludeAwkwardSymbols: true }), 5, seeded(22));
    if (!r.ok) throw new Error(r.error);
    for (const p of r.passwords) {
      expect([...p].some((c) => LOOK_ALIKE.includes(c))).toBe(false);
      expect([...p].some((c) => AWKWARD_SYMBOLS.includes(c))).toBe(false);
    }
  });

  it('can use only some types, and your own symbols', () => {
    const digits = generatePasswords(passwordSettings({ lower: false, upper: false, symbols: false, length: 12 }), 3, seeded(23));
    if (!digits.ok) throw new Error(digits.error);
    expect(digits.passwords.every((p) => /^\d{12}$/.test(p))).toBe(true);
    const own = generatePasswords(passwordSettings({ lower: false, upper: false, digits: false, symbolSet: '#$#', length: 10 }), 3, seeded(24));
    if (!own.ok) throw new Error(own.error);
    expect(own.passwords.every((p) => /^[#$]{10}$/.test(p))).toBe(true);
  });

  it('can forbid repeated characters', () => {
    const r = generatePasswords(passwordSettings({ noRepeat: true, length: 30 }), 20, seeded(25));
    if (!r.ok) throw new Error(r.error);
    expect(r.passwords.every((p) => new Set(p).size === 30)).toBe(true);
  });

  it('puts a character in at most one group, so no character is favoured', () => {
    const pools = passwordPools(passwordSettings({ symbolSet: 'abc!!' }));
    if (!pools.ok) throw new Error(pools.error);
    expect(pools.all).toHaveLength(new Set(pools.all).size);
    expect(pools.pools[3]).toEqual(['!']);
  });

  it('counts the possible passwords exactly (checked against brute force)', () => {
    const brute = (pools: string[][], length: number, noRepeat: boolean, requireEach: boolean): bigint => {
      const all = pools.flat();
      let count = 0n;
      const walk = (prefix: string[]): void => {
        if (prefix.length === length) {
          if (requireEach && !pools.every((p) => prefix.some((c) => p.includes(c)))) return;
          count += 1n;
          return;
        }
        for (const c of all) if (!(noRepeat && prefix.includes(c))) walk([...prefix, c]);
      };
      walk([]);
      return count;
    };
    const cases: Array<[string[][], number]> = [
      [[['a', 'b'], ['1', '2']], 2],
      [[['a', 'b'], ['1', '2'], ['#']], 3],
      [[['a', 'b', 'c'], ['1', '2'], ['#', '$']], 4],
      [[['a'], ['1']], 3]
    ];
    for (const [pools, length] of cases) {
      for (const noRepeat of [false, true]) {
        for (const requireEach of [false, true]) {
          expect(passwordSpace(pools, length, noRepeat, requireEach), JSON.stringify({ pools, length, noRepeat, requireEach })).toBe(brute(pools, length, noRepeat, requireEach));
        }
      }
    }
  });

  it('chooses uniformly among the passwords that fit (4 possible passwords, chi-square)', () => {
    const s = passwordSettings({ length: 2, lower: true, upper: false, digits: true, symbols: false, requireEach: true, excludeLookAlike: false });
    // Use a tiny custom world: one letter group and one digit group, written as a plan.
    const plan = { ok: true as const, pools: [['a', 'b'], ['1']], all: ['a', 'b', '1'], info: { poolSize: 3, bits: 2 } };
    const rng = seeded(77);
    const counts = new Map<string, number>();
    for (let i = 0; i < 20_000; i++) {
      const p = generatePassword(plan, s, rng);
      counts.set(p, (counts.get(p) ?? 0) + 1);
    }
    expect([...counts.keys()].sort()).toEqual(['1a', '1b', 'a1', 'b1']);
    expect(chiSquare([...counts.values()], 5000)).toBeLessThan(16.3); // df = 3, p = 0.001
  });

  it('explains mistakes', () => {
    const err = (patch: Partial<PasswordSettings>, count = 1): string => {
      const r = generatePasswords(passwordSettings(patch), count);
      if (r.ok) throw new Error('expected an error');
      return r.error;
    };
    expect(err({ length: 3 })).toMatch(/length must be a whole number from 4 to 128/);
    expect(err({ length: 129 })).toMatch(/from 4 to 128/);
    expect(err({ lower: false, upper: false, digits: false, symbols: false })).toBe('Choose at least one type of character.');
    expect(err({ lower: false, upper: false, digits: false, symbolSet: '{}', excludeAwkwardSymbols: true })).toMatch(/No symbols are left/);
    expect(err({ length: 12, noRepeat: true, lower: false, upper: false, symbols: false })).toMatch(/at most 10 characters long/);
    expect(err({}, 0)).toMatch(/count must be a whole number from 1 to 20/);
    expect(err({ symbolSet: '' })).toMatch(/No symbols are left/); // symbols on, nothing to choose from
    expect(err({ symbolSet: ' \t ' })).toMatch(/No symbols are left/); // spaces never count as symbols
    expect(err({ symbolSet: '{}[]', excludeAwkwardSymbols: true })).toMatch(/No symbols are left/);
    expect(err({ requireEach: true, length: 4, noRepeat: true, symbols: true, symbolSet: '!' }, 25)).toMatch(/count must be a whole number from 1 to 20/);
  });

  it('rates strength in plain words', () => {
    expect(strengthOf(27.9)).toBe('very-weak');
    expect(strengthOf(28)).toBe('weak');
    expect(strengthOf(49.9)).toBe('weak');
    expect(strengthOf(50)).toBe('fair');
    expect(strengthOf(70)).toBe('strong');
    expect(strengthOf(99.9)).toBe('strong');
    expect(strengthOf(100)).toBe('very-strong');
  });
});

/* ------------------------------------------------------------------------------------------------ lorem ipsum */

describe('lorem ipsum', () => {
  it('has a clean vocabulary', () => {
    expect(new Set(LOREM_WORDS).size).toBe(LOREM_WORDS.length);
    expect(LOREM_WORDS.length).toBeGreaterThan(120);
    expect(LOREM_WORDS.every((w) => /^[a-z]+$/.test(w))).toBe(true);
    expect(CLASSIC_OPENING.every((w) => LOREM_WORDS.includes(w))).toBe(true);
  });

  it('writes paragraphs that start with the classic opening', () => {
    const text = generateLorem({ unit: 'paragraphs', count: 4, startWithLorem: true, format: 'text' }, seeded(41));
    const paragraphs = text.split('\n\n');
    expect(paragraphs).toHaveLength(4);
    expect(paragraphs[0]?.startsWith('Lorem ipsum dolor sit amet, consectetur adipiscing elit.')).toBe(true);
    for (const p of paragraphs) {
      const sentences = p.match(/[^.]+\./g) ?? [];
      expect(sentences.length).toBeGreaterThanOrEqual(3);
      expect(sentences.length).toBeLessThanOrEqual(7);
      expect(p.endsWith('.')).toBe(true);
    }
  });

  it('writes well-formed sentences', () => {
    const text = generateLorem({ unit: 'sentences', count: 60, startWithLorem: false, format: 'text' }, seeded(42));
    const sentences = text.match(/[^.]+\./g)?.map((s) => s.trim()) ?? [];
    expect(sentences).toHaveLength(60);
    for (const s of sentences) {
      expect(s).toMatch(/^[A-Z][a-z]+/);
      const words = s.replace(/[.,]/g, '').split(' ');
      expect(words.length).toBeGreaterThanOrEqual(6);
      expect(words.length).toBeLessThanOrEqual(15);
      expect(s).not.toMatch(/,,|, \.|^,/);
      expect(s).not.toMatch(/\b(\w+) \1\b/); // never the same word twice in a row
    }
  });

  it('writes an exact number of words, starting with the classic opening when asked', () => {
    const words = generateLorem({ unit: 'words', count: 50, startWithLorem: true, format: 'text' }, seeded(43)).split(' ');
    expect(words).toHaveLength(50);
    expect(words.slice(0, 8)).toEqual(['lorem', 'ipsum', 'dolor', 'sit', 'amet', 'consectetur', 'adipiscing', 'elit']);
    expect(generateLorem({ unit: 'words', count: 5, startWithLorem: true, format: 'text' }, seeded(1))).toBe('lorem ipsum dolor sit amet');
    const free = generateLorem({ unit: 'words', count: 200, startWithLorem: false, format: 'text' }, seeded(44)).split(' ');
    expect(free).toHaveLength(200);
    expect(free.every((w, i) => w !== free[i - 1])).toBe(true);
  });

  it('wraps text in <p> for HTML', () => {
    const html = generateLorem({ unit: 'paragraphs', count: 3, startWithLorem: false, format: 'html' }, seeded(45));
    expect(html.split('\n')).toHaveLength(3);
    expect(html.split('\n').every((l) => /^<p>.+<\/p>$/.test(l))).toBe(true);
    expect(generateLorem({ unit: 'words', count: 3, startWithLorem: true, format: 'html' })).toBe('<p>lorem ipsum dolor</p>');
    expect(generateLorem({ unit: 'sentences', count: 1, startWithLorem: true, format: 'html' })).toBe('<p>Lorem ipsum dolor sit amet, consectetur adipiscing elit.</p>');
  });

  it('keeps the count inside the limits', () => {
    expect(generateLorem({ unit: 'words', count: 999_999, startWithLorem: false, format: 'text' }).split(' ')).toHaveLength(LOREM_LIMITS.words);
    expect(generateLorem({ unit: 'paragraphs', count: 0, startWithLorem: false, format: 'text' }).split('\n\n')).toHaveLength(1);
    expect(generateLorem({ unit: 'paragraphs', count: -5, startWithLorem: false, format: 'text' }).split('\n\n')).toHaveLength(1);
  });
});
