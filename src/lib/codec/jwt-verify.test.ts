import { constants, createHmac, generateKeyPairSync, sign as nodeSign, X509Certificate, type KeyObject } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CERT_PEM, CERT_PKCS1_PEM, CERT_SPKI_PEM, CERT_TOKEN } from './jwt-fixtures';
import { decodeJwt } from './jwt';
import { VERIFIABLE_ALGS, algorithmKind, inspectSpki, parsePemBlocks, pkcs1ToSpki, spkiFromCertificate, verifyJwt, type SecretEncoding, type VerifyOutcome } from './jwt-verify';

const b64u = (v: string | Uint8Array): string => Buffer.from(v).toString('base64url');
const RFC_KEY = 'AyM1SysPpbyDfgZld3umj1qzKObwVMkoqQ-EstJQLr_T-1qS0gZH75aKtMN3Yj0iPS4hcgUuTwjAzZr1Z9CAow';
const RFC_INPUT = 'eyJ0eXAiOiJKV1QiLA0KICJhbGciOiJIUzI1NiJ9.eyJpc3MiOiJqb2UiLA0KICJleHAiOjEzMDA4MTkzODAsDQogImh0dHA6Ly9leGFtcGxlLmNvbS9pc19yb290Ijp0cnVlfQ';
const RFC_SIGNATURE = Buffer.from('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk', 'base64url');

const signingInput = (alg: string, extra: object = {}): string => `${b64u(JSON.stringify({ alg, typ: 'JWT', ...extra }))}.${b64u(JSON.stringify({ sub: 'a', exp: 4_102_444_800 }))}`;
const pem = (k: KeyObject): string => (k.export({ type: 'spki', format: 'pem' }) as string).trim();
const jwkOf = (k: KeyObject): Record<string, unknown> => k.export({ format: 'jwk' }) as Record<string, unknown>;

const rsa = generateKeyPairSync('rsa', { modulusLength: 2048 });
const ec = { P256: generateKeyPairSync('ec', { namedCurve: 'P-256' }), P384: generateKeyPairSync('ec', { namedCurve: 'P-384' }), P521: generateKeyPairSync('ec', { namedCurve: 'P-521' }) };
const ed = generateKeyPairSync('ed25519');

async function check(alg: string, input: string, signature: Uint8Array | Buffer, key: string, more: { kid?: string | null; secretEncoding?: SecretEncoding } = {}): Promise<VerifyOutcome> {
  return verifyJwt({ alg, signingInput: input, signature: new Uint8Array(signature), key, ...more });
}
function isValid(o: VerifyOutcome): boolean {
  if (!o.ok) throw new Error(`could not run: ${o.message}`);
  return o.valid;
}
function refusal(o: VerifyOutcome): { message: string; hint: string } {
  if (o.ok) throw new Error('expected the check to be refused');
  return { message: o.message, hint: o.hint ?? '' };
}
const noteTexts = (o: VerifyOutcome): string[] => (o.ok ? o.notes.map((n) => n.text) : []);

afterEach(() => vi.unstubAllGlobals());

describe('HMAC (HS256, HS384, HS512)', () => {
  it('verifies the example in RFC 7515 appendix A.1', async () => {
    const o = await check('HS256', RFC_INPUT, RFC_SIGNATURE, RFC_KEY, { secretEncoding: 'base64url' });
    expect(isValid(o)).toBe(true);
    expect(o.ok && o.keyInfo).toBe('Shared secret, 64 bytes');
  });
  it('rejects a changed token, a wrong secret and the wrong encoding', async () => {
    expect(isValid(await check('HS256', `${RFC_INPUT}x`, RFC_SIGNATURE, RFC_KEY, { secretEncoding: 'base64url' }))).toBe(false);
    expect(isValid(await check('HS256', RFC_INPUT, RFC_SIGNATURE, `${RFC_KEY.slice(0, -2)}AA`, { secretEncoding: 'base64url' }))).toBe(false);
    const wrongEncoding = await check('HS256', RFC_INPUT, RFC_SIGNATURE, RFC_KEY, { secretEncoding: 'utf8' });
    expect(isValid(wrongEncoding)).toBe(false);
    expect(noteTexts(wrongEncoding).some((t) => /looks like Base64/.test(t))).toBe(true);
  });
  it('accepts an oct JWK as the secret', async () => {
    const o = await check('HS256', RFC_INPUT, RFC_SIGNATURE, JSON.stringify({ kty: 'oct', k: RFC_KEY }));
    expect(isValid(o)).toBe(true);
    expect(noteTexts(o).some((t) => /Read the secret from the “k” value/.test(t))).toBe(true);
  });
  it.each([
    ['HS256', 'sha256'],
    ['HS384', 'sha384'],
    ['HS512', 'sha512']
  ])('%s with a text secret', async (alg, hash) => {
    const secret = 'a-long-enough-secret-for-all-three-hashes-0123456789-abcdef';
    const input = signingInput(alg);
    const signature = createHmac(hash, secret).update(input).digest();
    expect(isValid(await check(alg, input, signature, secret))).toBe(true);
    expect(isValid(await check(alg, input, signature, `${secret}!`))).toBe(false);
    const hex = Buffer.from(secret).toString('hex');
    expect(isValid(await check(alg, input, signature, hex, { secretEncoding: 'hex' }))).toBe(true);
    expect(isValid(await check(alg, input, signature, `0x${hex.toUpperCase()}`, { secretEncoding: 'hex' }))).toBe(true);
    expect(isValid(await check(alg, input, signature, Buffer.from(secret).toString('base64'), { secretEncoding: 'base64url' }))).toBe(true);
  });
  it('warns about a short secret and about stray white space, but still checks', async () => {
    const input = signingInput('HS256');
    const signature = createHmac('sha256', 'short').update(input).digest();
    const o = await check('HS256', input, signature, 'short');
    expect(isValid(o)).toBe(true);
    expect(noteTexts(o).some((t) => /secret is 5 bytes.*at least 32 bytes/.test(t))).toBe(true);
    const spaced = await check('HS256', input, createHmac('sha256', 'short\n').update(input).digest(), 'short\n');
    expect(isValid(spaced)).toBe(true);
    expect(noteTexts(spaced).some((t) => /starts or ends with a space or line break/.test(t))).toBe(true);
  });
  it('asks for a secret and rejects unreadable encodings', async () => {
    expect(refusal(await check('HS256', RFC_INPUT, RFC_SIGNATURE, '')).message).toMatch(/Enter the secret/);
    expect(refusal(await check('HS256', RFC_INPUT, RFC_SIGNATURE, '   ')).message).toMatch(/Enter the secret/);
    expect(refusal(await check('HS256', RFC_INPUT, RFC_SIGNATURE, 'xyz', { secretEncoding: 'hex' })).message).toMatch(/not valid hexadecimal/);
    expect(refusal(await check('HS256', RFC_INPUT, RFC_SIGNATURE, 'a', { secretEncoding: 'base64url' })).message).toMatch(/not valid Base64/);
  });
  it('refuses a public key, a certificate or an RSA/EC JWK as the secret (algorithm confusion)', async () => {
    const asPem = refusal(await check('HS256', RFC_INPUT, RFC_SIGNATURE, pem(rsa.publicKey)));
    expect(asPem.message).toMatch(/looks like a PEM key or certificate, not a shared secret/);
    expect(asPem.hint).toMatch(/algorithm confusion/);
    expect(refusal(await check('HS256', RFC_INPUT, RFC_SIGNATURE, CERT_PEM)).message).toMatch(/PEM key or certificate/);
    const asJwk = refusal(await check('HS512', RFC_INPUT, RFC_SIGNATURE, JSON.stringify(jwkOf(rsa.publicKey))));
    expect(asJwk.message).toMatch(/RSA key, not a shared secret/);
    expect(asJwk.hint).toMatch(/algorithm confusion/);
  });
  it('treats text that merely starts with a brace as an ordinary secret', async () => {
    const input = signingInput('HS256');
    const secret = '{not json but a perfectly long secret value 0123456789';
    expect(isValid(await check('HS256', input, createHmac('sha256', secret).update(input).digest(), secret))).toBe(true);
  });
});

describe('RSA (RS256, RS384, RS512, PS256, PS384, PS512)', () => {
  const rs = [
    ['RS256', 'sha256'],
    ['RS384', 'sha384'],
    ['RS512', 'sha512']
  ] as const;
  const ps = [
    ['PS256', 'sha256', 32],
    ['PS384', 'sha384', 48],
    ['PS512', 'sha512', 64]
  ] as const;

  it.each(rs)('%s verifies with an SPKI PEM, a JWK and a JWK Set', async (alg, hash) => {
    const input = signingInput(alg, { kid: 'k1' });
    const signature = nodeSign(hash, Buffer.from(input), rsa.privateKey);
    const o = await check(alg, input, signature, pem(rsa.publicKey));
    expect(isValid(o)).toBe(true);
    expect(o.ok && o.keyInfo).toMatch(/^RSA 2048-bit public key/);
    expect(isValid(await check(alg, input, signature, JSON.stringify(jwkOf(rsa.publicKey))))).toBe(true);
    const set = JSON.stringify({ keys: [{ ...jwkOf(ec.P256.publicKey), kid: 'other' }, { ...jwkOf(rsa.publicKey), kid: 'k1', alg, use: 'sig' }] });
    const fromSet = await check(alg, input, signature, set, { kid: 'k1' });
    expect(isValid(fromSet)).toBe(true);
    expect(noteTexts(fromSet).some((t) => /Used the key with kid “k1” from the set of 2/.test(t))).toBe(true);
  });
  it.each(ps)('%s verifies with the right salt length', async (alg, hash, saltLength) => {
    const input = signingInput(alg);
    const signature = nodeSign(hash, Buffer.from(input), { key: rsa.privateKey, padding: constants.RSA_PKCS1_PSS_PADDING, saltLength });
    expect(isValid(await check(alg, input, signature, pem(rsa.publicKey)))).toBe(true);
    // a PKCS#1 v1.5 signature is not a PSS signature
    expect(isValid(await check(alg, input, nodeSign(hash, Buffer.from(input), rsa.privateKey), pem(rsa.publicKey)))).toBe(false);
  });
  it('accepts a PKCS#1 PEM, a certificate and a bare Base64 key', async () => {
    const input = signingInput('RS256');
    const signature = nodeSign('sha256', Buffer.from(input), rsa.privateKey);
    const pkcs1 = (rsa.publicKey.export({ type: 'pkcs1', format: 'pem' }) as string).trim();
    expect(pkcs1).toMatch(/BEGIN RSA PUBLIC KEY/);
    expect(isValid(await check('RS256', input, signature, pkcs1))).toBe(true);
    const bare = pem(rsa.publicKey).split('\n').slice(1, -1).join('\n');
    expect(isValid(await check('RS256', input, signature, bare))).toBe(true);
    const decoded = decodeJwt(CERT_TOKEN, 1_700_000_000_000);
    if (!decoded.ok) throw new Error('fixture token');
    const sig = decoded.jwt.signature.bytes as Uint8Array;
    const fromCert = await check('RS256', decoded.jwt.signingInput, sig, CERT_PEM, { kid: 'cert-1' });
    expect(isValid(fromCert)).toBe(true);
    expect(noteTexts(fromCert).some((t) => /Took the public key out of the certificate/.test(t))).toBe(true);
    expect(isValid(await check('RS256', decoded.jwt.signingInput, sig, CERT_SPKI_PEM))).toBe(true);
    expect(isValid(await check('RS256', decoded.jwt.signingInput, sig, CERT_PKCS1_PEM))).toBe(true);
    expect(isValid(await check('RS256', `${decoded.jwt.signingInput}x`, sig, CERT_PEM))).toBe(false);
  });
  it('uses the first of several PEM blocks and says so', async () => {
    const input = signingInput('RS256');
    const signature = nodeSign('sha256', Buffer.from(input), rsa.privateKey);
    const o = await check('RS256', input, signature, `${pem(rsa.publicKey)}\n${CERT_PEM}`);
    expect(isValid(o)).toBe(true);
    expect(noteTexts(o).some((t) => /holds 2 keys or certificates\. The first one was used/.test(t))).toBe(true);
  });
  it('says no when the signature is wrong, and why it may be', async () => {
    const input = signingInput('RS256');
    const other = generateKeyPairSync('rsa', { modulusLength: 2048 });
    const signature = nodeSign('sha256', Buffer.from(input), other.privateKey);
    const o = await check('RS256', input, signature, pem(rsa.publicKey));
    expect(isValid(o)).toBe(false);
    expect(noteTexts(o).some((t) => /not the key that signed the token/.test(t))).toBe(true);
    expect(isValid(await check('RS256', `${input}.`, nodeSign('sha256', Buffer.from(input), rsa.privateKey), pem(rsa.publicKey)))).toBe(false);
  });
  it('warns about a short RSA key and a signature of the wrong size', async () => {
    const small = generateKeyPairSync('rsa', { modulusLength: 1024 });
    const input = signingInput('RS256');
    const o = await check('RS256', input, nodeSign('sha256', Buffer.from(input), small.privateKey), pem(small.publicKey));
    expect(isValid(o)).toBe(true);
    expect(noteTexts(o).some((t) => /has 1024 bits.*2048 bits or more/.test(t))).toBe(true);
    const short = await check('RS256', input, Buffer.alloc(100, 1), pem(rsa.publicKey));
    expect(isValid(short)).toBe(false);
    expect(noteTexts(short).some((t) => /signature is 100 bytes, but a 2048-bit RSA key makes signatures of 256 bytes/.test(t))).toBe(true);
  });
});

describe('ECDSA (ES256, ES384, ES512)', () => {
  const cases = [
    ['ES256', 'sha256', ec.P256, 'P-256', 64],
    ['ES384', 'sha384', ec.P384, 'P-384', 96],
    ['ES512', 'sha512', ec.P521, 'P-521', 132]
  ] as const;
  it.each(cases)('%s verifies with a PEM and with a JWK', async (alg, hash, pair, curve, size) => {
    const input = signingInput(alg);
    const signature = nodeSign(hash, Buffer.from(input), { key: pair.privateKey, dsaEncoding: 'ieee-p1363' });
    expect(signature.length).toBe(size);
    const o = await check(alg, input, signature, pem(pair.publicKey));
    expect(isValid(o)).toBe(true);
    expect(o.ok && o.keyInfo).toBe(`EC ${curve} public key`);
    expect(isValid(await check(alg, input, signature, JSON.stringify(jwkOf(pair.publicKey))))).toBe(true);
    const changed = Buffer.from(signature);
    changed[5] = (changed[5] as number) ^ 1;
    expect(isValid(await check(alg, input, changed, pem(pair.publicKey)))).toBe(false);
  });
  it('explains a DER-encoded signature', async () => {
    const input = signingInput('ES256');
    const der = nodeSign('sha256', Buffer.from(input), ec.P256.privateKey);
    expect(der[0]).toBe(0x30);
    const o = await check('ES256', input, der, pem(ec.P256.publicKey));
    expect(isValid(o)).toBe(false);
    expect(noteTexts(o).some((t) => /must be 64 bytes, but this one is \d+\. It looks DER-encoded/.test(t))).toBe(true);
  });
  it('refuses a key on the wrong curve', async () => {
    const input = signingInput('ES256');
    const signature = nodeSign('sha256', Buffer.from(input), { key: ec.P256.privateKey, dsaEncoding: 'ieee-p1363' });
    expect(refusal(await check('ES256', input, signature, pem(ec.P384.publicKey))).message).toMatch(/This is an EC P-384 key, but ES256 needs an EC P-256 key/);
    expect(refusal(await check('ES256', input, signature, JSON.stringify(jwkOf(ec.P384.publicKey)))).message).toMatch(/ES256 needs a P-256 key, but this key uses P-384/);
    expect(refusal(await check('ES256', input, signature, pem(rsa.publicKey))).message).toMatch(/This is an RSA 2048-bit key, but ES256 needs an EC P-256 key/);
    expect(refusal(await check('RS256', input, signature, pem(ec.P256.publicKey))).message).toMatch(/This is an EC P-256 key, but RS256 needs an RSA key/);
  });
});

describe('EdDSA', () => {
  it('verifies Ed25519 with a PEM and with a JWK', async () => {
    const input = signingInput('EdDSA');
    const signature = nodeSign(null, Buffer.from(input), ed.privateKey);
    const o = await check('EdDSA', input, signature, pem(ed.publicKey));
    expect(isValid(o)).toBe(true);
    expect(o.ok && o.keyInfo).toBe('Ed25519 public key');
    expect(isValid(await check('EdDSA', input, signature, JSON.stringify(jwkOf(ed.publicKey))))).toBe(true);
    expect(isValid(await check('EdDSA', `${input}x`, signature, pem(ed.publicKey)))).toBe(false);
  });
  it('refuses another curve', async () => {
    const input = signingInput('EdDSA');
    const signature = nodeSign(null, Buffer.from(input), ed.privateKey);
    expect(refusal(await check('EdDSA', input, signature, JSON.stringify({ kty: 'OKP', crv: 'Ed448', x: 'AAAA' }))).message).toMatch(/Ed448/);
    expect(refusal(await check('EdDSA', input, signature, pem(rsa.publicKey))).message).toMatch(/needs an Ed25519 key/);
  });
});

describe('keys that must never be used', () => {
  const input = signingInput('RS256');
  const signature = nodeSign('sha256', Buffer.from(input), rsa.privateKey);
  it('refuses private keys in every common form, without reading them', async () => {
    const forms = [
      rsa.privateKey.export({ type: 'pkcs8', format: 'pem' }) as string,
      rsa.privateKey.export({ type: 'pkcs1', format: 'pem' }) as string,
      ec.P256.privateKey.export({ type: 'sec1', format: 'pem' }) as string,
      '-----BEGIN ENCRYPTED PRIVATE KEY-----\nAAAA\n-----END ENCRYPTED PRIVATE KEY-----',
      '-----BEGIN OPENSSH PRIVATE KEY-----\nAAAA\n-----END OPENSSH PRIVATE KEY-----',
      JSON.stringify(jwkOf(rsa.privateKey)),
      JSON.stringify({ keys: [jwkOf(rsa.privateKey)] })
    ];
    for (const form of forms) {
      const r = refusal(await check('RS256', input, signature, form));
      expect(r.message).toBe('This is a private key. Never paste a private key into a web page.');
      expect(r.hint).toMatch(/only needs the public key/);
    }
    expect(refusal(await check('HS256', input, signature, rsa.privateKey.export({ type: 'pkcs8', format: 'pem' }) as string)).message).toMatch(/private key/);
  });
  it('refuses a JWK that is meant for something else', async () => {
    const jwk = jwkOf(rsa.publicKey);
    expect(refusal(await check('RS256', input, signature, JSON.stringify({ ...jwk, alg: 'RS512' }))).message).toMatch(/marked for RS512, but the token uses RS256/);
    expect(refusal(await check('RS256', input, signature, JSON.stringify({ ...jwk, use: 'enc' }))).message).toMatch(/use “enc”/);
    expect(refusal(await check('RS256', input, signature, JSON.stringify({ ...jwk, key_ops: ['encrypt'] }))).message).toMatch(/key_ops/);
    expect(refusal(await check('RS256', input, signature, JSON.stringify(jwkOf(ec.P256.publicKey)))).message).toMatch(/kty “EC”, but RS256 needs a key of type RSA/);
    expect(refusal(await check('RS256', input, signature, JSON.stringify({ kty: 'RSA', e: 'AQAB' }))).message).toMatch(/missing its modulus/);
    expect(refusal(await check('ES256', input, signature, JSON.stringify({ kty: 'EC', crv: 'P-256' }))).message).toMatch(/missing its “x” or “y”/);
  });
  it('says so when the kid does not match, or cannot be chosen', async () => {
    const set = JSON.stringify({ keys: [{ ...jwkOf(rsa.publicKey), kid: 'a' }, { ...jwkOf(ec.P256.publicKey), kid: 'b' }] });
    const missing = refusal(await check('RS256', input, signature, set, { kid: 'zzz' }));
    expect(missing.message).toMatch(/no key with the kid “zzz”/);
    expect(missing.hint).toMatch(/Keys in the set: a, b/);
    expect(refusal(await check('RS256', input, signature, set)).message).toMatch(/no kid, but the JWK Set holds 2 keys/);
    expect(isValid(await check('RS256', input, signature, JSON.stringify({ keys: [jwkOf(rsa.publicKey)] })))).toBe(true);
    expect(refusal(await check('RS256', input, signature, '{"keys":[]}')).message).toMatch(/no keys/);
    const odd = await check('RS256', input, signature, JSON.stringify({ ...jwkOf(rsa.publicKey), kid: 'x' }), { kid: 'y' });
    expect(isValid(odd)).toBe(true);
    expect(noteTexts(odd).some((t) => /key’s kid is “x”, but the token’s is “y”/.test(t))).toBe(true);
  });
  it('explains keys it cannot read', async () => {
    expect(refusal(await check('RS256', input, signature, '')).message).toMatch(/Enter the public key/);
    expect(refusal(await check('RS256', input, signature, '{broken')).message).toMatch(/not valid JSON/);
    expect(refusal(await check('RS256', input, signature, '[1]')).message).toMatch(/not recognised/);
    expect(refusal(await check('RS256', input, signature, 'hello world')).message).toMatch(/not recognised/);
    expect(refusal(await check('RS256', input, signature, '-----BEGIN DH PARAMETERS-----\nAAAA\n-----END DH PARAMETERS-----')).message).toMatch(/holds no public key or certificate \(found: DH PARAMETERS\)/);
    expect(refusal(await check('RS256', input, signature, '-----BEGIN PUBLIC KEY-----\nAAAA\n-----END PUBLIC KEY-----')).message).toMatch(/not recognised/);
    expect(refusal(await check('RS256', input, signature, 'x'.repeat(200_001))).message).toMatch(/too long/);
  });
  it('does not treat a header-supplied key as a key', async () => {
    // jku, jwk, x5u and x5c are only reported when decoding; the verifier works with the key it is given
    const header = b64u(JSON.stringify({ alg: 'RS256', jwk: jwkOf(rsa.publicKey) }));
    const decoded = decodeJwt(`${header}.${b64u('{}')}.${b64u(signature)}`, 1);
    expect(decoded.ok && decoded.jwt.notes.some((n) => n.kind === 'warning' && /“jwk”/.test(n.text))).toBe(true);
    expect(refusal(await check('RS256', input, signature, '')).message).toMatch(/Enter the public key/);
  });
});

describe('algorithms and the environment', () => {
  it('knows which algorithms need what', () => {
    expect(algorithmKind('HS256')).toBe('secret');
    expect(algorithmKind('RS256')).toBe('public-key');
    expect(algorithmKind('ES512')).toBe('public-key');
    expect(algorithmKind('EdDSA')).toBe('public-key');
    expect(algorithmKind('none')).toBe('none');
    expect(algorithmKind('None')).toBe('none');
    expect(algorithmKind('ES256K')).toBe('unsupported');
    expect(algorithmKind('HS999')).toBe('unsupported');
    expect(algorithmKind('constructor')).toBe('unsupported');
    expect(algorithmKind(null)).toBe('unsupported');
    expect(VERIFIABLE_ALGS).toHaveLength(13);
  });
  it('refuses none, unknown and unsupported algorithms', async () => {
    expect(refusal(await check('none', 'a.b', Buffer.alloc(0), 'x')).message).toMatch(/no signature/);
    expect(refusal(await check('NONE', 'a.b', Buffer.alloc(0), 'x')).message).toMatch(/no signature/);
    expect(refusal(await check('ES256K', 'a.b', Buffer.alloc(64), 'x')).message).toMatch(/secp256k1/);
    expect(refusal(await check('HS999', 'a.b', Buffer.alloc(64), 'x')).hint).toMatch(/Supported: HS256/);
    expect(refusal(await check('toString', 'a.b', Buffer.alloc(64), 'x')).message).toMatch(/not supported/);
  });
  it('says so when Web Crypto is missing', async () => {
    vi.stubGlobal('crypto', undefined);
    const o = await verifyJwt({ alg: 'HS256', signingInput: RFC_INPUT, signature: new Uint8Array(RFC_SIGNATURE), key: RFC_KEY, secretEncoding: 'base64url' });
    expect(refusal(o).message).toMatch(/Web Crypto is not available/);
    expect(refusal(o).hint).toMatch(/https/);
  });
});

describe('reading keys', () => {
  it('finds the key in a certificate', () => {
    const blocks = parsePemBlocks(CERT_PEM);
    expect(blocks).toHaveLength(1);
    expect(blocks[0]?.label).toBe('CERTIFICATE');
    const expected = new X509Certificate(CERT_PEM).publicKey.export({ type: 'spki', format: 'der' });
    expect(Buffer.from(spkiFromCertificate((blocks[0] as { der: Uint8Array }).der) as Uint8Array).equals(expected)).toBe(true);
  });
  it('turns a PKCS#1 key into SubjectPublicKeyInfo', () => {
    for (const size of [1024, 2048, 4096].slice(0, 2)) {
      const k = size === 2048 ? rsa : generateKeyPairSync('rsa', { modulusLength: size });
      const pkcs1 = k.publicKey.export({ type: 'pkcs1', format: 'der' });
      expect(Buffer.from(pkcs1ToSpki(new Uint8Array(pkcs1))).equals(k.publicKey.export({ type: 'spki', format: 'der' }))).toBe(true);
    }
  });
  it('describes a key from its bytes', () => {
    const der = (k: KeyObject) => new Uint8Array(k.export({ type: 'spki', format: 'der' }));
    expect(inspectSpki(der(rsa.publicKey))).toEqual({ type: 'rsa', bits: 2048 });
    expect(inspectSpki(der(ec.P256.publicKey))).toEqual({ type: 'ec', curve: 'P-256' });
    expect(inspectSpki(der(ec.P384.publicKey))).toEqual({ type: 'ec', curve: 'P-384' });
    expect(inspectSpki(der(ec.P521.publicKey))).toEqual({ type: 'ec', curve: 'P-521' });
    expect(inspectSpki(der(ed.publicKey))).toEqual({ type: 'ed25519' });
    const x = generateKeyPairSync('x25519');
    expect(inspectSpki(der(x.publicKey))).toEqual({ type: 'other', oid: 'X25519' });
    expect(inspectSpki(new Uint8Array([1, 2, 3]))).toBeNull();
    expect(inspectSpki(der(rsa.publicKey).slice(0, 40))).toBeNull();
    expect(spkiFromCertificate(new Uint8Array([0x30, 0x03, 0x01, 0x01, 0x00]))).toBeNull();
  });
  it('ignores header lines inside a PEM block', () => {
    const text = `-----BEGIN PUBLIC KEY-----\nProc-Type: 4,ENCRYPTED\n${pem(rsa.publicKey).split('\n').slice(1, -1).join('\n')}\n-----END PUBLIC KEY-----`;
    expect(parsePemBlocks(text)).toHaveLength(1);
  });
});
