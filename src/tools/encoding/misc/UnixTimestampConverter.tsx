'use client';

import { useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { CheckField, SelectField, TextField } from '@/components/ui/Field';
import { CopyButton } from '@/components/ui/CopyButton';
import type { IconName } from '@/components/ui/Icon';
import { Stat } from '@/components/ui/Misc';
import { Panel } from '@/components/ui/Panel';
import { EditorPanel, ResultPanel } from '@/components/ui/Panels';
import { Status } from '@/components/ui/Status';
import { TabPanel, Tabs } from '@/components/ui/Tabs';
import { useI18n } from '@/i18n/LocaleProvider';
import {
  BATCH_TARGETS, MAX_BATCH_LINES, UNIT_NAME, breakdown, convertLines, interpret, listZones, localZone, relativeText, type BatchTarget, type UnitChoice
} from '@/lib/time/timestamp';
import { useLiveText } from '@/lib/use-live-text';

interface Row {
  label: string;
  value: string;
}

const SAMPLES = {
  seconds: '1700000000',
  milliseconds: '1700000000123',
  date: '2023-11-14T22:13:20Z'
};

const BATCH_SAMPLE = ['1700000000', '1700000000123', '1700000000123456789', '2023-11-14T22:13:20Z', '2024-02-29 12:00:00', 'Tue, 14 Nov 2023 22:13:20 GMT', 'now'].join('\n');

function Rows({ title, icon, rows, copyWord }: { title: string; icon: IconName; rows: Row[]; copyWord: string }) {
  return (
    <Panel title={title} icon={icon} flush>
      <dl className="kv" aria-label={title}>
        {rows.map((r) => (
          <div className="kv__row" key={r.label}>
            <dt className="kv__label">{r.label}</dt>
            <dd className="kv__value mono">{r.value}</dd>
            <dd className="kv__action">
              <CopyButton text={r.value} iconOnly label={`${copyWord}: ${r.label}`} />
            </dd>
          </div>
        ))}
      </dl>
    </Panel>
  );
}

/** The ticking "now" box. It has its own state so the rest of the tool does not redraw every second. */
function LiveClock({ onUse }: { onUse: (seconds: string, milliseconds: string) => void }) {
  const { m, t } = useI18n();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const seconds = String(Math.floor(now / 1000));
  return (
    <Panel title={t('Current Unix time', 'বর্তমান Unix time')} icon="clock">
      <div className="row" style={{ gap: 'var(--space-5)', alignItems: 'center' }}>
        <div>
          <div className="small dim">{t('Seconds', 'সেকেন্ড')}</div>
          <div className="mono tnum" style={{ fontSize: 'var(--fs-lg)', fontWeight: 650 }}>
            {seconds}
          </div>
        </div>
        <div>
          <div className="small dim">{t('Milliseconds', 'মিলিসেকেন্ড')}</div>
          <div className="mono tnum" style={{ fontSize: 'var(--fs-lg)', fontWeight: 650 }}>
            {now}
          </div>
        </div>
        <div className="row" style={{ gap: 'var(--space-2)' }}>
          <CopyButton text={seconds} label={`${m.common.copy} ${t('seconds', 'সেকেন্ড')}`} />
          <CopyButton text={String(now)} label={`${m.common.copy} ms`} />
          <Button size="sm" icon="play" onClick={() => onUse(String(Math.floor(Date.now() / 1000)), String(Date.now()))}>
            {t('Use now', 'এখনকার সময় নিন')}
          </Button>
        </div>
      </div>
    </Panel>
  );
}

export default function UnixTimestampConverter() {
  const { m, t, locale } = useI18n();
  const [tab, setTab] = useState<'convert' | 'batch'>('convert');
  const [input, setInput] = useState('');
  const [unit, setUnit] = useState<UnitChoice>('auto');
  const [zone, setZone] = useState(() => localZone());
  const [now, setNow] = useState(() => Date.now());
  const [batchInput, setBatchInput] = useState('');
  const [batchNow, setBatchNow] = useState(() => Date.now());
  const [target, setTarget] = useState<BatchTarget>('iso-utc');
  const [keepInput, setKeepInput] = useState(false);
  const batchText = useLiveText(batchInput);

  // The relative time ("3 days ago") and the word "now" follow the clock.
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const zones = useMemo(() => listZones(), []);
  const local = useMemo(() => localZone(), []);
  const zoneOptions = useMemo(() => {
    const list = zones.includes(zone) ? zones : [zone, ...zones];
    return list.map((z) => ({ value: z, label: z === local ? `${z} — ${t('this device', 'এই ডিভাইস')}` : z }));
  }, [zones, zone, local, t]);

  const result = useMemo(() => (input.trim() === '' ? null : interpret(input, { unit, zone, nowMs: now })), [input, unit, zone, now]);

  const details = useMemo(() => {
    if (!result || !result.ok) return null;
    const b = breakdown(result.ns, zone, result.precision);
    const ms = Number(result.ns / 1_000_000n);
    const date: Row[] = [
      { label: 'ISO 8601 (UTC)', value: b.isoUtc },
      ...(zone !== 'UTC' ? [{ label: `ISO 8601 (${zone})`, value: b.isoZone }] : []),
      ...(local !== zone && local !== 'UTC' ? [{ label: `ISO 8601 (${local}, ${t('this device', 'এই ডিভাইস')})`, value: breakdown(result.ns, local, result.precision).isoZone }] : []),
      { label: t(`Clock time in ${zone}`, `${zone}-এর ঘড়ির সময়`), value: b.human },
      { label: 'RFC 2822', value: b.rfc2822 },
      { label: t('HTTP date (GMT)', 'HTTP date (GMT)'), value: b.http }
    ];
    const info: Row[] = [
      { label: t('Relative to now', 'এখনকার তুলনায়'), value: relativeText(ms, now, locale === 'bn' ? 'bn' : 'en') },
      { label: t('Weekday', 'বার'), value: b.weekday },
      { label: t('Day of the year', 'বছরের দিন'), value: `${b.dayOfYear} / ${b.leapYear ? 366 : 365}` },
      { label: t('ISO week', 'ISO সপ্তাহ'), value: b.isoWeek },
      { label: t('Time zone', 'টাইম জোন'), value: `${zone} · ${b.zone.name} (${b.zone.abbreviation})` },
      { label: t('Offset from UTC', 'UTC থেকে পার্থক্য'), value: `UTC${b.zone.offset}${b.zone.dst ? t(' · daylight saving time', ' · ডে-লাইট সেভিং টাইম') : ''}` }
    ];
    const unix: Row[] = [
      { label: t('Seconds', 'সেকেন্ড'), value: b.unix.s },
      { label: t('Milliseconds', 'মিলিসেকেন্ড'), value: b.unix.ms },
      { label: t('Microseconds', 'মাইক্রোসেকেন্ড'), value: b.unix.us },
      { label: t('Nanoseconds', 'ন্যানোসেকেন্ড'), value: b.unix.ns }
    ];
    return { unix, date, info };
  }, [result, zone, local, now, locale, t]);

  const batch = useMemo(() => (batchText.trim() === '' ? null : convertLines(batchText, { unit, zone, nowMs: batchNow, target, keepInput })), [batchText, unit, zone, batchNow, target, keepInput]);

  const setBatch = (text: string) => {
    setBatchInput(text);
    setBatchNow(Date.now());
  };

  const targetLabel: Record<BatchTarget, string> = {
    'iso-utc': 'ISO 8601 (UTC)',
    'iso-zone': t('ISO 8601 (selected zone)', 'ISO 8601 (নির্বাচিত জোন)'),
    rfc2822: 'RFC 2822',
    http: t('HTTP date (GMT)', 'HTTP date (GMT)'),
    human: t('Clock time (selected zone)', 'ঘড়ির সময় (নির্বাচিত জোন)'),
    'unix-s': t('Unix seconds', 'Unix সেকেন্ড'),
    'unix-ms': t('Unix milliseconds', 'Unix মিলিসেকেন্ড'),
    'unix-us': t('Unix microseconds', 'Unix মাইক্রোসেকেন্ড'),
    'unix-ns': t('Unix nanoseconds', 'Unix ন্যানোসেকেন্ড')
  };

  const unitOptions: { value: UnitChoice; label: string }[] = [
    { value: 'auto', label: t('Auto (from the number of digits)', 'অটো (অঙ্কের সংখ্যা দেখে)') },
    { value: 's', label: t(`Seconds`, 'সেকেন্ড') },
    { value: 'ms', label: t('Milliseconds', 'মিলিসেকেন্ড') },
    { value: 'us', label: t('Microseconds', 'মাইক্রোসেকেন্ড') },
    { value: 'ns', label: t('Nanoseconds', 'ন্যানোসেকেন্ড') }
  ];

  const settings = (
    <div className="row" style={{ gap: 'var(--space-5)', alignItems: 'flex-end' }}>
      <SelectField label={t('Unit of numbers', 'সংখ্যার একক')} value={unit} onChange={setUnit} options={unitOptions} hint={t('Only used for numbers', 'শুধু সংখ্যার জন্য')} />
      <SelectField label={t('Time zone', 'টাইম জোন')} value={zone} onChange={setZone} options={zoneOptions} hint={t('Used to show times, and to read dates written without a zone', 'সময় দেখাতে এবং জোন ছাড়া লেখা তারিখ পড়তে ব্যবহৃত হয়')} />
    </div>
  );

  const note = result && result.ok ? result.notes : [];

  return (
    <div className="stack">
      <Tabs
        idBase="ts"
        label={t('Timestamp tools', 'টাইমস্ট্যাম্প টুল')}
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'convert', label: t('Convert', 'রূপান্তর'), icon: 'clock' },
          { id: 'batch', label: t('Many at once', 'একসাথে অনেক'), icon: 'list' }
        ]}
      />

      {tab === 'convert' ? (
        <TabPanel idBase="ts" id="convert">
          <div className="stack">
            <LiveClock onUse={(seconds) => setInput(seconds)} />

            <Panel title={t('Timestamp or date', 'টাইমস্ট্যাম্প বা তারিখ')} icon="calendar">
              <div className="stack">
                <TextField
                  label={t('Enter a Unix timestamp or a date', 'একটি Unix timestamp বা তারিখ লিখুন')}
                  mono
                  value={input}
                  onChange={setInput}
                  placeholder="1700000000   ·   2023-11-14T22:13:20Z   ·   now"
                />
                <div className="row" style={{ gap: 'var(--space-2)' }}>
                  <Button size="sm" icon="flask" onClick={() => setInput(SAMPLES.seconds)}>
                    {m.common.sample}
                  </Button>
                  <Button size="sm" onClick={() => setInput(SAMPLES.milliseconds)}>
                    {t('Milliseconds', 'মিলিসেকেন্ড')}
                  </Button>
                  <Button size="sm" onClick={() => setInput(SAMPLES.date)}>
                    {t('ISO date', 'ISO তারিখ')}
                  </Button>
                  <Button size="sm" icon="play" onClick={() => setInput(String(Math.floor(Date.now() / 1000)))}>
                    {t('Now', 'এখন')}
                  </Button>
                  <Button size="sm" variant="ghost" icon="eraser" onClick={() => setInput('')} disabled={input === ''}>
                    {m.common.clear}
                  </Button>
                </div>
                {settings}
              </div>
            </Panel>

            {result === null ? (
              <Status kind="info">{t('Type or paste a Unix timestamp (seconds, milliseconds, microseconds or nanoseconds) or a date such as 2023-11-14T22:13:20Z. Every other format is shown for it.', 'একটি Unix timestamp (সেকেন্ড, মিলিসেকেন্ড, মাইক্রোসেকেন্ড বা ন্যানোসেকেন্ড) বা 2023-11-14T22:13:20Z-এর মতো তারিখ লিখুন বা পেস্ট করুন। বাকি সব ফরম্যাট দেখানো হবে।')}</Status>
            ) : !result.ok ? (
              <Status kind="error" title={result.message}>
                {result.hint ?? ''}
              </Status>
            ) : (
              <>
                {note.map((n, i) => (
                  <Status key={i} kind={n.kind === 'warning' ? 'warning' : 'info'}>
                    {n.text}
                  </Status>
                ))}
                {details ? (
                  <>
                    <Rows title={t('Unix time', 'Unix time')} icon="hash" rows={details.unix} copyWord={m.common.copy} />
                    <Rows title={t('Date and time', 'তারিখ ও সময়')} icon="calendar" rows={details.date} copyWord={m.common.copy} />
                    <Rows title={t('Details', 'বিস্তারিত')} icon="info" rows={details.info} copyWord={m.common.copy} />
                  </>
                ) : null}
              </>
            )}
          </div>
        </TabPanel>
      ) : (
        <TabPanel idBase="ts" id="batch">
          <div className="stack">
            <Panel title={m.common.options} icon="sliders">
              <div className="stack">
                {settings}
                <div className="row" style={{ gap: 'var(--space-5)', alignItems: 'flex-end' }}>
                  <SelectField label={t('Convert each line to', 'প্রতিটি লাইন রূপান্তর হবে')} value={target} onChange={setTarget} options={BATCH_TARGETS.map((id) => ({ value: id, label: targetLabel[id] }))} />
                  <CheckField label={t('Keep the original beside the result (tab-separated)', 'ফলাফলের পাশে মূল লাইন রাখুন (ট্যাব দিয়ে আলাদা)')} checked={keepInput} onChange={setKeepInput} />
                </div>
              </div>
            </Panel>
            <EditorPanel
              title={t('Timestamps and dates, one per line', 'টাইমস্ট্যাম্প ও তারিখ, প্রতি লাইনে একটি')}
              icon="list"
              value={batchInput}
              onChange={setBatch}
              placeholder={t('1700000000\n1700000000123\n2023-11-14T22:13:20Z', '1700000000\n1700000000123\n2023-11-14T22:13:20Z')}
              size="short"
              actions={
                <>
                  <Button size="sm" icon="flask" onClick={() => setBatch(BATCH_SAMPLE)}>
                    {m.common.sample}
                  </Button>
                  <Button size="sm" variant="ghost" icon="eraser" onClick={() => setBatch('')} disabled={batchInput === ''}>
                    {m.common.clear}
                  </Button>
                </>
              }
            />
            <ResultPanel
              title={t('Result', 'ফলাফল')}
              value={batch?.output ?? ''}
              filename={keepInput ? 'timestamps.tsv' : 'timestamps.txt'}
              mime={keepInput ? 'text/tab-separated-values' : 'text/plain'}
              size="short"
              wrap={false}
              lineNumbers
            />
            {batch ? (
              <>
                <section aria-label={t('Summary', 'সারাংশ')} className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 8.5rem), 1fr))' }}>
                  <Stat label={t('Converted', 'রূপান্তরিত')} value={String(batch.converted)} />
                  <Stat label={t('Failed', 'ব্যর্থ')} value={String(batch.failed.length)} />
                  <Stat label={t('Zone', 'জোন')} value={zone} />
                </section>
                {batch.failed.length > 0 ? (
                  <Status kind="warning" title={t(`${batch.failed.length} line(s) could not be converted`, `${batch.failed.length}টি লাইন রূপান্তর করা যায়নি`)}>
                    {batch.failed
                      .slice(0, 3)
                      .map((f) => `${t('Line', 'লাইন')} ${f.line}: ${f.message}`)
                      .join(' · ')}
                    {batch.failed.length > 3 ? ' …' : ''}
                  </Status>
                ) : null}
                {batch.skipped > 0 ? <Status kind="warning">{t(`Only the first ${MAX_BATCH_LINES} lines are converted; ${batch.skipped} more were left out.`, `শুধু প্রথম ${MAX_BATCH_LINES} লাইন রূপান্তর হয়েছে; আরও ${batch.skipped}টি বাদ গেছে।`)}</Status> : null}
              </>
            ) : (
              <Status kind="info">
                {t(`Paste one Unix timestamp or date per line (up to ${MAX_BATCH_LINES} lines). Results appear on the same line numbers, so they are easy to compare. Units: ${Object.values(UNIT_NAME).join(', ')}.`, `প্রতি লাইনে একটি Unix timestamp বা তারিখ পেস্ট করুন (সর্বোচ্চ ${MAX_BATCH_LINES} লাইন)। ফলাফল একই লাইন নম্বরে আসে, তাই তুলনা করা সহজ।`)}
              </Status>
            )}
          </div>
        </TabPanel>
      )}
    </div>
  );
}
