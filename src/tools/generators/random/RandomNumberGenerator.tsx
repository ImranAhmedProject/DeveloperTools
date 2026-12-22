'use client';

import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { CheckField, NumberField, SelectField, TextField } from '@/components/ui/Field';
import { Stat } from '@/components/ui/Misc';
import { Panel } from '@/components/ui/Panel';
import { ResultPanel } from '@/components/ui/Panels';
import { Status } from '@/components/ui/Status';
import { useI18n } from '@/i18n/LocaleProvider';
import { generateNumbers, MAX_DECIMALS, MAX_NUMBERS, summarize, type NumberResult, type NumberSettings } from '@/lib/random/numbers';

type Layout = 'lines' | 'commas' | 'json';

interface Form {
  min: string;
  max: string;
  count: string;
  decimals: string;
  unique: boolean;
  sort: NumberSettings['sort'];
}

const DEFAULTS: Form = { min: '1', max: '100', count: '10', decimals: '0', unique: false, sort: 'none' };

const PRESETS: Array<{ id: string; en: string; bn: string; form: Form }> = [
  { id: 'dice', en: 'Dice (1–6)', bn: 'ডাইস (১–৬)', form: { ...DEFAULTS, min: '1', max: '6', count: '1' } },
  { id: 'percent', en: 'Percent (1–100)', bn: 'শতাংশ (১–১০০)', form: { ...DEFAULTS, min: '1', max: '100', count: '1' } },
  { id: 'coin', en: 'Coin (0 or 1)', bn: 'মুদ্রা (০ বা ১)', form: { ...DEFAULTS, min: '0', max: '1', count: '1' } },
  { id: 'lottery', en: 'Lottery (6 of 49)', bn: 'লটারি (৪৯-এর মধ্যে ৬)', form: { ...DEFAULTS, min: '1', max: '49', count: '6', unique: true, sort: 'asc' } }
];

/** Turns the form into settings. Anything that is not a whole number goes through as NaN, which the library reports in words. */
function run(f: Form): NumberResult {
  const whole = (text: string): number => (text.trim() === '' ? Number.NaN : Number(text));
  return generateNumbers({ min: f.min, max: f.max, count: whole(f.count), decimals: f.decimals.trim() === '' ? 0 : Number(f.decimals), unique: f.unique, sort: f.sort });
}

export default function RandomNumberGenerator() {
  const { m, t } = useI18n();
  const [form, setForm] = useState<Form>(DEFAULTS);
  const [result, setResult] = useState<NumberResult>(() => run(DEFAULTS));
  const [layout, setLayout] = useState<Layout>('lines');

  const change = (patch: Partial<Form>) => {
    const next = { ...form, ...patch };
    setForm(next);
    setResult(run(next));
  };
  const applyPreset = (f: Form) => {
    setForm(f);
    setResult(run(f));
  };

  const text = useMemo(() => {
    if (!result.ok) return '';
    if (layout === 'json') return `[${result.values.join(', ')}]`;
    return result.values.join(layout === 'commas' ? ', ' : '\n');
  }, [result, layout]);
  const summary = useMemo(() => (result.ok ? summarize(result.scaled, result.decimals) : null), [result]);

  return (
    <div className="stack">
      <Panel
        title={m.common.options}
        icon="sliders"
        actions={
          <>
            {PRESETS.map((p) => (
              <Button key={p.id} size="sm" variant="ghost" onClick={() => applyPreset(p.form)}>
                {t(p.en, p.bn)}
              </Button>
            ))}
          </>
        }
      >
        <div className="grid grid--opts">
          <TextField label={t('Smallest number', 'সবচেয়ে ছোট সংখ্যা')} mono inputMode="decimal" value={form.min} onChange={(min) => change({ min })} />
          <TextField label={t('Largest number', 'সবচেয়ে বড় সংখ্যা')} mono inputMode="decimal" value={form.max} onChange={(max) => change({ max })} />
          <NumberField label={t('How many', 'কতগুলো')} value={form.count} min={1} max={MAX_NUMBERS} step={1} onChange={(count) => change({ count })} hint={t(`1 to ${MAX_NUMBERS.toLocaleString('en')}`, `১ থেকে ${MAX_NUMBERS.toLocaleString('en')}`)} />
          <NumberField label={t('Decimal places', 'দশমিকের পর ঘর')} value={form.decimals} min={0} max={MAX_DECIMALS} step={1} onChange={(decimals) => change({ decimals })} hint={t(`0 to ${MAX_DECIMALS}`, `০ থেকে ${MAX_DECIMALS}`)} />
          <SelectField
            label={t('Order', 'ক্রম')}
            value={form.sort}
            onChange={(sort) => change({ sort })}
            options={[
              { value: 'none', label: t('As drawn', 'যেভাবে এসেছে') },
              { value: 'asc', label: t('Smallest first', 'ছোট থেকে বড়') },
              { value: 'desc', label: t('Largest first', 'বড় থেকে ছোট') }
            ]}
          />
          <SelectField
            label={t('Output', 'আউটপুট')}
            value={layout}
            onChange={setLayout}
            options={[
              { value: 'lines', label: t('One per line', 'প্রতি লাইনে একটি') },
              { value: 'commas', label: t('Comma-separated', 'কমা দিয়ে আলাদা') },
              { value: 'json', label: t('JSON array', 'JSON array') }
            ]}
          />
        </div>
        <div className="row" style={{ marginTop: 'var(--space-4)', gap: 'var(--space-5)' }}>
          <CheckField label={t('No repeats (every number different)', 'পুনরাবৃত্তি নয় (প্রতিটি সংখ্যা আলাদা)')} checked={form.unique} onChange={(unique) => change({ unique })} />
          <Button variant="primary" icon="refresh" onClick={() => change({})}>
            {t('Generate again', 'আবার তৈরি করুন')}
          </Button>
        </div>
      </Panel>

      {!result.ok ? <Status kind="error">{result.error}</Status> : null}

      <ResultPanel
        title={t('Numbers', 'সংখ্যা')}
        value={text}
        language={layout === 'json' ? 'json' : undefined}
        size={result.ok && result.values.length > 8 ? 'default' : 'short'}
        lineNumbers={false}
        wrap={layout !== 'lines'}
        filename={layout === 'json' ? 'random-numbers.json' : 'random-numbers.txt'}
        mime={layout === 'json' ? 'application/json' : 'text/plain'}
        empty={result.ok ? m.common.noOutput : t('Fix the setting above to see numbers.', 'সংখ্যা দেখতে উপরের সেটিং ঠিক করুন।')}
      />

      {result.ok && summary ? (
        <section aria-label={t('Summary', 'সারাংশ')} className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 8.5rem), 1fr))' }}>
          <Stat label={t('Count', 'সংখ্যা')} value={result.values.length.toLocaleString('en')} />
          <Stat label={t('Possible values', 'সম্ভাব্য মান')} value={result.rangeSize.toLocaleString('en')} />
          <Stat label={t('Smallest drawn', 'সবচেয়ে ছোট এসেছে')} value={summary.smallest} />
          <Stat label={t('Largest drawn', 'সবচেয়ে বড় এসেছে')} value={summary.largest} />
          <Stat label={t('Sum', 'যোগফল')} value={summary.sum} />
          <Stat label={t('Average', 'গড়')} value={summary.mean} />
        </section>
      ) : null}

      <Status kind="info">
        {t(
          'Numbers come from your browser’s secure random number generator (crypto.getRandomValues). Unused random values are thrown away, never wrapped around, so every number in the range has exactly the same chance. Nothing is sent anywhere.',
          'সংখ্যাগুলো আপনার ব্রাউজারের secure random number generator (crypto.getRandomValues) থেকে আসে। অপ্রয়োজনীয় random মান ফেলে দেওয়া হয়, ঘুরিয়ে ব্যবহার করা হয় না, তাই রেঞ্জের প্রতিটি সংখ্যার সুযোগ ঠিক সমান। কিছুই কোথাও পাঠানো হয় না।'
        )}
      </Status>
    </div>
  );
}
