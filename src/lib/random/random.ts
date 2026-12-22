/**
 * Unbiased random numbers built on a byte source.
 *
 * In the browser the byte source is `crypto.getRandomValues` (a cryptographically secure generator). Tests pass a scripted source.
 * Every function here uses rejection sampling, so no value is more likely than another (a plain `x % n` would favour small values).
 */

export type Rng = (bytes: Uint8Array) => void;

export const defaultRng: Rng = (bytes) => void crypto.getRandomValues(bytes);

const TWO32 = 4294967296;
const TWO53 = 9007199254740992;

/** Largest range `randomBelow` can draw from: 2^53 values (every JavaScript safe integer fits). */
export const MAX_SPAN = TWO53;

/**
 * Serves any number of bytes from a small pool that is refilled from `rng` when empty.
 * Calling `crypto.getRandomValues` once per character is slow when thousands of values are made; the pool is not reused across calls to `pooled`.
 */
export function pooled(rng: Rng = defaultRng, poolSize = 4096): Rng {
  const pool = new Uint8Array(poolSize);
  let position = poolSize;
  return (out) => {
    for (let i = 0; i < out.length; i++) {
      if (position >= pool.length) {
        rng(pool);
        position = 0;
      }
      out[i] = pool[position] ?? 0;
      position += 1;
    }
  };
}

/** A uniformly distributed integer from 0 to n − 1, for 1 ≤ n ≤ 2^53. */
export function randomBelow(n: number, rng: Rng = defaultRng): number {
  if (!Number.isInteger(n) || n < 1 || n > TWO53) throw new RangeError('randomBelow needs a whole number from 1 to 2^53.');
  if (n === 1) return 0;
  if (n <= TWO32) {
    const limit = TWO32 - (TWO32 % n); // the largest multiple of n that fits in 32 bits: values at or above it are discarded
    const b = new Uint8Array(4);
    for (;;) {
      rng(b);
      const x = (((b[0] ?? 0) * 256 + (b[1] ?? 0)) * 256 + (b[2] ?? 0)) * 256 + (b[3] ?? 0);
      if (x < limit) return x % n;
    }
  }
  const limit = TWO53 - (TWO53 % n);
  const b = new Uint8Array(7);
  for (;;) {
    rng(b);
    const high = (((b[0] ?? 0) & 0x1f) * 256 + (b[1] ?? 0)) * 256 + (b[2] ?? 0); // 21 bits
    const low = (((b[3] ?? 0) * 256 + (b[4] ?? 0)) * 256 + (b[5] ?? 0)) * 256 + (b[6] ?? 0); // 32 bits
    const x = high * TWO32 + low; // 53 bits, exact
    if (x < limit) return x % n;
  }
}

/** A uniformly distributed integer from `min` to `max`, both included. */
export function randomInt(min: number, max: number, rng: Rng = defaultRng): number {
  if (!Number.isSafeInteger(min) || !Number.isSafeInteger(max)) throw new RangeError('randomInt needs whole numbers that JavaScript can represent exactly.');
  if (min > max) throw new RangeError('The minimum is larger than the maximum.');
  const span = max - min + 1;
  if (span > TWO53) throw new RangeError('The range is too wide: it can hold at most 2^53 values.');
  return min + randomBelow(span, rng);
}

/** Shuffles the array in place (Fisher–Yates) and returns it. */
export function shuffle<T>(items: T[], rng: Rng = defaultRng): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = randomBelow(i + 1, rng);
    const a = items[i] as T;
    items[i] = items[j] as T;
    items[j] = a;
  }
  return items;
}

/** `count` different integers from `min` to `max`, in random order. */
export function sampleUnique(count: number, min: number, max: number, rng: Rng = defaultRng): number[] {
  const span = max - min + 1;
  if (count > span) throw new RangeError(`There are only ${span} different values from ${min} to ${max}, but ${count} were asked for.`);
  if (span <= 2_000_000 && count * 2 >= span) {
    // Dense: a partial shuffle of the whole range.
    const all = Array.from({ length: span }, (_, i) => min + i);
    for (let i = 0; i < count; i++) {
      const j = i + randomBelow(span - i, rng);
      const a = all[i] as number;
      all[i] = all[j] as number;
      all[j] = a;
    }
    return all.slice(0, count);
  }
  // Sparse: draw and skip repeats. At most about half of the draws are skipped.
  const seen = new Set<number>();
  const out: number[] = [];
  while (out.length < count) {
    const v = randomInt(min, max, rng);
    if (!seen.has(v)) {
      seen.add(v);
      out.push(v);
    }
  }
  return out;
}

/* ---------------------------------------------------------------------------------------------- decimal numbers */

/** Turns text such as "-3.25" into the whole number of 10^-decimals steps that is nearest in the chosen direction. null if it is not a plain decimal number. */
export function toScaled(text: string, decimals: number, mode: 'ceil' | 'floor'): bigint | null {
  const m = /^([+-])?(\d*)(?:\.(\d*))?$/.exec(text.trim());
  if (!m) return null;
  const whole = m[2] ?? '';
  const fraction = m[3] ?? '';
  if (whole === '' && fraction === '') return null;
  const kept = fraction.slice(0, decimals).padEnd(decimals, '0');
  const magnitude = BigInt((whole === '' ? '0' : whole) + kept);
  const extra = /[1-9]/.test(fraction.slice(decimals)) ? 1n : 0n; // digits beyond the wanted precision
  if (m[1] !== '-') return mode === 'floor' ? magnitude : magnitude + extra;
  return mode === 'ceil' ? -magnitude : -(magnitude + extra);
}

/** Writes a scaled whole number as a decimal: (−325, 2) → "-3.25". */
export function formatScaled(value: number, decimals: number): string {
  const negative = value < 0;
  const digits = String(Math.abs(value)).padStart(decimals + 1, '0');
  const whole = digits.slice(0, digits.length - decimals);
  const fraction = digits.slice(digits.length - decimals);
  return `${negative ? '-' : ''}${whole}${decimals > 0 ? `.${fraction}` : ''}`;
}

/** The base-2 logarithm of a positive big integer, accurate to about 15 digits. */
export function log2Big(n: bigint): number {
  if (n <= 0n) return 0;
  const bits = n.toString(2);
  if (bits.length <= 52) return Math.log2(Number(n));
  return Math.log2(Number(BigInt(`0b${bits.slice(0, 52)}`))) + (bits.length - 52);
}
