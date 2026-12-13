'use client';

import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { CopyButton } from '@/components/ui/CopyButton';
import { DownloadButton } from '@/components/ui/DownloadButton';
import { CheckField, SegmentedControl, SelectField } from '@/components/ui/Field';
import { FileButton } from '@/components/ui/FileButton';
import { Stat } from '@/components/ui/Misc';
import { Panel } from '@/components/ui/Panel';
import { ResultPanel } from '@/components/ui/Panels';
import { Status } from '@/components/ui/Status';
import { TabPanel, Tabs } from '@/components/ui/Tabs';
import { useI18n } from '@/i18n/LocaleProvider';
import { bytesToBase64, wrapLines } from '@/lib/codec/base64';
import { formatBytes } from '@/lib/format';
import { TextTool, type TextToolConfig } from '@/tools/shared/TextTool';
import { runBase64Encode } from './runners';

const MAX_FILE_BYTES = 3 * 1024 * 1024;
const PREVIEW_CHARS = 20_000;
const IMAGE_TYPES = /^image\/(png|jpe?g|gif|webp|svg\+xml|avif|bmp|x-icon)$/;

const textConfig: TextToolConfig = {
  placeholder: { en: 'Type or paste the text to encode…', bn: 'এনকোড করার টেক্সট লিখুন বা পেস্ট করুন…' },
  outputLabel: { en: 'Base64', bn: 'Base64' },
  samples: [{ text: 'Hello, ImranTech! 👋 হ্যালো' }, { label: { en: 'JSON', bn: 'JSON' }, text: '{"user":"imran","role":"admin"}' }],
  options: [
    {
      id: 'alphabet',
      kind: 'segmented',
      label: { en: 'Alphabet', bn: 'অ্যালফাবেট' },
      default: 'standard',
      options: [
        { value: 'standard', label: { en: 'Standard (+ /)', bn: 'Standard (+ /)' } },
        { value: 'url', label: { en: 'URL-safe (- _)', bn: 'URL-safe (- _)' } }
      ]
    },
    { id: 'padding', kind: 'check', label: { en: 'Add “=” padding', bn: '“=” প্যাডিং যোগ করুন' }, default: true },
    {
      id: 'lines',
      kind: 'select',
      label: { en: 'Line breaks', bn: 'লাইন ব্রেক' },
      default: '0',
      options: [
        { value: '0', label: { en: 'None (one line)', bn: 'নেই (এক লাইন)' } },
        { value: '64', label: { en: 'Every 64 characters (PEM)', bn: 'প্রতি ৬৪ অক্ষরে (PEM)' } },
        { value: '76', label: { en: 'Every 76 characters (MIME)', bn: 'প্রতি ৭৬ অক্ষরে (MIME)' } }
      ]
    }
  ],
  run: runBase64Encode,
  filename: 'encoded.txt',
  mime: 'text/plain',
  accept: '.txt,.json,.csv,.md,.xml,.html,.css,.js,text/plain',
  wrapInput: true,
  wrapOutput: true
};

interface LoadedFile {
  name: string;
  type: string;
  size: number;
  bytes: Uint8Array;
}

function FileEncoder() {
  const { m, t } = useI18n();
  const [file, setFile] = useState<LoadedFile | null>(null);
  const [alphabet, setAlphabet] = useState<'standard' | 'url'>('standard');
  const [padding, setPadding] = useState(true);
  const [lines, setLines] = useState('0');
  const [dataUri, setDataUri] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const plain = useMemo(() => (file ? bytesToBase64(file.bytes) : ''), [file]);
  const encoded = useMemo(() => {
    if (!file) return '';
    if (dataUri) return `data:${file.type};base64,${plain}`;
    let s = plain;
    if (alphabet === 'url') s = s.replace(/\+/g, '-').replace(/\//g, '_');
    if (!padding) s = s.replace(/=+$/, '');
    return wrapLines(s, Number(lines));
  }, [file, plain, dataUri, alphabet, padding, lines]);

  const isImage = file ? IMAGE_TYPES.test(file.type) : false;
  const dataUrl = file ? `data:${file.type};base64,${plain}` : '';
  const truncated = encoded.length > PREVIEW_CHARS;

  const load = async (f: File) => {
    setError(null);
    try {
      const buffer = await f.arrayBuffer();
      setFile({ name: f.name, type: f.type || 'application/octet-stream', size: f.size, bytes: new Uint8Array(buffer) });
    } catch {
      setError(t('The file could not be read.', 'ফাইলটি পড়া যায়নি।'));
    }
  };

  return (
    <div className="stack">
      <Panel
        title={t('File or image', 'ফাইল বা ছবি')}
        icon="image"
        actions={
          <>
            <FileButton label={t('Choose file', 'ফাইল বাছুন')} onFile={load} onError={setError} maxBytes={MAX_FILE_BYTES} />
            <Button
              size="sm"
              variant="ghost"
              icon="eraser"
              onClick={() => {
                setFile(null);
                setError(null);
              }}
              disabled={!file}
            >
              {m.common.clear}
            </Button>
          </>
        }
      >
        <div className="row" style={{ gap: 'var(--space-5)', alignItems: 'flex-end' }}>
          <SegmentedControl
            label={t('Alphabet', 'অ্যালফাবেট')}
            value={dataUri ? 'standard' : alphabet}
            onChange={setAlphabet}
            options={[
              { value: 'standard', label: 'Standard (+ /)' },
              { value: 'url', label: 'URL-safe (- _)' }
            ]}
          />
          <CheckField label={t('Add “=” padding', '“=” প্যাডিং যোগ করুন')} checked={dataUri || padding} onChange={setPadding} disabled={dataUri} />
          <SelectField
            label={t('Line breaks', 'লাইন ব্রেক')}
            value={dataUri ? '0' : lines}
            onChange={setLines}
            options={[
              { value: '0', label: t('None (one line)', 'নেই (এক লাইন)') },
              { value: '64', label: t('Every 64 characters', 'প্রতি ৬৪ অক্ষরে') },
              { value: '76', label: t('Every 76 characters (MIME)', 'প্রতি ৭৬ অক্ষরে (MIME)') }
            ]}
          />
          <CheckField label={t('Output as data: URI', 'data: URI হিসেবে আউটপুট')} checked={dataUri} onChange={setDataUri} />
        </div>
        <p className="small dim" style={{ margin: '0.75rem 0 0' }}>
          {t(
            `Files up to ${formatBytes(MAX_FILE_BYTES)} are accepted. The file is read in your browser and never uploaded. A data: URI always uses the standard alphabet, padding and one line.`,
            `${formatBytes(MAX_FILE_BYTES)} পর্যন্ত ফাইল নেওয়া হয়। ফাইলটি আপনার ব্রাউজারেই পড়া হয়, আপলোড হয় না। data: URI সবসময় standard অ্যালফাবেট, প্যাডিং ও এক লাইন ব্যবহার করে।`
          )}
        </p>
      </Panel>

      {error ? <Status kind="error">{error}</Status> : null}

      {file ? (
        <>
          <section aria-label={t('File summary', 'ফাইলের সারাংশ')} className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 9rem), 1fr))' }}>
            <Stat label={t('Name', 'নাম')} value={<span style={{ overflowWrap: 'anywhere' }}>{file.name}</span>} />
            <Stat label={t('Type', 'ধরন')} value={file.type} />
            <Stat label={t('Size', 'আকার')} value={formatBytes(file.size)} />
            <Stat label={t('Encoded', 'এনকোডেড')} value={`${formatBytes(encoded.length)} (+${file.size === 0 ? 0 : Math.round((encoded.length / file.size - 1) * 100)}%)`} />
          </section>

          {isImage ? (
            <Panel
              title={t('Image snippets', 'ছবির স্নিপেট')}
              icon="image"
              actions={
                <>
                  <CopyButton getText={() => `<img src="${dataUrl}" alt="">`} label={t('Copy as <img>', '<img> হিসেবে কপি')} />
                  <CopyButton getText={() => `background-image: url("${dataUrl}");`} label={t('Copy as CSS', 'CSS হিসেবে কপি')} />
                </>
              }
            >
              <img src={dataUrl} alt={file.name} style={{ maxWidth: '100%', maxHeight: '12rem', objectFit: 'contain', imageRendering: file.size < 4000 ? 'pixelated' : 'auto' }} />
            </Panel>
          ) : null}

          <ResultPanel
            title="Base64"
            value={truncated ? `${encoded.slice(0, PREVIEW_CHARS)}…` : encoded}
            copyText={encoded}
            wrap
            size="default"
            actions={<DownloadButton filename={`${file.name}${dataUri ? '.datauri' : '.b64'}.txt`} getText={() => encoded} mime="text/plain" />}
            footer={
              truncated ? (
                <span>{t(`Preview shows the first ${PREVIEW_CHARS.toLocaleString('en')} characters. Copy and Download use the full text.`, `প্রিভিউতে প্রথম ${PREVIEW_CHARS.toLocaleString('en')} অক্ষর দেখানো হয়েছে। Copy ও Download পুরো টেক্সট ব্যবহার করে।`)}</span>
              ) : null
            }
          />
        </>
      ) : (
        <Status kind="info">{t('Choose a file to see its Base64 form. Images can also be copied as ready-made <img> or CSS code.', 'ফাইলের Base64 রূপ দেখতে একটি ফাইল বাছুন। ছবি তৈরি <img> বা CSS কোড হিসেবেও কপি করা যায়।')}</Status>
      )}
    </div>
  );
}

export default function Base64Encoder() {
  const { t } = useI18n();
  const [tab, setTab] = useState<'text' | 'file'>('text');
  return (
    <div className="stack">
      <Tabs
        label={t('Input type', 'ইনপুটের ধরন')}
        idBase="b64e"
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'text', label: t('Text', 'টেক্সট'), icon: 'file-text' },
          { id: 'file', label: t('File or image', 'ফাইল বা ছবি'), icon: 'image' }
        ]}
      />
      <TabPanel idBase="b64e" id={tab}>
        {tab === 'text' ? <TextTool config={textConfig} /> : <FileEncoder />}
      </TabPanel>
    </div>
  );
}
