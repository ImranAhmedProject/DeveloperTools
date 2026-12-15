/**
 * Checking the signature of a JSON Web Token with the browser's Web Crypto.
 *
 * This is separate from decoding on purpose. A signature is only meaningful against a key the CALLER trusts, so the key is
 * always supplied by the person using the tool and never taken from the token (jku, jwk, x5u and x5c are ignored).
 *
 * - Nothing is stored or sent anywhere. The token and the key stay in memory.
 * - Private keys are refused outright: they must never be pasted into a web page.
 * - A PEM key or an RSA/EC JWK is never accepted as an HMAC secret (the “algorithm confusion” attack).
 */
import { base64ToBytes } from './base64';
import { hexToBytes } from './sha256';
import type { JwtNote } from './jwt';

export type Family = 'hmac' | 'rsa' | 'rsa-pss' | 'ecdsa' | 'eddsa';
type Hash = 'SHA-256' | 'SHA-384' | 'SHA-512';
type Curve = 'P-256' | 'P-384' | 'P-521';

interface AlgSpec {
  family: Family;
  hash: Hash;
  curve?: Curve;
  saltLength?: number;
  /** Bytes of the signature, when the algorithm fixes it. */
  signatureBytes?: number;
}

const ALGS: Record<string, AlgSpec> = {
  HS256: { family: 'hmac', hash: 'SHA-256' },
  HS384: { family: 'hmac', hash: 'SHA-384' },
  HS512: { family: 'hmac', hash: 'SHA-512' },
  RS256: { family: 'rsa', hash: 'SHA-256' },
  RS384: { family: 'rsa', hash: 'SHA-384' },
  RS512: { family: 'rsa', hash: 'SHA-512' },
  PS256: { family: 'rsa-pss', hash: 'SHA-256', saltLength: 32 },
  PS384: { family: 'rsa-pss', hash: 'SHA-384', saltLength: 48 },
  PS512: { family: 'rsa-pss', hash: 'SHA-512', saltLength: 64 },
  ES256: { family: 'ecdsa', hash: 'SHA-256', curve: 'P-256', signatureBytes: 64 },
  ES384: { family: 'ecdsa', hash: 'SHA-384', curve: 'P-384', signatureBytes: 96 },
  ES512: { family: 'ecdsa', hash: 'SHA-512', curve: 'P-521', signatureBytes: 132 },
  EdDSA: { family: 'eddsa', hash: 'SHA-512', signatureBytes: 64 }
};

export const VERIFIABLE_ALGS: readonly string[] = Object.keys(ALGS);

/** What kind of check an `alg` value needs: a shared secret, a public key, or nothing (none). */
export function algorithmKind(alg: string | null): 'secret' | 'public-key' | 'none' | 'unsupported' {
  if (alg === null) return 'unsupported';
  if (alg.toLowerCase() === 'none') return 'none';
  const spec = Object.hasOwn(ALGS, alg) ? ALGS[alg] : undefined;
  if (!spec) return 'unsupported';
  return spec.family === 'hmac' ? 'secret' : 'public-key';
}

export type SecretEncoding = 'utf8' | 'base64url' | 'hex';

export interface VerifyRequest {
  alg: string;
  /** `header.payload` exactly as it appears in the token. */
  signingInput: string;
  signature: Uint8Array;
  kid?: string | null;
  /** The shared secret (HS256/384/512) or the public key (PEM, certificate, JWK or JWKS). */
  key: string;
  secretEncoding?: SecretEncoding;
  /** Defaults to the browser's `crypto.subtle`. */
  subtle?: SubtleCrypto | undefined;
}

export type VerifyOutcome =
  | { ok: true; valid: boolean; keyInfo: string; notes: JwtNote[] }
  | { ok: false; message: string; hint?: string };

const refuse = (message: string, hint?: string): VerifyOutcome => (hint === undefined ? { ok: false, message } : { ok: false, message, hint });

/** Copies into a fresh ArrayBuffer-backed array, which is what Web Crypto accepts. */
const buf = (bytes: Uint8Array): Uint8Array<ArrayBuffer> => new Uint8Array(bytes);

/* ------------------------------------------------------------------------------------------------ DER and PEM */

interface Tlv {
  tag: number;
  start: number;
  valueStart: number;
  end: number;
}

function readTlv(b: Uint8Array, at: number, limit = b.length): Tlv | null {
  if (at + 2 > limit) return null;
  const tag = b[at] as number;
  let length = b[at + 1] as number;
  let p = at + 2;
  if (length & 0x80) {
    const n = length & 0x7f;
    if (n === 0 || n > 4 || p + n > limit) return null;
    length = 0;
    for (let i = 0; i < n; i++) length = length * 256 + (b[p + i] as number);
    p += n;
  }
  const end = p + length;
  return end <= limit ? { tag, start: at, valueStart: p, end } : null;
}

function children(b: Uint8Array, parent: Tlv): Tlv[] | null {
  const out: Tlv[] = [];
  let p = parent.valueStart;
  while (p < parent.end) {
    const t = readTlv(b, p, parent.end);
    if (!t) return null;
    out.push(t);
    p = t.end;
  }
  return out;
}

function oidString(b: Uint8Array, t: Tlv): string {
  const bytes = b.subarray(t.valueStart, t.end);
  const first = bytes[0] ?? 0;
  const parts: number[] = [Math.floor(first / 40), first % 40];
  let value = 0;
  for (let i = 1; i < bytes.length; i++) {
    const byte = bytes[i] as number;
    value = value * 128 + (byte & 0x7f);
    if (!(byte & 0x80)) {
      parts.push(value);
      value = 0;
    }
  }
  return parts.join('.');
}

const OID_RSA = '1.2.840.113549.1.1.1';
const OID_EC = '1.2.840.10045.2.1';
const OID_ED25519 = '1.3.101.112';
const OID_ED448 = '1.3.101.113';
const OID_X25519 = '1.3.101.110';
const CURVES: Record<string, string> = { '1.2.840.10045.3.1.7': 'P-256', '1.3.132.0.34': 'P-384', '1.3.132.0.35': 'P-521', '1.3.132.0.10': 'secp256k1' };

function derLength(n: number): number[] {
  if (n < 128) return [n];
  const bytes: number[] = [];
  for (let v = n; v > 0; v = Math.floor(v / 256)) bytes.unshift(v % 256);
  return [0x80 | bytes.length, ...bytes];
}

/** Wraps a PKCS#1 `RSAPublicKey` (BEGIN RSA PUBLIC KEY) into the SubjectPublicKeyInfo form Web Crypto reads. */
export function pkcs1ToSpki(pkcs1: Uint8Array): Uint8Array {
  const algorithm = [0x30, 0x0d, 0x06, 0x09, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x01, 0x01, 0x05, 0x00];
  const bitString = [0x03, ...derLength(pkcs1.length + 1), 0x00];
  const bodyLength = algorithm.length + bitString.length + pkcs1.length;
  const out = new Uint8Array(1 + derLength(bodyLength).length + bodyLength);
  out.set([0x30, ...derLength(bodyLength), ...algorithm, ...bitString], 0);
  out.set(pkcs1, out.length - pkcs1.length);
  return out;
}

/** Pulls the SubjectPublicKeyInfo out of an X.509 certificate. */
export function spkiFromCertificate(der: Uint8Array): Uint8Array | null {
  const cert = readTlv(der, 0);
  if (!cert || cert.tag !== 0x30) return null;
  const top = children(der, cert);
  const tbs = top?.[0];
  if (!tbs || tbs.tag !== 0x30) return null;
  const fields = children(der, tbs);
  if (!fields) return null;
  const skip = fields[0]?.tag === 0xa0 ? 1 : 0; // the optional [0] version
  const spki = fields[skip + 5]; // serial, signature, issuer, validity, subject, then the key
  return spki && spki.tag === 0x30 ? der.slice(spki.start, spki.end) : null;
}

export type KeyKind = { type: 'rsa'; bits: number } | { type: 'ec'; curve: string } | { type: 'ed25519' } | { type: 'ed448' } | { type: 'other'; oid: string };

export function inspectSpki(der: Uint8Array): KeyKind | null {
  const top = readTlv(der, 0);
  if (!top || top.tag !== 0x30 || top.end !== der.length) return null;
  const parts = children(der, top);
  const algorithm = parts?.[0];
  const bits = parts?.[1];
  if (!parts || parts.length !== 2 || !algorithm || !bits || algorithm.tag !== 0x30 || bits.tag !== 0x03) return null;
  const algParts = children(der, algorithm);
  const oidTlv = algParts?.[0];
  if (!algParts || !oidTlv || oidTlv.tag !== 0x06) return null;
  const oid = oidString(der, oidTlv);
  if (oid === OID_RSA) {
    const inner = readTlv(der, bits.valueStart + 1, bits.end);
    const numbers = inner && inner.tag === 0x30 ? children(der, inner) : null;
    const modulus = numbers?.[0];
    if (!modulus || modulus.tag !== 0x02) return null;
    let start = modulus.valueStart;
    while (start < modulus.end - 1 && der[start] === 0) start++;
    const first = der[start] ?? 0;
    return { type: 'rsa', bits: (modulus.end - start) * 8 - (Math.clz32(first) - 24) };
  }
  if (oid === OID_EC) {
    const curveTlv = algParts[1];
    const curveOid = curveTlv && curveTlv.tag === 0x06 ? oidString(der, curveTlv) : '';
    return { type: 'ec', curve: CURVES[curveOid] ?? curveOid };
  }
  if (oid === OID_ED25519) return { type: 'ed25519' };
  if (oid === OID_ED448) return { type: 'ed448' };
  return { type: 'other', oid: oid === OID_X25519 ? 'X25519' : oid };
}

function kindLabel(kind: KeyKind): string {
  switch (kind.type) {
    case 'rsa': return `an RSA ${kind.bits}-bit`;
    case 'ec': return `an EC ${kind.curve}`;
    case 'ed25519': return 'an Ed25519';
    case 'ed448': return 'an Ed448';
    case 'other': return `a ${kind.oid}`;
  }
}

function neededLabel(spec: AlgSpec): string {
  switch (spec.family) {
    case 'rsa':
    case 'rsa-pss': return 'an RSA';
    case 'ecdsa': return `an EC ${spec.curve}`;
    case 'eddsa': return 'an Ed25519';
    case 'hmac': return 'a shared secret';
  }
}

export interface PemBlock {
  label: string;
  der: Uint8Array;
}

export function parsePemBlocks(text: string): PemBlock[] {
  const blocks: PemBlock[] = [];
  const pattern = /-----BEGIN ([A-Z0-9 ]+)-----([\s\S]*?)-----END \1-----/g;
  for (let m = pattern.exec(text); m !== null; m = pattern.exec(text)) {
    const body = (m[2] as string).split('\n').filter((line) => !/^[A-Za-z-]+:/.test(line.trim())).join('').replace(/\s+/g, '');
    const decoded = base64ToBytes(body);
    if (decoded.ok) blocks.push({ label: m[1] as string, der: decoded.bytes });
  }
  return blocks;
}

const PRIVATE_PEM = /-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY-----/;
const PRIVATE_JWK_MEMBERS = ['d', 'p', 'q', 'dp', 'dq', 'qi', 'oth'];
const PRIVATE_MESSAGE = 'This is a private key. Never paste a private key into a web page.';
const PRIVATE_HINT = 'Verifying a signature only needs the public key. Take the public key (or the certificate) instead, and consider the private key you pasted exposed if it is a real one.';

/** Classifies DER bytes by their outline, whatever the PEM label says. */
function classifyDer(der: Uint8Array): 'spki' | 'certificate' | 'pkcs1' | 'unknown' {
  const top = readTlv(der, 0);
  if (!top || top.tag !== 0x30) return 'unknown';
  const kids = children(der, top);
  if (!kids) return 'unknown';
  const tags = kids.map((k) => k.tag).join(',');
  if (tags === '48,3') return 'spki';
  if (tags === '48,48,3') return 'certificate';
  if (tags === '2,2') return 'pkcs1';
  return 'unknown';
}

/* ------------------------------------------------------------------------------------------------ keys */

type Material = { kind: 'spki'; der: Uint8Array } | { kind: 'jwk'; jwk: JsonWebKey };
interface Resolved {
  material: Material;
  info: string;
  notes: JwtNote[];
}

function base64urlBytes(value: unknown): Uint8Array | null {
  if (typeof value !== 'string') return null;
  const decoded = base64ToBytes(value);
  return decoded.ok ? decoded.bytes : null;
}

function bitLength(bytes: Uint8Array): number {
  let start = 0;
  while (start < bytes.length - 1 && bytes[start] === 0) start++;
  return bytes.length === 0 ? 0 : (bytes.length - start) * 8 - (Math.clz32(bytes[start] as number) - 24);
}

function resolveJwk(text: string, alg: string, spec: AlgSpec, kid: string | null): Resolved | { error: VerifyOutcome } {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch (e) {
    return { error: refuse(`The key starts with “{” but is not valid JSON: ${(e as Error).message}`, 'Paste a JWK ({"kty":"RSA",…}) or a JWK Set ({"keys":[…]}) exactly as the provider publishes it.') };
  }
  if (typeof data !== 'object' || data === null || Array.isArray(data)) return { error: refuse('The key JSON is not an object.', 'Paste a JWK or a JWK Set.') };
  const notes: JwtNote[] = [];
  let jwk: Record<string, unknown>;
  const set = (data as { keys?: unknown }).keys;
  if (Array.isArray(set)) {
    const keys = set.filter((k): k is Record<string, unknown> => typeof k === 'object' && k !== null && !Array.isArray(k));
    if (keys.some((k) => PRIVATE_JWK_MEMBERS.some((m) => m in k))) return { error: refuse(PRIVATE_MESSAGE, PRIVATE_HINT) };
    if (keys.length === 0) return { error: refuse('The JWK Set has no keys.') };
    if (kid !== null) {
      const match = keys.find((k) => k.kid === kid);
      if (!match) {
        const ids = keys.map((k) => (typeof k.kid === 'string' ? k.kid : '(no kid)')).join(', ');
        return { error: refuse(`The JWK Set has no key with the kid “${kid}” that the token asks for.`, `Keys in the set: ${ids}. The signing key may have been rotated, or the set is for another issuer.`) };
      }
      jwk = match;
      notes.push({ kind: 'info', text: `Used the key with kid “${kid}” from the set of ${keys.length}.` });
    } else if (keys.length === 1) {
      jwk = keys[0] as Record<string, unknown>;
    } else {
      return { error: refuse(`The token has no kid, but the JWK Set holds ${keys.length} keys, so it is unclear which one to use.`, 'Paste the single key you want to check against.') };
    }
  } else {
    jwk = data as Record<string, unknown>;
  }
  if (PRIVATE_JWK_MEMBERS.some((m) => m in jwk)) return { error: refuse(PRIVATE_MESSAGE, PRIVATE_HINT) };
  const kty = jwk.kty;
  const wanted = spec.family === 'rsa' || spec.family === 'rsa-pss' ? 'RSA' : spec.family === 'ecdsa' ? 'EC' : 'OKP';
  if (kty !== wanted) return { error: refuse(`This JWK has kty “${String(kty)}”, but ${alg} needs a key of type ${wanted}.`, 'Use the key that matches the token’s algorithm.') };
  if (typeof jwk.alg === 'string' && jwk.alg !== alg) return { error: refuse(`This key is marked for ${jwk.alg}, but the token uses ${alg}.`, 'A key must only be used with the algorithm it was made for.') };
  if (typeof jwk.use === 'string' && jwk.use !== 'sig') return { error: refuse(`This key is marked use “${jwk.use}”, not “sig”, so it is not meant for signatures.`) };
  if (Array.isArray(jwk.key_ops) && !jwk.key_ops.includes('verify')) return { error: refuse('This key’s key_ops do not include “verify”.') };
  if (typeof jwk.kid === 'string' && kid !== null && jwk.kid !== kid) notes.push({ kind: 'warning', text: `The key’s kid is “${jwk.kid}”, but the token’s is “${kid}”. This may be the wrong key.` });
  const clean: JsonWebKey = { kty: wanted };
  let info: string;
  if (wanted === 'RSA') {
    const n = base64urlBytes(jwk.n);
    if (!n || typeof jwk.e !== 'string') return { error: refuse('This RSA key is missing its modulus “n” or exponent “e”.') };
    clean.n = jwk.n as string;
    clean.e = jwk.e;
    info = `RSA ${bitLength(n)}-bit public key (JWK)`;
  } else if (wanted === 'EC') {
    if (jwk.crv !== spec.curve) return { error: refuse(`${alg} needs a ${spec.curve} key, but this key uses ${String(jwk.crv)}.`) };
    if (typeof jwk.x !== 'string' || typeof jwk.y !== 'string') return { error: refuse('This EC key is missing its “x” or “y” coordinate.') };
    clean.crv = jwk.crv as string;
    clean.x = jwk.x;
    clean.y = jwk.y;
    info = `EC ${spec.curve} public key (JWK)`;
  } else {
    if (jwk.crv !== 'Ed25519') return { error: refuse(`This key uses the curve ${String(jwk.crv)}. Browsers can only verify EdDSA signatures made with Ed25519.`) };
    if (typeof jwk.x !== 'string') return { error: refuse('This OKP key is missing its “x” value.') };
    clean.crv = 'Ed25519';
    clean.x = jwk.x;
    info = 'Ed25519 public key (JWK)';
  }
  return { material: { kind: 'jwk', jwk: clean }, info, notes };
}

function resolveDer(text: string, spec: AlgSpec, alg: string): Resolved | { error: VerifyOutcome } {
  const notes: JwtNote[] = [];
  let der: Uint8Array | null = null;
  if (text.includes('-----BEGIN')) {
    const blocks = parsePemBlocks(text);
    const usable = blocks.filter((b) => /PUBLIC KEY$|CERTIFICATE$/.test(b.label));
    if (usable.length === 0) {
      const found = blocks.map((b) => b.label).join(', ');
      return { error: refuse(blocks.length === 0 ? 'The PEM text could not be read.' : `The PEM text holds no public key or certificate (found: ${found}).`, 'Paste a block that starts with -----BEGIN PUBLIC KEY----- or -----BEGIN CERTIFICATE-----.') };
    }
    der = (usable[0] as PemBlock).der;
    if (usable.length > 1) notes.push({ kind: 'info', text: `The text holds ${usable.length} keys or certificates. The first one was used.` });
  } else {
    const decoded = base64ToBytes(text);
    if (!decoded.ok) return { error: refuse('The key format is not recognised.', 'Paste a PEM public key (-----BEGIN PUBLIC KEY-----), a certificate, or a JWK or JWK Set.') };
    der = decoded.bytes;
  }
  let kind = classifyDer(der);
  let info = 'public key';
  if (kind === 'certificate') {
    const spki = spkiFromCertificate(der);
    if (!spki) return { error: refuse('The certificate could not be read.', 'Paste the certificate in PEM form, or its public key.') };
    der = spki;
    kind = 'spki';
    info = 'public key from a certificate';
    notes.push({ kind: 'info', text: 'Took the public key out of the certificate. The certificate itself (its dates, issuer and chain) was not checked.' });
  } else if (kind === 'pkcs1') {
    der = pkcs1ToSpki(der);
    kind = 'spki';
  }
  if (kind !== 'spki') return { error: refuse('The key format is not recognised.', 'Paste a PEM public key (-----BEGIN PUBLIC KEY-----), a certificate, or a JWK or JWK Set.') };
  const inspected = inspectSpki(der);
  if (!inspected) return { error: refuse('The public key could not be read.', 'It may be damaged or cut short.') };
  const fits =
    ((spec.family === 'rsa' || spec.family === 'rsa-pss') && inspected.type === 'rsa') ||
    (spec.family === 'ecdsa' && inspected.type === 'ec' && inspected.curve === spec.curve) ||
    (spec.family === 'eddsa' && inspected.type === 'ed25519');
  if (!fits) {
    const extra = inspected.type === 'ed448' || (inspected.type === 'ec' && inspected.curve === 'secp256k1') ? ' Browsers cannot verify that kind of key at all.' : '';
    return { error: refuse(`This is ${kindLabel(inspected)} key, but ${alg} needs ${neededLabel(spec)} key.${extra}`, 'Use the key that matches the algorithm named in the token header.') };
  }
  const label = inspected.type === 'rsa' ? `RSA ${inspected.bits}-bit` : inspected.type === 'ec' ? `EC ${inspected.curve}` : 'Ed25519';
  return { material: { kind: 'spki', der }, info: `${label} ${info}`, notes };
}

/* ------------------------------------------------------------------------------------------------ verifying */

function secretBytes(text: string, encoding: SecretEncoding): Uint8Array | { error: VerifyOutcome } {
  if (encoding === 'utf8') return new TextEncoder().encode(text);
  const compact = text.replace(/\s+/g, '');
  if (encoding === 'hex') {
    const bytes = hexToBytes(compact.replace(/^0x/i, ''));
    return bytes ?? { error: refuse('The secret is not valid hexadecimal.', 'Use 0–9 and a–f, in pairs (two characters per byte).') };
  }
  const decoded = base64ToBytes(compact);
  return decoded.ok ? decoded.bytes : { error: refuse(`The secret is not valid Base64: ${decoded.error.message}`, decoded.error.hint) };
}

async function verifyHmac(req: VerifyRequest, spec: AlgSpec, subtle: SubtleCrypto): Promise<VerifyOutcome> {
  const encoding = req.secretEncoding ?? 'utf8';
  const notes: JwtNote[] = [];
  let text = req.key;
  if (text.trim() === '') return refuse('Enter the secret.', `${req.alg} tokens are signed with a shared secret.`);
  const trimmed = text.trim();
  if (trimmed.startsWith('{')) {
    let jwk: unknown = null;
    try {
      jwk = JSON.parse(trimmed);
    } catch {
      /* a secret may begin with a brace; treat it as text */
    }
    if (jwk && typeof jwk === 'object' && 'kty' in jwk) {
      const key = jwk as { kty?: unknown; k?: unknown };
      if (key.kty !== 'oct' || typeof key.k !== 'string') {
        return refuse(`This is a ${String(key.kty)} key, not a shared secret.`, `${req.alg} tokens are verified with a shared secret. Accepting a public key as an HMAC secret is the “algorithm confusion” attack that lets attackers forge tokens, so this tool refuses it.`);
      }
      text = key.k;
      notes.push({ kind: 'info', text: 'Read the secret from the “k” value of the JWK (Base64url).' });
      req = { ...req, secretEncoding: 'base64url' };
    }
  }
  if (/^\s*-----BEGIN [A-Z0-9 ]+-----/.test(text)) {
    return refuse('This looks like a PEM key or certificate, not a shared secret.', `${req.alg} tokens are verified with a shared secret. Accepting a public key as an HMAC secret is the “algorithm confusion” attack that lets attackers forge tokens, so this tool refuses it.`);
  }
  const bytes = secretBytes(text, req.secretEncoding ?? 'utf8');
  if ('error' in bytes) return bytes.error;
  if (bytes.length === 0) return refuse('The secret is empty.');
  const hashBytes = Number(spec.hash.slice(4)) / 8;
  if (bytes.length < hashBytes) notes.push({ kind: 'warning', text: `The secret is ${bytes.length} bytes. The standard asks for at least ${hashBytes} bytes (the size of the hash) for ${req.alg}; short secrets can be guessed offline from a single token.` });
  if (encoding === 'utf8' && text !== text.trim()) notes.push({ kind: 'warning', text: 'The secret starts or ends with a space or line break. It was used exactly as typed.' });
  let key: CryptoKey;
  try {
    key = await subtle.importKey('raw', buf(bytes), { name: 'HMAC', hash: spec.hash }, false, ['verify']);
  } catch (e) {
    return refuse(`The browser could not use this secret: ${(e as Error).message}`);
  }
  const valid = await subtle.verify('HMAC', key, buf(req.signature), buf(new TextEncoder().encode(req.signingInput)));
  if (!valid) {
    notes.push({ kind: 'info', text: 'Possible reasons: the secret is wrong; the token was changed; or the secret is stored Base64-encoded or as hex and needs the matching encoding selected.' });
    if (encoding === 'utf8' && /^[A-Za-z0-9+/_-]{20,}={0,2}$/.test(text.trim())) notes.push({ kind: 'info', text: 'This secret looks like Base64. If your configuration holds it Base64-encoded, choose the Base64 encoding and try again.' });
  }
  return { ok: true, valid, keyInfo: `Shared secret, ${bytes.length} bytes`, notes };
}

async function verifyPublicKey(req: VerifyRequest, spec: AlgSpec, subtle: SubtleCrypto): Promise<VerifyOutcome> {
  const text = req.key.trim();
  if (text === '') return refuse('Enter the public key.', 'Paste a PEM public key, a certificate, or a JWK or JWK Set.');
  const resolved = text.startsWith('{') ? resolveJwk(text, req.alg, spec, req.kid ?? null) : resolveDer(text, spec, req.alg);
  if ('error' in resolved) return resolved.error;
  const notes = [...resolved.notes];
  const algorithm: RsaHashedImportParams | EcKeyImportParams | Algorithm =
    spec.family === 'rsa' ? { name: 'RSASSA-PKCS1-v1_5', hash: spec.hash } : spec.family === 'rsa-pss' ? { name: 'RSA-PSS', hash: spec.hash } : spec.family === 'ecdsa' ? { name: 'ECDSA', namedCurve: spec.curve as Curve } : { name: 'Ed25519' };
  let key: CryptoKey;
  try {
    key = resolved.material.kind === 'spki' ? await subtle.importKey('spki', buf(resolved.material.der), algorithm, false, ['verify']) : await subtle.importKey('jwk', resolved.material.jwk, algorithm, false, ['verify']);
  } catch (e) {
    const error = e as Error;
    if (error.name === 'NotSupportedError') return refuse(`This browser cannot verify ${req.alg} signatures.`, spec.family === 'eddsa' ? 'Ed25519 in Web Crypto needs a current Chrome, Edge, Firefox or Safari.' : undefined);
    return refuse(`The browser could not use this key for ${req.alg}: ${error.message}`, 'Check that it is a public key of the right type, copied completely.');
  }
  const modulus = (key.algorithm as Partial<RsaHashedKeyAlgorithm>).modulusLength;
  if (modulus !== undefined && modulus < 2048) notes.push({ kind: 'warning', text: `This RSA key has ${modulus} bits. The standard requires 2048 bits or more, and shorter keys can be broken.` });
  if (spec.signatureBytes !== undefined && req.signature.length !== spec.signatureBytes && !(spec.family === 'eddsa' && req.signature.length === 114)) {
    notes.push({ kind: 'warning', text: `A ${req.alg} signature must be ${spec.signatureBytes} bytes, but this one is ${req.signature.length}.${req.signature[0] === 0x30 ? ' It looks DER-encoded; JWTs need the raw R and S values joined together.' : ''}` });
  }
  if (modulus !== undefined && req.signature.length !== modulus / 8) notes.push({ kind: 'warning', text: `The signature is ${req.signature.length} bytes, but a ${modulus}-bit RSA key makes signatures of ${modulus / 8} bytes.` });
  const params = spec.family === 'rsa' ? 'RSASSA-PKCS1-v1_5' : spec.family === 'rsa-pss' ? { name: 'RSA-PSS', saltLength: spec.saltLength as number } : spec.family === 'ecdsa' ? { name: 'ECDSA', hash: spec.hash } : 'Ed25519';
  let valid = false;
  try {
    valid = await subtle.verify(params, key, buf(req.signature), buf(new TextEncoder().encode(req.signingInput)));
  } catch (e) {
    return refuse(`The browser could not run the check: ${(e as Error).message}`);
  }
  if (!valid) notes.push({ kind: 'info', text: 'Possible reasons: this is not the key that signed the token; the token was changed; or the token was signed with a different algorithm than its header says.' });
  return { ok: true, valid, keyInfo: resolved.info, notes };
}

/** Checks a token's signature against a key the caller supplies. Resolves with `valid: false` when the signature does not match, and with `ok: false` when the check could not be run. */
export async function verifyJwt(req: VerifyRequest): Promise<VerifyOutcome> {
  if (req.alg.toLowerCase() === 'none') return refuse('This token has no signature (alg is “none”), so there is nothing to verify.', 'A server must reject such tokens.');
  const spec = Object.hasOwn(ALGS, req.alg) ? ALGS[req.alg] : undefined;
  if (!spec) {
    return refuse(
      req.alg === 'ES256K' ? 'ES256K (secp256k1) cannot be verified here: browsers do not support that curve.' : `The algorithm “${req.alg}” is not supported for verification here.`,
      `Supported: ${VERIFIABLE_ALGS.join(', ')}.`
    );
  }
  if (PRIVATE_PEM.test(req.key) || (spec.family !== 'hmac' && /"d"\s*:/.test(req.key) && /"kty"/.test(req.key))) return refuse(PRIVATE_MESSAGE, PRIVATE_HINT);
  if (req.key.length > 200_000) return refuse('The key is too long.', 'Paste only the key you want to check against.');
  const subtle = req.subtle ?? globalThis.crypto?.subtle;
  if (!subtle) return refuse('Web Crypto is not available in this page.', 'Browsers only offer it on secure pages (https:// or localhost).');
  try {
    return spec.family === 'hmac' ? await verifyHmac(req, spec, subtle) : await verifyPublicKey(req, spec, subtle);
  } catch (e) {
    return refuse(`The check failed unexpectedly: ${(e as Error).message}`);
  }
}
