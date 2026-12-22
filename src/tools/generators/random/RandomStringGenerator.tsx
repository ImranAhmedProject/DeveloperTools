'use client';

import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { CheckField, NumberField, SelectField, TextField } from '@/components/ui/Field';
import { Stat } from '@/components/ui/Misc';
import { Panel } from '@/components/ui/Panel';
import { ResultPanel } from '@/components/ui/Panels';
import { Status } from '@/components/ui/Status';
import { useI18n } from '@/i18n/LocaleProvider';
import { generateStrings, MAX_LENGTH, MAX_STRINGS, type Charset, type StringResult } from '@/lib/random/strings';

type Layout = 'lines' | 'json' | 'csv';

interface Form {
  charset: Charset;
  custom: string;
  excludeLookAlike: boolean;
  length: string;
  count: string;
  noRepeat: boolean;
  prefix: string;
  suffix: string;
}

const DEFAULTS: Form = { charset: 'alphanumeric', custom: '', excludeLookAlike: false, length: '16', count: '5', noRepeat: false, prefix: '', suffix: '' };

function run(f: Form): StringResult {
  const num = (s: string): number => (s.trim() === '' ? Number.NaN : Number(s));
  return generateStrings({ charset: f.charset, custom: f.custom, excludeLookAlike: f.excludeLookAlike, length: num(f.length), count: num(f.count), noRepeat: f.noRepeat, prefix: f.prefix, suffix: f.suffix });
}

export default function RandomStringGenerator() {
  const { m, t } = useI18n();
  const [form, setForm] = useState<Form>(DEFAULTS);
  const [result, setResult] = useState<StringResult>(() => run(DEFAULTS));
  const [layout, setLayout] = useState<Layout>('lines');

  const change = (patch: Partial<Form>) => {
    const next = { ...form, ...patch };
    setForm(next);
    setResult(run(next));
  };

  const text = useMemo(() => {
    if (!result.ok) return '';
    if (layout === 'json') return `[\n${result.values.map((v) => `  ${JSON.stringify(v)}`).join(',\n')}\n]`;
    if (layout === 'csv') return result.values.map((v) => (/[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)).join(',');
    return result.values.join('\n');
  }, [result, layout]);

  const charsets: Array<{ value: Charset; en: string; bn: string }> = [
    { value: 'alphanumeric', en: 'Letters and digits (A–Z, a–z, 0–9)', bn: 'অক্ষর ও অঙ্ক (A–Z, a–z, 0–9)' },
    { value: 'letters', en: 'Letters (A–Z, a–z)', bn: 'অক্ষর (A–Z, a–z)' },
    { value: 'lowercase', en: 'Lowercase letters (a–z)', bn: 'ছোট হাতের অক্ষর (a–z)' },
    { value: 'uppercase', en: 'Uppercase letters (A–Z)', bn: 'বড় হাতের অক্ষর (A–Z)' },
    { value: 'digits', en: 'Digits (0–9)', bn: 'অঙ্ক (0–9)' },
    { value: 'hex-lower', en: 'Hexadecimal, lowercase (0–9, a–f)', bn: 'হেক্সাডেসিমাল, ছোট হাতের (0–9, a–f)' },
    { value: 'hex-upper', en: 'Hexadecimal, uppercase (0–9, A–F)', bn: 'হেক্সাডেসিমাল, বড় হাতের (0–9, A–F)' },
    { value: 'base32', en: 'Base32 (A–Z, 2–7)', bn: 'Base32 (A–Z, 2–7)' },
    { value: 'base64url', en: 'URL-safe Base64 (A–Z, a–z, 0–9, - _)', bn: 'URL-safe Base64 (A–Z, a–z, 0–9, - _)' },
    { value: 'everything', en: 'Letters, digits and symbols', bn: 'অক্ষর, অঙ্ক ও চিহ্ন' },
    { value: 'custom', en: 'Your own characters…', bn: 'নিজের অক্ষর…' }
  ];

  return (
    <div className="stack">
      <Panel title={m.common.options} icon="sliders">
        <div className="grid grid--opts">
          <SelectField label={t('Characters', 'অক্ষর')} value={form.charset} onChange={(charset) => change({ charset })} options={charsets.map((c) => ({ value: c.value, label: t(c.en, c.bn) }))} />
          <NumberField label={t('Length', 'দৈর্ঘ্য')} value={form.length} min={1} max={MAX_LENGTH} step={1} onChange={(length) => change({ length })} hint={t(`1 to ${MAX_LENGTH.toLocaleString('en')}`, `১ থেকে ${MAX_LENGTH.toLocaleString('en')}`)} />
          <NumberField label={t('How many', 'কতগুলো')} value={form.count} min={1} max={MAX_STRINGS} step={1} onChange={(count) => change({ count })} hint={t(`1 to ${MAX_STRINGS.toLocaleString('en')}`, `১ থেকে ${MAX_STRINGS.toLocaleString('en')}`)} />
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
          <TextField label={t('Text before (optional)', 'আগে বসবে (ঐচ্ছিক)')} mono value={form.prefix} onChange={(prefix) => change({ prefix })} placeholder="id_" />
          <TextField label={t('Text after (optional)', 'পরে বসবে (ঐচ্ছিক)')} mono value={form.suffix} onChange={(suffix) => change({ suffix })} />
        </div>
        {form.charset === 'custom' ? (
          <div style={{ marginTop: 'var(--space-4)' }}>
            <TextField
              label={t('Characters to choose from', 'যে অক্ষর থেকে বাছাই হবে')}
              mono
              value={form.custom}
              onChange={(custom) => change({ custom })}
              placeholder="abc123!?"
              hint={t('Each character is used once, even if you type it twice. Emoji and letters in any language count as one character each.', 'একই অক্ষর দুইবার লিখলেও একবার ধরা হয়। ইমোজি ও যেকোনো ভাষার অক্ষর একটি করে অক্ষর ধরা হয়।')}
            />
          </div>
        ) : null}
        <div className="row" style={{ marginTop: 'var(--space-4)', gap: 'var(--space-5)' }}>
          <CheckField label={t('Leave out look-alikes (i l 1 L o 0 O)', 'দেখতে একরকম অক্ষর বাদ (i l 1 L o 0 O)')} checked={form.excludeLookAlike} onChange={(excludeLookAlike) => change({ excludeLookAlike })} />
          <CheckField label={t('No repeated characters in a string', 'এক স্ট্রিংয়ে একই অক্ষর দুইবার নয়')} checked={form.noRepeat} onChange={(noRepeat) => change({ noRepeat })} />
          <Button variant="primary" icon="refresh" onClick={() => change({})}>
            {t('Generate again', 'আবার তৈরি করুন')}
          </Button>
        </div>
      </Panel>

      {!result.ok ? <Status kind="error">{result.error}</Status> : null}
      {result.ok && result.notes.length > 0 ? <Status kind="info">{result.notes.join(' ')}</Status> : null}

      <ResultPanel
        title={t('Strings', 'স্ট্রিং')}
        value={text}
        language={layout === 'json' ? 'json' : undefined}
        size={result.ok && result.values.length > 8 ? 'default' : 'short'}
        lineNumbers={false}
        wrap={layout === 'csv'}
        filename={layout === 'json' ? 'random-strings.json' : 'random-strings.txt'}
        mime={layout === 'json' ? 'application/json' : 'text/plain'}
        empty={result.ok ? m.common.noOutput : t('Fix the setting above to see strings.', 'স্ট্রিং দেখতে উপরের সেটিং ঠিক করুন।')}
      />

      {result.ok ? (
        <section aria-label={t('Summary', 'সারাংশ')} className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 8.5rem), 1fr))' }}>
          <Stat label={t('Different characters', 'আলাদা অক্ষর')} value={String(result.alphabet.length)} />
          <Stat label={t('Randomness per string', 'প্রতি স্ট্রিংয়ে randomness')} value={`${result.bits.toFixed(1)} ${t('bits', 'বিট')}`} />
          <Stat label={t('Strings', 'স্ট্রিং')} value={String(result.values.length)} />
        </section>
      ) : null}

      <Status kind="info">
        {t(
          'Every character is picked with your browser’s secure random number generator (crypto.getRandomValues), with no bias towards any character. Bits measure how many different strings are possible: each bit doubles the number. For secrets, 128 bits or more is a common target. For passwords, use the Password Generator, which also guarantees the types of characters you choose.',
          'প্রতিটি অক্ষর আপনার ব্রাউজারের secure random number generator (crypto.getRandomValues) দিয়ে বাছা হয়, কোনো অক্ষরের দিকে ঝোঁক ছাড়াই। বিট মানে কত রকম আলাদা স্ট্রিং সম্ভব: প্রতি বিটে সংখ্যা দ্বিগুণ হয়। গোপন মানের জন্য ১২৮ বিট বা বেশি সাধারণ লক্ষ্য। পাসওয়ার্ডের জন্য Password Generator ব্যবহার করুন, যা আপনার বাছা ধরনের অক্ষর থাকার নিশ্চয়তাও দেয়।'
        )}
      </Status>
    </div>
  );
}
