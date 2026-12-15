import { describe, expect, it } from 'vitest';
import { parseJson } from '@/lib/json';
import { analyzeClaims, cleanToken, decodeJwt, type DecodedJwt } from './jwt';

const NOW = 1_700_000_000_000; // 2023-11-14T22:13:20Z
const b64u = (s: string | Uint8Array): string => Buffer.from(s).toString('base64url');
const make = (header: unknown, payload: unknown, signature = 'c2ln'): string => `${b64u(typeof header === 'string' ? header : JSON.stringify(header))}.${b64u(typeof payload === 'string' ? payload : JSON.stringify(payload))}.${signature}`;
const RFC_7515_A1 =
  'eyJ0eXAiOiJKV1QiLA0KICJhbGciOiJIUzI1NiJ9.eyJpc3MiOiJqb2UiLA0KICJleHAiOjEzMDA4MTkzODAsDQogImh0dHA6Ly9leGFtcGxlLmNvbS9pc19yb290Ijp0cnVlfQ.dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk';

function good(raw: string, now = NOW): DecodedJwt {
  const r = decodeJwt(raw, now);
  if (!r.ok) throw new Error(`expected a token, got: ${r.error.message}`);
  return r.jwt;
}
function bad(raw: string) {
  const r = decodeJwt(raw, NOW);
  if (r.ok) throw new Error('expected an error');
  return r.error;
}
const warnings = (j: DecodedJwt): string[] => j.notes.filter((n) => n.kind === 'warning').map((n) => n.text);
const warned = (j: DecodedJwt, pattern: RegExp): boolean => warnings(j).some((w) => pattern.test(w));

describe('decoding the example in RFC 7515 appendix A.1', () => {
  const jwt = good(RFC_7515_A1);
  it('reads the header and payload', () => {
    expect(jwt.kind).toBe('jws');
    expect(jwt.header.alg).toBe('HS256');
    expect(jwt.header.typ).toBe('JWT');
    expect(jwt.header.json).toContain('"alg": "HS256"');
    expect(jwt.payload.kind).toBe('json');
    expect(jwt.payload.text).toContain('"iss": "joe"');
    const rows = jwt.payload.claims ?? [];
    expect(rows.map((r) => r.name)).toEqual(['iss', 'exp', 'http://example.com/is_root']);
    expect(rows[0]?.display).toBe('joe');
    expect(rows[0]?.meaning).toMatch(/Issuer/);
    expect(rows[1]?.time?.iso).toBe('2011-03-22T18:43:00Z');
    expect(rows[2]).toMatchObject({ display: 'true', type: 'boolean' });
  });
  it('judges the time claims by the clock it is given, and says nothing about the signature', () => {
    expect(jwt.payload.validity?.state).toBe('expired');
    expect(jwt.payload.validity?.text).toMatch(/Expired by its own “exp” claim/);
    expect(good(RFC_7515_A1, Date.UTC(2011, 0, 1)).payload.validity?.state).toBe('valid');
  });
  it('keeps what a signature covers exactly as written', () => {
    expect(jwt.signingInput).toBe(RFC_7515_A1.split('.').slice(0, 2).join('.'));
    expect(jwt.signature.size).toBe(32);
    expect(jwt.signature.hex).toHaveLength(64);
    expect(jwt.canonical).toBe(true);
    expect(warnings(jwt)).toEqual([]);
  });
});

describe('tidying what was pasted', () => {
  const t = make({ alg: 'HS256' }, { sub: 'a' });
  it('removes Bearer, Authorization, quotes and line breaks', () => {
    expect(good(`Bearer ${t}`).token).toBe(t);
    expect(good(`bearer   ${t}`).token).toBe(t);
    expect(good(`Authorization: Bearer ${t}`).token).toBe(t);
    expect(good(`"${t}"`).token).toBe(t);
    expect(good(`'${t}',`).token).toBe(t);
    expect(good(`  ${t.slice(0, 20)}\n${t.slice(20)}\r\n`).token).toBe(t);
  });
  it('says what it removed', () => {
    const j = good(`Bearer "${t.slice(0, 15)} ${t.slice(15)}"`);
    const text = j.notes.map((n) => n.text).join(' | ');
    expect(text).toMatch(/Bearer/);
    expect(text).toMatch(/quotes/);
    expect(text).toMatch(/Removed 1 white-space character/);
  });
  it('finds the token inside a pasted OAuth response', () => {
    const j = good(JSON.stringify({ access_token: t, token_type: 'Bearer', expires_in: 3600 }));
    expect(j.token).toBe(t);
    expect(j.notes[0]?.text).toMatch(/“access_token” field/);
  });
  it('refuses to guess between several tokens, and explains JSON with none', () => {
    const e = bad(JSON.stringify({ access_token: t, id_token: t }));
    expect(e.message).toMatch(/2 tokens \(access_token, id_token\)/);
    expect(e.hint).toMatch(/just one/);
    expect(bad('{"a":1}').message).toMatch(/JSON, not a token/);
  });
  it('asks for input when there is none', () => {
    expect(bad('').message).toMatch(/Paste a JWT/);
    expect(bad('   \n').message).toMatch(/Paste a JWT/);
    expect(bad('Bearer ').message).toMatch(/Paste a JWT/);
  });
  it('cleanToken returns the notes', () => {
    const r = cleanToken(`Bearer ${t}`);
    expect('token' in r && r.token).toBe(t);
  });
});

describe('shapes that are not a JWT', () => {
  it('counts the parts', () => {
    expect(bad('abcdef').message).toMatch(/1 dot-separated part/);
    expect(bad('abcdef').hint).toMatch(/opaque token/);
    expect(bad('aaa.bbb').hint).toMatch(/second dot/);
    expect(bad('a.b.c.d').message).toMatch(/4 dot-separated parts/);
    expect(bad('a.b.c.d.e.f').message).toMatch(/6 dot-separated parts/);
  });
  it('points to the bad character and its position', () => {
    const e = bad('ab!d.e30.sig');
    expect(e.part).toBe('header');
    expect(e.message).toMatch(/header contains the character “!” at position 3/);
    expect(bad('{"alg":"none"}.e30.').hint).toMatch(/plain JSON/);
  });
  it('explains a missing or damaged part', () => {
    expect(bad('.e30.sig').message).toMatch(/header .* is empty/);
    expect(bad('a.e30.sig').message).toMatch(/header is not valid Base64url/);
    expect(bad(`${b64u(Buffer.from([0xff, 0xfe, 0xfd]))}.e30.sig`).message).toMatch(/not valid UTF-8/);
    const notJson = bad(`${b64u('not json')}.e30.sig`);
    expect(notJson.part).toBe('header');
    expect(notJson.message).toMatch(/header is not valid JSON/);
    expect(notJson.frame).toContain('not json');
    expect(bad(`${b64u('[1,2]')}.e30.sig`).message).toMatch(/must be a JSON object, but it is an array/);
    expect(bad(`${b64u('"text"')}.e30.sig`).message).toMatch(/a string/);
  });
});

describe('the payload', () => {
  const header = { alg: 'HS256', typ: 'JWT' };
  it('shows text that is not JSON, with a warning', () => {
    const j = good(make(header, 'just some words'));
    expect(j.payload.kind).toBe('text');
    expect(j.payload.text).toBe('just some words');
    expect(j.payload.claims).toBeNull();
    expect(warned(j, /payload is not JSON/)).toBe(true);
  });
  it('shows bytes that are not text as hex', () => {
    const j = good(`${b64u(JSON.stringify(header))}.${b64u(Buffer.from([0xff, 0x00, 0x80]))}.c2ln`);
    expect(j.payload.kind).toBe('binary');
    expect(j.payload.text).toBe('ff 00 80');
    expect(j.payload.size).toBe(3);
  });
  it('warns when the JSON is not an object', () => {
    const j = good(make(header, [1, 2, 3]));
    expect(j.payload.kind).toBe('json');
    expect(j.payload.claims).toBeNull();
    expect(warned(j, /an array\. A JWT’s claims must be a JSON object/)).toBe(true);
    expect(warned(good(make(header, '"x"')), /a string/)).toBe(true);
  });
  it('warns about an empty payload and about a claim written twice', () => {
    expect(warned(good(`${b64u(JSON.stringify(header))}..c2ln`), /payload .* is empty/)).toBe(true);
    expect(warned(good(make(header, '{"sub":"a","sub":"b"}')), /same claim twice/)).toBe(true);
  });
  it('keeps big numbers exactly as written', () => {
    const j = good(make(header, '{"id":12345678901234567890,"ratio":1.50}'));
    const rows = j.payload.claims ?? [];
    expect(rows[0]?.display).toBe('12345678901234567890');
    expect(rows[1]?.display).toBe('1.50');
    expect(j.payload.text).toContain('12345678901234567890');
  });
});

describe('the header', () => {
  const body = { sub: 'a' };
  it('warns about alg none in every spelling', () => {
    const none = good(make({ alg: 'none' }, body, ''));
    expect(warned(none, /not signed at all/)).toBe(true);
    expect(warned(good(make({ alg: 'None' }, body, '')), /“none” written in another way/)).toBe(true);
    expect(warned(good(make({ alg: 'NONE' }, body, '')), /attack attempt/)).toBe(true);
    expect(warned(good(make({ alg: 'none' }, body, 'c2ln')), /has a signature part/)).toBe(true);
    expect(none.signature.bytes).toBeNull();
  });
  it('warns when alg is missing, odd or unknown', () => {
    expect(warned(good(make({ typ: 'JWT' }, body)), /no “alg”/)).toBe(true);
    expect(warned(good(make({ alg: 256 }, body)), /should be text/)).toBe(true);
    const unknown = good(make({ alg: 'HS999' }, body));
    expect(unknown.notes.some((n) => n.kind === 'info' && /not one of the algorithm names/.test(n.text))).toBe(true);
  });
  it('warns about keys that the token points to itself', () => {
    for (const key of ['jku', 'jwk', 'x5u', 'x5c']) {
      expect(warned(good(make({ alg: 'RS256', [key]: 'x' }, body)), new RegExp(`“${key}”`))).toBe(true);
    }
  });
  it('notes crit, cty and an unencoded payload', () => {
    expect(good(make({ alg: 'HS256', crit: ['exp'] }, body)).notes.some((n) => /“crit”/.test(n.text))).toBe(true);
    expect(good(make({ alg: 'HS256', cty: 'JWT' }, body)).notes.some((n) => /nested JWT/.test(n.text))).toBe(true);
    expect(warned(good(make({ alg: 'HS256', b64: false }, body)), /unencoded payload/)).toBe(true);
  });
  it('warns about a key written twice in the header', () => {
    expect(warned(good(make('{"alg":"HS256","alg":"none"}', body)), /header has the same key twice/)).toBe(true);
  });
  it('reads typ, kid and the pretty text', () => {
    const j = good(make({ alg: 'RS256', typ: 'at+jwt', kid: 'k-1' }, body));
    expect([j.header.alg, j.header.typ, j.header.kid, j.header.enc]).toEqual(['RS256', 'at+jwt', 'k-1', null]);
    expect(j.header.json).toBe('{\n  "alg": "RS256",\n  "typ": "at+jwt",\n  "kid": "k-1"\n}');
  });
});

describe('the signature part', () => {
  const body = { sub: 'a', exp: 4_102_444_800 };
  const sig = (n: number, first = 1): string => b64u(Buffer.concat([Buffer.from([first]), Buffer.alloc(n - 1, 7)]));
  it('accepts the right size for the algorithm', () => {
    expect(warnings(good(make({ alg: 'HS256' }, body, sig(32))))).toEqual([]);
    expect(warnings(good(make({ alg: 'HS512' }, body, sig(64))))).toEqual([]);
    expect(warnings(good(make({ alg: 'ES256' }, body, sig(64))))).toEqual([]);
    expect(warnings(good(make({ alg: 'ES512' }, body, sig(132))))).toEqual([]);
    expect(warnings(good(make({ alg: 'EdDSA' }, body, sig(64))))).toEqual([]);
    expect(warnings(good(make({ alg: 'RS256' }, body, sig(256))))).toEqual([]);
  });
  it('warns about a wrong size, and recognises DER', () => {
    expect(warned(good(make({ alg: 'HS256' }, body, sig(10))), /HS256 signature is 32 bytes long, but this one is 10/)).toBe(true);
    const der = good(make({ alg: 'ES256' }, body, sig(70, 0x30)));
    expect(warned(der, /64 bytes long, but this one is 70\. It looks DER-encoded/)).toBe(true);
  });
  it('warns when a signed token has an empty signature', () => {
    expect(warned(good(make({ alg: 'HS256' }, body, '')), /signature is empty although alg is “HS256”/)).toBe(true);
  });
  it('keeps going when the signature is not Base64url', () => {
    const j = good(`${b64u(JSON.stringify({ alg: 'HS256' }))}.${b64u('{}')}.a!b`);
    expect(j.signature.bytes).toBeNull();
    expect(warned(j, /signature contains the character “!”/)).toBe(true);
  });
});

describe('loose Base64', () => {
  it('reads standard Base64 with padding, and warns that the standard does not allow it', () => {
    const header = Buffer.from('{"alg":"HS256","a":12}').toString('base64'); // 22 bytes → ends in ==
    expect(header).toMatch(/==$/);
    const j = good(`${header}.${b64u('{"sub":"a"}')}.${b64u(Buffer.alloc(32, 1))}`);
    expect(j.header.alg).toBe('HS256');
    expect(j.canonical).toBe(false);
    expect(warned(j, /“\+”, “\/” or “=” instead of strict Base64url/)).toBe(true);
    expect(j.signingInput.startsWith(header)).toBe(true);
  });
});

describe('encrypted tokens', () => {
  const jwe = `${b64u(JSON.stringify({ alg: 'RSA-OAEP', enc: 'A256GCM' }))}.QUJD.REVG.R0hJSktM.TU5P`;
  it('shows the header and says the rest cannot be read', () => {
    const j = good(jwe);
    expect(j.kind).toBe('jwe');
    expect(j.header.alg).toBe('RSA-OAEP');
    expect(j.header.enc).toBe('A256GCM');
    expect(j.payload.kind).toBe('encrypted');
    expect(j.payload.claims).toBeNull();
    expect(j.payload.text).toContain('ciphertext: 6 bytes');
    expect(j.payload.text).toContain('authentication tag: 3 bytes');
    expect(j.signingInput).toBe('');
    expect(j.notes.some((n) => /encrypted token \(JWE\)/.test(n.text))).toBe(true);
  });
  it('allows an empty encrypted key (direct encryption)', () => {
    const j = good(`${b64u(JSON.stringify({ alg: 'dir', enc: 'A128GCM' }))}..REVG.R0hJ.TU5P`);
    expect(j.payload.text).toContain('encrypted key: empty');
  });
  it('rejects damaged parts', () => {
    expect(bad(`${b64u(JSON.stringify({ alg: 'dir' }))}.QUJD.R!F.R0hJ.TU5P`).message).toMatch(/initialization vector contains the character “!”/);
  });
});

describe('claims', () => {
  const claims = (json: string, now = NOW) => {
    const parsed = parseJson(json);
    if (!parsed.ok) throw new Error('bad test JSON');
    return analyzeClaims(parsed.node, now);
  };
  it('tells a valid token from an expired one and one that is not valid yet', () => {
    expect(claims('{"exp":1700003600}').validity).toMatchObject({ state: 'valid' });
    expect(claims('{"exp":1700003600}').validity.text).toMatch(/expires in 1 hour/);
    expect(claims('{"exp":1699992800}').validity).toMatchObject({ state: 'expired' });
    expect(claims('{"exp":1699992800}').validity.text).toMatch(/2 hours ago/);
    expect(claims('{"exp":1700000000}').validity.state).toBe('expired'); // “at or after” exp
    expect(claims('{"nbf":1700003600,"exp":1700007200}').validity).toMatchObject({ state: 'not-yet' });
    expect(claims('{"nbf":1699990000,"exp":1700007200}').validity.state).toBe('valid');
  });
  it('warns about a token that never expires', () => {
    const r = claims('{"sub":"a"}');
    expect(r.validity.state).toBe('no-expiry');
    expect(r.notes.some((n) => /no “exp” claim/.test(n.text))).toBe(true);
  });
  it('shows each time claim as a date', () => {
    const r = claims('{"iat":1700000000,"nbf":1700000000,"exp":1700003600,"auth_time":1700000000.5}');
    expect(r.rows.map((x) => x.time?.iso)).toEqual(['2023-11-14T22:13:20Z', '2023-11-14T22:13:20Z', '2023-11-14T23:13:20Z', '2023-11-14T22:13:20.500Z']);
    expect(r.rows[2]?.time?.relative).toBe('in 1 hour');
  });
  it('warns about values that are not times, or are in milliseconds', () => {
    expect(claims('{"exp":"1700003600"}').notes.some((n) => /should be a number of seconds.*the text “1700003600”/.test(n.text))).toBe(true);
    expect(claims('{"exp":true}').notes.some((n) => /but it is a boolean/.test(n.text))).toBe(true);
    expect(claims('{"exp":1700003600000}').notes.some((n) => /looks like milliseconds/.test(n.text))).toBe(true);
  });
  it('warns when the times contradict each other', () => {
    expect(claims('{"iat":1700001000,"exp":1700000500}').notes.some((n) => /expires before it was issued/.test(n.text))).toBe(true);
    expect(claims('{"nbf":1700001000,"exp":1700000500}').notes.some((n) => /never valid/.test(n.text))).toBe(true);
    expect(claims('{"iat":1700100000,"exp":1700200000}').notes.some((n) => /issued .* in the future/.test(n.text))).toBe(true);
    expect(claims('{"iat":1700000100,"exp":1700200000}').notes.some((n) => /in the future/.test(n.text))).toBe(false); // within the 5 minutes of clock drift
  });
  it('checks the types of iss and aud', () => {
    expect(claims('{"aud":["a","b"],"iss":"x","exp":1700003600}').notes).toEqual([]);
    expect(claims('{"aud":5,"exp":1700003600}').notes.some((n) => /“aud” should be a string/.test(n.text))).toBe(true);
    expect(claims('{"aud":["a",1],"exp":1700003600}').notes.some((n) => /“aud”/.test(n.text))).toBe(true);
    expect(claims('{"iss":5,"exp":1700003600}').notes.some((n) => /“iss” should be a string/.test(n.text))).toBe(true);
  });
  it('describes arrays, objects, null and unknown claims', () => {
    const r = claims('{"roles":["a","b"],"meta":{"x":1},"gone":null,"custom":"v","exp":1700003600}');
    expect(r.rows[0]).toMatchObject({ name: 'roles', display: '["a","b"]', type: 'array' });
    expect(r.rows[1]).toMatchObject({ display: '{"x":1}', type: 'object' });
    expect(r.rows[2]).toMatchObject({ display: 'null', type: 'null' });
    expect(r.rows[3]?.meaning).toBeUndefined();
    expect(r.rows[0]?.meaning).toMatch(/Roles/);
  });
  it('is not confused by claim names that are also JavaScript property names', () => {
    const r = claims('{"constructor":"x","toString":1,"__proto__":2,"hasOwnProperty":true,"exp":1700003600}');
    expect(r.rows).toHaveLength(5);
    expect(r.rows.slice(0, 4).every((x) => x.meaning === undefined)).toBe(true);
  });
  it('uses the first of a repeated claim for the time checks', () => {
    expect(claims('{"exp":1700003600,"exp":1}').validity.state).toBe('valid');
  });
});
