import { formatScaled, pooled, randomInt, sampleUnique, toScaled, type Rng } from './random';

export const MAX_NUMBERS = 10_000;
export const MAX_DECIMALS = 10;

export interface NumberSettings {
  min: string;
  max: string;
  count: number;
  /** 0 for whole numbers. */
  decimals: number;
  /** No number twice. */
  unique: boolean;
  sort: 'none' | 'asc' | 'desc';
}

export type NumberResult =
  | { ok: true; values: string[]; /** The same numbers as whole multiples of 10^-decimals. */ scaled: number[]; decimals: number; /** How many different values the range holds. */ rangeSize: number }
  | { ok: false; error: string };

const fractionDigits = (text: string): number => (text.trim().split('.')[1] ?? '').length;

const NOT_A_NUMBER = (label: string, text: string): string => `The ${label} “${text.trim().slice(0, 40)}” is not a number. Use digits with an optional minus sign and decimal point, for example -5 or 0.25.`;

/** Random numbers from `min` to `max` (both included), as exact decimal text. Never uses floating-point rounding, so 0.1 to 0.3 with one decimal gives 0.1, 0.2 and 0.3. */
export function generateNumbers(s: NumberSettings, rng: Rng = pooled()): NumberResult {
  if (!Number.isInteger(s.count) || s.count < 1 || s.count > MAX_NUMBERS) return { ok: false, error: `The count must be a whole number from 1 to ${MAX_NUMBERS.toLocaleString('en-US')}.` };
  if (!Number.isInteger(s.decimals) || s.decimals < 0 || s.decimals > MAX_DECIMALS) return { ok: false, error: `The number of decimal places must be from 0 to ${MAX_DECIMALS}.` };
  if (s.min.trim() === '') return { ok: false, error: 'Enter the smallest number.' };
  if (s.max.trim() === '') return { ok: false, error: 'Enter the largest number.' };

  const lo = toScaled(s.min, s.decimals, 'ceil');
  if (lo === null) return { ok: false, error: NOT_A_NUMBER('minimum', s.min) };
  const hi = toScaled(s.max, s.decimals, 'floor');
  if (hi === null) return { ok: false, error: NOT_A_NUMBER('maximum', s.max) };

  if (lo > hi) {
    const precision = Math.max(fractionDigits(s.min), fractionDigits(s.max), s.decimals);
    const exactMin = toScaled(s.min, precision, 'floor') as bigint;
    const exactMax = toScaled(s.max, precision, 'floor') as bigint;
    if (exactMin > exactMax) return { ok: false, error: `The minimum (${s.min.trim()}) is larger than the maximum (${s.max.trim()}).` };
    return { ok: false, error: `There is no number with ${s.decimals} decimal place${s.decimals === 1 ? '' : 's'} between ${s.min.trim()} and ${s.max.trim()}. Allow more decimal places or widen the range.` };
  }

  const low = Number(lo);
  const high = Number(hi);
  if (!Number.isSafeInteger(low) || !Number.isSafeInteger(high) || high - low + 1 > 2 ** 53) {
    return { ok: false, error: 'The range is too large. Written without the decimal point, the numbers must stay below 9,007,199,254,740,991 in size.' };
  }
  const rangeSize = high - low + 1;
  if (s.unique && s.count > rangeSize) {
    return { ok: false, error: `You asked for ${s.count} different numbers, but only ${rangeSize.toLocaleString('en-US')} ${rangeSize === 1 ? 'is' : 'are'} possible from ${s.min.trim()} to ${s.max.trim()}${s.decimals > 0 ? ` with ${s.decimals} decimal place${s.decimals === 1 ? '' : 's'}` : ''}. Turn off “No repeats”, ask for fewer numbers, or widen the range.` };
  }

  const scaled = s.unique ? sampleUnique(s.count, low, high, rng) : Array.from({ length: s.count }, () => randomInt(low, high, rng));
  if (s.sort === 'asc') scaled.sort((a, b) => a - b);
  if (s.sort === 'desc') scaled.sort((a, b) => b - a);
  return { ok: true, values: scaled.map((v) => formatScaled(v, s.decimals)), scaled, decimals: s.decimals, rangeSize };
}

export interface NumberSummary {
  sum: string;
  mean: string;
  smallest: string;
  largest: string;
}

/** Sum, mean, smallest and largest of a batch, computed on exact whole numbers. */
export function summarize(scaled: number[], decimals: number): NumberSummary | null {
  if (scaled.length === 0) return null;
  let sum = 0n;
  let smallest = scaled[0] as number;
  let largest = smallest;
  for (const v of scaled) {
    sum += BigInt(v);
    if (v < smallest) smallest = v;
    if (v > largest) largest = v;
  }
  const places = Math.min(decimals + 2, MAX_DECIMALS + 2);
  const mean = Number(sum) / scaled.length / 10 ** decimals;
  const sumText = decimals === 0 ? sum.toString() : (() => {
    const negative = sum < 0n;
    const digits = (negative ? -sum : sum).toString().padStart(decimals + 1, '0');
    return `${negative ? '-' : ''}${digits.slice(0, digits.length - decimals)}.${digits.slice(digits.length - decimals)}`;
  })();
  return { sum: sumText, mean: mean.toFixed(places), smallest: formatScaled(smallest, decimals), largest: formatScaled(largest, decimals) };
}
