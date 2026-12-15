/**
 * UUIDs as defined in RFC 9562 (which replaces RFC 4122): versions 1, 3, 4, 5 and 7, plus the nil and max UUIDs,
 * parsing in every common notation, and an inspector (version, variant, embedded time). Everything runs in the browser;
 * random values come from crypto.getRandomValues.
 */
import { md5, sha1 } from './hashes';

export type Rng = (bytes: Uint8Array) => void;
export const defaultRng: Rng = (bytes) => void crypto.getRandomValues(bytes);

export const NIL_UUID = '00000000-0000-0000-0000-000000000000';
export const MAX_UUID = 'ffffffff-ffff-ffff-ffff-ffffffffffff';

/** The namespaces defined in RFC 9562 appendix C. */
export const NAMESPACES = {
  dns: '6ba7b810-9dad-11d1-80b4-00c04fd430c8',
  url: '6ba7b811-9dad-11d1-80b4-00c04fd430c8',
  oid: '6ba7b812-9dad-11d1-80b4-00c04fd430c8',
  x500: '6ba7b814-9dad-11d1-80b4-00c04fd430c8'
} as const;

const hex2 = (b: number): string => b.toString(16).padStart(2, '0');

export function bytesToUuid(b: Uint8Array): string {
  const h = Array.from(b, hex2).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/* ----------------------------------------------------------------------------------------------- parsing */

export type ParsedUuid = { ok: true; bytes: Uint8Array } | { ok: false; reason: string };

/** Reads a UUID written as 8-4-4-4-12, without hyphens, in braces, quotes, or as `urn:uuid:…`. */
export function parseUuid(text: string): ParsedUuid {
  let t = text.trim();
  t = t.replace(/^urn:uuid:/i, '');
  const wrapped = /^\{(.*)\}$/.exec(t) ?? /^"(.*)"$/.exec(t) ?? /^'(.*)'$/.exec(t);
  if (wrapped) t = (wrapped[1] as string).trim();
  if (t === '') return { ok: false, reason: 'Empty.' };
  const bad = /[^0-9a-fA-F-]/.exec(t);
  if (bad) return { ok: false, reason: `“${bad[0]}” at position ${bad.index + 1} is not a hexadecimal digit or a hyphen.` };
  const digits = t.replace(/-/g, '');
  if (digits.length !== 32) return { ok: false, reason: `Has ${digits.length} hexadecimal digits; a UUID has exactly 32.` };
  if (t.includes('-') && !/^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(t)) return { ok: false, reason: 'The hyphens are not in the 8-4-4-4-12 pattern.' };
  return { ok: true, bytes: Uint8Array.from(digits.match(/../g) as string[], (h) => parseInt(h, 16)) };
}

export interface UuidFormat {
  uppercase: boolean;
  hyphens: boolean;
  braces: boolean;
  urn: boolean;
}

export function formatUuid(uuid: string, f: UuidFormat): string {
  let s = f.hyphens ? uuid.toLowerCase() : uuid.toLowerCase().replace(/-/g, '');
  if (f.uppercase) s = s.toUpperCase();
  // `urn:uuid:` is a complete notation of its own, so it takes the place of braces instead of stacking with them.
  if (f.urn) return `urn:uuid:${s}`;
  return f.braces ? `{${s}}` : s;
}

/* ------------------------------------------------------------------------------------------------ builders */

function withVersionAndVariant(bytes: Uint8Array, version: number): Uint8Array {
  bytes[6] = ((bytes[6] as number) & 0x0f) | (version << 4);
  bytes[8] = ((bytes[8] as number) & 0x3f) | 0x80;
  return bytes;
}

/** Version 4: 122 random bits. */
export function uuidV4(rng: Rng = defaultRng): string {
  const b = new Uint8Array(16);
  rng(b);
  return bytesToUuid(withVersionAndVariant(b, 4));
}

function nameBased(version: 3 | 5, name: string, namespace: string): string {
  const ns = parseUuid(namespace);
  if (!ns.ok) throw new Error(`The namespace is not a valid UUID: ${ns.reason}`);
  const text = new TextEncoder().encode(name);
  const data = new Uint8Array(16 + text.length);
  data.set(ns.bytes);
  data.set(text, 16);
  const digest = version === 3 ? md5(data) : sha1(data);
  return bytesToUuid(withVersionAndVariant(digest.slice(0, 16), version));
}

/** Version 3: MD5 of the namespace and the name. Same input, same UUID. */
export const uuidV3 = (name: string, namespace: string): string => nameBased(3, name, namespace);
/** Version 5: SHA-1 of the namespace and the name. Same input, same UUID. Prefer it to version 3. */
export const uuidV5 = (name: string, namespace: string): string => nameBased(5, name, namespace);

const RAND_B_BITS = 62n;
const RAND_B_MASK = (1n << RAND_B_BITS) - 1n;

/** Version 7 from its parts: milliseconds since 1970 (48 bits), `randA` (12 bits) and `randB` (62 bits). */
export function buildUuidV7(unixMs: number, randA: number, randB: bigint): string {
  const b = new Uint8Array(16);
  let ms = BigInt(Math.floor(unixMs));
  for (let i = 5; i >= 0; i--) {
    b[i] = Number(ms & 0xffn);
    ms >>= 8n;
  }
  b[6] = 0x70 | ((randA >> 8) & 0x0f);
  b[7] = randA & 0xff;
  const rb = randB & RAND_B_MASK;
  b[8] = 0x80 | Number((rb >> 56n) & 0x3fn);
  for (let i = 0; i < 7; i++) b[15 - i] = Number((rb >> BigInt(8 * i)) & 0xffn);
  return bytesToUuid(b);
}

/**
 * A version 7 generator. UUIDs made in the same millisecond keep counting up (RFC 9562 §6.2, method 1), so a batch is always
 * in increasing order, and the clock going backwards never produces a smaller UUID.
 */
export function createUuidV7Generator(rng: Rng = defaultRng, clock: () => number = Date.now): () => string {
  let last = -1;
  let a = 0;
  let b = 0n;
  return () => {
    const now = Math.floor(clock());
    if (now > last) {
      last = now;
      const r = new Uint8Array(10);
      rng(r);
      a = (((r[0] as number) << 8) | (r[1] as number)) & 0x07ff; // the top bit stays 0, which leaves room to count
      b = 0n;
      for (let i = 2; i < 10; i++) b = (b << 8n) | BigInt(r[i] as number);
      b &= RAND_B_MASK >> 1n;
    } else {
      b += 1n;
      if (b > RAND_B_MASK) {
        b = 0n;
        a += 1;
        if (a > 0xfff) {
          a = 0;
          last += 1;
        }
      }
    }
    return buildUuidV7(last, a, b);
  };
}

const GREGORIAN_OFFSET_MS = 12_219_292_800_000; // 1582-10-15 to 1970-01-01

/** Version 1 from its parts: unix milliseconds, a 0–9999 sub-millisecond step, a 14-bit clock sequence and a 6-byte node. */
export function buildUuidV1(unixMs: number, sub: number, clockSeq: number, node: Uint8Array): string {
  const ticks = BigInt(Math.floor(unixMs) + GREGORIAN_OFFSET_MS) * 10_000n + BigInt(sub);
  const b = new Uint8Array(16);
  const low = ticks & 0xffffffffn;
  const mid = (ticks >> 32n) & 0xffffn;
  const high = (ticks >> 48n) & 0x0fffn;
  for (let i = 0; i < 4; i++) b[3 - i] = Number((low >> BigInt(8 * i)) & 0xffn);
  b[4] = Number(mid >> 8n);
  b[5] = Number(mid & 0xffn);
  b[6] = 0x10 | Number(high >> 8n);
  b[7] = Number(high & 0xffn);
  b[8] = 0x80 | ((clockSeq >> 8) & 0x3f);
  b[9] = clockSeq & 0xff;
  b.set(node.slice(0, 6), 10);
  return bytesToUuid(b);
}

/** A version 1 generator with a random node ID (multicast bit set, as RFC 9562 §6.10 requires, so it never matches a real MAC address). */
export function createUuidV1Generator(rng: Rng = defaultRng, clock: () => number = Date.now): () => string {
  const seed = new Uint8Array(8);
  rng(seed);
  const node = seed.slice(0, 6);
  node[0] = (node[0] as number) | 0x01;
  const clockSeq = (((seed[6] as number) << 8) | (seed[7] as number)) & 0x3fff;
  let lastMs = -1;
  let sub = 0;
  return () => {
    let now = Math.floor(clock());
    if (now > lastMs) {
      lastMs = now;
      sub = 0;
    } else {
      now = lastMs;
      sub += 1;
      if (sub > 9999) {
        sub = 0;
        lastMs += 1;
        now = lastMs;
      }
    }
    return buildUuidV1(now, sub, clockSeq, node);
  };
}

/* ------------------------------------------------------------------------------------------------ inspecting */

export interface UuidInfo {
  uuid: string;
  /** 0–15, or null for the nil and max UUIDs. */
  version: number | null;
  kind: string;
  variant: string;
  /** The embedded time, for versions 1, 6 and 7. */
  time?: { iso: string; unixMs: number };
  /** Node ID of a version 1 or 6 UUID. */
  node?: string;
  notes: string[];
}

const KIND: Record<number, string> = {
  1: 'Version 1 — time and node',
  2: 'Version 2 — DCE security',
  3: 'Version 3 — name-based (MD5)',
  4: 'Version 4 — random',
  5: 'Version 5 — name-based (SHA-1)',
  6: 'Version 6 — reordered time',
  7: 'Version 7 — Unix time and random',
  8: 'Version 8 — custom'
};

const toIso = (ms: number): string => {
  const d = new Date(ms);
  return Number.isFinite(d.getTime()) ? d.toISOString() : 'out of range';
};

export function inspectUuid(bytes: Uint8Array): UuidInfo {
  const uuid = bytesToUuid(bytes);
  const hex = uuid.replace(/-/g, '');
  const notes: string[] = [];
  if (uuid === NIL_UUID) return { uuid, version: null, kind: 'Nil UUID', variant: 'n/a', notes: ['All bits are 0. It means “no value”.'] };
  if (uuid === MAX_UUID) return { uuid, version: null, kind: 'Max UUID', variant: 'n/a', notes: ['All bits are 1. It is the largest possible UUID.'] };
  const b8 = bytes[8] as number;
  const variant = b8 >> 6 === 0b10 ? 'RFC 9562 (standard)' : b8 >> 7 === 0 ? 'NCS (reserved, old Apollo systems)' : b8 >> 5 === 0b110 ? 'Microsoft (reserved, old COM GUIDs)' : 'Reserved for the future';
  const version = (bytes[6] as number) >> 4;
  const info: UuidInfo = { uuid, version, kind: variant === 'RFC 9562 (standard)' ? (KIND[version] ?? `Version ${version} — undefined`) : 'Not an RFC 9562 UUID', variant, notes };
  if (variant !== 'RFC 9562 (standard)') {
    notes.push('The variant bits show that this is not laid out like a standard UUID, so the version number and the fields below do not apply.');
    return info;
  }
  if (version === 1) {
    const ticks = (BigInt(`0x${hex.slice(12, 16).slice(1)}`) << 48n) | (BigInt(`0x${hex.slice(8, 12)}`) << 32n) | BigInt(`0x${hex.slice(0, 8)}`);
    const ms = Number(ticks / 10_000n) - GREGORIAN_OFFSET_MS;
    info.time = { iso: toIso(ms), unixMs: ms };
    info.node = hex.slice(20).replace(/(..)(?!$)/g, '$1:');
    notes.push((parseInt(hex.slice(20, 22), 16) & 1) === 1 ? 'The node ID has the multicast bit set, so it is random and not a real MAC address.' : 'The node ID may be the MAC address of the computer that made it.');
  } else if (version === 6) {
    const ticks = (BigInt(`0x${hex.slice(0, 8)}`) << 28n) | (BigInt(`0x${hex.slice(8, 12)}`) << 12n) | BigInt(`0x${hex.slice(13, 16)}`);
    const ms = Number(ticks / 10_000n) - GREGORIAN_OFFSET_MS;
    info.time = { iso: toIso(ms), unixMs: ms };
    info.node = hex.slice(20).replace(/(..)(?!$)/g, '$1:');
  } else if (version === 7) {
    const ms = Number(BigInt(`0x${hex.slice(0, 12)}`));
    info.time = { iso: toIso(ms), unixMs: ms };
    notes.push('The first 48 bits are the creation time, so these UUIDs sort by time.');
  } else if (version === 3 || version === 5) {
    notes.push('Made from a namespace and a name. The same pair always gives the same UUID, and the name cannot be recovered from it.');
  } else if (version === 4) {
    notes.push('122 of its 128 bits are random.');
  } else if (version === 2 || version === 8) {
    notes.push(version === 2 ? 'Version 2 is rarely used and not described in RFC 9562.' : 'The layout of version 8 is up to whoever made it.');
  } else if (version === 0 || version > 8) {
    notes.push('This version number is not defined in RFC 9562.');
  }
  return info;
}
