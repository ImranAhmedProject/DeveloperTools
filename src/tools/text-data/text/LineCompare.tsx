'use client';

import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { CheckField } from '@/components/ui/Field';
import { FileButton } from '@/components/ui/FileButton';
import { Stat } from '@/components/ui/Misc';
import { Panel } from '@/components/ui/Panel';
import { EditorPanel, ResultPanel } from '@/components/ui/Panels';
import { Status } from '@/components/ui/Status';
import { TabPanel, Tabs } from '@/components/ui/Tabs';
import { useI18n } from '@/i18n/LocaleProvider';
import { compareLists, compareRows } from '@/lib/text/compare';
import { useLiveText } from '@/lib/use-live-text';

const MAX_TOTAL_CHARS = 2_000_000;
const MAX_ROWS = 2000;
const SAMPLE_A = 'apple\nbanana\ncherry\ndate\nelderberry\nbanana';
const SAMPLE_B = 'apple\nBanana\ncherry\nfig\ngrape\nelderberry';

const num = (n: number): string => n.toLocaleString('en');

export default function LineCompare() {
  const { m, t } = useI18n();
  const [tab, setTab] = useState<'rows' | 'lists'>('rows');
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [ignoreCase, setIgnoreCase] = useState(false);
  const [trim, setTrim] = useState(true);
  const [onlyDiff, setOnlyDiff] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const da = useLiveText(a);
  const db = useLiveText(b);
  const tooLarge = a.length + b.length > MAX_TOTAL_CHARS;
  const empty = da === '' && db === '';

  const rows = useMemo(() => (tab === 'rows' && !tooLarge && !empty ? compareRows(da, db, { ignoreCase, trim }) : null), [tab, da, db, ignoreCase, trim, tooLarge, empty]);
  const lists = useMemo(() => (tab === 'lists' && !tooLarge && !empty ? compareLists(da, db, { ignoreCase, trim }) : null), [tab, da, db, ignoreCase, trim, tooLarge, empty]);
  const shown = rows ? (onlyDiff ? rows.rows.filter((r) => !r.equal) : rows.rows) : [];

  const label = (r: { a: string | null; b: string | null; equal: boolean }) => (r.equal ? t('Same', 'এক') : r.a === null ? t('Only in B', 'শুধু B-তে') : r.b === null ? t('Only in A', 'শুধু A-তে') : t('Different', 'ভিন্ন'));

  return (
    <div className="stack">
      <Tabs
        label={t('Comparison type', 'তুলনার ধরন')}
        idBase="lbl"
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'rows', label: t('Row by row', 'সারি ধরে ধরে'), icon: 'columns' },
          { id: 'lists', label: t('As lists (sets)', 'তালিকা হিসেবে'), icon: 'list' }
        ]}
      />
      <Panel title={m.common.options} icon="sliders">
        <div className="row" style={{ gap: 'var(--space-5)' }}>
          <CheckField label={t('Ignore case', 'বড়-ছোট হাতের ভেদ উপেক্ষা')} checked={ignoreCase} onChange={setIgnoreCase} />
          <CheckField label={t('Ignore spaces at the start and end of lines', 'লাইনের শুরু ও শেষের স্পেস উপেক্ষা')} checked={trim} onChange={setTrim} />
          {tab === 'rows' ? <CheckField label={t('Show only differences', 'শুধু পার্থক্য দেখান')} checked={onlyDiff} onChange={setOnlyDiff} /> : null}
        </div>
      </Panel>

      <div className="split">
        <EditorPanel
          title={t('List A', 'তালিকা A')}
          icon="list"
          actions={
            <>
              <Button
                size="sm"
                icon="flask"
                onClick={() => {
                  setA(SAMPLE_A);
                  setB(SAMPLE_B);
                  setNote(null);
                }}
              >
                {m.common.sample}
              </Button>
              <FileButton accept=".txt,.csv,.log,text/plain" onText={setA} onError={setNote} />
              <Button size="sm" variant="ghost" icon="eraser" onClick={() => setA('')} disabled={a === ''}>
                {m.common.clear}
              </Button>
            </>
          }
          value={a}
          onChange={setA}
          placeholder={t('One item per line…', 'প্রতি লাইনে একটি করে আইটেম…')}
          size="default"
        />
        <EditorPanel
          title={t('List B', 'তালিকা B')}
          icon="list"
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
              <FileButton accept=".txt,.csv,.log,text/plain" onText={setB} onError={setNote} />
              <Button size="sm" variant="ghost" icon="eraser" onClick={() => setB('')} disabled={b === ''}>
                {m.common.clear}
              </Button>
            </>
          }
          value={b}
          onChange={setB}
          placeholder={t('One item per line…', 'প্রতি লাইনে একটি করে আইটেম…')}
          size="default"
        />
      </div>
      {note ? <Status kind="warning">{note}</Status> : null}
      {tooLarge ? <Status kind="warning">{t(`The two lists together are longer than ${num(MAX_TOTAL_CHARS)} characters; they are not compared, to keep the page responsive.`, `দুটি তালিকা মিলিয়ে ${num(MAX_TOTAL_CHARS)} অক্ষরের বেশি, তাই পেজ দ্রুত রাখতে তুলনা করা হচ্ছে না।`)}</Status> : null}
      {empty ? <Status kind="info">{t('Paste two lists above, or press Sample.', 'উপরে দুটি তালিকা পেস্ট করুন, অথবা Sample চাপুন।')}</Status> : null}

      <TabPanel idBase="lbl" id={tab}>
        {tab === 'rows' && rows ? (
          <div className="stack">
            <section aria-label={t('Summary', 'সারাংশ')} className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 9rem), 1fr))' }}>
              <Stat label={t('Same rows', 'একই সারি')} value={num(rows.same)} />
              <Stat label={t('Different rows', 'ভিন্ন সারি')} value={num(rows.different)} />
              <Stat label={t('Rows only in one list', 'এক তালিকায় আছে এমন সারি')} value={num(rows.missing)} />
            </section>
            {rows.same === rows.rows.length && rows.rows.length > 0 ? <Status kind="success">{t('Every row is the same.', 'প্রতিটি সারি এক।')}</Status> : null}
            <Panel title={t('Rows', 'সারি')} icon="table" flush>
              <div className="table-wrap" style={{ border: 0, borderRadius: 0, maxHeight: '36rem', overflow: 'auto' }}>
                <table className="table">
                  <thead>
                    <tr>
                      <th scope="col">#</th>
                      <th scope="col">A</th>
                      <th scope="col">B</th>
                      <th scope="col">{t('Result', 'ফলাফল')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {shown.slice(0, MAX_ROWS).map((r) => (
                      <tr key={r.n} className="cmp-row" data-equal={r.equal}>
                        <td className="tnum">{r.n}</td>
                        <td className="mono" style={{ overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' }}>
                          {r.a ?? '—'}
                        </td>
                        <td className="mono" style={{ overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' }}>
                          {r.b ?? '—'}
                        </td>
                        <td>{label(r)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {shown.length > MAX_ROWS ? <p className="small dim" style={{ margin: '0.5rem 1rem' }}>{t(`Showing the first ${num(MAX_ROWS)} of ${num(shown.length)} rows.`, `${num(shown.length)}টির মধ্যে প্রথম ${num(MAX_ROWS)}টি সারি দেখানো হচ্ছে।`)}</p> : null}
            </Panel>
          </div>
        ) : null}

        {tab === 'lists' && lists ? (
          <div className="stack">
            <section aria-label={t('Summary', 'সারাংশ')} className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 9rem), 1fr))' }}>
              <Stat label={t('Only in A', 'শুধু A-তে')} value={num(lists.onlyA.length)} />
              <Stat label={t('In both', 'দুটিতেই')} value={num(lists.both.length)} />
              <Stat label={t('Only in B', 'শুধু B-তে')} value={num(lists.onlyB.length)} />
              <Stat label={t('Repeated lines ignored (A / B)', 'উপেক্ষিত পুনরাবৃত্ত লাইন (A / B)')} value={`${num(lists.duplicatesA)} / ${num(lists.duplicatesB)}`} />
            </section>
            <div className="split">
              <ResultPanel title={t('Only in A', 'শুধু A-তে')} value={lists.onlyA.join('\n')} filename="only-in-a.txt" mime="text/plain" size="short" empty={t('Nothing — every item of A is also in B.', 'কিছু নেই — A-এর সব আইটেম B-তেও আছে।')} />
              <ResultPanel title={t('Only in B', 'শুধু B-তে')} value={lists.onlyB.join('\n')} filename="only-in-b.txt" mime="text/plain" size="short" empty={t('Nothing — every item of B is also in A.', 'কিছু নেই — B-এর সব আইটেম A-তেও আছে।')} />
            </div>
            <ResultPanel title={t('In both lists', 'দুটি তালিকাতেই')} value={lists.both.join('\n')} filename="in-both.txt" mime="text/plain" size="short" empty={t('The lists have no item in common.', 'দুটি তালিকায় কোনো সাধারণ আইটেম নেই।')} />
          </div>
        ) : null}
      </TabPanel>
    </div>
  );
}
