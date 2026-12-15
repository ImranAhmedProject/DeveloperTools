import { describe, expect, it } from 'vitest';
import { decodeJwt } from '@/lib/codec/jwt';
import { verifyJwt } from '@/lib/codec/jwt-verify';
import { SAMPLE_ES256, SAMPLE_EXPIRED, SAMPLE_HS256, SAMPLE_NONE, SAMPLE_RS256, type JwtSample } from './jwt-samples';

// A fixed "now" keeps the expiry checks stable: 2026-12-15T00:00:00Z.
const NOW = Date.UTC(2026, 11, 15);

function decodeOk(sample: JwtSample) {
  const out = decodeJwt(sample.token, NOW);
  if (!out.ok) throw new Error(`${sample.id} did not decode: ${out.error.message}`);
  return out.jwt;
}

async function verifySample(sample: JwtSample, key = sample.key ?? '') {
  const jwt = decodeOk(sample);
  if (!jwt.signature.bytes || !jwt.header.alg) throw new Error(`${sample.id} has no signature`);
  return verifyJwt({ alg: jwt.header.alg, signingInput: jwt.signingInput, signature: jwt.signature.bytes, kid: jwt.header.kid, key, secretEncoding: sample.secretEncoding });
}

describe('JWT decoder samples', () => {
  it('every sample decodes', () => {
    for (const s of [SAMPLE_HS256, SAMPLE_RS256, SAMPLE_ES256, SAMPLE_EXPIRED, SAMPLE_NONE]) {
      expect(decodeOk(s).kind).toBe('jws');
    }
  });

  it('uses the algorithms their buttons promise', () => {
    expect(decodeOk(SAMPLE_HS256).header.alg).toBe('HS256');
    expect(decodeOk(SAMPLE_RS256).header.alg).toBe('RS256');
    expect(decodeOk(SAMPLE_ES256).header.alg).toBe('ES256');
    expect(decodeOk(SAMPLE_EXPIRED).header.alg).toBe('HS256');
    expect(decodeOk(SAMPLE_NONE).header.alg).toBe('none');
  });

  it('verifies the HS256, RS256, ES256 and expired samples with the key that is loaded next to them', async () => {
    for (const s of [SAMPLE_HS256, SAMPLE_RS256, SAMPLE_ES256, SAMPLE_EXPIRED]) {
      const out = await verifySample(s);
      expect(out.ok, `${s.id}: ${out.ok ? '' : out.message}`).toBe(true);
      if (out.ok) expect(out.valid, s.id).toBe(true);
    }
  });

  it('reports a wrong secret as a mismatch, not as an error', async () => {
    const out = await verifySample(SAMPLE_HS256, 'not-the-secret');
    expect(out.ok).toBe(true);
    if (out.ok) expect(out.valid).toBe(false);
  });

  it('does not accept the RS256 sample’s public key for the ES256 sample', async () => {
    const out = await verifySample(SAMPLE_ES256, SAMPLE_RS256.key);
    expect(out.ok).toBe(false);
  });

  it('refuses the public key of the RS256 sample as an HMAC secret for the HS256 sample', async () => {
    const out = await verifySample(SAMPLE_HS256, SAMPLE_RS256.key);
    expect(out.ok).toBe(false);
    if (!out.ok) expect(out.hint ?? '').toMatch(/algorithm confusion/i);
  });

  it('shows the expiry the way the buttons say', () => {
    expect(decodeOk(SAMPLE_HS256).payload.validity?.state).toBe('valid');
    expect(decodeOk(SAMPLE_RS256).payload.validity?.state).toBe('valid');
    expect(decodeOk(SAMPLE_ES256).payload.validity?.state).toBe('valid');
    expect(decodeOk(SAMPLE_EXPIRED).payload.validity?.state).toBe('expired');
  });

  it('warns about alg none and has nothing to verify', async () => {
    const jwt = decodeOk(SAMPLE_NONE);
    expect(jwt.notes.some((n) => n.kind === 'warning' && /none/i.test(n.text))).toBe(true);
    const out = await verifyJwt({ alg: 'none', signingInput: jwt.signingInput, signature: new Uint8Array(0), key: 'anything' });
    expect(out.ok).toBe(false);
  });

  it('carries no private key material', () => {
    for (const s of [SAMPLE_HS256, SAMPLE_RS256, SAMPLE_ES256, SAMPLE_EXPIRED, SAMPLE_NONE]) {
      expect(s.key ?? '').not.toMatch(/PRIVATE KEY/);
      expect(s.key ?? '').not.toMatch(/"d"\s*:/);
    }
  });
});
