'use client';

import { useDeferredValue, useMemo, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { CheckField, NumberField, SelectField, TextField } from '@/components/ui/Field';
import { Stat } from '@/components/ui/Misc';
import { Panel } from '@/components/ui/Panel';
import { ResultPanel } from '@/components/ui/Panels';
import { ProblemList } from '@/components/ui/ProblemList';
import { SandboxFrame } from '@/components/ui/SandboxFrame';
import { Status } from '@/components/ui/Status';
import { useI18n } from '@/i18n/LocaleProvider';
import { formatBytes } from '@/lib/format';
import { buildReset, DEFAULT_RESET, layerNameProblem, type ListMode, matchingPreset, parseLineHeight, type PresetId, PRESETS, type ResetConfig, TOGGLES, type ToggleId } from '@/lib/gen/css-reset';
import { previewDocument, RESET_SAMPLE_BODY, RESET_SAMPLE_CSS } from '@/lib/gen/preview-document';

const BLANK: ResetConfig = {
  ...PRESETS.minimal,
  boxSizing: false,
  margins: false,
  lists: 'keep'
};

const PRESET_TEXT: Record<PresetId, { name: { en: string; bn: string }; about: { en: string; bn: string } }> = {
  modern: {
    name: { en: 'Modern', bn: 'আধুনিক' },
    about: { en: 'What most new projects want: border-box sizing, no default margins, responsive media, form controls that use your font, and a hidden attribute that works.', bn: 'বেশির ভাগ নতুন প্রজেক্টের যা লাগে: বর্ডার-বক্স মাপ, ডিফল্ট মার্জিন নেই, রেসপনসিভ মিডিয়া, পাতার ফন্টের ফর্ম-ঘর, আর কার্যকর hidden অ্যাট্রিবিউট।' }
  },
  minimal: {
    name: { en: 'Minimal', bn: 'সংক্ষিপ্ত' },
    about: { en: 'Two rules only: border-box sizing and no default margins.', bn: 'মাত্র দুটি নিয়ম: বর্ডার-বক্স মাপ আর ডিফল্ট মার্জিন নেই।' }
  },
  classic: {
    name: { en: 'Classic', bn: 'ক্লাসিক' },
    about: { en: 'A blank slate: Modern plus plain headings, tidy tables, bullet-free lists, a full-height page, an isolated app root and reduced motion.', bn: 'সাদা খাতা: আধুনিকের সঙ্গে সাদামাটা শিরোনাম, গোছানো টেবিল, বুলেটহীন তালিকা, পুরো উচ্চতার পাতা, আলাদা অ্যাপ-রুট ও কম নড়াচড়া।' }
  }
};

export default function CssResetGenerator() {
  const { m, t } = useI18n();
  const [config, setConfig] = useState<ResetConfig>(DEFAULT_RESET);
  const set = (patch: Partial<ResetConfig>) => setConfig((c) => ({ ...c, ...patch }));
  const result = useMemo(() => buildReset(config), [config]);
  const preset = matchingPreset(config);

  const lineHeightBad = config.body && parseLineHeight(config.lineHeight) === null;
  const layerBad = config.layer ? layerNameProblem(config.layerName) : null;

  const bytes = useMemo(() => new TextEncoder().encode(result.css).length, [result.css]);
  const lines = result.css === '' ? 0 : result.css.trimEnd().split('\n').length;

  // The preview frames reload whenever their text changes, so they follow the text a moment late instead of on every key press.
  const deferred = useDeferredValue(result.ok ? result.readable : '');
  const before = useMemo(() => previewDocument({ styles: [RESET_SAMPLE_CSS], body: RESET_SAMPLE_BODY }), []);
  const after = useMemo(() => previewDocument({ styles: deferred === '' ? [RESET_SAMPLE_CSS] : [deferred, RESET_SAMPLE_CSS], body: RESET_SAMPLE_BODY }), [deferred]);

  const toggleHint = (id: ToggleId, on: boolean) => {
    const info = TOGGLES.find((x) => x.id === id);
    if (!info) return null;
    return (
      <>
        {t(info.why.en, info.why.bn)}
        {on && info.caution ? <span className="check__caution">{t(info.caution.en, info.caution.bn)}</span> : null}
      </>
    );
  };

  const toggle = (id: ToggleId) => {
    const info = TOGGLES.find((x) => x.id === id);
    if (!info) return null;
    return <CheckField key={id} label={<strong>{t(info.title.en, info.title.bn)}</strong>} hint={toggleHint(id, config[id])} checked={config[id]} onChange={(v) => set({ [id]: v } as Partial<ResetConfig>)} />;
  };

  return (
    <div className="stack">
      <Panel
        title={t('Start from', 'যা থেকে শুরু করবেন')}
        icon="wand"
        actions={
          <>
            <Button size="sm" icon="refresh" onClick={() => setConfig(DEFAULT_RESET)}>
              {m.common.reset}
            </Button>
            <Button size="sm" icon="eraser" onClick={() => setConfig({ ...config, ...BLANK })}>
              {m.common.clear}
            </Button>
          </>
        }
      >
        <div className="stack">
          <div className="row" role="group" aria-label={t('Presets', 'প্রিসেট')}>
            {(Object.keys(PRESETS) as PresetId[]).map((id) => (
              <Button key={id} variant={preset === id ? 'primary' : 'secondary'} aria-pressed={preset === id} onClick={() => setConfig((c) => ({ ...PRESETS[id], layer: c.layer, layerName: c.layerName, comments: c.comments, minify: c.minify, lineHeight: c.lineHeight }))}>
                {t(PRESET_TEXT[id].name.en, PRESET_TEXT[id].name.bn)}
              </Button>
            ))}
          </div>
          <p style={{ margin: 0, fontSize: 'var(--fs-sm)', color: 'var(--text-dim)' }}>
            {preset ? t(PRESET_TEXT[preset].about.en, PRESET_TEXT[preset].about.bn) : t('Custom: you changed the switches below. Pick a preset to start over from one.', 'নিজস্ব: আপনি নিচের সুইচ বদলেছেন। আবার প্রিসেট থেকে শুরু করতে একটি বেছে নিন।')}
          </p>
        </div>
      </Panel>

      <Panel title={t('What to include', 'কী কী থাকবে')} icon="list-checks">
        <div className="stack">
          {toggle('boxSizing')}
          {toggle('margins')}
          <SelectField
            label={t('Lists', 'তালিকা')}
            hint={t('Bullets, numbers and indentation of ul and ol.', 'ul ও ol-এর বুলেট, সংখ্যা ও ভেতরের ফাঁক।')}
            value={config.lists}
            onChange={(lists: ListMode) => set({ lists })}
            options={[
              { value: 'keep', label: t('Leave lists alone', 'তালিকা যেমন আছে থাকুক') },
              { value: 'role', label: t('Only lists marked role="list"', 'শুধু role="list" দেওয়া তালিকা') },
              { value: 'all', label: t('Every list', 'প্রতিটি তালিকা') }
            ]}
          />
          {toggle('body')}
          {config.body ? (
            <NumberField
              label={t('Line height', 'লাইন-উচ্চতা')}
              hint={t('A plain number from 1 to 3. 1.5 suits most text.', '১ থেকে ৩-এর মধ্যে একটি সাধারণ সংখ্যা। বেশির ভাগ লেখায় ১.৫ ভালো।')}
              value={config.lineHeight}
              onChange={(lineHeight) => set({ lineHeight })}
              step="0.05"
              min="1"
              max="3"
              error={lineHeightBad ? t('Enter a number from 1 to 3, without a unit.', '১ থেকে ৩-এর মধ্যে একটি সংখ্যা দিন, একক ছাড়া।') : undefined}
            />
          ) : null}
          {toggle('fullHeight')}
          {toggle('textSizeAdjust')}
          {toggle('media')}
          {toggle('formFonts')}
          {toggle('textWrap')}
          {toggle('headings')}
          {toggle('tables')}
          {toggle('links')}
          {toggle('hidden')}
          {toggle('isolation')}
          {toggle('reducedMotion')}
          {toggle('smoothing')}
        </div>
      </Panel>

      <Panel title={t('Output', 'আউটপুট')} icon="sliders">
        <div className="stack">
          <CheckField
            label={<strong>{t('Put it in a cascade layer', 'ক্যাসকেড লেয়ারে রাখুন')}</strong>}
            hint={t('Wraps the reset in @layer, so any style of your own wins over it no matter how specific the selectors are. Browsers from before 2022 do not understand @layer and would skip the whole reset.', 'রিসেটকে @layer-এ মুড়ে দেয়, ফলে সিলেক্টর যত নির্দিষ্টই হোক আপনার নিজের স্টাইল সবসময় এর ওপরে জেতে। ২০২২-এর আগের ব্রাউজার @layer বোঝে না, পুরো রিসেটই বাদ দেবে।')}
            checked={config.layer}
            onChange={(layer) => set({ layer })}
          />
          {config.layer ? (
            <TextField
              label={t('Layer name', 'লেয়ারের নাম')}
              hint={t('Letters, digits, hyphens and underscores. A dot makes a sub-layer, as in base.reset.', 'অক্ষর, সংখ্যা, হাইফেন ও আন্ডারস্কোর। ডট দিলে উপ-লেয়ার হয়, যেমন base.reset।')}
              value={config.layerName}
              onChange={(layerName) => set({ layerName })}
              mono
              spellCheck={false}
              error={layerBad ?? undefined}
            />
          ) : null}
          <CheckField label={<strong>{t('Explain each rule with a comment', 'প্রতিটি নিয়মের পাশে মন্তব্য')}</strong>} checked={config.comments && !config.minify} disabled={config.minify} onChange={(comments) => set({ comments })} />
          <CheckField label={<strong>{t('Minify', 'মিনিফাই')}</strong>} hint={t('One line, no comments. The readable version is still what the preview uses.', 'এক লাইন, মন্তব্য নেই। প্রিভিউ তবুও পড়ার উপযোগী সংস্করণই ব্যবহার করে।')} checked={config.minify} onChange={(minify) => set({ minify })} />
        </div>
      </Panel>

      <ProblemList
        problems={result.problems}
        titles={{ error: t('Fix this first', 'আগে এটি ঠিক করুন'), warning: t('Worth a second look', 'আরেকবার দেখুন'), info: t('Good to know', 'জেনে রাখুন') }}
        lineLabel={(n) => t(`Line ${n}`, `লাইন ${n}`)}
      />

      <ResultPanel
        title="reset.css"
        icon="file-code"
        value={result.css}
        language="css"
        filename="reset.css"
        mime="text/css"
        size="auto"
        wrap
        lineNumbers={false}
        empty={t('Fix the problem above to see the file.', 'ফাইল দেখতে ওপরের সমস্যাটি ঠিক করুন।')}
        footer={t('Load this file first, before your own style sheets.', 'এই ফাইলটি সবার আগে লোড করুন, আপনার নিজের স্টাইল-শিটের আগে।')}
      />

      <section aria-label={t('Summary', 'সারাংশ')} className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 8.5rem), 1fr))' }}>
        <Stat label={t('Rules', 'নিয়ম')} value={result.ok ? String(result.rules) : '–'} />
        <Stat label={t('Lines', 'লাইন')} value={result.ok ? String(lines) : '–'} />
        <Stat label={t('Size', 'আকার')} value={result.ok ? formatBytes(bytes) : '–'} />
      </section>

      <Panel title={t('Preview', 'প্রিভিউ')} icon="eye">
        <div className="stack">
          <div className="preview-pair">
            <div>
              <p className="preview-pair__label">{t('Browser defaults', 'ব্রাউজারের ডিফল্ট')}</p>
              <SandboxFrame html={before} title={t('Sample page with the browser’s default styles', 'ব্রাউজারের ডিফল্ট স্টাইলে নমুনা পাতা')} height={380} />
            </div>
            <div>
              <p className="preview-pair__label">{t('With your reset', 'আপনার রিসেটসহ')}</p>
              <SandboxFrame html={after} title={t('The same sample page with your reset applied', 'আপনার রিসেটসহ একই নমুনা পাতা')} height={380} />
            </div>
          </div>
          <Status kind="info">
            {t(
              'The sample page has a box with width: 100% plus padding and a border, a very long word, lists, a wide image, a table, form controls and a box that has the hidden attribute while its own CSS says display: flex. The frames are sandboxed: no script runs in them and nothing leaves your browser.',
              'নমুনা পাতায় আছে padding ও border সহ width: 100% বক্স, খুব লম্বা একটি শব্দ, তালিকা, চওড়া ছবি, টেবিল, ফর্মের ঘর, আর hidden অ্যাট্রিবিউট দেওয়া একটি বক্স যার নিজের CSS-এ display: flex। ফ্রেমগুলো স্যান্ডবক্সে: এতে কোনো স্ক্রিপ্ট চলে না এবং কিছুই আপনার ব্রাউজারের বাইরে যায় না।'
            )}
          </Status>
        </div>
      </Panel>
    </div>
  );
}
