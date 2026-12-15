'use client';

import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { CopyButton } from '@/components/ui/CopyButton';
import { SelectField, TextAreaField, TextField } from '@/components/ui/Field';
import { Stat } from '@/components/ui/Misc';
import { Panel } from '@/components/ui/Panel';
import { EditorPanel, ResultPanel } from '@/components/ui/Panels';
import { Status } from '@/components/ui/Status';
import { useI18n } from '@/i18n/LocaleProvider';
import { ALG_NAMES, decodeJwt, type DecodedJwt, type JwtNote } from '@/lib/codec/jwt';
import { algorithmKind, verifyJwt, VERIFIABLE_ALGS, type SecretEncoding, type VerifyOutcome } from '@/lib/codec/jwt-verify';
import { useLiveText } from '@/lib/use-live-text';
import { SAMPLE_ES256, SAMPLE_EXPIRED, SAMPLE_HS256, SAMPLE_NONE, SAMPLE_RS256, type JwtSample } from './jwt-samples';

interface Verification {
  /** Identifies the token, algorithm and key the answer belongs to. An answer for anything else is not shown. */
  stamp: string;
  outcome: VerifyOutcome;
}

function NoteList({ notes, label, warningWord, infoWord }: { notes: JwtNote[]; label: string; warningWord: string; infoWord: string }) {
  if (notes.length === 0) return null;
  return (
    <Panel title={label} icon="info">
      <ul className="stack" style={{ margin: 0, paddingInlineStart: '1.1rem', gap: 'var(--space-2)' }}>
        {notes.map((n, i) => (
          <li key={i}>
            <strong>{n.kind === 'warning' ? warningWord : infoWord}:</strong> {n.text}
          </li>
        ))}
      </ul>
    </Panel>
  );
}

export default function JwtDecoder() {
  const { m, t } = useI18n();
  const [token, setToken] = useState('');
  const [now, setNow] = useState(() => Date.now());
  const [key, setKey] = useState('');
  const [secretEncoding, setSecretEncoding] = useState<SecretEncoding>('utf8');
  const [verification, setVerification] = useState<Verification | null>(null);
  const [busy, setBusy] = useState(false);
  const settled = useLiveText(token);

  const decoded = useMemo(() => (settled.trim() === '' ? null : decodeJwt(settled, now)), [settled, now]);
  const jwt: DecodedJwt | null = decoded && decoded.ok ? decoded.jwt : null;
  const kind = jwt && jwt.kind === 'jws' ? algorithmKind(jwt.header.alg) : null;
  const stamp = jwt ? [jwt.token, jwt.header.alg ?? '', key, secretEncoding].join('\u0000') : '';
  const answer = verification && verification.stamp === stamp ? verification.outcome : null;

  const load = (sample: JwtSample) => {
    setToken(sample.token);
    setNow(Date.now());
    setKey(sample.key ?? '');
    setSecretEncoding(sample.secretEncoding ?? 'utf8');
    setVerification(null);
  };
  const edit = (value: string) => {
    setToken(value);
    setNow(Date.now());
  };
  const clear = () => {
    setToken('');
    setKey('');
    setSecretEncoding('utf8');
    setVerification(null);
  };

  const verify = async () => {
    if (!jwt || !jwt.signature.bytes || !jwt.header.alg) return;
    setBusy(true);
    const forStamp = stamp;
    const outcome = await verifyJwt({ alg: jwt.header.alg, signingInput: jwt.signingInput, signature: jwt.signature.bytes, kid: jwt.header.kid, key, secretEncoding });
    setVerification({ stamp: forStamp, outcome });
    setBusy(false);
  };

  const validityLabel = jwt?.payload.validity
    ? {
        expired: t('Expired', 'মেয়াদ শেষ'),
        valid: t('Not expired', 'মেয়াদ আছে'),
        'not-yet': t('Not valid yet', 'এখনও কার্যকর নয়'),
        'no-expiry': t('No expiry', 'মেয়াদ নেই')
      }[jwt.payload.validity.state]
    : '–';

  const verified = answer && answer.ok && answer.valid;

  return (
    <div className="stack">
      <EditorPanel
        title={t('Token', 'টোকেন')}
        icon="key"
        value={token}
        onChange={edit}
        placeholder={t('Paste a JWT here: header.payload.signature. “Bearer …” and quotes are fine.', 'এখানে একটি JWT পেস্ট করুন: header.payload.signature। “Bearer …” ও কোটেশন থাকলে সমস্যা নেই।')}
        invalid={decoded !== null && !decoded.ok}
        wrap
        size="short"
        actions={
          <>
            <Button size="sm" icon="flask" onClick={() => load(SAMPLE_HS256)} title={t('A signed sample token with its secret', 'সিক্রেটসহ একটি সই করা নমুনা টোকেন')}>
              HS256
            </Button>
            <Button size="sm" onClick={() => load(SAMPLE_RS256)} title={t('A sample token with an RSA public key', 'RSA public key-সহ একটি নমুনা টোকেন')}>
              RS256
            </Button>
            <Button size="sm" onClick={() => load(SAMPLE_ES256)} title={t('A sample token with an EC public key', 'EC public key-সহ একটি নমুনা টোকেন')}>
              ES256
            </Button>
            <Button size="sm" onClick={() => load(SAMPLE_EXPIRED)} title={t('The expired example from RFC 7515', 'RFC 7515-এর মেয়াদোত্তীর্ণ উদাহরণ')}>
              {t('Expired', 'মেয়াদোত্তীর্ণ')}
            </Button>
            <Button size="sm" onClick={() => load(SAMPLE_NONE)} title={t('An unsigned token that claims to be an admin', 'অ্যাডমিন দাবি করা একটি স্বাক্ষরহীন টোকেন')}>
              alg: none
            </Button>
            <Button size="sm" variant="ghost" icon="eraser" onClick={clear} disabled={token === ''}>
              {m.common.clear}
            </Button>
          </>
        }
      />

      {decoded === null ? (
        <Status kind="info">
          {t('Paste a JSON Web Token to read its header, its claims and its signature part. Reading a token never proves it is genuine: that needs the signature check further down.', 'একটি JSON Web Token পেস্ট করলে তার header, claim এবং signature অংশ পড়া যাবে। শুধু পড়লে টোকেন আসল প্রমাণ হয় না: সেজন্য নিচের signature যাচাই লাগে।')}
        </Status>
      ) : !decoded.ok ? (
        <Status kind="error" title={decoded.error.message}>
          {decoded.error.hint ?? ''}
          {decoded.error.frame ? (
            <pre className="mono small" style={{ margin: 'var(--space-2) 0 0', overflowX: 'auto' }}>
              {decoded.error.frame}
            </pre>
          ) : null}
        </Status>
      ) : jwt ? (
        <>
          {verified ? (
            <Status kind="success" title={t('Signature matches the key you gave', 'আপনার দেওয়া key-এর সাথে signature মিলেছে')}>
              {t('The token was signed with the matching key and has not been changed since. That alone does not make it acceptable: check the issuer, the audience and the expiry, and make sure the key is one you trust.', 'টোকেনটি মিলে যাওয়া key দিয়ে সই করা হয়েছে এবং এরপর বদলায়নি। শুধু এতেই এটি গ্রহণযোগ্য হয়ে যায় না: issuer, audience ও মেয়াদ দেখুন, আর নিশ্চিত করুন key-টি আপনার বিশ্বস্ত।')}
            </Status>
          ) : (
            <Status kind="warning" title={t('Decoded only — not verified', 'শুধু ডিকোড করা হয়েছে — যাচাই করা হয়নি')}>
              {t('Anyone can read what is inside a JWT, and anyone can write one with any contents. Nothing below shows who issued this token, or that it is unchanged, until its signature is checked with the right key. Your server must always do that check.', 'যে কেউ JWT-এর ভেতরের তথ্য পড়তে পারে, আর যে কেউ ইচ্ছেমতো তথ্য দিয়ে JWT লিখতে পারে। সঠিক key দিয়ে signature যাচাই না করা পর্যন্ত নিচের কিছুই প্রমাণ করে না যে টোকেনটি কে দিয়েছে বা এটি অপরিবর্তিত। এই যাচাই আপনার সার্ভারকেই সবসময় করতে হবে।')}
            </Status>
          )}

          <section aria-label={t('Summary', 'সারাংশ')} className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 7.5rem), 1fr))' }}>
            <Stat label={jwt.kind === 'jws' ? t('Signed token', 'সই করা টোকেন') : t('Encrypted token', 'এনক্রিপ্টেড টোকেন')} value={jwt.kind === 'jws' ? 'JWS' : 'JWE'} />
            <Stat label={t('Algorithm', 'অ্যালগরিদম')} value={jwt.header.alg ?? '–'} />
            <Stat label={t('Key ID (kid)', 'Key ID (kid)')} value={jwt.header.kid ?? '–'} />
            <Stat label={t('Time claims', 'সময়ের claim')} value={validityLabel ?? '–'} />
          </section>

          {jwt.payload.validity ? (
            <Status kind={jwt.payload.validity.state === 'valid' ? 'info' : 'warning'}>
              {jwt.payload.validity.text} {t('(Judged by this device’s clock; this says nothing about the signature.)', '(এই ডিভাইসের ঘড়ি অনুযায়ী; এটি signature সম্পর্কে কিছু বলে না।)')}
            </Status>
          ) : null}

          <NoteList notes={jwt.notes} label={t('Notes', 'নোট')} warningWord={t('Warning', 'সতর্কতা')} infoWord={t('Info', 'তথ্য')} />

          <ResultPanel
            title={t('Header', 'Header')}
            icon="braces"
            value={jwt.header.json}
            language="json"
            filename="jwt-header.json"
            mime="application/json"
            size="auto"
            footer={jwt.header.alg && Object.hasOwn(ALG_NAMES, jwt.header.alg) ? <span className="small dim">{`${jwt.header.alg}: ${ALG_NAMES[jwt.header.alg]}`}</span> : undefined}
          />

          <ResultPanel
            title={jwt.payload.kind === 'encrypted' ? t('Encrypted parts', 'এনক্রিপ্টেড অংশ') : t('Payload', 'Payload')}
            icon="file-text"
            value={jwt.payload.text}
            language={jwt.payload.kind === 'json' ? 'json' : undefined}
            filename={jwt.payload.kind === 'json' ? 'jwt-payload.json' : 'jwt-payload.txt'}
            mime={jwt.payload.kind === 'json' ? 'application/json' : 'text/plain'}
            size="auto"
            wrap={jwt.payload.kind !== 'json'}
          />

          {jwt.payload.claims && jwt.payload.claims.length > 0 ? (
            <Panel title={t('Claims', 'Claim')} icon="list" flush>
              <dl className="kv" aria-label={t('Claims', 'Claim')}>
                {jwt.payload.claims.map((c, i) => (
                  <div className="kv__row" key={`${c.name}-${i}`}>
                    <dt className="kv__label mono">{c.name}</dt>
                    <dd className="kv__value">
                      <span className="mono">{c.display}</span>
                      {c.time ? (
                        <div className="small dim">
                          {c.time.iso} · {c.time.relative}
                        </div>
                      ) : null}
                      {c.meaning ? <div className="small dim">{c.meaning}</div> : null}
                    </dd>
                    <dd className="kv__action">
                      <CopyButton text={c.display} iconOnly label={`${m.common.copy}: ${c.name}`} />
                    </dd>
                  </div>
                ))}
              </dl>
            </Panel>
          ) : null}

          {jwt.kind === 'jws' ? (
            <Panel title={t('Signature', 'Signature')} icon="fingerprint">
              <div className="stack">
                <div className="mono small" style={{ overflowWrap: 'anywhere' }}>
                  {jwt.signature.segment === '' ? t('(empty)', '(খালি)') : jwt.signature.segment}
                </div>
                <div className="small dim">
                  {jwt.signature.bytes
                    ? answer === null
                      ? t(`${jwt.signature.size} bytes. Not checked yet.`, `${jwt.signature.size} বাইট। এখনও যাচাই করা হয়নি।`)
                      : !answer.ok
                        ? t(`${jwt.signature.size} bytes. The check could not be run.`, `${jwt.signature.size} বাইট। যাচাই চালানো যায়নি।`)
                        : answer.valid
                          ? t(`${jwt.signature.size} bytes. Checked: it matches the key you gave.`, `${jwt.signature.size} বাইট। যাচাই করা হয়েছে: আপনার দেওয়া key-এর সাথে মেলে।`)
                          : t(`${jwt.signature.size} bytes. Checked: it does NOT match the key you gave.`, `${jwt.signature.size} বাইট। যাচাই করা হয়েছে: আপনার দেওয়া key-এর সাথে মেলে না।`)
                    : jwt.signature.segment === ''
                      ? t('There is no signature.', 'কোনো signature নেই।')
                      : t('The signature part could not be read.', 'Signature অংশটি পড়া যায়নি।')}
                </div>
              </div>
            </Panel>
          ) : null}

          {jwt.kind === 'jws' ? (
            <Panel title={t('Verify the signature (optional)', 'Signature যাচাই করুন (ঐচ্ছিক)')} icon="shield-check">
              <div className="stack">
                {kind === 'none' ? (
                  <Status kind="warning">{t('alg is “none”: there is no signature, so there is nothing to verify. A server must reject this token.', 'alg হলো “none”: কোনো signature নেই, তাই যাচাই করার কিছু নেই। সার্ভারের এই টোকেন প্রত্যাখ্যান করা উচিত।')}</Status>
                ) : kind === 'unsupported' ? (
                  <Status kind="info">
                    {t(`Signatures made with “${jwt.header.alg ?? 'no algorithm'}” cannot be verified in this browser tool. Supported: ${VERIFIABLE_ALGS.join(', ')}.`, `“${jwt.header.alg ?? 'কোনো অ্যালগরিদম নেই'}” দিয়ে করা signature এই ব্রাউজার টুলে যাচাই করা যায় না। সমর্থিত: ${VERIFIABLE_ALGS.join(', ')}।`)}
                  </Status>
                ) : !jwt.signature.bytes ? (
                  <Status kind="warning">{t('This token has no readable signature, so it cannot be verified.', 'এই টোকেনের পড়ার মতো signature নেই, তাই যাচাই করা যায় না।')}</Status>
                ) : (
                  <>
                    <p className="small dim" style={{ margin: 0 }}>
                      {t('Checking a signature needs a key that YOU trust. The algorithm below comes from the token’s own header, which an attacker controls, so a real server must decide the algorithm itself. The token and the key stay in this browser tab: nothing is sent or stored.', 'Signature যাচাই করতে এমন key লাগে যা আপনি বিশ্বাস করেন। নিচের অ্যালগরিদম টোকেনের নিজের header থেকে এসেছে, যা আক্রমণকারী নিয়ন্ত্রণ করতে পারে; তাই আসল সার্ভারকে নিজেই অ্যালগরিদম ঠিক করতে হয়। টোকেন ও key এই ব্রাউজার ট্যাবেই থাকে: কিছু পাঠানো বা সংরক্ষণ করা হয় না।')}
                    </p>
                    {kind === 'secret' ? (
                      <div className="row" style={{ gap: 'var(--space-4)', alignItems: 'flex-end' }}>
                        <div style={{ flex: '1 1 18rem', minWidth: 0 }}>
                          <TextField
                            label={t(`Shared secret for ${jwt.header.alg}`, `${jwt.header.alg}-এর shared secret`)}
                            mono
                            value={key}
                            onChange={setKey}
                            placeholder={t('The secret the server signs with', 'সার্ভার যে secret দিয়ে সই করে')}
                            data-1p-ignore
                            data-lpignore="true"
                          />
                        </div>
                        <div style={{ flex: '0 1 14rem', minWidth: 0 }}>
                          <SelectField
                            label={t('Secret is written as', 'Secret লেখা আছে')}
                            value={secretEncoding}
                            onChange={setSecretEncoding}
                            options={[
                              { value: 'utf8', label: t('Plain text', 'সাধারণ টেক্সট') },
                              { value: 'base64url', label: 'Base64 / Base64url' },
                              { value: 'hex', label: 'Hex' }
                            ]}
                          />
                        </div>
                      </div>
                    ) : (
                      <TextAreaField
                        label={t(`Public key for ${jwt.header.alg}`, `${jwt.header.alg}-এর public key`)}
                        mono
                        rows={6}
                        value={key}
                        onChange={setKey}
                        placeholder={'-----BEGIN PUBLIC KEY-----\n…\n-----END PUBLIC KEY-----'}
                        hint={t('A PEM public key, an X.509 certificate, or a JWK / JWK Set (a key is picked by the token’s kid). Never paste a private key.', 'একটি PEM public key, X.509 certificate, অথবা JWK / JWK Set (টোকেনের kid দিয়ে key বাছা হয়)। কখনো private key পেস্ট করবেন না।')}
                      />
                    )}
                    <div className="row" style={{ gap: 'var(--space-2)' }}>
                      <Button variant="primary" icon="shield-check" loading={busy} disabled={key.trim() === ''} onClick={() => void verify()}>
                        {t('Verify signature', 'Signature যাচাই করুন')}
                      </Button>
                    </div>
                    {answer === null ? null : !answer.ok ? (
                      <Status kind="error" title={answer.message}>
                        {answer.hint ?? ''}
                      </Status>
                    ) : answer.valid ? (
                      <Status kind="success" title={t('The signature matches this key.', 'Signature এই key-এর সাথে মেলে।')}>
                        {answer.keyInfo}
                      </Status>
                    ) : (
                      <Status kind="error" title={t('The signature does NOT match this key.', 'Signature এই key-এর সাথে মেলে না।')}>
                        {answer.keyInfo}
                      </Status>
                    )}
                    {answer && answer.ok && answer.notes.length > 0 ? (
                      <ul className="stack" style={{ margin: 0, paddingInlineStart: '1.1rem', gap: 'var(--space-2)' }}>
                        {answer.notes.map((n, i) => (
                          <li key={i}>
                            <strong>{n.kind === 'warning' ? t('Warning', 'সতর্কতা') : t('Info', 'তথ্য')}:</strong> {n.text}
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </>
                )}
              </div>
            </Panel>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
