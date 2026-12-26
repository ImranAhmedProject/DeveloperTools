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
import { formatBytes } from '@/lib/format';
import { addressProblem, buildHtml, COMMON_LANGUAGES, DEFAULT_HTML, describeLanguage, type Direction, type HtmlConfig, type Indent, type ScriptKind, type Structure, themeColorProblem } from '@/lib/gen/html-boilerplate';

/** The text boxes Clear empties. Switches and addresses stay as they are. */
const BLANK_TEXT: Pick<HtmlConfig, 'title' | 'description' | 'themeColor'> = { title: '', description: '', themeColor: '' };

/** "Favicon: enter the file’s address." becomes "Enter the file’s address." for the message under the field that already says “Favicon”. */
function fieldAddressError(label: string, value: string): string | undefined {
  const problem = addressProblem(label, value);
  if (!problem) return undefined;
  const text = problem.startsWith(`${label}: `) ? problem.slice(label.length + 2) : problem;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export default function HtmlBoilerplateGenerator() {
  const { locale, m, t } = useI18n();
  const displayIn = locale === 'bn' ? 'bn' : 'en';
  const [config, setConfig] = useState<HtmlConfig>(DEFAULT_HTML);
  const set = (patch: Partial<HtmlConfig>) => setConfig((c) => ({ ...c, ...patch }));
  const result = useMemo(() => buildHtml(config, displayIn), [config, displayIn]);
  const language = result.language;

  const languageChoices = useMemo(() => COMMON_LANGUAGES.map((code) => ({ code, name: describeLanguage(code, displayIn).name })), [displayIn]);

  const bytes = useMemo(() => new TextEncoder().encode(result.html).length, [result.html]);
  const lines = result.html === '' ? 0 : result.html.trimEnd().split('\n').length;

  const titleBad = config.title.trim() === '';
  const colorBad = themeColorProblem(config.themeColor);

  const languageHint = language.tag && language.name ? (
    <>
      {language.name}
      {language.rtl ? ` · ${t('written right to left', 'ডান থেকে বামে লেখা হয়')}` : ''}
    </>
  ) : (
    t('A short code such as en, bn or ar. Add a region if it matters: en-GB, bn-BD.', 'একটি ছোট কোড, যেমন en, bn বা ar। দরকার হলে অঞ্চলও দিন: en-GB, bn-BD।')
  );

  return (
    <div className="stack">
      <Panel
        title={t('The page', 'পাতা')}
        icon="file-code"
        actions={
          <>
            <Button size="sm" icon="refresh" onClick={() => setConfig(DEFAULT_HTML)}>
              {m.common.reset}
            </Button>
            <Button size="sm" icon="eraser" onClick={() => set(BLANK_TEXT)}>
              {m.common.clear}
            </Button>
          </>
        }
      >
        <div className="stack">
          <div className="grid grid--2 grid--start">
            <TextField
              label={t('Title', 'শিরোনাম')}
              hint={t('Names the browser tab, bookmarks and search results. It is also used as the first heading.', 'ব্রাউজারের ট্যাব, বুকমার্ক ও সার্চ ফলাফলের নাম। প্রথম শিরোনাম হিসেবেও এটি বসে।')}
              value={config.title}
              onChange={(title) => set({ title })}
              error={titleBad ? t('Enter a title.', 'একটি শিরোনাম লিখুন।') : undefined}
            />
            <TextField
              label={t('Language', 'ভাষা')}
              hint={languageHint}
              value={config.lang}
              onChange={(lang) => set({ lang })}
              mono
              list="html-boilerplate-languages"
              error={language.problem ?? undefined}
            />
          </div>
          <datalist id="html-boilerplate-languages">
            {languageChoices.map(({ code, name }) => (
              <option key={code} value={code}>
                {name ?? code}
              </option>
            ))}
          </datalist>
          <TextField
            label={t('Description', 'বিবরণ')}
            hint={t('Optional. Search engines may show it under the title, and sometimes write their own text instead.', 'ঐচ্ছিক। সার্চ ইঞ্জিন এটি শিরোনামের নিচে দেখাতে পারে, আবার কখনো নিজেরাই অন্য লেখা বানায়।')}
            value={config.description}
            onChange={(description) => set({ description })}
          />
          <div className="grid grid--2 grid--start">
            <SelectField
              label={t('Text direction', 'লেখার দিক')}
              hint={t('Automatic adds dir="rtl" only for languages written right to left, such as Arabic, Hebrew, Persian and Urdu.', 'স্বয়ংক্রিয় অবস্থায় dir="rtl" বসে শুধু ডান থেকে বামে লেখা ভাষায়, যেমন আরবি, হিব্রু, ফার্সি ও উর্দু।')}
              value={config.dir}
              onChange={(dir: Direction) => set({ dir })}
              options={[
                { value: 'auto', label: t('Automatic, from the language', 'স্বয়ংক্রিয়, ভাষা দেখে') },
                { value: 'ltr', label: t('Left to right', 'বাম থেকে ডানে') },
                { value: 'rtl', label: t('Right to left', 'ডান থেকে বামে') }
              ]}
            />
            <TextField
              label={t('Theme colour', 'থিমের রঙ')}
              hint={t('Optional. Colours the browser toolbar on some phones. A hex colour such as #0f172a.', 'ঐচ্ছিক। কিছু ফোনে ব্রাউজারের টুলবারে এই রঙ লাগে। হেক্স রঙ, যেমন #0f172a।')}
              value={config.themeColor}
              onChange={(themeColor) => set({ themeColor })}
              mono
              placeholder="#0f172a"
              error={colorBad ?? undefined}
            />
          </div>
        </div>
      </Panel>

      <Panel title={t('Layout', 'গড়ন')} icon="layout-template">
        <div className="grid grid--2 grid--start">
          <SelectField
            label={t('Page structure', 'পাতার কাঠামো')}
            hint={
              config.structure === 'semantic'
                ? t('A skip link, a header with navigation, a main area and a footer. Screen-reader users can jump straight to the part they want.', 'একটি স্কিপ লিংক, নেভিগেশনসহ হেডার, মূল অংশ ও ফুটার। স্ক্রিন-রিডার ব্যবহারকারী সরাসরি দরকারি অংশে যেতে পারেন।')
                : t('Only a heading inside the body. Good for a quick test, or when you build the layout yourself.', 'বডির ভেতরে শুধু একটি শিরোনাম। দ্রুত পরীক্ষার জন্য ভালো, অথবা যখন গড়ন আপনি নিজে বানাবেন।')
            }
            value={config.structure}
            onChange={(structure: Structure) => set({ structure })}
            options={[
              { value: 'semantic', label: t('Semantic layout', 'অর্থবহ গড়ন') },
              { value: 'minimal', label: t('Heading only', 'শুধু শিরোনাম') }
            ]}
          />
          <SelectField
            label={t('Indentation', 'ইনডেন্টেশন')}
            value={config.indent}
            onChange={(indent: Indent) => set({ indent })}
            options={[
              { value: '2', label: t('2 spaces', '২টি স্পেস') },
              { value: '4', label: t('4 spaces', '৪টি স্পেস') },
              { value: 'tab', label: t('Tab', 'ট্যাব') }
            ]}
          />
        </div>
      </Panel>

      <Panel title={t('What the page links to', 'পাতা কী কী যুক্ত করে')} icon="link">
        <div className="stack">
          <CheckField
            label={<strong>{t('Viewport tag', 'ভিউপোর্ট ট্যাগ')}</strong>}
            hint={t('Makes phones use their real screen width. Turn it off only if you want phones to show a shrunken desktop page.', 'ফোনকে তার আসল পর্দার প্রস্থ ব্যবহার করতে বলে। বন্ধ করবেন শুধু যদি ফোনে ছোট করা ডেস্কটপ পাতা দেখাতে চান।')}
            checked={config.viewport}
            onChange={(viewport) => set({ viewport })}
          />
          <CheckField label={<strong>{t('Favicon', 'ফেভিকন')}</strong>} hint={t('The small icon in the browser tab.', 'ব্রাউজারের ট্যাবে থাকা ছোট আইকন।')} checked={config.favicon} onChange={(favicon) => set({ favicon })} />
          {config.favicon ? (
            <TextField
              label={t('Favicon address', 'ফেভিকনের ঠিকানা')}
              hint={t('A path that starts with / is counted from the root of your site.', '/ দিয়ে শুরু হওয়া পাথ আপনার সাইটের মূল ফোল্ডার থেকে গোনা হয়।')}
              value={config.faviconPath}
              onChange={(faviconPath) => set({ faviconPath })}
              mono
              error={fieldAddressError('Favicon', config.faviconPath)}
            />
          ) : null}
          <CheckField label={<strong>{t('Style sheet', 'স্টাইল-শিট')}</strong>} hint={t('Links your CSS file. If you use a reset, load it before your own CSS.', 'আপনার CSS ফাইল যুক্ত করে। রিসেট ব্যবহার করলে সেটি আপনার নিজের CSS-এর আগে লোড করুন।')} checked={config.stylesheet} onChange={(stylesheet) => set({ stylesheet })} />
          {config.stylesheet ? (
            <TextField label={t('Style sheet address', 'স্টাইল-শিটের ঠিকানা')} value={config.stylesheetPath} onChange={(stylesheetPath) => set({ stylesheetPath })} mono error={fieldAddressError('Style sheet', config.stylesheetPath)} />
          ) : null}
          <CheckField
            label={<strong>{t('Script', 'স্ক্রিপ্ট')}</strong>}
            hint={t('Loaded so that it never blocks the page: a classic script gets defer, and a module is always deferred.', 'এমনভাবে লোড হয় যাতে পাতা আটকে না যায়: সাধারণ স্ক্রিপ্টে defer বসে, আর মডিউল সবসময়ই defer হয়।')}
            checked={config.script}
            onChange={(script) => set({ script })}
          />
          {config.script ? (
            <div className="grid grid--2 grid--start">
              <TextField label={t('Script address', 'স্ক্রিপ্টের ঠিকানা')} value={config.scriptPath} onChange={(scriptPath) => set({ scriptPath })} mono error={fieldAddressError('Script', config.scriptPath)} />
              <SelectField
                label={t('Script type', 'স্ক্রিপ্টের ধরন')}
                hint={t('A module can use import and export.', 'মডিউলে import ও export ব্যবহার করা যায়।')}
                value={config.scriptKind}
                onChange={(scriptKind: ScriptKind) => set({ scriptKind })}
                options={[
                  { value: 'classic', label: t('Classic, with defer', 'সাধারণ, defer সহ') },
                  { value: 'module', label: t('Module', 'মডিউল') }
                ]}
              />
            </div>
          ) : null}
        </div>
      </Panel>

      <ProblemList
        problems={result.problems}
        titles={{ error: t('Fix this first', 'আগে এটি ঠিক করুন'), warning: t('Worth a second look', 'আরেকবার দেখুন'), info: t('Good to know', 'জেনে রাখুন') }}
        lineLabel={(n) => t(`Line ${n}`, `লাইন ${n}`)}
      />

      <ResultPanel
        title="index.html"
        icon="file-code"
        value={result.html}
        language="html"
        filename="index.html"
        mime="text/html"
        size="auto"
        empty={t('Fix the problem above to see the file.', 'ফাইল দেখতে ওপরের সমস্যাটি ঠিক করুন।')}
        footer={t('Save it as index.html, or under any name your server opens.', 'index.html নামে সংরক্ষণ করুন, অথবা আপনার সার্ভার যে নামে খোলে সেই নামে।')}
      />

      <section aria-label={t('Summary', 'সারাংশ')} className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 8.5rem), 1fr))' }}>
        <Stat label={t('Lines', 'লাইন')} value={result.ok ? String(lines) : '–'} />
        <Stat label={t('Size', 'আকার')} value={result.ok ? formatBytes(bytes) : '–'} />
        <Stat label={t('dir attribute', 'dir অ্যাট্রিবিউট')} value={result.ok ? (result.dirAttribute ?? t('none', 'নেই')) : '–'} />
      </section>

      <Status kind="info">
        {t(
          'Everything you type is escaped before it goes into the file, so a title such as <b>Hi</b> is written as text and cannot add markup. Nothing leaves your browser.',
          'আপনার লেখা সবকিছু ফাইলে বসার আগে escape করা হয়, তাই <b>Hi</b>-এর মতো শিরোনাম লেখা হিসেবেই বসে, মার্কআপ যোগ করতে পারে না। কিছুই আপনার ব্রাউজারের বাইরে যায় না।'
        )}
      </Status>
    </div>
  );
}
