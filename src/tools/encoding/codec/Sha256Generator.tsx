'use client';

import { useMemo, useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { CopyButton } from '@/components/ui/CopyButton';
import { CheckField, TextField } from '@/components/ui/Field';
import { FileButton } from '@/components/ui/FileButton';
import { Stat } from '@/components/ui/Misc';
import { Panel } from '@/components/ui/Panel';
import { EditorPanel } from '@/components/ui/Panels';
import { Status } from '@/components/ui/Status';
import { TabPanel, Tabs } from '@/components/ui/Tabs';
import { useI18n } from '@/i18n/LocaleProvider';
import { readClipboardText } from '@/lib/clipboard';
import { bytesToBase64 } from '@/lib/codec/base64';
import { Sha256, compareDigest, hmacSha256, sha256, toHex } from '@/lib/codec/sha256';
import { formatBytes, utf8Length } from '@/lib/format';
import { useLiveText } from '@/lib/use-live-text';

const CHUNK = 4 * 1024 * 1024;
const MAX_FILE_BYTES = 2 * 1024 * 1024 * 1024;
const SAMPLE = 'The quick brown fox jumps over the lazy dog';

function DigestPanel({ digest, upper, expected, onExpected }: { digest: Uint8Array; upper: boolean; expected: string; onExpected: (v: string) => void }) {
  const { t } = useI18n();
  const rows = [
    { label: 'Hex', value: toHex(digest, upper) },
    { label: 'Base64', value: bytesToBase64(digest) },
    { label: 'Base64 URL-safe', value: bytesToBase64(digest, { urlSafe: true, padding: false }) }
  ];
  const verdict = compareDigest(expected, digest);
  return (
    <>
      <Panel title={t('Digest', 'ডাইজেস্ট')} icon="hash">
        <dl className="stack" style={{ margin: 0 }}>
          {rows.map((r) => (
            <div key={r.label} className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-start', gap: 'var(--space-3)', flexWrap: 'nowrap' }}>
              <div style={{ minWidth: 0 }}>
                <dt className="small dim">{r.label}</dt>
                <dd className="mono" style={{ margin: 0, overflowWrap: 'anywhere' }}>
                  {r.value}
                </dd>
              </div>
              <CopyButton text={r.value} iconOnly label={`${t('Copy', 'কপি')} ${r.label}`} />
            </div>
          ))}
        </dl>
      </Panel>
      <Panel title={t('Compare with a known hash', 'পরিচিত হ্যাশের সাথে মেলান')} icon="badge-check">
        <TextField
          label={t('Expected SHA-256 (hex or Base64)', 'প্রত্যাশিত SHA-256 (hex বা Base64)')}
          value={expected}
          onChange={onExpected}
          mono
          placeholder="e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
          spellCheck={false}
          autoComplete="off"
        />
        <div aria-live="polite" style={{ marginTop: '0.75rem' }}>
          {verdict === 'match' ? <Status kind="success">{t('Match — the hashes are identical.', 'মিলেছে — হ্যাশ দুটি হুবহু এক।')}</Status> : null}
          {verdict === 'mismatch' ? <Status kind="error">{t('No match — the hashes differ, so the data is not identical.', 'মেলেনি — হ্যাশ আলাদা, অর্থাৎ ডেটা হুবহু এক নয়।')}</Status> : null}
          {verdict === 'invalid' ? <Status kind="warning">{t('That does not look like a SHA-256 value: expected 64 hexadecimal characters (or 43 Base64 characters).', 'এটি SHA-256 মান মনে হচ্ছে না: ৬৪টি হেক্সাডেসিমাল অক্ষর (বা ৪৩টি Base64 অক্ষর) আশা করা হয়েছিল।')}</Status> : null}
        </div>
      </Panel>
    </>
  );
}

export default function Sha256Generator() {
  const { m, t } = useI18n();
  const [tab, setTab] = useState<'text' | 'file'>('text');
  const [text, setText] = useState('');
  const [key, setKey] = useState('');
  const [upper, setUpper] = useState(false);
  const [expected, setExpected] = useState('');
  const [note, setNote] = useState<string | null>(null);
  const deferred = useLiveText(text);

  const [fileInfo, setFileInfo] = useState<{ name: string; size: number } | null>(null);
  const [fileDigest, setFileDigest] = useState<Uint8Array | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const job = useRef({ cancelled: false });

  const textDigest = useMemo(() => {
    if (deferred === '') return null;
    const enc = new TextEncoder();
    const bytes = enc.encode(deferred);
    return key === '' ? sha256(bytes) : hmacSha256(enc.encode(key), bytes);
  }, [deferred, key]);

  const hashFile = async (file: File) => {
    job.current.cancelled = true;
    const mine = { cancelled: false };
    job.current = mine;
    setFileInfo({ name: file.name, size: file.size });
    setFileDigest(null);
    setFileError(null);
    setProgress(0);
    try {
      const hash = new Sha256();
      for (let offset = 0; offset < file.size; offset += CHUNK) {
        if (mine.cancelled) return;
        hash.update(new Uint8Array(await file.slice(offset, offset + CHUNK).arrayBuffer()));
        setProgress(Math.min(1, (offset + CHUNK) / file.size));
      }
      if (!mine.cancelled) setFileDigest(hash.digest());
    } catch {
      if (!mine.cancelled) setFileError(t('The file could not be read completely (it may have been moved or changed while reading).', 'ফাইলটি পুরোপুরি পড়া যায়নি (পড়ার সময় এটি সরানো বা বদলানো হয়ে থাকতে পারে)।'));
    } finally {
      if (!mine.cancelled) setProgress(null);
    }
  };
  const cancelFile = () => {
    job.current.cancelled = true;
    setProgress(null);
    setFileInfo(null);
  };
  const paste = async () => {
    const clip = await readClipboardText();
    if (clip === null) setNote(t('The browser did not allow reading the clipboard. Paste with Ctrl/⌘+V instead.', 'ব্রাউজার ক্লিপবোর্ড পড়তে দেয়নি। এর বদলে Ctrl/⌘+V দিয়ে পেস্ট করুন।'));
    else {
      setText(clip);
      setNote(null);
    }
  };

  return (
    <div className="stack">
      <Status kind="info" title={t('One-way hash, not encryption', 'একমুখী হ্যাশ, এনক্রিপশন নয়')}>
        {t(
          'A SHA-256 hash cannot be turned back into the original data. Do not store passwords as plain SHA-256: use a slow password hash such as Argon2id, scrypt, bcrypt or PBKDF2. Everything is computed in your browser; nothing is uploaded or stored.',
          'SHA-256 হ্যাশ থেকে আসল ডেটা ফেরত পাওয়া যায় না। পাসওয়ার্ড সরাসরি SHA-256 দিয়ে সংরক্ষণ করবেন না: Argon2id, scrypt, bcrypt বা PBKDF2-এর মতো ধীরগতির পাসওয়ার্ড হ্যাশ ব্যবহার করুন। সবকিছু আপনার ব্রাউজারেই হিসাব হয়; কিছুই আপলোড বা সংরক্ষণ করা হয় না।'
        )}
      </Status>

      <Tabs
        label={t('Input type', 'ইনপুটের ধরন')}
        idBase="sha"
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'text', label: t('Text', 'টেক্সট'), icon: 'file-text' },
          { id: 'file', label: t('File', 'ফাইল'), icon: 'file' }
        ]}
      />

      <TabPanel idBase="sha" id={tab}>
        {tab === 'text' ? (
          <div className="stack">
            <Panel title={m.common.options} icon="sliders">
              <div className="row" style={{ gap: 'var(--space-5)', alignItems: 'flex-end' }}>
                <CheckField label={t('Uppercase hex', 'বড় হাতের hex')} checked={upper} onChange={setUpper} />
                <TextField
                  label={t('HMAC key (optional)', 'HMAC কী (ঐচ্ছিক)')}
                  hint={t('Leave empty for a plain SHA-256. With a key the result is HMAC-SHA-256. The key is never stored or sent.', 'সাধারণ SHA-256-এর জন্য খালি রাখুন। কী দিলে ফলাফল হবে HMAC-SHA-256। কী কখনও সংরক্ষণ বা পাঠানো হয় না।')}
                  value={key}
                  onChange={setKey}
                  mono
                  spellCheck={false}
                  autoComplete="off"
                />
              </div>
            </Panel>
            <EditorPanel
              title={t('Text', 'টেক্সট')}
              icon="file-text"
              actions={
                <>
                  <Button size="sm" icon="flask" onClick={() => setText(SAMPLE)}>
                    {m.common.sample}
                  </Button>
                  <Button size="sm" icon="clipboard" onClick={paste}>
                    {m.common.paste}
                  </Button>
                  <Button size="sm" variant="ghost" icon="eraser" onClick={() => setText('')} disabled={text === ''}>
                    {m.common.clear}
                  </Button>
                </>
              }
              value={text}
              onChange={setText}
              placeholder={t('Type or paste the text to hash. It is encoded as UTF-8 first.', 'হ্যাশ করার টেক্সট লিখুন বা পেস্ট করুন। আগে এটি UTF-8 হিসেবে এনকোড হয়।')}
              wrap
              size="short"
              footer={
                <span className="tnum">
                  {text.length.toLocaleString('en')} {m.common.characters} · {formatBytes(utf8Length(text))}
                </span>
              }
            />
            {note ? <Status kind="warning">{note}</Status> : null}
            {textDigest ? (
              <>
                <section aria-label={t('Summary', 'সারাংশ')} className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 8.5rem), 1fr))' }}>
                  <Stat label={t('Algorithm', 'অ্যালগরিদম')} value={key === '' ? 'SHA-256' : 'HMAC-SHA-256'} />
                  <Stat label={t('Digest size', 'ডাইজেস্টের আকার')} value="256 bit (32 B)" />
                  <Stat label={t('Input', 'ইনপুট')} value={formatBytes(utf8Length(deferred))} />
                </section>
                <DigestPanel digest={textDigest} upper={upper} expected={expected} onExpected={setExpected} />
              </>
            ) : (
              <Status kind="info">{t('Type some text above to see its hash.', 'হ্যাশ দেখতে উপরে কিছু টেক্সট লিখুন।')}</Status>
            )}
          </div>
        ) : (
          <div className="stack">
            <Panel
              title={t('File', 'ফাইল')}
              icon="file"
              actions={
                <>
                  <FileButton label={t('Choose file', 'ফাইল বাছুন')} onFile={hashFile} onError={setFileError} maxBytes={MAX_FILE_BYTES} />
                  {progress !== null ? (
                    <Button size="sm" variant="ghost" onClick={cancelFile}>
                      {t('Cancel', 'বাতিল')}
                    </Button>
                  ) : null}
                </>
              }
            >
              <p className="small dim" style={{ margin: 0 }}>
                {t(
                  `Any file up to ${formatBytes(MAX_FILE_BYTES)}. It is read in 4 MB pieces in your browser, so large files do not fill memory, and it is never uploaded.`,
                  `${formatBytes(MAX_FILE_BYTES)} পর্যন্ত যেকোনো ফাইল। আপনার ব্রাউজারে ৪ MB করে টুকরো টুকরো পড়া হয়, তাই বড় ফাইলেও মেমরি ভরে না, আর ফাইল কখনও আপলোড হয় না।`
                )}
              </p>
              {progress !== null ? (
                <p style={{ margin: '0.75rem 0 0' }}>
                  <label>
                    <span className="small">
                      {t('Hashing', 'হ্যাশ হচ্ছে')} {fileInfo?.name} … {Math.round(progress * 100)}%
                    </span>
                    <progress value={progress} max={1} style={{ display: 'block', width: '100%' }} />
                  </label>
                </p>
              ) : null}
            </Panel>
            {fileError ? <Status kind="error">{fileError}</Status> : null}
            {fileDigest && fileInfo ? (
              <>
                <section aria-label={t('Summary', 'সারাংশ')} className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 9rem), 1fr))' }}>
                  <Stat label={t('Name', 'নাম')} value={<span style={{ overflowWrap: 'anywhere' }}>{fileInfo.name}</span>} />
                  <Stat label={t('Size', 'আকার')} value={`${formatBytes(fileInfo.size)} (${fileInfo.size.toLocaleString('en')} B)`} />
                  <Stat label={t('Algorithm', 'অ্যালগরিদম')} value="SHA-256" />
                </section>
                <CheckField label={t('Uppercase hex', 'বড় হাতের hex')} checked={upper} onChange={setUpper} />
                <DigestPanel digest={fileDigest} upper={upper} expected={expected} onExpected={setExpected} />
              </>
            ) : progress === null && !fileError ? (
              <Status kind="info">{t('Choose a file to compute its SHA-256 checksum, for example to verify a download.', 'ডাউনলোড যাচাইয়ের মতো কাজে ফাইলের SHA-256 চেকসাম হিসাব করতে একটি ফাইল বাছুন।')}</Status>
            ) : null}
          </div>
        )}
      </TabPanel>
    </div>
  );
}
