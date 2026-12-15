/**
 * Reading JSON Web Tokens (RFC 7519, RFC 7515, RFC 7516).
 *
 * DECODING IS NOT VERIFYING. Everything in this file only reads what a token says about itself. Anyone can write a token with
 * any contents, so nothing here shows who issued a token or that it is unchanged. Checking the signature is done separately,
 * on request, in `jwt-verify.ts`.
 */
import { minifyJson, parseJson, printJson, codeFrame, type JsonNode } from '@/lib/json';
import { base64ToBytes, bytesToHexPreview, bytesToUtf8 } from './base64';
import { toHex } from './sha256';
import { MAX_MS, isoString, relativeText, type Precision } from '@/lib/time/timestamp';

export interface JwtNote {
  kind: 'info' | 'warning';
  text: string;
}

export interface DecodeError {
  message: string;
  hint?: string;
  /** A few lines of the offending JSON with a marker, when the problem is inside the header or payload. */
  frame?: string;
  part: 'token' | 'header' | 'payload' | 'signature';
}

export interface ClaimRow {
  name: string;
  /** The value as text: strings as they are, everything else as JSON. */
  display: string;
  type: 'string' | 'number' | 'boolean' | 'null' | 'array' | 'object';
  meaning?: string;
  /** For time claims (exp, nbf, iat …): the date the number stands for. */
  time?: { iso: string; relative: string };
}

export interface Validity {
  state: 'valid' | 'expired' | 'not-yet' | 'no-expiry';
  /** A sentence about the time claims, judged by the device clock. It says nothing about the signature. */
  text: string;
}

export interface DecodedJwt {
  kind: 'jws' | 'jwe';
  /** The token after tidying (prefix, quotes and white space removed). */
  token: string;
  segments: string[];
  header: { json: string; alg: string | null; typ: string | null; kid: string | null; enc: string | null };
  payload: {
    kind: 'json' | 'text' | 'binary' | 'encrypted';
    /** Pretty JSON, the text itself, or a hex preview. */
    text: string;
    claims: ClaimRow[] | null;
    validity: Validity | null;
    size: number;
  };
  signature: { segment: string; bytes: Uint8Array | null; size: number; hex: string };
  /** `header.payload` exactly as written in the token: this is what a signature covers. */
  signingInput: string;
  /** True when every part is plain Base64url without padding, as the standard requires. */
  canonical: boolean;
  notes: JwtNote[];
}

export type DecodeOutcome = { ok: true; jwt: DecodedJwt } | { ok: false; error: DecodeError };

/* ------------------------------------------------------------------------------------------------ what the words mean */

export const ALG_NAMES: Record<string, string> = {
  HS256: 'HMAC with SHA-256 (shared secret)',
  HS384: 'HMAC with SHA-384 (shared secret)',
  HS512: 'HMAC with SHA-512 (shared secret)',
  RS256: 'RSA PKCS#1 v1.5 with SHA-256 (key pair)',
  RS384: 'RSA PKCS#1 v1.5 with SHA-384 (key pair)',
  RS512: 'RSA PKCS#1 v1.5 with SHA-512 (key pair)',
  PS256: 'RSA-PSS with SHA-256 (key pair)',
  PS384: 'RSA-PSS with SHA-384 (key pair)',
  PS512: 'RSA-PSS with SHA-512 (key pair)',
  ES256: 'ECDSA with curve P-256 and SHA-256 (key pair)',
  ES384: 'ECDSA with curve P-384 and SHA-384 (key pair)',
  ES512: 'ECDSA with curve P-521 and SHA-512 (key pair)',
  ES256K: 'ECDSA with curve secp256k1 and SHA-256 (key pair)',
  EdDSA: 'EdDSA, for example with Ed25519 (key pair)',
  none: 'No signature (an unsecured token)',
  // key management algorithms of encrypted tokens
  'RSA-OAEP': 'Key wrapping with RSA-OAEP',
  'RSA-OAEP-256': 'Key wrapping with RSA-OAEP and SHA-256',
  RSA1_5: 'Key wrapping with RSA PKCS#1 v1.5 (considered weak)',
  A128KW: 'Key wrapping with AES-128',
  A192KW: 'Key wrapping with AES-192',
  A256KW: 'Key wrapping with AES-256',
  dir: 'The shared key is used directly',
  'ECDH-ES': 'Key agreement with ECDH-ES',
  'ECDH-ES+A128KW': 'Key agreement with ECDH-ES and AES-128 key wrapping',
  'ECDH-ES+A192KW': 'Key agreement with ECDH-ES and AES-192 key wrapping',
  'ECDH-ES+A256KW': 'Key agreement with ECDH-ES and AES-256 key wrapping',
  A128GCMKW: 'Key wrapping with AES-128 GCM',
  A192GCMKW: 'Key wrapping with AES-192 GCM',
  A256GCMKW: 'Key wrapping with AES-256 GCM',
  'PBES2-HS256+A128KW': 'Password-based key wrapping (PBES2, SHA-256)',
  'PBES2-HS384+A192KW': 'Password-based key wrapping (PBES2, SHA-384)',
  'PBES2-HS512+A256KW': 'Password-based key wrapping (PBES2, SHA-512)'
};

const MEANINGS: Record<string, string> = {
  iss: 'Issuer: who created and signed the token.',
  sub: 'Subject: who or what the token is about, often a user ID.',
  aud: 'Audience: who the token is meant for. A service should reject tokens that are not meant for it.',
  exp: 'Expiration time: the token must not be accepted at or after this moment.',
  nbf: 'Not before: the token must not be accepted before this moment.',
  iat: 'Issued at: when the token was created.',
  jti: 'JWT ID: a unique ID for this token, used to spot replays.',
  azp: 'Authorized party: the client the token was issued to (OpenID Connect).',
  nonce: 'A value from the login request that ties the token to it (OpenID Connect).',
  auth_time: 'When the user last signed in (OpenID Connect).',
  acr: 'Authentication context: how strongly the user was authenticated.',
  amr: 'Authentication methods that were used, such as pwd or otp.',
  at_hash: 'Hash of the access token that was issued with this ID token.',
  c_hash: 'Hash of the authorization code that was issued with this ID token.',
  sid: 'Session ID.',
  scope: 'The permissions the token grants, separated by spaces.',
  scp: 'The scopes of the token (some providers use this name instead of scope).',
  client_id: 'The client application the token was issued to.',
  email: 'The user’s email address.',
  email_verified: 'Whether the provider has verified the email address.',
  name: 'The user’s full name.',
  given_name: 'The user’s first name.',
  family_name: 'The user’s last name.',
  preferred_username: 'The username the user prefers to be shown.',
  picture: 'A link to the user’s picture.',
  locale: 'The user’s language and region.',
  updated_at: 'When the user’s profile was last changed.',
  roles: 'Roles given to the user (the exact meaning depends on the provider).',
  groups: 'Groups the user belongs to (the exact meaning depends on the provider).',
  permissions: 'Permissions given to the user (the exact meaning depends on the provider).'
};

/** Claims whose value is a NumericDate: seconds since 1970-01-01T00:00:00Z. */
const TIME_CLAIMS = new Set(['exp', 'nbf', 'iat', 'auth_time', 'updated_at']);

/** The length of a signature in bytes for algorithms where it is fixed. */
const SIGNATURE_BYTES: Record<string, number[]> = { HS256: [32], HS384: [48], HS512: [64], ES256: [64], ES384: [96], ES512: [132], ES256K: [64], EdDSA: [64, 114] };

/* ------------------------------------------------------------------------------------------------ tidying the pasted text */

const JWT_SHAPE = /^[A-Za-z0-9_+/=-]+(?:\.[A-Za-z0-9_+/=-]*){2,4}$/;

export function cleanToken(raw: string): { token: string; notes: JwtNote[] } | { error: DecodeError } {
  const notes: JwtNote[] = [];
  let text = raw.trim();
  if (text === '') return { error: { message: 'Paste a JWT to decode it.', part: 'token' } };

  if (text.startsWith('{')) {
    const parsed = parseJson(text);
    if (parsed.ok && parsed.node.kind === 'object') {
      const found = parsed.node.entries.filter((e) => e.value.kind === 'string' && JWT_SHAPE.test(e.value.value.trim()));
      if (found.length === 1) {
        const entry = found[0];
        if (entry && entry.value.kind === 'string') {
          text = entry.value.value.trim();
          notes.push({ kind: 'info', text: `Took the token from the “${entry.key}” field of the pasted JSON.` });
        }
      } else if (found.length > 1) {
        return { error: { message: `The pasted JSON holds ${found.length} tokens (${found.map((e) => e.key).join(', ')}).`, hint: 'Paste just one of the token values.', part: 'token' } };
      } else {
        return { error: { message: 'The pasted text is JSON, not a token.', hint: 'A JWT looks like three Base64url parts joined by dots: xxxxx.yyyyy.zzzzz. If you wanted to format JSON, use the JSON Formatter.', part: 'token' } };
      }
    }
  }

  const header = /^authorization\s*:\s*/i.exec(text);
  if (header) text = text.slice(header[0].length);
  const bearer = /^bearer(?:\s+|$)/i.exec(text);
  if (bearer) {
    text = text.slice(bearer[0].length);
    notes.push({ kind: 'info', text: 'Removed the “Bearer” prefix.' });
  }
  const unquoted = text.replace(/^["'`]+/, '').replace(/["'`,;]+$/, '');
  if (unquoted !== text) {
    text = unquoted;
    notes.push({ kind: 'info', text: 'Removed quotes around the token.' });
  }
  const spaces = text.match(/\s/g);
  if (spaces) {
    text = text.replace(/\s+/g, '');
    notes.push({ kind: 'info', text: `Removed ${spaces.length} white-space character${spaces.length === 1 ? '' : 's'} (spaces or line breaks) from inside the token.` });
  }
  if (text === '') return { error: { message: 'Paste a JWT to decode it.', part: 'token' } };
  return { token: text, notes };
}

/* ------------------------------------------------------------------------------------------------ segments */

interface SegmentOk {
  ok: true;
  bytes: Uint8Array;
  /** The part used “+”, “/” or “=” instead of strict Base64url. */
  loose: boolean;
}

function showChar(ch: string): string {
  const cp = ch.codePointAt(0) as number;
  return cp < 33 || cp > 126 ? `U+${cp.toString(16).toUpperCase().padStart(4, '0')}` : `“${ch}”`;
}

function decodeSegment(name: string, text: string, part: DecodeError['part']): SegmentOk | { ok: false; error: DecodeError } {
  for (let i = 0; i < text.length; i++) {
    const ch = text[i] as string;
    if (/[A-Za-z0-9_\-+/=]/.test(ch)) continue;
    const startsLikeJson = /^[{["]/.test(text);
    return {
      ok: false,
      error: {
        message: `The ${name} contains the character ${showChar(ch)} at position ${i + 1}, which cannot appear in Base64url text.`,
        hint: startsLikeJson ? `This part looks like plain JSON. In a JWT the ${name} is Base64url-encoded JSON.` : 'Base64url uses only A–Z, a–z, 0–9, “-” and “_”. Check that the token was copied completely and not changed on the way.',
        part
      }
    };
  }
  const decoded = base64ToBytes(text);
  if (!decoded.ok) return { ok: false, error: { message: `The ${name} is not valid Base64url: ${decoded.error.message}`, ...(decoded.error.hint ? { hint: decoded.error.hint } : {}), part } };
  return { ok: true, bytes: decoded.bytes, loose: /[+/=]/.test(text) };
}

/* ------------------------------------------------------------------------------------------------ time claims */

function timeText(seconds: number, nowMs: number): { iso: string; relative: string } | null {
  const ms = seconds * 1000;
  if (!Number.isFinite(ms) || Math.abs(ms) > MAX_MS - 3 * 86_400_000) return null;
  const whole = Math.floor(ms);
  const precision: Precision = Number.isInteger(seconds) ? 0 : 3;
  return { iso: isoString(BigInt(whole) * 1_000_000n, 0, precision), relative: relativeText(ms, nowMs) };
}

function describeNode(node: JsonNode): { display: string; type: ClaimRow['type'] } {
  switch (node.kind) {
    case 'string': return { display: node.value, type: 'string' };
    case 'number': return { display: node.raw, type: 'number' };
    case 'boolean': return { display: String(node.value), type: 'boolean' };
    case 'null': return { display: 'null', type: 'null' };
    case 'array': return { display: minifyJson(node), type: 'array' };
    case 'object': return { display: minifyJson(node), type: 'object' };
  }
}

function claimNumber(node: JsonNode | undefined): number | null {
  return node && node.kind === 'number' && Number.isFinite(Number(node.raw)) ? Number(node.raw) : null;
}

/** Turns the payload object into a table of claims and says what the time claims imply (by the device clock). */
export function analyzeClaims(payload: JsonNode, nowMs: number): { rows: ClaimRow[]; validity: Validity; notes: JwtNote[] } {
  const notes: JwtNote[] = [];
  const rows: ClaimRow[] = [];
  const get = new Map<string, JsonNode>();
  if (payload.kind === 'object') for (const e of payload.entries) if (!get.has(e.key)) get.set(e.key, e.value);

  if (payload.kind === 'object') {
    for (const entry of payload.entries) {
      const { display, type } = describeNode(entry.value);
      const row: ClaimRow = { name: entry.key, display, type };
      const meaning = Object.hasOwn(MEANINGS, entry.key) ? MEANINGS[entry.key] : undefined;
      if (meaning) row.meaning = meaning;
      if (TIME_CLAIMS.has(entry.key)) {
        const seconds = claimNumber(entry.value);
        if (seconds === null) {
          notes.push({ kind: 'warning', text: `“${entry.key}” should be a number of seconds since 1970 (a NumericDate), but it is ${type === 'string' ? `the text “${display}”` : `a ${type}`}.` });
        } else {
          const when = timeText(seconds, nowMs);
          if (when) row.time = when;
          if (Math.abs(seconds) >= 1e11) notes.push({ kind: 'warning', text: `“${entry.key}” is ${display}. JWT times are in seconds, so this looks like milliseconds and would be a date far in the future.` });
        }
      }
      rows.push(row);
    }
  }

  const exp = claimNumber(get.get('exp'));
  const nbf = claimNumber(get.get('nbf'));
  const iat = claimNumber(get.get('iat'));
  const nowS = nowMs / 1000;
  let validity: Validity;
  const sentence = (seconds: number): string => timeText(seconds, nowMs)?.relative ?? 'at an unrepresentable time';
  if (nbf !== null && nbf > nowS) validity = { state: 'not-yet', text: `Not valid yet by its own “nbf” claim: it starts ${sentence(nbf)}.` };
  else if (exp !== null && exp <= nowS) validity = { state: 'expired', text: `Expired by its own “exp” claim: ${sentence(exp)}.` };
  else if (exp !== null) validity = { state: 'valid', text: `Not expired by its own “exp” claim: it expires ${sentence(exp)}.` };
  else validity = { state: 'no-expiry', text: 'No “exp” claim, so the token never expires on its own.' };
  if (validity.state === 'no-expiry') notes.push({ kind: 'warning', text: 'The token has no “exp” claim. Without an expiry it stays valid until the key changes, unless the server keeps track of it.' });
  if (iat !== null && iat > nowS + 300) notes.push({ kind: 'warning', text: `“iat” says the token was issued ${sentence(iat)}, in the future. The issuer’s clock or this device’s clock may be wrong.` });
  if (exp !== null && iat !== null && exp <= iat) notes.push({ kind: 'warning', text: '“exp” is not later than “iat”, so the token expires before it was issued.' });
  if (exp !== null && nbf !== null && exp <= nbf) notes.push({ kind: 'warning', text: '“exp” is not later than “nbf”, so the token is never valid.' });
  const aud = get.get('aud');
  if (aud && aud.kind !== 'string' && !(aud.kind === 'array' && aud.items.every((i) => i.kind === 'string'))) notes.push({ kind: 'warning', text: '“aud” should be a string or an array of strings.' });
  const iss = get.get('iss');
  if (iss && iss.kind !== 'string') notes.push({ kind: 'warning', text: '“iss” should be a string.' });
  return { rows, validity, notes };
}

/* ------------------------------------------------------------------------------------------------ decoding */

function entryOf(node: JsonNode, key: string): JsonNode | undefined {
  if (node.kind !== 'object') return undefined;
  return node.entries.find((e) => e.key === key)?.value;
}
function stringOf(node: JsonNode, key: string): string | null {
  const v = entryOf(node, key);
  return v && v.kind === 'string' ? v.value : null;
}

function parseHeader(text: string, notes: JwtNote[]): { ok: true; node: JsonNode } | { ok: false; error: DecodeError } {
  const parsed = parseJson(text);
  if (!parsed.ok) {
    return { ok: false, error: { message: `The header is not valid JSON: ${parsed.error.message}`, ...(parsed.error.hint ? { hint: parsed.error.hint } : {}), frame: codeFrame(text, parsed.error), part: 'header' } };
  }
  if (parsed.node.kind !== 'object') {
    return { ok: false, error: { message: `The header must be a JSON object, but it is ${parsed.node.kind === 'array' ? 'an array' : `a ${parsed.node.kind}`}.`, hint: 'A JWT header looks like {"alg":"HS256","typ":"JWT"}.', part: 'header' } };
  }
  for (const w of parsed.warnings) notes.push({ kind: 'warning', text: `The header has the same key twice (line ${w.line}). Parsers disagree about which one wins, which has been used to confuse verifiers.` });
  return { ok: true, node: parsed.node };
}

export function decodeJwt(raw: string, nowMs: number): DecodeOutcome {
  const cleaned = cleanToken(raw);
  if ('error' in cleaned) return { ok: false, error: cleaned.error };
  const notes: JwtNote[] = [...cleaned.notes];
  const token = cleaned.token;
  const segments = token.split('.');

  if (segments.length !== 3 && segments.length !== 5) {
    const hint =
      segments.length === 1
        ? 'There is no dot at all. This may be an opaque token (a random string that only the server can look up), which cannot be decoded.'
        : segments.length === 2
          ? 'A signed JWT has a second dot before the signature, even if the signature is empty: header.payload.'
          : 'A JWT has three parts separated by dots (header.payload.signature), or five if it is encrypted.';
    return { ok: false, error: { message: `This is not a JWT: it has ${segments.length} dot-separated part${segments.length === 1 ? '' : 's'}, but a JWT has 3 (signed) or 5 (encrypted).`, hint, part: 'token' } };
  }
  const kind: 'jws' | 'jwe' = segments.length === 3 ? 'jws' : 'jwe';
  let loose = false;

  // header
  const headerSegment = segments[0] as string;
  if (headerSegment === '') return { ok: false, error: { message: 'The header (the first part) is empty.', hint: 'A JWT starts with the Base64url-encoded header, for example eyJhbGciOiJIUzI1NiJ9.', part: 'header' } };
  const headerBytes = decodeSegment('header', headerSegment, 'header');
  if (!headerBytes.ok) return headerBytes;
  loose ||= headerBytes.loose;
  const headerText = bytesToUtf8(headerBytes.bytes);
  if (headerText === null) return { ok: false, error: { message: 'The header is not valid UTF-8 text.', hint: 'The first part decodes to bytes that are not text, so this is probably not a JWT.', part: 'header' } };
  const header = parseHeader(headerText, notes);
  if (!header.ok) return header;

  const alg = stringOf(header.node, 'alg');
  const typ = stringOf(header.node, 'typ');
  const kid = stringOf(header.node, 'kid');
  const enc = stringOf(header.node, 'enc');
  const algNode = entryOf(header.node, 'alg');
  if (!algNode) notes.push({ kind: 'warning', text: 'The header has no “alg”, which the standard requires. Without it nobody can tell how the token is signed.' });
  else if (algNode.kind !== 'string') notes.push({ kind: 'warning', text: '“alg” should be text such as "HS256".' });
  else if (algNode.value.toLowerCase() === 'none') {
    notes.push({
      kind: 'warning',
      text:
        algNode.value === 'none'
          ? 'alg is “none”: this token is not signed at all. Anyone can write a token like this with any contents, so a server must never accept it as proof of identity.'
          : `alg is “${algNode.value}”, which is “none” written in another way. This token is not signed. Some badly written verifiers accepted such spellings, so treat it as an attack attempt.`
    });
  } else if (!Object.hasOwn(ALG_NAMES, algNode.value)) notes.push({ kind: 'info', text: `“${algNode.value}” is not one of the algorithm names defined in the JWA standard.` });
  for (const key of ['jku', 'jwk', 'x5u', 'x5c']) {
    if (entryOf(header.node, key) !== undefined) notes.push({ kind: 'warning', text: `The header has “${key}”, which tells the verifier where to find the key. The token’s author controls it, so a verifier must not trust a key that comes from the token itself.` });
  }
  if (entryOf(header.node, 'crit') !== undefined) notes.push({ kind: 'info', text: 'The header has “crit”: it lists extensions that a verifier has to understand, or reject the token.' });
  const b64 = entryOf(header.node, 'b64');
  if (b64 && b64.kind === 'boolean' && !b64.value) notes.push({ kind: 'warning', text: 'The header says b64 is false (an unencoded payload, RFC 7797). This tool reads the payload as Base64url, so it may be shown wrongly and cannot be verified.' });
  if (stringOf(header.node, 'cty')?.toLowerCase() === 'jwt') notes.push({ kind: 'info', text: 'The header says cty is “JWT”: the payload is itself a token (a nested JWT). Paste it to decode it.' });

  const headerJson = printJson(header.node, { indent: 2 });
  const headerInfo = { json: headerJson, alg, typ, kid, enc };

  if (kind === 'jwe') {
    const sizes: string[] = [];
    for (let i = 1; i < 5; i++) {
      const part = segments[i] as string;
      const label = ['encrypted key', 'initialization vector', 'ciphertext', 'authentication tag'][i - 1] as string;
      if (part === '') {
        sizes.push(`${label}: empty`);
        continue;
      }
      const decoded = decodeSegment(label, part, 'payload');
      if (!decoded.ok) return decoded;
      loose ||= decoded.loose;
      sizes.push(`${label}: ${decoded.bytes.length} bytes`);
    }
    notes.push({ kind: 'info', text: 'This is an encrypted token (JWE). Its contents can only be read with the decryption key, so only the header is shown here.' });
    return {
      ok: true,
      jwt: {
        kind,
        token,
        segments,
        header: headerInfo,
        payload: { kind: 'encrypted', text: sizes.join('\n'), claims: null, validity: null, size: 0 },
        signature: { segment: '', bytes: null, size: 0, hex: '' },
        signingInput: '',
        canonical: !loose,
        notes
      }
    };
  }

  // payload
  const payloadSegment = segments[1] as string;
  if (payloadSegment === '') notes.push({ kind: 'warning', text: 'The payload (the second part) is empty.' });
  const payloadBytes = decodeSegment('payload', payloadSegment, 'payload');
  if (!payloadBytes.ok) return payloadBytes;
  loose ||= payloadBytes.loose;
  const payloadText = bytesToUtf8(payloadBytes.bytes);
  let payload: DecodedJwt['payload'];
  if (payloadText === null) {
    notes.push({ kind: 'info', text: 'The payload is not text. A signed token may carry any bytes, but a JWT’s payload is normally a JSON object.' });
    payload = { kind: 'binary', text: bytesToHexPreview(payloadBytes.bytes, 128), claims: null, validity: null, size: payloadBytes.bytes.length };
  } else {
    const parsed = parseJson(payloadText);
    if (!parsed.ok) {
      notes.push({ kind: 'warning', text: `The payload is not JSON (${parsed.error.message}), so this is not a standard JWT. A signed token can still carry any text.` });
      payload = { kind: 'text', text: payloadText, claims: null, validity: null, size: payloadBytes.bytes.length };
    } else {
      for (const w of parsed.warnings) notes.push({ kind: 'warning', text: `The payload has the same claim twice (line ${w.line}). Parsers disagree about which one wins.` });
      const json = printJson(parsed.node, { indent: 2 });
      if (parsed.node.kind !== 'object') {
        notes.push({ kind: 'warning', text: `The payload is JSON, but ${parsed.node.kind === 'array' ? 'an array' : `a ${parsed.node.kind}`}. A JWT’s claims must be a JSON object.` });
        payload = { kind: 'json', text: json, claims: null, validity: null, size: payloadBytes.bytes.length };
      } else {
        const analysis = analyzeClaims(parsed.node, nowMs);
        notes.push(...analysis.notes);
        payload = { kind: 'json', text: json, claims: analysis.rows, validity: analysis.validity, size: payloadBytes.bytes.length };
      }
    }
  }

  // signature
  const signatureSegment = segments[2] as string;
  let signatureBytes: Uint8Array | null = null;
  if (signatureSegment !== '') {
    const decoded = decodeSegment('signature', signatureSegment, 'signature');
    if (decoded.ok) {
      signatureBytes = decoded.bytes;
      loose ||= decoded.loose;
    } else notes.push({ kind: 'warning', text: decoded.error.message });
  }
  const size = signatureBytes?.length ?? 0;
  const isNone = alg !== null && alg.toLowerCase() === 'none';
  if (isNone && signatureSegment !== '') notes.push({ kind: 'warning', text: 'alg is “none” but the token has a signature part. An unsecured token should end with a dot and nothing after it.' });
  if (!isNone && alg !== null && signatureSegment === '') notes.push({ kind: 'warning', text: `The signature is empty although alg is “${alg}”. A token like this cannot be valid.` });
  const expected = alg !== null ? SIGNATURE_BYTES[alg] : undefined;
  if (expected && signatureBytes && !expected.includes(size)) {
    const der = alg !== null && alg.startsWith('ES') && signatureBytes[0] === 0x30;
    notes.push({ kind: 'warning', text: `A ${alg} signature is ${expected.join(' or ')} bytes long, but this one is ${size}.${der ? ' It looks DER-encoded; JWTs need the raw R and S values joined together instead.' : ''}` });
  }
  if (loose) notes.push({ kind: 'warning', text: 'Some parts use “+”, “/” or “=” instead of strict Base64url (“-”, “_”, no padding). The JWT standard does not allow this, so strict libraries reject such a token.' });

  return {
    ok: true,
    jwt: {
      kind,
      token,
      segments,
      header: headerInfo,
      payload,
      signature: { segment: signatureSegment, bytes: signatureBytes, size, hex: signatureBytes ? toHex(signatureBytes) : '' },
      signingInput: `${headerSegment}.${payloadSegment}`,
      canonical: !loose,
      notes
    }
  };
}

