'use client';

import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { CheckField } from '@/components/ui/Field';
import { FileButton } from '@/components/ui/FileButton';
import { Stat } from '@/components/ui/Misc';
import { Panel } from '@/components/ui/Panel';
import { EditorPanel, ResultPanel } from '@/components/ui/Panels';
import { Status } from '@/components/ui/Status';
import { useI18n } from '@/i18n/LocaleProvider';
import { base64ToBytes, bytesToBase64, bytesToHexPreview, bytesToUtf8, sniffImageMime } from '@/lib/codec/base64';
import { readClipboardText } from '@/lib/clipboard';
import { downloadBlob } from '@/lib/download';
import { formatBytes, utf8Length } from '@/lib/format';
import { frameAt, positionAt } from '@/lib/text-position';
import { useLiveText } from '@/lib/use-live-text';

const MAX_CHARS = 6_000_000;
const EXTENSION: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp' };

const SAMPLES = {
  text: 'SGVsbG8sIEltcmFuVGVjaCEg8J+RiyDgprngp43gpq/gpr7gprLgp4s=',
  image:
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAmUlEQVR4nAXBoREAIAgAQMdhDddgBhrdCQwms+cdhUwmemYLBofxPwG+jAdxM3pFE1THEdgT0Mt0kDaTVzIhdRpBPUF5uRwsm4vXYlLUy4jSE7SX28G2uXltJk29jWg9wXx5Hpybp9dpMtXniNkT2Mt20DabVzMxdRthPcF6eR1cm5fXZbLU14jVE9yX78G7+Xq9Jlf9jrj9A+CudGGFlcbYAAAAAElFTkSuQmCC',
  urlSafe: 'eyJ1c2VyIjoiaW1yYW4iLCJyb2xlIjoiYWRtaW4ifQ',
  invalid: 'SGVsbG8sIEltcmFuVGVjaCEg8J+R!yDgprngp43'
};

type View =
  | { kind: 'text'; text: string }
  | { kind: 'image'; mime: string; url: string }
  | { kind: 'binary'; hex: string };

export default function Base64Decoder() {
  const { m, t } = useI18n();
  const [input, setInput] = useState('');
  const [lossy, setLossy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [dims, setDims] = useState<string | null>(null);
  const deferred = useLiveText(input);
  const tooLarge = input.length > MAX_CHARS;

  const decoded = useMemo(() => (deferred.trim() === '' || deferred.length > MAX_CHARS ? null : base64ToBytes(deferred)), [deferred]);

  const view = useMemo<View | null>(() => {
    if (!decoded || !decoded.ok) return null;
    const { bytes } = decoded;
    const image = sniffImageMime(bytes);
    if (image) return { kind: 'image', mime: image, url: `data:${image};base64,${bytesToBase64(bytes)}` };
    const strict = bytesToUtf8(bytes);
    if (strict !== null) return { kind: 'text', text: strict };
    if (lossy) return { kind: 'text', text: new TextDecoder('utf-8').decode(bytes) };
    return { kind: 'binary', hex: bytesToHexPreview(bytes, 512) };
  }, [decoded, lossy]);

  const load = (text: string) => {
    setInput(text);
    setNote(null);
    setDims(null);
  };
  const paste = async () => {
    const clip = await readClipboardText();
    if (clip === null) setNote(t('The browser did not allow reading the clipboard. Paste with Ctrl/⌘+V instead.', 'ব্রাউজার ক্লিপবোর্ড পড়তে দেয়নি। এর বদলে Ctrl/⌘+V দিয়ে পেস্ট করুন।'));
    else load(clip);
  };
  const saveBinary = () => {
    if (!decoded?.ok) return;
    const mime = view?.kind === 'image' ? view.mime : decoded.mime ?? 'application/octet-stream';
    downloadBlob(`decoded.${EXTENSION[mime] ?? 'bin'}`, new Blob([decoded.bytes.slice()], { type: mime }));
  };

  const error = decoded && !decoded.ok ? decoded.error : null;
  const errorPos = error?.index !== undefined ? positionAt(deferred, error.index) : null;
  const byteCount = decoded?.ok ? decoded.bytes.length : 0;
  const typeLabel = !view
    ? ''
    : view.kind === 'image'
      ? `${view.mime.replace('image/', '').toUpperCase()} ${t('image', 'ছবি')}`
      : view.kind === 'text'
        ? t('Text (UTF-8)', 'টেক্সট (UTF-8)')
        : t('Binary data', 'বাইনারি ডেটা');

  return (
    <div className="stack">
      <Panel title={m.common.options} icon="sliders">
        <CheckField label={t('Show as text even if it is not valid UTF-8 (invalid bytes become �)', 'বৈধ UTF-8 না হলেও টেক্সট হিসেবে দেখান (অবৈধ বাইট � হয়ে যাবে)')} checked={lossy} onChange={setLossy} />
      </Panel>

      <div className="split">
        <EditorPanel
          title={t('Base64', 'Base64')}
          icon="file-text"
          actions={
            <>
              <Button size="sm" icon="flask" onClick={() => load(SAMPLES.text)}>
                {m.common.sample}
              </Button>
              <Button size="sm" onClick={() => load(SAMPLES.image)}>
                {t('Image sample', 'ছবির নমুনা')}
              </Button>
              <Button size="sm" onClick={() => load(SAMPLES.urlSafe)}>
                {t('URL-safe sample', 'URL-safe নমুনা')}
              </Button>
              <Button size="sm" onClick={() => load(SAMPLES.invalid)}>
                {t('Invalid sample', 'ভুল নমুনা')}
              </Button>
              <Button size="sm" icon="clipboard" onClick={paste}>
                {m.common.paste}
              </Button>
              <FileButton accept=".txt,.b64,text/plain" onText={(v) => load(v)} onError={setNote} />
              <Button size="sm" variant="ghost" icon="eraser" onClick={() => load('')} disabled={input === ''}>
                {m.common.clear}
              </Button>
            </>
          }
          value={input}
          onChange={(v) => {
            setInput(v);
            setNote(null);
            setDims(null);
          }}
          placeholder={t('Paste Base64 or a data: URI here. Standard and URL-safe alphabets, line breaks and missing “=” padding are all accepted…', 'এখানে Base64 বা data: URI পেস্ট করুন। Standard ও URL-safe অ্যালফাবেট, লাইন ব্রেক এবং বাদ পড়া “=” প্যাডিং সবই চলবে…')}
          errorLine={errorPos?.line ?? null}
          invalid={Boolean(error)}
          wrap
          size="tall"
          footer={
            <span className="tnum">
              {input.length.toLocaleString('en')} {m.common.characters} · {formatBytes(utf8Length(input))}
            </span>
          }
        />

        {view?.kind === 'image' ? (
          <Panel
            title={t('Image', 'ছবি')}
            icon="image"
            actions={
              <Button size="sm" icon="download" onClick={saveBinary}>
                {m.common.download}
              </Button>
            }
            footer={<span className="tnum">{[typeLabel, dims, formatBytes(byteCount)].filter(Boolean).join(' · ')}</span>}
          >
            <img
              src={view.url}
              alt={t('Decoded image', 'ডিকোড করা ছবি')}
              onLoad={(e) => setDims(`${e.currentTarget.naturalWidth} × ${e.currentTarget.naturalHeight} px`)}
              style={{ maxWidth: '100%', maxHeight: '20rem', objectFit: 'contain', imageRendering: byteCount < 4000 ? 'pixelated' : 'auto', minWidth: byteCount < 4000 ? '8rem' : undefined }}
            />
          </Panel>
        ) : view?.kind === 'binary' ? (
          <ResultPanel
            title={t('Binary data (hex preview)', 'বাইনারি ডেটা (hex প্রিভিউ)')}
            value={view.hex}
            wrap
            size="tall"
            actions={
              <Button size="sm" icon="download" onClick={saveBinary}>
                {t('Download .bin', '.bin ডাউনলোড')}
              </Button>
            }
            footer={<span className="tnum">{formatBytes(byteCount)}</span>}
          />
        ) : (
          <ResultPanel
            title={t('Decoded text', 'ডিকোড করা টেক্সট')}
            value={view?.kind === 'text' ? view.text : ''}
            wrap
            size="tall"
            filename="decoded.txt"
            mime="text/plain"
            empty={error ? t('Fix the error to see the result.', 'ফলাফল দেখতে ত্রুটি ঠিক করুন।') : m.common.noOutput}
            actions={
              view?.kind === 'text' && view.text ? (
                <Button size="sm" icon="arrow-left" onClick={() => load(view.text)}>
                  {t('Use as input', 'ইনপুট হিসেবে ব্যবহার')}
                </Button>
              ) : null
            }
            footer={view?.kind === 'text' ? <span className="tnum">{formatBytes(byteCount)}</span> : null}
          />
        )}
      </div>

      {note ? <Status kind="warning">{note}</Status> : null}
      {tooLarge ? <Status kind="warning">{t(`This input is larger than ${MAX_CHARS.toLocaleString('en')} characters and is not processed, to keep the page responsive.`, `এই ইনপুট ${MAX_CHARS.toLocaleString('en')} অক্ষরের বেশি, তাই পেজ দ্রুত রাখতে এটি প্রক্রিয়া করা হচ্ছে না।`)}</Status> : null}

      {error ? (
        <Status
          kind="error"
          title={
            <>
              {m.common.error}
              {errorPos ? ` — ${m.common.line} ${errorPos.line}, ${m.common.column} ${errorPos.column}` : ''}
            </>
          }
        >
          <p style={{ margin: 0 }}>{error.message}</p>
          {error.hint ? (
            <p style={{ margin: '0.25rem 0 0' }}>
              <strong>{t('Hint', 'ইঙ্গিত')}:</strong> {error.hint}
            </p>
          ) : null}
          {error.index !== undefined ? (
            <pre className="mono xsmall" style={{ margin: '0.5rem 0 0', overflowX: 'auto' }} aria-label={t('Error location', 'ত্রুটির অবস্থান')}>
              {frameAt(deferred, error.index)}
            </pre>
          ) : null}
        </Status>
      ) : null}

      {view?.kind === 'binary' ? (
        <Status kind="info">
          {t(
            'These bytes are not valid UTF-8 text, so they are shown as hex. This is normal for images, PDFs, archives and encrypted data. Download them as a file, or tick the option above to force a text view.',
            'এই বাইটগুলো বৈধ UTF-8 টেক্সট নয়, তাই hex হিসেবে দেখানো হয়েছে। ছবি, PDF, আর্কাইভ ও এনক্রিপ্টেড ডেটার ক্ষেত্রে এটি স্বাভাবিক। ফাইল হিসেবে ডাউনলোড করুন, অথবা টেক্সট দেখতে উপরের অপশন টিক দিন।'
          )}
        </Status>
      ) : null}
      {view?.kind === 'text' && lossy && bytesToUtf8((decoded as { bytes: Uint8Array }).bytes) === null ? (
        <Status kind="warning">{t('Some bytes were not valid UTF-8 and were replaced by �. The original data was probably not text.', 'কিছু বাইট বৈধ UTF-8 ছিল না, তাই � দিয়ে বদলানো হয়েছে। আসল ডেটা সম্ভবত টেক্সট ছিল না।')}</Status>
      ) : null}

      {decoded?.ok ? (
        <section aria-label={t('Summary', 'সারাংশ')} className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 8.5rem), 1fr))' }}>
          <Stat label={t('Decoded size', 'ডিকোড করা আকার')} value={formatBytes(byteCount)} />
          <Stat label={t('Detected as', 'শনাক্ত হয়েছে')} value={typeLabel} />
          <Stat label={t('Alphabet', 'অ্যালফাবেট')} value={decoded.alphabet === 'url' ? 'URL-safe' : decoded.alphabet === 'standard' ? 'Standard' : t('Either', 'যেকোনোটি')} />
          {decoded.mime ? <Stat label="MIME" value={decoded.mime} /> : null}
        </section>
      ) : null}
    </div>
  );
}
