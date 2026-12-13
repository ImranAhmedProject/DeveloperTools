'use client';

import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { CheckField, SegmentedControl } from '@/components/ui/Field';
import { FileButton } from '@/components/ui/FileButton';
import { Badge, Stat } from '@/components/ui/Misc';
import { Panel } from '@/components/ui/Panel';
import { EditorPanel, ResultPanel } from '@/components/ui/Panels';
import { Status } from '@/components/ui/Status';
import { useI18n } from '@/i18n/LocaleProvider';
import { readClipboardText } from '@/lib/clipboard';
import { formatBytes, percentChange, utf8Length } from '@/lib/format';
import { codeFrame, jsonStats, minifyJson, parseJson, printJson, repairJson } from '@/lib/json';
import { useLiveText } from '@/lib/use-live-text';

export type JsonMode = 'format' | 'validate' | 'minify';

const SAMPLE_VALID = '{"name":"ImranTech Developer Resources","version":"1.0.0","private":false,"keywords":["json","tools","developer"],"author":{"name":"Imran","site":"https://www.imrantech.cyou/"},"scripts":{"build":"next build","test":"vitest run"},"stats":{"tools":82,"ratio":0.75,"big":12345678901234567890},"license":null}';
const SAMPLE_INVALID = `{
  "name": "ImranTech",
  "tags": ["json", "tools",],
  'author': "Imran",
  // a comment
  "active": true
}`;

type IndentChoice = '2' | '4' | 'tab';

/**
 * Shared workbench of the three JSON tools (formatter, validator, minifier): the same strict, number-preserving parser (src/lib/json),
 * different presentation. Everything runs in the browser; the text is never stored.
 */
export function JsonWorkbench({ mode }: { mode: JsonMode }) {
  const { m, t } = useI18n();
  const [input, setInput] = useState('');
  const [indent, setIndent] = useState<IndentChoice>('2');
  const [sortKeys, setSortKeys] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const text = useLiveText(input);

  const parsed = useMemo(() => (text.trim() === '' ? null : parseJson(text)), [text]);

  const output = useMemo(() => {
    if (!parsed || !parsed.ok || mode === 'validate') return '';
    return mode === 'minify' ? minifyJson(parsed.node, sortKeys) : printJson(parsed.node, { indent: indent === 'tab' ? '\t' : Number(indent), sortKeys });
  }, [parsed, mode, indent, sortKeys]);

  const stats = useMemo(() => (parsed?.ok ? jsonStats(parsed.node) : null), [parsed]);
  const fix = useMemo(() => {
    if (!parsed || parsed.ok) return null;
    const r = repairJson(text);
    return r.changes.length > 0 && parseJson(r.text).ok ? r : null;
  }, [parsed, text]);

  const inBytes = useMemo(() => utf8Length(text), [text]);
  const outBytes = useMemo(() => utf8Length(output), [output]);
  const error = parsed && !parsed.ok ? parsed.error : null;
  const isLarge = input.length > 2_000_000;

  const load = (value: string) => {
    setInput(value);
    setNote(null);
  };
  const reset = () => {
    setInput('');
    setIndent('2');
    setSortKeys(false);
    setNote(null);
  };
  const paste = async () => {
    const clip = await readClipboardText();
    if (clip === null) setNote(t('The browser did not allow reading the clipboard. Paste with Ctrl/⌘+V instead.', 'ব্রাউজার ক্লিপবোর্ড পড়তে দেয়নি। এর বদলে Ctrl/⌘+V দিয়ে পেস্ট করুন।'));
    else load(clip);
  };

  const sourceActions = (
    <>
      {mode === 'validate' ? (
        <>
          <Button size="sm" onClick={() => load(SAMPLE_VALID)}>{t('Valid sample', 'বৈধ নমুনা')}</Button>
          <Button size="sm" onClick={() => load(SAMPLE_INVALID)}>{t('Invalid sample', 'ভুল নমুনা')}</Button>
        </>
      ) : (
        <Button size="sm" icon="flask" onClick={() => load(SAMPLE_VALID)}>{m.common.sample}</Button>
      )}
      <Button size="sm" icon="clipboard" onClick={paste}>{m.common.paste}</Button>
      <FileButton accept=".json,.txt,application/json,text/plain" onText={(v) => load(v)} onError={setNote} />
      <Button size="sm" variant="ghost" icon="eraser" onClick={() => load('')} disabled={input === ''}>{m.common.clear}</Button>
    </>
  );

  return (
    <div className="stack">
      <Panel title={m.common.options} icon="sliders">
        <div className="row" style={{ gap: 'var(--space-5)' }}>
          {mode === 'format' ? (
            <SegmentedControl<IndentChoice>
              label={t('Indentation', 'ইনডেন্টেশন')}
              value={indent}
              onChange={setIndent}
              options={[
                { value: '2', label: t('2 spaces', '২ স্পেস') },
                { value: '4', label: t('4 spaces', '৪ স্পেস') },
                { value: 'tab', label: t('Tab', 'ট্যাব') }
              ]}
            />
          ) : null}
          {mode !== 'validate' ? <CheckField label={t('Sort keys A → Z', 'কী A → Z সাজান')} checked={sortKeys} onChange={setSortKeys} /> : null}
          <Button size="sm" variant="ghost" icon="undo" onClick={reset}>{m.common.reset}</Button>
        </div>
      </Panel>

      <div className={mode === 'validate' ? 'stack' : 'split'}>
        <EditorPanel
          title={m.common.input}
          icon="file-json"
          actions={sourceActions}
          value={input}
          onChange={(v) => {
            setInput(v);
            setNote(null);
          }}
          placeholder={t('Paste JSON here…', 'এখানে JSON পেস্ট করুন…')}
          errorLine={error?.line ?? null}
          invalid={Boolean(error)}
          indentOnTab
          size={mode === 'validate' ? 'default' : 'tall'}
          footer={
            <span className="tnum">
              {input.length.toLocaleString('en')} {m.common.characters} · {formatBytes(inBytes)}
            </span>
          }
        />
        {mode !== 'validate' ? (
          <ResultPanel
            value={output}
            language="json"
            size="tall"
            filename={mode === 'minify' ? 'minified.json' : 'formatted.json'}
            mime="application/json"
            empty={error ? t('Fix the error to see the result.', 'ফলাফল দেখতে ত্রুটি ঠিক করুন।') : m.common.noOutput}
            actions={
              output ? (
                <Button size="sm" icon="arrow-left" onClick={() => load(output)}>
                  {t('Use as input', 'ইনপুট হিসেবে ব্যবহার')}
                </Button>
              ) : null
            }
            footer={
              output ? (
                <span className="tnum">
                  {formatBytes(outBytes)}
                  {mode === 'minify' ? ` · ${t('saved', 'সাশ্রয়')} ${formatBytes(Math.max(0, inBytes - outBytes))} (${percentChange(outBytes, inBytes)})` : ''}
                </span>
              ) : null
            }
          />
        ) : null}
      </div>

      {note ? <Status kind="warning">{note}</Status> : null}
      {isLarge ? <Status kind="warning">{m.tools.sizeLimit.replace('{n}', formatBytes(inBytes))}</Status> : null}

      {error ? (
        <Status
          kind="error"
          title={
            <>
              {t('Invalid JSON', 'JSON বৈধ নয়')} — {m.common.line} {error.line}, {m.common.column} {error.column}
            </>
          }
        >
          <p style={{ margin: 0 }}>{error.message}</p>
          {error.hint ? (
            <p style={{ margin: '0.25rem 0 0' }}>
              <strong>{t('Hint', 'ইঙ্গিত')}:</strong> {error.hint}
            </p>
          ) : null}
          <pre className="mono xsmall" style={{ margin: '0.5rem 0 0', overflowX: 'auto' }} aria-label={t('Error location', 'ত্রুটির অবস্থান')}>
            {codeFrame(text, error)}
          </pre>
          {fix ? (
            <div className="row" style={{ marginTop: '0.6rem' }}>
              <Button size="sm" variant="primary" icon="wand" onClick={() => load(repairJson(input).text)}>
                {t('Try to fix automatically', 'স্বয়ংক্রিয়ভাবে ঠিক করুন')}
              </Button>
              <span className="xsmall dim">{fix.changes.join(' · ')}</span>
            </div>
          ) : null}
        </Status>
      ) : null}

      {parsed?.ok && stats ? (
        <section className="stack stack--sm" aria-label={t('Document summary', 'ডকুমেন্টের সারাংশ')}>
          <div className="row">
            <Badge tone="success" icon="circle-check">{t('Valid JSON', 'বৈধ JSON')}</Badge>
            {parsed.warnings.length > 0 ? <Badge tone="warning" icon="triangle-alert">{parsed.warnings.length} {t('warning(s)', 'সতর্কতা')}</Badge> : null}
          </div>
          <div className="grid grid--3" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 8.5rem), 1fr))' }}>
            <Stat label={t('Root type', 'রুট টাইপ')} value={stats.rootType} />
            <Stat label={t('Keys', 'কী')} value={stats.keys.toLocaleString('en')} />
            <Stat label={t('Objects', 'অবজেক্ট')} value={stats.objects.toLocaleString('en')} />
            <Stat label={t('Arrays', 'অ্যারে')} value={stats.arrays.toLocaleString('en')} />
            <Stat label={t('Max depth', 'সর্বোচ্চ গভীরতা')} value={stats.depth} />
            <Stat label={t('Strings / numbers', 'স্ট্রিং / সংখ্যা')} value={`${stats.strings} / ${stats.numbers}`} />
            <Stat label={t('Booleans / null', 'বুলিয়ান / null')} value={`${stats.booleans} / ${stats.nulls}`} />
            <Stat label={m.common.size} value={formatBytes(inBytes)} />
          </div>
          {parsed.warnings.map((w, i) => (
            <Status key={i} kind="warning">
              {m.common.line} {w.line}, {m.common.column} {w.column}: {w.message}
            </Status>
          ))}
        </section>
      ) : null}
    </div>
  );
}
