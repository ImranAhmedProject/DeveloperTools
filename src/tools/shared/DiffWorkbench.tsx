'use client';

import { Fragment, useMemo, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { CopyButton } from '@/components/ui/CopyButton';
import { DownloadButton } from '@/components/ui/DownloadButton';
import { CheckField, SegmentedControl } from '@/components/ui/Field';
import { FileButton } from '@/components/ui/FileButton';
import { Stat } from '@/components/ui/Misc';
import { Panel } from '@/components/ui/Panel';
import { EditorPanel } from '@/components/ui/Panels';
import { Status } from '@/components/ui/Status';
import { useI18n } from '@/i18n/LocaleProvider';
import { computeDiff, toSideBySide, unifiedPatch, type DiffMode, type DiffOutput, type DiffRow, type SideBySideRow } from '@/lib/text/diff';
import { useLiveText } from '@/lib/use-live-text';

const MAX_TOTAL_CHARS = 2_000_000;
const MAX_VISIBLE_ROWS = 3000;
const CONTEXT = 3;

const SAMPLES = {
  text: {
    a: 'The quick brown fox\njumps over the lazy dog.\nThis line will be removed.\nA shared closing line.',
    b: 'The quick red fox\njumps over the lazy dog!\nA shared closing line.\nA brand new last line.'
  },
  code: {
    a: "function greet(name) {\n  console.log('Hello ' + name);\n  return true;\n}\n\ngreet('world');\n",
    b: "function greet(name, punctuation = '!') {\n  console.log(`Hello ${name}${punctuation}`);\n}\n\ngreet('world');\n"
  }
};

type Gap = { gap: number };

/** Hides long runs of unchanged lines, keeping `CONTEXT` lines around every change. */
function collapse<T>(items: T[], isSame: (item: T) => boolean): Array<T | Gap> {
  const keep = new Array<boolean>(items.length).fill(false);
  items.forEach((item, i) => {
    if (isSame(item)) return;
    for (let k = Math.max(0, i - CONTEXT); k <= Math.min(items.length - 1, i + CONTEXT); k++) keep[k] = true;
  });
  const out: Array<T | Gap> = [];
  let hidden = 0;
  items.forEach((item, i) => {
    if (keep[i]) {
      if (hidden > 0) out.push({ gap: hidden });
      hidden = 0;
      out.push(item);
    } else hidden++;
  });
  if (hidden > 0) out.push({ gap: hidden });
  return out;
}
const isGap = (x: unknown): x is Gap => typeof x === 'object' && x !== null && 'gap' in x;

function Sign({ kind }: { kind: DiffRow['kind'] }) {
  const { t } = useI18n();
  if (kind === 'same') return <span aria-hidden="true">&nbsp;</span>;
  return (
    <>
      <span aria-hidden="true">{kind === 'add' ? '+' : '−'}</span>
      <span className="live">{kind === 'add' ? t('Added:', 'যোগ হয়েছে:') : t('Removed:', 'মুছেছে:')}</span>
    </>
  );
}

function GapRow({ n, span }: { n: number; span: number }) {
  const { t } = useI18n();
  return (
    <tr>
      <td colSpan={span} className="dim small" style={{ textAlign: 'center', background: 'var(--surface-2)' }}>
        {t(`${n.toLocaleString('en')} unchanged lines hidden`, `${n.toLocaleString('en')}টি অপরিবর্তিত লাইন লুকানো`)}
      </td>
    </tr>
  );
}

/** Very long tables make the page sluggish, so only the first rows are drawn. The summary and the patch always cover everything. */
function Truncated({ shown, total }: { shown: number; total: number }) {
  const { t } = useI18n();
  if (shown >= total) return null;
  return (
    <p className="small dim" style={{ margin: '0.5rem 1rem' }}>
      {t(`Showing the first ${shown.toLocaleString('en')} of ${total.toLocaleString('en')} rows. The summary and the patch cover the whole text.`, `${total.toLocaleString('en')}টির মধ্যে প্রথম ${shown.toLocaleString('en')}টি সারি দেখানো হচ্ছে। সারাংশ ও প্যাচে পুরো টেক্সট ধরা আছে।`)}
    </p>
  );
}

function UnifiedView({ rows, showAll }: { rows: DiffRow[]; showAll: boolean }) {
  const { t } = useI18n();
  const all = useMemo(() => (showAll ? rows : collapse(rows, (r) => r.kind === 'same')), [rows, showAll]);
  const items = all.length > MAX_VISIBLE_ROWS ? all.slice(0, MAX_VISIBLE_ROWS) : all;
  return (
    <>
      <div className="diff-scroll">
        <table className="diff">
          <caption className="live">{t('Line differences', 'লাইনের পার্থক্য')}</caption>
          <tbody>
            {items.map((r, i) =>
              isGap(r) ? (
                <GapRow key={i} n={r.gap} span={4} />
              ) : (
                <tr key={i} data-kind={r.kind}>
                  <td className="diff__no">{r.oldNo ?? ''}</td>
                  <td className="diff__no">{r.newNo ?? ''}</td>
                  <td className="diff__sign">
                    <Sign kind={r.kind} />
                  </td>
                  <td>{r.text === '' ? '\u200b' : r.text}</td>
                </tr>
              )
            )}
          </tbody>
        </table>
      </div>
      <Truncated shown={items.length} total={all.length} />
    </>
  );
}

function SplitView({ rows, showAll }: { rows: DiffRow[]; showAll: boolean }) {
  const { t } = useI18n();
  const all = useMemo(() => {
    const pairs = toSideBySide(rows);
    return showAll ? pairs : collapse<SideBySideRow>(pairs, (p) => p.left === p.right);
  }, [rows, showAll]);
  const items = all.length > MAX_VISIBLE_ROWS ? all.slice(0, MAX_VISIBLE_ROWS) : all;
  const cell = (row: DiffRow | undefined, side: 'left' | 'right') => (
    <Fragment>
      <td className="diff__no" data-kind={row?.kind}>
        {(side === 'left' ? row?.oldNo : row?.newNo) ?? ''}
      </td>
      <td className="diff__cell" data-kind={row?.kind}>
        {row ? (
          <>
            {row.kind !== 'same' ? <Sign kind={row.kind} /> : null} {row.text === '' ? '\u200b' : row.text}
          </>
        ) : null}
      </td>
    </Fragment>
  );
  return (
    <>
      <div className="diff-scroll">
        <table className="diff diff--split">
          <caption className="live">{t('Side-by-side line differences', 'পাশাপাশি লাইনের পার্থক্য')}</caption>
          <tbody>
            {items.map((p, i) =>
              isGap(p) ? (
                <GapRow key={i} n={p.gap} span={4} />
              ) : (
                <tr key={i}>
                  {cell(p.left, 'left')}
                  {cell(p.right, 'right')}
                </tr>
              )
            )}
          </tbody>
        </table>
      </div>
      <Truncated shown={items.length} total={all.length} />
    </>
  );
}

function InlineView({ diff }: { diff: DiffOutput }) {
  const { t } = useI18n();
  return (
    <pre className="diff-inline" aria-label={t('Inline differences', 'ইনলাইন পার্থক্য')}>
      {diff.parts.map((p, i) =>
        p.kind === 'add' ? (
          <ins key={i}>
            <span className="live">{t('[added: ', '[যোগ: ')}</span>
            {p.text}
            <span className="live">]</span>
          </ins>
        ) : p.kind === 'del' ? (
          <del key={i}>
            <span className="live">{t('[removed: ', '[মুছেছে: ')}</span>
            {p.text}
            <span className="live">]</span>
          </del>
        ) : (
          <span key={i}>{p.text}</span>
        )
      )}
    </pre>
  );
}

/** Two inputs, a diff of lines, words or characters, and a downloadable unified patch. Used by the text and code diff tools; runs fully in the browser. */
export function DiffWorkbench({ variant }: { variant: 'text' | 'code' }) {
  const { m, t } = useI18n();
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [mode, setMode] = useState<DiffMode>('lines');
  const [layout, setLayout] = useState<'unified' | 'split'>('unified');
  const [ignoreCase, setIgnoreCase] = useState(false);
  const [ignoreWhitespace, setIgnoreWhitespace] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const da = useLiveText(a);
  const db = useLiveText(b);
  const tooLarge = a.length + b.length > MAX_TOTAL_CHARS;

  const diff = useMemo(() => (tooLarge || (da === '' && db === '') ? undefined : computeDiff(da, db, { mode, ignoreCase, ignoreWhitespace })), [da, db, mode, ignoreCase, ignoreWhitespace, tooLarge]);
  const sample = SAMPLES[variant];
  const canPatch = !!diff && mode === 'lines' && !diff.identical;
  // The patch is built only when a button is pressed: for very different texts it can take seconds, and nobody needs it on every keystroke.
  const getPatch = (): string => {
    const patch = unifiedPatch(da, db);
    if (patch === null) {
      setNote(t('The patch could not be created in time. Compare smaller parts of the text.', 'প্যাচ সময়মতো তৈরি করা যায়নি। টেক্সটের ছোট অংশ তুলনা করুন।'));
      return '';
    }
    setNote(null);
    return patch;
  };
  const word = mode === 'lines' ? t('lines', 'লাইন') : mode === 'words' ? t('words', 'শব্দ') : t('characters', 'অক্ষর');

  return (
    <div className="stack">
      <Panel title={m.common.options} icon="sliders">
        <div className="row" style={{ gap: 'var(--space-5)', alignItems: 'flex-end' }}>
          <SegmentedControl
            label={t('Compare by', 'তুলনা হবে')}
            value={mode}
            onChange={setMode}
            options={[
              { value: 'lines', label: t('Lines', 'লাইন') },
              { value: 'words', label: t('Words', 'শব্দ') },
              { value: 'chars', label: t('Characters', 'অক্ষর') }
            ]}
          />
          {mode === 'lines' ? (
            <SegmentedControl
              label={t('View', 'ভিউ')}
              value={layout}
              onChange={setLayout}
              options={[
                { value: 'unified', label: t('Unified', 'একত্রিত') },
                { value: 'split', label: t('Side by side', 'পাশাপাশি') }
              ]}
            />
          ) : null}
          <CheckField label={t('Ignore case', 'বড়-ছোট হাতের ভেদ উপেক্ষা')} checked={ignoreCase} onChange={setIgnoreCase} />
          <CheckField label={mode === 'words' ? t('Ignore all whitespace', 'সব ফাঁকা অংশ উপেক্ষা') : t('Ignore whitespace differences', 'ফাঁকা অংশের পার্থক্য উপেক্ষা')} checked={ignoreWhitespace} onChange={setIgnoreWhitespace} disabled={mode === 'chars'} />
          {mode === 'lines' ? <CheckField label={t('Show unchanged lines', 'অপরিবর্তিত লাইনও দেখান')} checked={showAll} onChange={setShowAll} /> : null}
        </div>
      </Panel>

      <div className="split">
        <EditorPanel
          title={variant === 'code' ? t('Original code', 'মূল কোড') : t('Original text', 'মূল টেক্সট')}
          icon="file-text"
          actions={
            <>
              <Button
                size="sm"
                icon="flask"
                onClick={() => {
                  setA(sample.a);
                  setB(sample.b);
                  setNote(null);
                }}
              >
                {m.common.sample}
              </Button>
              <FileButton accept=".txt,.md,.json,.js,.ts,.tsx,.jsx,.css,.html,.xml,.yml,.yaml,.py,.php,.sql,.csv,text/plain" onText={setA} onError={setNote} />
              <Button size="sm" variant="ghost" icon="eraser" onClick={() => setA('')} disabled={a === ''}>
                {m.common.clear}
              </Button>
            </>
          }
          value={a}
          onChange={setA}
          placeholder={t('Paste the original here…', 'মূল লেখা এখানে পেস্ট করুন…')}
          wrap={variant === 'text'}
          size="default"
        />
        <EditorPanel
          title={variant === 'code' ? t('Changed code', 'পরিবর্তিত কোড') : t('Changed text', 'পরিবর্তিত টেক্সট')}
          icon="file-text"
          actions={
            <>
              <Button
                size="sm"
                icon="arrow-left-right"
                onClick={() => {
                  setA(b);
                  setB(a);
                }}
                disabled={a === '' && b === ''}
              >
                {m.common.swap}
              </Button>
              <FileButton accept=".txt,.md,.json,.js,.ts,.tsx,.jsx,.css,.html,.xml,.yml,.yaml,.py,.php,.sql,.csv,text/plain" onText={setB} onError={setNote} />
              <Button size="sm" variant="ghost" icon="eraser" onClick={() => setB('')} disabled={b === ''}>
                {m.common.clear}
              </Button>
            </>
          }
          value={b}
          onChange={setB}
          placeholder={t('Paste the changed version here…', 'পরিবর্তিত সংস্করণ এখানে পেস্ট করুন…')}
          wrap={variant === 'text'}
          size="default"
        />
      </div>

      {note ? <Status kind="warning">{note}</Status> : null}
      {tooLarge ? <Status kind="warning">{t(`The two texts together are longer than ${MAX_TOTAL_CHARS.toLocaleString('en')} characters; they are not compared, to keep the page responsive.`, `দুটি টেক্সট মিলিয়ে ${MAX_TOTAL_CHARS.toLocaleString('en')} অক্ষরের বেশি, তাই পেজ দ্রুত রাখতে তুলনা করা হচ্ছে না।`)}</Status> : null}
      {diff === null ? <Status kind="warning">{t('These texts are so different that the comparison was stopped after 3 seconds. Compare smaller parts, or switch to “Lines”.', 'টেক্সট দুটি এত আলাদা যে ৩ সেকেন্ড পর তুলনা থামানো হয়েছে। ছোট অংশ তুলনা করুন, বা “Lines” বেছে নিন।')}</Status> : null}

      {diff ? (
        <>
          <section aria-label={t('Summary', 'সারাংশ')} className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 9rem), 1fr))' }}>
            <Stat label={`${t('Added', 'যোগ')} (${word})`} value={`+${diff.added.toLocaleString('en')}`} />
            <Stat label={`${t('Removed', 'মোছা')} (${word})`} value={`−${diff.removed.toLocaleString('en')}`} />
            <Stat label={`${t('Unchanged', 'অপরিবর্তিত')} (${word})`} value={diff.unchanged.toLocaleString('en')} />
          </section>
          {diff.identical ? (
            <Status kind="success">{t('The two texts are identical with the selected options.', 'নির্বাচিত অপশনে দুটি টেক্সট হুবহু এক।')}</Status>
          ) : (
            <Panel
              title={t('Differences', 'পার্থক্য')}
              icon="diff"
              flush
              footer={canPatch && (ignoreCase || ignoreWhitespace) ? t('The patch lists the exact differences; the “ignore” options only change what is shown here.', 'প্যাচে সঠিক পার্থক্যগুলোই থাকে; “ignore” অপশন শুধু এখানে কী দেখানো হবে তা বদলায়।') : null}
              actions={
                canPatch ? (
                  <>
                    <CopyButton getText={getPatch} label={t('Copy patch', 'প্যাচ কপি')} />
                    <DownloadButton filename="changes.patch" getText={getPatch} mime="text/x-diff" label={t('Download .patch', '.patch ডাউনলোড')} />
                  </>
                ) : null
              }
            >
              {mode === 'lines' ? layout === 'split' ? <SplitView rows={diff.rows} showAll={showAll} /> : <UnifiedView rows={diff.rows} showAll={showAll} /> : <InlineView diff={diff} />}
            </Panel>
          )}
        </>
      ) : diff === undefined && !tooLarge ? (
        <Status kind="info">{t('Paste two versions above, or press Sample, to see what changed.', 'কী বদলেছে দেখতে উপরে দুটি সংস্করণ পেস্ট করুন, অথবা Sample চাপুন।')}</Status>
      ) : null}
    </div>
  );
}
