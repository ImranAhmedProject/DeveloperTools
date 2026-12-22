'use client';

import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { CheckField, NumberField, SegmentedControl, SelectField } from '@/components/ui/Field';
import { Stat } from '@/components/ui/Misc';
import { Panel } from '@/components/ui/Panel';
import { ResultPanel } from '@/components/ui/Panels';
import { Status } from '@/components/ui/Status';
import { useI18n } from '@/i18n/LocaleProvider';
import { generateLorem, LOREM_LIMITS, type LoremFormat, type LoremSettings, type LoremUnit } from '@/lib/random/lorem';

const DEFAULT_COUNT: Record<LoremUnit, number> = { paragraphs: 3, sentences: 5, words: 50 };

interface Form {
  unit: LoremUnit;
  count: string;
  startWithLorem: boolean;
  format: LoremFormat;
}

const DEFAULTS: Form = { unit: 'paragraphs', count: '3', startWithLorem: true, format: 'text' };

const toSettings = (f: Form): LoremSettings => ({ unit: f.unit, count: f.count.trim() === '' ? 0 : Math.floor(Number(f.count)) || 0, startWithLorem: f.startWithLorem, format: f.format });

export default function LoremIpsumGenerator() {
  const { m, t } = useI18n();
  const [form, setForm] = useState<Form>(DEFAULTS);
  const [text, setText] = useState(() => generateLorem(toSettings(DEFAULTS)));

  const change = (patch: Partial<Form>) => {
    const next = { ...form, ...patch };
    setForm(next);
    setText(generateLorem(toSettings(next)));
  };

  const limit = LOREM_LIMITS[form.unit];
  const requested = toSettings(form).count;
  const stats = useMemo(() => {
    const plain = text.replace(/<[^>]+>/g, '');
    const words = plain.trim() === '' ? 0 : plain.trim().split(/\s+/).length;
    const paragraphs = text === '' ? 0 : form.format === 'html' ? text.split('\n').length : text.split('\n\n').length;
    return { words, characters: plain.length, paragraphs };
  }, [text, form.format]);

  return (
    <div className="stack">
      <Panel title={m.common.options} icon="sliders">
        <div className="stack">
          <div className="row" style={{ gap: 'var(--space-5)', alignItems: 'flex-end' }}>
            <SegmentedControl
              label={t('Make', 'তৈরি করুন')}
              value={form.unit}
              onChange={(unit) => change({ unit, count: String(DEFAULT_COUNT[unit]) })}
              options={[
                { value: 'paragraphs', label: t('Paragraphs', 'অনুচ্ছেদ') },
                { value: 'sentences', label: t('Sentences', 'বাক্য') },
                { value: 'words', label: t('Words', 'শব্দ') }
              ]}
            />
            <NumberField label={t('How many', 'কতগুলো')} value={form.count} min={1} max={limit} step={1} onChange={(count) => change({ count })} hint={t(`1 to ${limit.toLocaleString('en')}`, `১ থেকে ${limit.toLocaleString('en')}`)} />
            <SelectField
              label={t('Format', 'ফরম্যাট')}
              value={form.format}
              onChange={(format) => change({ format })}
              options={[
                { value: 'text', label: t('Plain text', 'সাধারণ লেখা') },
                { value: 'html', label: t('HTML paragraphs (<p>)', 'HTML অনুচ্ছেদ (<p>)') }
              ]}
            />
          </div>
          <div className="row" style={{ gap: 'var(--space-5)' }}>
            <CheckField label={t('Start with “Lorem ipsum dolor sit amet…”', '“Lorem ipsum dolor sit amet…” দিয়ে শুরু করুন')} checked={form.startWithLorem} onChange={(startWithLorem) => change({ startWithLorem })} />
            <Button variant="primary" icon="refresh" onClick={() => change({})}>
              {t('Generate again', 'আবার তৈরি করুন')}
            </Button>
          </div>
        </div>
      </Panel>

      {requested > limit ? <Status kind="warning">{t(`The most this tool makes at once is ${limit.toLocaleString('en')} ${form.unit}, so that is what you see.`, `একবারে সর্বোচ্চ ${limit.toLocaleString('en')}টি তৈরি হয়, তাই ততটাই দেখানো হচ্ছে।`)}</Status> : null}

      <ResultPanel
        title={t('Placeholder text', 'প্লেসহোল্ডার লেখা')}
        value={text}
        language={form.format === 'html' ? 'html' : undefined}
        size="default"
        lineNumbers={false}
        wrap
        filename={form.format === 'html' ? 'lorem-ipsum.html' : 'lorem-ipsum.txt'}
        mime={form.format === 'html' ? 'text/html' : 'text/plain'}
        empty={m.common.noOutput}
      />

      <section aria-label={t('Summary', 'সারাংশ')} className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 8.5rem), 1fr))' }}>
        <Stat label={t('Paragraphs', 'অনুচ্ছেদ')} value={stats.paragraphs.toLocaleString('en')} />
        <Stat label={t('Words', 'শব্দ')} value={stats.words.toLocaleString('en')} />
        <Stat label={t('Characters', 'অক্ষর')} value={stats.characters.toLocaleString('en')} />
      </section>

      <Status kind="info">
        {t(
          'The words come from the classic “Lorem ipsum” vocabulary, which is a scrambled version of a passage by Cicero. The text has no meaning, so readers judge the layout and not the wording. Sentences are put together at random in your browser; nothing is sent anywhere.',
          'শব্দগুলো ক্লাসিক “Lorem ipsum” শব্দভান্ডার থেকে, যা সিসেরোর একটি অংশের এলোমেলো করা রূপ। লেখাটির কোনো অর্থ নেই, তাই পাঠক ভাষা নয়, লেআউট বিচার করেন। বাক্যগুলো আপনার ব্রাউজারে এলোমেলোভাবে সাজানো হয়; কিছুই কোথাও পাঠানো হয় না।'
        )}
      </Status>
    </div>
  );
}
