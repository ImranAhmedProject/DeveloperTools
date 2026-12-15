import { createHash, randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { md5, sha1 } from './hashes';
import {
  MAX_UUID, NAMESPACES, NIL_UUID, buildUuidV1, buildUuidV7, bytesToUuid, createUuidV1Generator, createUuidV7Generator, formatUuid, inspectUuid, parseUuid, uuidV3, uuidV4, uuidV5, type Rng
} from './uuid';

const hex = (b: Uint8Array): string => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
const text = (s: string) => new TextEncoder().encode(s);

describe('md5 (RFC 1321 test suite)', () => {
  const vectors: Array<[string, string]> = [
    ['', 'd41d8cd98f00b204e9800998ecf8427e'],
    ['a', '0cc175b9c0f1b6a831c399e269772661'],
    ['abc', '900150983cd24fb0d6963f7d28e17f72'],
    ['message digest', 'f96b697d7cb7938d525a2f31aaf161d0'],
    ['abcdefghijklmnopqrstuvwxyz', 'c3fcd3d76192e4007dfb496cca67e13b'],
    ['ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789', 'd174ab98d277d9f5a5611c2c9f419d9f'],
    ['12345678901234567890123456789012345678901234567890123456789012345678901234567890', '57edf4a22be3c955ac49da2e2107b67a']
  ];
  it.each(vectors)('md5(%j)', (input, expected) => expect(hex(md5(text(input)))).toBe(expected));
  it('agrees with Node for every length around the block boundaries', () => {
    for (let n = 0; n <= 200; n++) {
      const data = randomBytes(n);
      expect(hex(md5(data))).toBe(createHash('md5').update(data).digest('hex'));
    }
  });
});

describe('sha1 (RFC 3174 test suite)', () => {
  it('matches the published vectors', () => {
    expect(hex(sha1(text('')))).toBe('da39a3ee5e6b4b0d3255bfef95601890afd80709');
    expect(hex(sha1(text('abc')))).toBe('a9993e364706816aba3e25717850c26c9cd0d89d');
    expect(hex(sha1(text('abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq')))).toBe('84983e441c3bd26ebaae4aa1f95129e5e54670f1');
    expect(hex(sha1(text('a'.repeat(1_000_000))))).toBe('34aa973cd4c4daa4f61eeb2bdbad27316534016f');
  });
  it('agrees with Node for every length around the block boundaries', () => {
    for (let n = 0; n <= 200; n++) {
      const data = randomBytes(n);
      expect(hex(sha1(data))).toBe(createHash('sha1').update(data).digest('hex'));
    }
  });
});

describe('name-based UUIDs', () => {
  it('matches RFC 9562 appendix A', () => {
    expect(uuidV3('www.example.com', NAMESPACES.dns)).toBe('5df41881-3aed-3515-88a7-2f4a814cf09e');
    expect(uuidV5('www.example.com', NAMESPACES.dns)).toBe('2ed6657d-e927-568b-95e1-2665a8aea6a2');
  });
  it('matches the well-known python.org examples', () => {
    expect(uuidV3('python.org', NAMESPACES.dns)).toBe('6fa459ea-ee8a-3ca4-894e-db77e160355e');
    expect(uuidV5('python.org', NAMESPACES.dns)).toBe('886313e1-3b8a-5372-9b90-0c9aee199e5d');
  });
  it('is deterministic, depends on the namespace and handles Unicode names', () => {
    expect(uuidV5('বাংলা', NAMESPACES.url)).toBe(uuidV5('বাংলা', NAMESPACES.url));
    expect(uuidV5('x', NAMESPACES.url)).not.toBe(uuidV5('x', NAMESPACES.dns));
    const own = uuidV5('thing', 'f81d4fae-7dec-11d0-a765-00a0c91e6bf6');
    expect(own[14]).toBe('5');
    expect('89ab').toContain(own[19]);
  });
  it('rejects a namespace that is not a UUID', () => {
    expect(() => uuidV5('x', 'nope')).toThrow(/namespace is not a valid UUID/);
  });
});

describe('version 4', () => {
  const fill = (v: number): Rng => (b) => b.fill(v);
  it('sets the version and variant bits and keeps the rest random', () => {
    expect(uuidV4(fill(0xff))).toBe('ffffffff-ffff-4fff-bfff-ffffffffffff');
    expect(uuidV4(fill(0))).toBe('00000000-0000-4000-8000-000000000000');
  });
  it('makes different, well-formed UUIDs with the real random source', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 2000; i++) {
      const u = uuidV4();
      expect(u).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
      seen.add(u);
    }
    expect(seen.size).toBe(2000);
  });
});

describe('version 7', () => {
  it('matches the RFC 9562 example (A.6)', () => {
    expect(buildUuidV7(0x017f22e279b0, 0xcc3, 0x18c4dc0c0c07398fn)).toBe('017f22e2-79b0-7cc3-98c4-dc0c0c07398f');
  });
  it('increases within a millisecond, across milliseconds and when the clock goes backwards', () => {
    let now = 1_700_000_000_000;
    const next = createUuidV7Generator((b) => b.fill(0x55), () => now);
    const made: string[] = [];
    for (let i = 0; i < 1000; i++) made.push(next());
    now += 1;
    for (let i = 0; i < 10; i++) made.push(next());
    now -= 5000; // clock moved backwards
    for (let i = 0; i < 10; i++) made.push(next());
    expect(new Set(made).size).toBe(made.length);
    expect([...made].sort()).toEqual(made);
  });
  it('writes the time, version and variant', () => {
    const u = createUuidV7Generator(undefined, () => 1_700_000_000_123)();
    expect(u).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    const info = inspectUuid(parseUuidBytes(u));
    expect(info.time?.unixMs).toBe(1_700_000_000_123);
    expect(info.time?.iso).toBe('2023-11-14T22:13:20.123Z');
  });
  it('carries the counter into the next millisecond instead of repeating', () => {
    // all-0xff random bytes start the counter as high as the generator allows; 5000 more must still be unique and increasing
    const next = createUuidV7Generator((b) => b.fill(0xff), () => 1_700_000_000_000);
    const made = Array.from({ length: 5000 }, next);
    expect(new Set(made).size).toBe(5000);
    expect([...made].sort()).toEqual(made);
  });
});

describe('version 1', () => {
  const node = Uint8Array.from([0x9f, 0x6b, 0xde, 0xce, 0xd8, 0x46]);
  it('matches the RFC 9562 example (A.1)', () => {
    expect(buildUuidV1(1_645_557_742_000, 0, 0x33c8, node)).toBe('c232ab00-9414-11ec-b3c8-9f6bdeced846');
  });
  it('makes unique, readable UUIDs with a random multicast node ID', () => {
    let now = 1_700_000_000_000;
    const next = createUuidV1Generator((b) => b.fill(0x22), () => now);
    const made = new Set<string>();
    for (let i = 0; i < 25_000; i++) made.add(next());
    now += 1;
    for (let i = 0; i < 10; i++) made.add(next());
    expect(made.size).toBe(25_010);
    const sample = [...made][0] as string;
    const info = inspectUuid(parseUuidBytes(sample));
    expect(info.version).toBe(1);
    expect(info.time?.unixMs).toBe(1_700_000_000_000);
    expect(info.notes[0]).toContain('multicast');
  });
});

function parseUuidBytes(u: string): Uint8Array {
  const p = parseUuid(u);
  if (!p.ok) throw new Error(p.reason);
  return p.bytes;
}

describe('parseUuid / formatUuid', () => {
  const U = '5df41881-3aed-3515-88a7-2f4a814cf09e';
  it('reads the usual notations', () => {
    for (const s of [U, U.toUpperCase(), U.replace(/-/g, ''), `{${U}}`, `urn:uuid:${U}`, `"${U}"`, `'${U}'`, `  ${U}  `, `{ ${U} }`]) {
      const p = parseUuid(s);
      expect(p.ok && bytesToUuid(p.bytes)).toBe(U);
    }
  });
  it('says what is wrong', () => {
    expect(parseUuid('')).toEqual({ ok: false, reason: 'Empty.' });
    expect(parseUuid('5df41881-3aed-3515-88a7-2f4a814cf09')).toEqual({ ok: false, reason: 'Has 31 hexadecimal digits; a UUID has exactly 32.' });
    expect(parseUuid('5df41881-3aed-3515-88a7-2f4a814cf09g')).toEqual({ ok: false, reason: '“g” at position 36 is not a hexadecimal digit or a hyphen.' });
    expect(parseUuid('5df418-813aed-3515-88a7-2f4a814cf09e')).toEqual({ ok: false, reason: 'The hyphens are not in the 8-4-4-4-12 pattern.' });
    expect(parseUuid('5df418813aed351588a72f4a814cf09e0')).toMatchObject({ ok: false });
  });
  it('formats', () => {
    const f = { uppercase: false, hyphens: true, braces: false, urn: false };
    expect(formatUuid(U, f)).toBe(U);
    expect(formatUuid(U, { ...f, uppercase: true })).toBe(U.toUpperCase());
    expect(formatUuid(U, { ...f, hyphens: false })).toBe(U.replace(/-/g, ''));
    expect(formatUuid(U, { ...f, braces: true })).toBe(`{${U}}`);
    expect(formatUuid(U, { ...f, urn: true, uppercase: true })).toBe(`urn:uuid:${U.toUpperCase()}`);
    // the URN form replaces braces rather than combining with them
    expect(formatUuid(U, { ...f, urn: true, braces: true })).toBe(`urn:uuid:${U}`);
  });
});

describe('inspectUuid', () => {
  const info = (s: string) => inspectUuid(parseUuidBytes(s));
  it('reads version 1 and version 6 from the RFC examples', () => {
    const v1 = info('C232AB00-9414-11EC-B3C8-9F6BDECED846');
    expect([v1.version, v1.kind, v1.variant, v1.time?.iso, v1.node]).toEqual([1, 'Version 1 — time and node', 'RFC 9562 (standard)', '2022-02-22T19:22:22.000Z', '9f:6b:de:ce:d8:46']);
    const v6 = info('1EC9414C-232A-6B00-B3C8-9F6BDECED846');
    expect([v6.version, v6.time?.iso, v6.node]).toEqual([6, '2022-02-22T19:22:22.000Z', '9f:6b:de:ce:d8:46']);
  });
  it('reads version 7 from the RFC example', () => {
    const v7 = info('017F22E2-79B0-7CC3-98C4-DC0C0C07398F');
    expect([v7.version, v7.time?.iso]).toEqual([7, '2022-02-22T19:22:22.000Z']);
  });
  it('describes versions 3, 4 and 5', () => {
    expect(info('5df41881-3aed-3515-88a7-2f4a814cf09e').kind).toContain('MD5');
    expect(info('919108f7-52d1-4320-9bac-f847db4148a8').kind).toBe('Version 4 — random');
    expect(info('2ed6657d-e927-568b-95e1-2665a8aea6a2').kind).toContain('SHA-1');
    expect(info('2ed6657d-e927-568b-95e1-2665a8aea6a2').notes[0]).toContain('namespace');
  });
  it('knows the nil and max UUIDs and other variants', () => {
    expect(info(NIL_UUID).kind).toBe('Nil UUID');
    expect(info(MAX_UUID).kind).toBe('Max UUID');
    const ms = info('6ba7b810-9dad-11d1-c0b4-00c04fd430c8');
    expect(ms.variant).toContain('Microsoft');
    expect(ms.kind).toBe('Not an RFC 9562 UUID');
    expect(info('6ba7b810-9dad-11d1-00b4-00c04fd430c8').variant).toContain('NCS');
    expect(info('6ba7b810-9dad-91d1-80b4-00c04fd430c8').notes[0]).toContain('not defined');
  });
});
