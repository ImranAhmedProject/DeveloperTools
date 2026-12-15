'use client';

import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { CheckField, NumberField, SelectField, TextAreaField, TextField } from '@/components/ui/Field';
import { Stat } from '@/components/ui/Misc';
import { Panel } from '@/components/ui/Panel';
import { EditorPanel, ResultPanel } from '@/components/ui/Panels';
import { Status } from '@/components/ui/Status';
import { TabPanel, Tabs } from '@/components/ui/Tabs';
import { useI18n } from '@/i18n/LocaleProvider';
import { useLiveText } from '@/lib/use-live-text';
import { MAX_UUID, NAMESPACES, NIL_UUID, createUuidV1Generator, createUuidV7Generator, formatUuid, inspectUuid, parseUuid, uuidV3, uuidV4, uuidV5 } from '@/lib/ids/uuid';

type Version = '4' | '7' | '1' | '5' | '3' | 'nil' | 'max';
type Namespace = keyof typeof NAMESPACES | 'custom';
type Layout = 'lines' | 'json' | 'csv';

interface Settings {
  version: Version;
  count: string;
  namespace: Namespace;
  customNamespace: string;
  names: string;
}

const MAX_COUNT = 1000;
const MAX_INSPECT = 500;

const DEFAULTS: Settings = { version: '4', count: '5', namespace: 'dns', customNamespace: '', names: 'www.example.com\nimrantech.cyou\ndeveloper.imrantech.cyou' };

interface Batch {
  values: string[];
  error: string | null;
}

/** Makes the UUIDs for the settings. Random versions give new values every call; names give the same values every time. */
function generate(s: Settings): Batch {
  const n = Math.min(MAX_COUNT, Math.max(1, Math.floor(Number(s.count)) || 1));
  switch (s.version) {
    case '4':
      return { values: Array.from({ length: n }, () => uuidV4()), error: null };
    case '7': {
      const next = createUuidV7Generator();
      return { values: Array.from({ length: n }, next), error: null };
    }
    case '1': {
      const next = createUuidV1Generator();
      return { values: Array.from({ length: n }, next), error: null };
    }
    case 'nil':
      return { values: [NIL_UUID], error: null };
    case 'max':
      return { values: [MAX_UUID], error: null };
    default: {
      const namespace = s.namespace === 'custom' ? s.customNamespace.trim() : NAMESPACES[s.namespace];
      const parsed = parseUuid(namespace);
      if (!parsed.ok) return { values: [], error: s.customNamespace.trim() === '' ? 'Enter the namespace UUID.' : `The namespace is not a valid UUID: ${parsed.reason}` };
      const names = s.names.split('\n').map((x) => x.replace(/\r$/, '')).filter((x) => x !== '');
      if (names.length === 0) return { values: [], error: 'Enter at least one name, one per line.' };
      const make = s.version === '5' ? uuidV5 : uuidV3;
      return { values: names.slice(0, MAX_COUNT).map((name) => make(name, namespace)), error: names.length > MAX_COUNT ? `Only the first ${MAX_COUNT} names are used.` : null };
    }
  }
}

const SAMPLE_INSPECT = [
  '017f22e2-79b0-7cc3-98c4-dc0c0c07398f',
  'C232AB00-9414-11EC-B3C8-9F6BDECED846',
  '919108f7-52d1-4320-9bac-f847db4148a8',
  '5df41881-3aed-3515-88a7-2f4a814cf09e',
  '2ed6657d-e927-568b-95e1-2665a8aea6a2',
  '{6BA7B810-9DAD-11D1-80B4-00C04FD430C8}',
  'urn:uuid:00000000-0000-0000-0000-000000000000',
  'ffffffffffffffffffffffffffffffff',
  '123e4567-e89b-12d3-a456-42661417400'
].join('\n');

export default function UuidGenerator() {
  const { m, t } = useI18n();
  const [tab, setTab] = useState<'generate' | 'inspect'>('generate');
  const [settings, setSettings] = useState<Settings>(DEFAULTS);
  const [batch, setBatch] = useState<Batch>(() => generate(DEFAULTS));
  const [uppercase, setUppercase] = useState(false);
  const [hyphens, setHyphens] = useState(true);
  const [braces, setBraces] = useState(false);
  const [urn, setUrn] = useState(false);
  const [layout, setLayout] = useState<Layout>('lines');
  const [inspectInput, setInspectInput] = useState('');
  const settled = useLiveText(inspectInput);

  const change = (patch: Partial<Settings>) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    setBatch(generate(next));
  };

  const shown = useMemo(() => batch.values.map((v) => formatUuid(v, { uppercase, hyphens, braces, urn })), [batch, uppercase, hyphens, braces, urn]);
  const text = useMemo(() => {
    if (layout === 'json') return shown.length === 0 ? '' : `[\n${shown.map((v) => `  ${JSON.stringify(v)}`).join(',\n')}\n]`;
    return shown.join(layout === 'csv' ? ',' : '\n');
  }, [shown, layout]);

  const nameBased = settings.version === '3' || settings.version === '5';
  const random = settings.version === '4' || settings.version === '7' || settings.version === '1';

  const versionNote: Record<Version, { en: string; bn: string }> = {
    '4': { en: 'Version 4 has 122 random bits from your browser’s secure random number generator (crypto.getRandomValues). It is the usual choice when you only need a unique ID.', bn: 'Version 4-এ আপনার ব্রাউজারের secure random number generator (crypto.getRandomValues) থেকে ১২২টি random বিট থাকে। শুধু unique ID দরকার হলে এটাই সাধারণ পছন্দ।' },
    '7': { en: 'Version 7 starts with the creation time in milliseconds, so UUIDs sort by time, which keeps database indexes fast. UUIDs made together keep counting up, so a batch is always in order.', bn: 'Version 7 শুরু হয় তৈরির সময় (মিলিসেকেন্ডে) দিয়ে, তাই UUID সময় অনুযায়ী সাজানো থাকে, যা ডেটাবেজ ইনডেক্স দ্রুত রাখে। একসাথে তৈরি UUID ক্রমাগত বাড়তে থাকে, তাই ব্যাচ সবসময় ক্রমানুসারে থাকে।' },
    '1': { en: 'Version 1 holds a timestamp and a node ID. Here the node ID is random (with the multicast bit set, as the standard asks), so it does not reveal your MAC address. Prefer version 7 for new systems.', bn: 'Version 1-এ timestamp ও node ID থাকে। এখানে node ID random (স্ট্যান্ডার্ড অনুযায়ী multicast বিট সেট করা), তাই আপনার MAC address প্রকাশ পায় না। নতুন সিস্টেমে version 7 ভালো।' },
    '5': { en: 'Version 5 hashes a namespace and a name with SHA-1. The same pair always gives the same UUID, which is useful for stable IDs. The name cannot be recovered, but it can be guessed, so it is not a secret.', bn: 'Version 5 একটি namespace ও নাম SHA-1 দিয়ে হ্যাশ করে। একই জোড়া সবসময় একই UUID দেয়, যা স্থির ID-র জন্য কাজের। নাম পুনরুদ্ধার করা যায় না, কিন্তু অনুমান করা যায়, তাই এটি গোপন নয়।' },
    '3': { en: 'Version 3 works like version 5 but uses MD5. Use it only to match existing data; version 5 is preferred.', bn: 'Version 3 ঠিক version 5-এর মতো, তবে MD5 ব্যবহার করে। শুধু বিদ্যমান ডেটার সাথে মেলাতে ব্যবহার করুন; version 5 ভালো।' },
    nil: { en: 'The nil UUID is all zeros. It stands for “no value”.', bn: 'Nil UUID পুরোটা শূন্য। এটি “কোনো মান নেই” বোঝায়।' },
    max: { en: 'The max UUID is all ones, the largest possible value.', bn: 'Max UUID পুরোটা ১, সর্বোচ্চ সম্ভাব্য মান।' }
  };

  const rows = useMemo(() => {
    const lines = settled.split('\n').map((l) => l.trim()).filter((l) => l !== '');
    return lines.slice(0, MAX_INSPECT).map((line) => {
      const parsed = parseUuid(line);
      return parsed.ok ? { line, info: inspectUuid(parsed.bytes) } : { line, error: parsed.reason };
    });
  }, [settled]);
  const inspectLines = useMemo(() => settled.split('\n').filter((l) => l.trim() !== '').length, [settled]);

  return (
    <div className="stack">
      <Tabs
        idBase="uuid"
        label={t('UUID tools', 'UUID টুল')}
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'generate', label: t('Generate', 'তৈরি করুন'), icon: 'dices' },
          { id: 'inspect', label: t('Inspect', 'পরীক্ষা করুন'), icon: 'search' }
        ]}
      />

      {tab === 'generate' ? (
        <TabPanel idBase="uuid" id="generate">
          <div className="stack">
            <Panel title={m.common.options} icon="sliders">
              <div className="row" style={{ gap: 'var(--space-5)', alignItems: 'flex-end' }}>
                <SelectField
                  label={t('Version', 'ভার্সন')}
                  value={settings.version}
                  onChange={(version) => change({ version })}
                  options={[
                    { value: '4', label: t('v4 — random', 'v4 — random') },
                    { value: '7', label: t('v7 — time-ordered', 'v7 — সময় অনুযায়ী') },
                    { value: '1', label: t('v1 — time and node', 'v1 — সময় ও node') },
                    { value: '5', label: t('v5 — name (SHA-1)', 'v5 — নাম (SHA-1)') },
                    { value: '3', label: t('v3 — name (MD5)', 'v3 — নাম (MD5)') },
                    { value: 'nil', label: t('Nil (all zeros)', 'Nil (সব শূন্য)') },
                    { value: 'max', label: t('Max (all ones)', 'Max (সব ১)') }
                  ]}
                />
                {random ? <NumberField label={t('How many', 'কতগুলো')} value={settings.count} min={1} max={MAX_COUNT} step={1} onChange={(count) => change({ count })} hint={t(`1 to ${MAX_COUNT}`, `1 থেকে ${MAX_COUNT}`)} /> : null}
                {nameBased ? (
                  <SelectField
                    label={t('Namespace', 'Namespace')}
                    value={settings.namespace}
                    onChange={(namespace) => change({ namespace })}
                    options={[
                      { value: 'dns', label: t('DNS (domain names)', 'DNS (ডোমেইন নাম)') },
                      { value: 'url', label: t('URL', 'URL') },
                      { value: 'oid', label: t('OID', 'OID') },
                      { value: 'x500', label: t('X.500 DN', 'X.500 DN') },
                      { value: 'custom', label: t('Your own UUID…', 'নিজের UUID…') }
                    ]}
                  />
                ) : null}
                {nameBased && settings.namespace === 'custom' ? <TextField label={t('Namespace UUID', 'Namespace UUID')} mono value={settings.customNamespace} placeholder="f81d4fae-7dec-11d0-a765-00a0c91e6bf6" onChange={(customNamespace) => change({ customNamespace })} /> : null}
                <Button variant="primary" icon="refresh" onClick={() => change({})} disabled={nameBased}>
                  {t('Generate', 'তৈরি করুন')}
                </Button>
              </div>
              {nameBased ? (
                <div style={{ marginTop: 'var(--space-4)' }}>
                  <TextAreaField label={t('Names (one per line)', 'নাম (প্রতি লাইনে একটি)')} mono rows={4} value={settings.names} onChange={(names) => change({ names })} hint={t('Each line gives one UUID. The same name and namespace always give the same UUID.', 'প্রতি লাইনে একটি UUID। একই নাম ও namespace সবসময় একই UUID দেয়।')} />
                </div>
              ) : null}
            </Panel>

            <Panel title={t('Format', 'ফরম্যাট')} icon="layers">
              <div className="row" style={{ gap: 'var(--space-5)', alignItems: 'flex-end' }}>
                <CheckField label={t('Uppercase', 'বড় হাতের অক্ষর')} checked={uppercase} onChange={setUppercase} />
                <CheckField label={t('Hyphens', 'হাইফেন')} checked={hyphens} onChange={setHyphens} />
                <CheckField label={t('Braces { }', 'ব্রেস { }')} checked={braces && !urn} onChange={setBraces} disabled={urn} />
                <CheckField label="urn:uuid:" checked={urn} onChange={setUrn} />
                <SelectField
                  label={t('Output', 'আউটপুট')}
                  value={layout}
                  onChange={setLayout}
                  options={[
                    { value: 'lines', label: t('One per line', 'প্রতি লাইনে একটি') },
                    { value: 'json', label: t('JSON array', 'JSON array') },
                    { value: 'csv', label: t('Comma-separated', 'কমা দিয়ে আলাদা') }
                  ]}
                />
              </div>
            </Panel>

            <ResultPanel
              title={t('UUIDs', 'UUID')}
              value={text}
              language={layout === 'json' ? 'json' : undefined}
              size={shown.length <= 8 ? 'short' : 'default'}
              lineNumbers={false}
              className="codeout--ids"
              wrap={layout === 'csv'}
              filename={layout === 'json' ? 'uuids.json' : 'uuids.txt'}
              mime={layout === 'json' ? 'application/json' : 'text/plain'}
              empty={batch.error ?? m.common.noOutput}
            />

            {batch.error && batch.values.length > 0 ? <Status kind="warning">{batch.error}</Status> : null}
            {batch.error && batch.values.length === 0 ? <Status kind="error">{batch.error}</Status> : null}
            <Status kind="info">{t(versionNote[settings.version].en, versionNote[settings.version].bn)}</Status>

            {batch.values.length > 0 ? (
              <section aria-label={t('Summary', 'সারাংশ')} className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 8.5rem), 1fr))' }}>
                <Stat label={t('Count', 'সংখ্যা')} value={String(batch.values.length)} />
                <Stat label={t('Version', 'ভার্সন')} value={settings.version === 'nil' || settings.version === 'max' ? settings.version : `v${settings.version}`} />
                <Stat label={t('Length', 'দৈর্ঘ্য')} value={`${shown[0]?.length ?? 0}`} />
              </section>
            ) : null}
          </div>
        </TabPanel>
      ) : (
        <TabPanel idBase="uuid" id="inspect">
          <div className="stack">
            <EditorPanel
              title={t('UUIDs to inspect', 'পরীক্ষার UUID')}
              icon="file-text"
              value={inspectInput}
              onChange={setInspectInput}
              placeholder={t('Paste UUIDs, one per line, in any common notation (with or without hyphens, braces or urn:uuid:)…', 'UUID পেস্ট করুন, প্রতি লাইনে একটি, যেকোনো প্রচলিত নোটেশনে (হাইফেন, ব্রেস বা urn:uuid: সহ বা ছাড়া)…')}
              size="short"
              actions={
                <>
                  <Button size="sm" icon="flask" onClick={() => setInspectInput(SAMPLE_INSPECT)}>
                    {m.common.sample}
                  </Button>
                  <Button size="sm" variant="ghost" icon="eraser" onClick={() => setInspectInput('')} disabled={inspectInput === ''}>
                    {m.common.clear}
                  </Button>
                </>
              }
            />
            {rows.length === 0 ? (
              <Status kind="info">{t('Paste one or more UUIDs to see their version, variant and, for versions 1, 6 and 7, the time they were made.', 'এক বা একাধিক UUID পেস্ট করলে তাদের version, variant এবং version 1, 6 ও 7-এর ক্ষেত্রে তৈরির সময় দেখা যাবে।')}</Status>
            ) : (
              <Panel title={t('Result', 'ফলাফল')} icon="list-checks" flush>
                <div className="table-wrap" role="region" aria-label={t('Result', 'ফলাফল')} tabIndex={0}>
                  <table className="table">
                    <thead>
                      <tr>
                        <th scope="col">#</th>
                        <th scope="col">UUID</th>
                        <th scope="col">{t('Kind', 'ধরন')}</th>
                        <th scope="col">{t('Variant', 'Variant')}</th>
                        <th scope="col">{t('Made at (UTC)', 'তৈরির সময় (UTC)')}</th>
                        <th scope="col">{t('Notes', 'নোট')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((r, i) => (
                        <tr key={i}>
                          <td className="tnum">{i + 1}</td>
                          {'info' in r && r.info ? (
                            <>
                              <td className="mono">{r.info.uuid}</td>
                              <td>{r.info.kind}</td>
                              <td>{r.info.variant}</td>
                              <td className="mono">{r.info.time?.iso ?? '–'}</td>
                              <td>{[r.info.node ? `node ${r.info.node}` : '', ...r.info.notes].filter(Boolean).join(' ')}</td>
                            </>
                          ) : (
                            <>
                              <td className="mono">{r.line.length > 60 ? `${r.line.slice(0, 57)}…` : r.line}</td>
                              <td colSpan={4}>
                                <strong>{t('Not a valid UUID.', 'বৈধ UUID নয়।')}</strong> {'error' in r ? r.error : ''}
                              </td>
                            </>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Panel>
            )}
            {inspectLines > MAX_INSPECT ? <Status kind="warning">{t(`Only the first ${MAX_INSPECT} lines are inspected.`, `শুধু প্রথম ${MAX_INSPECT} লাইন পরীক্ষা করা হয়েছে।`)}</Status> : null}
          </div>
        </TabPanel>
      )}
    </div>
  );
}
