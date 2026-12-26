'use client';

import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { CheckField, SelectField, TextField } from '@/components/ui/Field';
import { Stat } from '@/components/ui/Misc';
import { Panel } from '@/components/ui/Panel';
import { ResultPanel } from '@/components/ui/Panels';
import { ProblemList } from '@/components/ui/ProblemList';
import { Status } from '@/components/ui/Status';
import { useI18n } from '@/i18n/LocaleProvider';
import { cx } from '@/lib/cx';
import { formatBytes } from '@/lib/format';
import { layerNameProblem } from '@/lib/gen/css-reset';
import {
  type Bilingual,
  buildSnippets,
  DEFAULT_CONFIG,
  fieldKey,
  fieldProblems,
  GROUPS,
  matchingPreset,
  orderedSelection,
  type Param,
  PRESET_ORDER,
  PRESET_SELECTION,
  type PresetId,
  SNIPPETS,
  type SnippetConfig,
  type SnippetDef,
  type SnippetId
} from '@/lib/gen/css-snippets';

/** Asks the browser whether a text is a colour it understands. Outside a browser there is nothing to ask, so the answer is no. */
function browserAcceptsColor(value: string): boolean {
  if (typeof CSS === 'undefined' || typeof CSS.supports !== 'function') return false;
  try {
    return CSS.supports('color', value);
  } catch {
    return false;
  }
}

const ENVIRONMENT = { colorIsValid: browserAcceptsColor };

const PRESET_TEXT: Record<PresetId, { name: Bilingual; about: Bilingual }> = {
  accessibility: {
    name: { en: 'Accessibility', bn: 'অ্যাক্সেসিবিলিটি' },
    about: { en: 'A skip link, text for screen readers only, a clear focus ring and motion timing that respects “reduce motion”.', bn: 'স্কিপ লিংক, শুধু স্ক্রিন রিডারের জন্য লেখা, স্পষ্ট ফোকাস রিং আর “কম নড়াচড়া” মানা অ্যানিমেশন-সময়।' }
  },
  layout: {
    name: { en: 'Layout', bn: 'লেআউট' },
    about: { en: 'Container, centring, card grid, sticky footer, vertical spacing, aspect ratio and text truncation.', bn: 'কন্টেইনার, মাঝখানে আনা, কার্ড-গ্রিড, নিচে থাকা ফুটার, লম্বালম্বি ফাঁক, অনুপাত ও লেখা কাটা।' }
  },
  starter: {
    name: { en: 'Starter kit', bn: 'শুরুর কিট' },
    about: { en: 'What most new pages need: skip link, focus ring, container, spacing, card grid, readable text and smooth scrolling.', bn: 'বেশির ভাগ নতুন পাতার যা লাগে: স্কিপ লিংক, ফোকাস রিং, কন্টেইনার, ফাঁক, কার্ড-গ্রিড, পড়ার উপযোগী লেখা ও মসৃণ স্ক্রল।' }
  },
  all: {
    name: { en: 'Everything', bn: 'সব' },
    about: { en: 'All 19 snippets. Take only what you need: every one stands on its own.', bn: 'সব ১৯টি স্নিপেট। যা লাগে শুধু তা নিন: প্রতিটি নিজে নিজেই চলে।' }
  },
  none: {
    name: { en: 'None', bn: 'কিছুই না' },
    about: { en: 'Nothing selected.', bn: 'কিছুই বাছা নেই।' }
  }
};

/** One setting of a snippet: a text box for names, colours, lengths and numbers, a menu for choices. */
function ParamControl({ param, value, error, onChange }: { param: Param; value: string; error: string | undefined; onChange: (value: string) => void }) {
  const { t } = useI18n();
  const label = t(param.label.en, param.label.bn);
  const hint = param.hint ? t(param.hint.en, param.hint.bn) : undefined;
  if (param.kind === 'choice') {
    return <SelectField label={label} hint={hint} value={value} onChange={onChange} options={param.options.map((o) => ({ value: o.value, label: t(o.label.en, o.label.bn) }))} />;
  }
  return <TextField label={label} hint={hint} value={value} onChange={onChange} mono error={error} inputMode={param.kind === 'number' ? 'decimal' : undefined} />;
}

export default function CssSnippetGenerator() {
  const { m, t } = useI18n();
  const [config, setConfig] = useState<SnippetConfig>(DEFAULT_CONFIG);
  const set = (patch: Partial<SnippetConfig>) => setConfig((c) => ({ ...c, ...patch }));

  const selected = useMemo(() => new Set<SnippetId>(orderedSelection(config.selected)), [config.selected]);
  const result = useMemo(() => buildSnippets(config, ENVIRONMENT), [config]);
  const errors = useMemo(() => fieldProblems(config, ENVIRONMENT), [config]);
  const preset = matchingPreset(config.selected);
  const layerBad = config.layer ? layerNameProblem(config.layerName) : null;

  const toggle = (id: SnippetId, on: boolean) => setConfig((c) => ({ ...c, selected: orderedSelection(on ? [...c.selected, id] : c.selected.filter((x) => x !== id)) }));
  const setValue = (id: SnippetId, paramId: string, text: string) => setConfig((c) => ({ ...c, values: { ...c.values, [id]: { ...(c.values[id] ?? {}), [paramId]: text } } }));

  const bytes = useMemo(() => new TextEncoder().encode(result.css).length, [result.css]);
  const lines = result.css === '' ? 0 : result.css.trimEnd().split('\n').length;

  const card = (def: SnippetDef) => {
    const on = selected.has(def.id);
    return (
      <div key={def.id} className={cx('snippet', on && 'snippet--on')}>
        <CheckField label={<strong>{t(def.title.en, def.title.bn)}</strong>} hint={t(def.description.en, def.description.bn)} checked={on} onChange={(v) => toggle(def.id, v)} />
        {on && def.params.length > 0 ? (
          <fieldset className="snippet__params">
            <legend className="sr-only">{t(`${def.title.en}: settings`, `${def.title.bn}: সেটিং`)}</legend>
            <div className="grid grid--opts grid--start">
              {def.params.map((p) => (
                <ParamControl key={p.id} param={p} value={config.values[def.id]?.[p.id] ?? p.default} error={errors[fieldKey(def.id, p.id)]} onChange={(text) => setValue(def.id, p.id, text)} />
              ))}
            </div>
          </fieldset>
        ) : null}
      </div>
    );
  };

  const visibleProblems = result.problems.filter((p) => p.level !== 'error');

  return (
    <div className="stack">
      <Panel
        title={t('Choose snippets', 'স্নিপেট বেছে নিন')}
        icon="component"
        actions={
          <>
            <Button size="sm" icon="refresh" onClick={() => setConfig(DEFAULT_CONFIG)}>
              {m.common.reset}
            </Button>
            <Button size="sm" icon="eraser" onClick={() => set({ selected: [] })}>
              {m.common.clear}
            </Button>
          </>
        }
      >
        <div className="stack">
          <div className="row" role="group" aria-label={t('Presets', 'প্রিসেট')}>
            {PRESET_ORDER.map((id) => (
              <Button key={id} variant={preset === id ? 'primary' : 'secondary'} aria-pressed={preset === id} onClick={() => set({ selected: PRESET_SELECTION[id] })}>
                {t(PRESET_TEXT[id].name.en, PRESET_TEXT[id].name.bn)}
              </Button>
            ))}
          </div>
          <p style={{ margin: 0, fontSize: 'var(--fs-sm)', color: 'var(--text-dim)' }} aria-live="polite">
            {preset ? t(PRESET_TEXT[preset].about.en, PRESET_TEXT[preset].about.bn) : t(`${selected.size} of ${SNIPPETS.length} selected. Pick a preset to start over from one.`, `${SNIPPETS.length}টির মধ্যে ${selected.size}টি বাছা হয়েছে। আবার প্রিসেট থেকে শুরু করতে একটি বেছে নিন।`)}
          </p>
          <div className="snippets">
            {GROUPS.map((group) => (
              <fieldset key={group.id} className="snippets__group">
                <legend>{t(group.title.en, group.title.bn)}</legend>
                {SNIPPETS.filter((s) => s.group === group.id).map(card)}
              </fieldset>
            ))}
          </div>
        </div>
      </Panel>

      <Panel title={t('Output', 'আউটপুট')} icon="sliders">
        <div className="stack">
          <CheckField
            label={<strong>{t('Explain each snippet with a comment', 'প্রতিটি স্নিপেটের ওপরে মন্তব্য')}</strong>}
            hint={t('A short comment above each snippet says what it does and what it needs from your HTML.', 'প্রতিটি স্নিপেটের ওপরে ছোট মন্তব্য থাকে: এটি কী করে আর আপনার HTML থেকে কী চায়।')}
            checked={config.comments && !config.minify}
            disabled={config.minify}
            onChange={(comments) => set({ comments })}
          />
          <CheckField
            label={<strong>{t('Put it in a cascade layer', 'ক্যাসকেড লেয়ারে রাখুন')}</strong>}
            hint={t('Wraps everything in @layer, so styles of your own win over it no matter how specific the selectors are. Browsers from before 2022 do not understand @layer and would skip all of it.', 'সবকিছু @layer-এ মুড়ে দেয়, ফলে সিলেক্টর যত নির্দিষ্টই হোক আপনার নিজের স্টাইল জেতে। ২০২২-এর আগের ব্রাউজার @layer বোঝে না, সবই বাদ দেবে।')}
            checked={config.layer}
            onChange={(layer) => set({ layer })}
          />
          {config.layer ? (
            <TextField
              label={t('Layer name', 'লেয়ারের নাম')}
              hint={t('Letters, digits, hyphens and underscores. A dot makes a sub-layer, as in base.utilities.', 'অক্ষর, সংখ্যা, হাইফেন ও আন্ডারস্কোর। ডট দিলে উপ-লেয়ার হয়, যেমন base.utilities।')}
              value={config.layerName}
              onChange={(layerName) => set({ layerName })}
              mono
              error={layerBad ?? undefined}
            />
          ) : null}
          <CheckField label={<strong>{t('Minify', 'মিনিফাই')}</strong>} hint={t('One line, no comments.', 'এক লাইন, মন্তব্য নেই।')} checked={config.minify} onChange={(minify) => set({ minify })} />
        </div>
      </Panel>

      <ProblemList
        problems={visibleProblems}
        titles={{ error: t('Fix this first', 'আগে এটি ঠিক করুন'), warning: t('Worth a second look', 'আরেকবার দেখুন'), info: t('Good to know', 'জেনে রাখুন') }}
        lineLabel={(n) => t(`Line ${n}`, `লাইন ${n}`)}
      />

      <ResultPanel
        title="snippets.css"
        icon="file-code"
        value={result.css}
        language="css"
        filename="snippets.css"
        mime="text/css"
        size="auto"
        wrap
        lineNumbers={false}
        empty={selected.size === 0 ? t('Pick a preset or tick at least one snippet to see the CSS.', 'CSS দেখতে একটি প্রিসেট বা অন্তত একটি স্নিপেট বেছে নিন।') : t('Fix the problem above to see the CSS.', 'CSS দেখতে ওপরের সমস্যাটি ঠিক করুন।')}
        footer={t('Save it as a file, or paste it into a <style> element. Try it with your own HTML before you rely on it.', 'ফাইল হিসেবে রাখুন, বা <style> এলিমেন্টে বসান। ভরসা করার আগে নিজের HTML দিয়ে চালিয়ে দেখুন।')}
      />

      <ResultPanel
        title={t('HTML to go with it', 'সঙ্গের HTML')}
        copyLabel={t('Copy HTML', 'HTML কপি')}
        icon="code-xml"
        value={result.markup}
        language="html"
        filename="snippets-example.html"
        mime="text/html"
        size="auto"
        className="codeout--compact"
        lineNumbers={false}
        empty={result.ok ? t('The snippets you chose need no extra HTML: they style elements that are already on the page.', 'আপনার বাছা স্নিপেটগুলোর জন্য বাড়তি HTML লাগে না: এগুলো পাতার বিদ্যমান এলিমেন্টকেই সাজায়।') : t('Fix the problem above to see the HTML.', 'HTML দেখতে ওপরের সমস্যাটি ঠিক করুন।')}
        footer={t('Examples to copy from, not a page: the … stands for your own content.', 'কপি করার মতো উদাহরণ, পুরো পাতা নয়: … মানে আপনার নিজের কনটেন্ট।')}
      />

      <section aria-label={t('Summary', 'সারাংশ')} className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 8.5rem), 1fr))' }}>
        <Stat label={t('Snippets', 'স্নিপেট')} value={result.ok ? String(result.count) : '–'} />
        <Stat label={t('Rules', 'নিয়ম')} value={result.ok ? String(result.rules) : '–'} />
        <Stat label={t('Lines', 'লাইন')} value={result.ok ? String(lines) : '–'} />
        <Stat label={t('Size', 'আকার')} value={result.ok ? formatBytes(bytes) : '–'} />
      </section>

      <Status kind="info">
        {t(
          'Nothing you type leaves your browser. Every name, colour and length is checked before it is written into the CSS, so a value cannot add rules of its own.',
          'আপনার লেখা কিছুই ব্রাউজারের বাইরে যায় না। প্রতিটি নাম, রং ও মাপ CSS-এ বসার আগে যাচাই হয়, তাই কোনো মান নিজে থেকে নতুন নিয়ম যোগ করতে পারে না।'
        )}
      </Status>
    </div>
  );
}
