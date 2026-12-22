import { SYMBOLS, DIGITS, LOWER, UPPER, LOOK_ALIKE, AWKWARD_SYMBOLS, uniqueCharacters } from './strings';
import { log2Big, pooled, randomBelow, type Rng } from './random';

export const MIN_PASSWORD_LENGTH = 4;
export const MAX_PASSWORD_LENGTH = 128;
export const MAX_PASSWORDS = 20;

export interface PasswordSettings {
  length: number;
  lower: boolean;
  upper: boolean;
  digits: boolean;
  symbols: boolean;
  /** The symbols to use when `symbols` is on. */
  symbolSet: string;
  excludeLookAlike: boolean;
  excludeAwkwardSymbols: boolean;
  /** No character twice in one password. */
  noRepeat: boolean;
  /** Every chosen type appears at least once. */
  requireEach: boolean;
}

export const defaultPasswordSettings: PasswordSettings = {
  length: 16,
  lower: true,
  upper: true,
  digits: true,
  symbols: true,
  symbolSet: SYMBOLS,
  excludeLookAlike: false,
  excludeAwkwardSymbols: false,
  noRepeat: false,
  requireEach: true
};

export type Pools = { ok: true; pools: string[][]; all: string[] } | { ok: false; error: string };

/**
 * The groups of characters the settings allow.
 * Turning "symbols" on while no symbol is left (an empty box, or only excluded ones) is an error: quietly leaving the symbols out
 * would give a password that does not match what was asked for.
 */
export function passwordPools(s: PasswordSettings): Pools {
  const keep = (chars: string): string[] => Array.from(chars).filter((c) => !(s.excludeLookAlike && LOOK_ALIKE.includes(c)));
  const pools: string[][] = [];
  if (s.lower) pools.push(keep(LOWER));
  if (s.upper) pools.push(keep(UPPER));
  if (s.digits) pools.push(keep(DIGITS));
  if (s.symbols) {
    const symbols = uniqueCharacters(s.symbolSet).filter((c) => c.trim() !== '' && !(s.excludeLookAlike && LOOK_ALIKE.includes(c)) && !(s.excludeAwkwardSymbols && AWKWARD_SYMBOLS.includes(c)));
    if (symbols.length === 0) return { ok: false, error: 'No symbols are left to choose from. Type some symbols, allow the awkward ones, or turn Symbols off.' };
    pools.push(symbols);
  }
  if (pools.length === 0) return { ok: false, error: 'Choose at least one type of character.' };
  // A character may not sit in two groups: that would make it more likely than the others and the counting below wrong.
  const seen = new Set<string>();
  const disjoint = pools.map((p) => p.filter((c) => (seen.has(c) ? false : (seen.add(c), true)))).filter((p) => p.length > 0);
  return { ok: true, pools: disjoint, all: disjoint.flat() };
}

const power = (n: number, k: number): bigint => (n <= 0 ? 0n : BigInt(n) ** BigInt(k));
function falling(n: number, k: number): bigint {
  if (k > n || n < 0) return 0n;
  let out = 1n;
  for (let i = 0; i < k; i++) out *= BigInt(n - i);
  return out;
}

/** How many different passwords the settings can produce (inclusion–exclusion over the "every type appears" rule). */
export function passwordSpace(pools: string[][], length: number, noRepeat: boolean, requireEach: boolean): bigint {
  const total = pools.reduce((n, p) => n + p.length, 0);
  const count = (n: number): bigint => (noRepeat ? falling(n, length) : power(n, length));
  if (!requireEach) return count(total);
  let sum = 0n;
  for (let mask = 0; mask < 1 << pools.length; mask++) {
    let removed = 0;
    let bits = 0;
    pools.forEach((p, i) => {
      if (mask & (1 << i)) {
        removed += p.length;
        bits += 1;
      }
    });
    const term = count(total - removed);
    sum += bits % 2 === 0 ? term : -term;
  }
  return sum;
}

export interface PasswordInfo {
  poolSize: number;
  /** Bits of randomness: log2 of the number of different passwords the settings can make. */
  bits: number;
}

export type Strength = 'very-weak' | 'weak' | 'fair' | 'strong' | 'very-strong';

/** Plain-language rating of a number of bits. Thresholds follow common practice; no single threshold is official. */
export function strengthOf(bits: number): Strength {
  if (bits < 28) return 'very-weak';
  if (bits < 50) return 'weak';
  if (bits < 70) return 'fair';
  if (bits < 100) return 'strong';
  return 'very-strong';
}

export type PasswordPlan = { ok: true; pools: string[][]; all: string[]; info: PasswordInfo } | { ok: false; error: string };

/** Checks the settings and works out the strength. */
export function planPasswords(s: PasswordSettings): PasswordPlan {
  if (!Number.isInteger(s.length) || s.length < MIN_PASSWORD_LENGTH || s.length > MAX_PASSWORD_LENGTH) return { ok: false, error: `The length must be a whole number from ${MIN_PASSWORD_LENGTH} to ${MAX_PASSWORD_LENGTH}.` };
  const pools = passwordPools(s);
  if (!pools.ok) return pools;
  if (s.requireEach && s.length < pools.pools.length) return { ok: false, error: `With ${pools.pools.length} types required, the password must be at least ${pools.pools.length} characters long.` };
  if (s.noRepeat && s.length > pools.all.length) return { ok: false, error: `Without repeats a password can be at most ${pools.all.length} characters long, because only ${pools.all.length} different characters are allowed. Shorten it or allow repeats.` };
  const space = passwordSpace(pools.pools, s.length, s.noRepeat, s.requireEach);
  return { ok: true, pools: pools.pools, all: pools.all, info: { poolSize: pools.all.length, bits: log2Big(space) } };
}

/**
 * One password, chosen uniformly from all passwords that fit the settings.
 * A password is drawn at random and thrown away if it breaks the "every type appears" rule, so no pattern is favoured.
 */
export function generatePassword(plan: Extract<PasswordPlan, { ok: true }>, s: PasswordSettings, rng: Rng = pooled()): string {
  const { all, pools } = plan;
  for (let attempt = 0; attempt < 100_000; attempt++) {
    let chars: string[];
    if (s.noRepeat) {
      const pool = all.slice();
      chars = [];
      for (let i = 0; i < s.length; i++) {
        const j = i + randomBelow(pool.length - i, rng);
        const picked = pool[j] as string;
        pool[j] = pool[i] as string;
        pool[i] = picked;
        chars.push(picked);
      }
    } else {
      chars = Array.from({ length: s.length }, () => all[randomBelow(all.length, rng)] as string);
    }
    if (!s.requireEach || pools.every((p) => chars.some((c) => p.includes(c)))) return chars.join('');
  }
  throw new Error('Could not make a password that fits these settings.');
}

export type PasswordBatch = { ok: true; passwords: string[]; info: PasswordInfo } | { ok: false; error: string };

export function generatePasswords(s: PasswordSettings, count: number, rng: Rng = pooled()): PasswordBatch {
  if (!Number.isInteger(count) || count < 1 || count > MAX_PASSWORDS) return { ok: false, error: `The count must be a whole number from 1 to ${MAX_PASSWORDS}.` };
  const plan = planPasswords(s);
  if (!plan.ok) return plan;
  return { ok: true, passwords: Array.from({ length: count }, () => generatePassword(plan, s, rng)), info: plan.info };
}
