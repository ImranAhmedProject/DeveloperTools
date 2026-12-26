'use client';

import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { CopyButton } from '@/components/ui/CopyButton';
import { SegmentedControl, SelectField, TextField } from '@/components/ui/Field';
import { Stat } from '@/components/ui/Misc';
import { Panel } from '@/components/ui/Panel';
import { EditorPanel, ResultPanel } from '@/components/ui/Panels';
import { ProblemList } from '@/components/ui/ProblemList';
import { Status } from '@/components/ui/Status';
import { useI18n } from '@/i18n/LocaleProvider';
import type { Problem } from '@/lib/web/problems';
import { CHANGE_FREQUENCIES, MAX_SITEMAP_BYTES, MAX_SITEMAP_URLS, buildIndex, buildUrlset, isoDate, parseEntries, type ChangeFreq } from '@/lib/web/sitemap';

type Mode = 'sitemap' | 'index';

interface Form {
  mode: Mode;
  base: string;
  list: string;
  lastmod: string;
  changefreq: ChangeFreq | '';
  priority: string;
}

const SAMPLE_PAGES = ['# One address per line. A date after an address is optional.', 'https://example.com/', '/about', '/blog/hello-world 2026-12-01', '/contact'].join('\n');
const SAMPLE_INDEX = ['/sitemap-pages.xml 2026-12-01', '/sitemap-posts.xml'].join('\n');
const SAMPLE: Form = { mode: 'sitemap', base: 'https://example.com', list: SAMPLE_PAGES, lastmod: '', changefreq: '', priority: '' };

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1_048_576) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1_048_576).toFixed(1)} MB`;
}

export default function SitemapGenerator() {
  const { m, t } = useI18n();
  const [form, setForm] = useState<Form>(SAMPLE);
  const [today] = useState(() => isoDate(new Date()));
  const set = (patch: Partial<Form>) => setForm((f) => ({ ...f, ...patch }));

  const parsed = useMemo(() => parseEntries(form.list, form.base, today), [form.list, form.base, today]);
  const built = useMemo(
    () => (form.mode === 'sitemap' ? buildUrlset(parsed.entries, { lastmod: form.lastmod, changefreq: form.changefreq, priority: form.priority }) : buildIndex(parsed.entries, { lastmod: form.lastmod })),
    [form.mode, form.lastmod, form.changefreq, form.priority, parsed.entries],
  );

  const empty = form.list.replace(/^\s*#.*$/gm, '').trim() === '';
  const problems: Problem[] = useMemo(() => [...parsed.problems, ...(empty ? [] : built.problems)], [parsed.problems, built.problems, empty]);
  const errorLine = problems.find((p) => p.level === 'error' && p.line !== undefined)?.line ?? null;

  const origin = useMemo(() => {
    try {
      return new URL(form.base.trim() || (parsed.entries[0]?.loc ?? '')).origin;
    } catch {
      return null;
    }
  }, [form.base, parsed.entries]);
  const fileName = form.mode === 'sitemap' ? 'sitemap.xml' : 'sitemap-index.xml';
  const robotsLine = origin ? `Sitemap: ${origin}/${fileName}` : '';

  return (
    <div className="stack">
      <Panel
        title={m.common.options}
        icon="sliders"
        actions={
          <>
            <Button size="sm" icon="refresh" onClick={() => setForm(SAMPLE)}>
              {m.common.reset}
            </Button>
            <Button size="sm" icon="eraser" onClick={() => set({ list: '', lastmod: '', changefreq: '', priority: '' })}>
              {m.common.clear}
            </Button>
          </>
        }
      >
        <div className="stack">
          <div className="row" style={{ gap: 'var(--space-5)', alignItems: 'flex-end' }}>
            <SegmentedControl
              label={t('File type', 'ফাইলের ধরন')}
              value={form.mode}
              onChange={(mode) => set({ mode, list: form.list.trim() === '' || form.list === (form.mode === 'sitemap' ? SAMPLE_PAGES : SAMPLE_INDEX) ? (mode === 'sitemap' ? SAMPLE_PAGES : SAMPLE_INDEX) : form.list })}
              options={[
                { value: 'sitemap', label: t('Sitemap (pages)', 'Sitemap (পেজ)') },
                { value: 'index', label: t('Sitemap index (sitemaps)', 'Sitemap index (সাইটম্যাপ)') },
              ]}
            />
          </div>
          <div className="grid grid--2" style={{ alignItems: 'start' }}>
            <TextField
              label={t('Site address', 'সাইটের ঠিকানা')}
              hint={t('Used to complete paths such as /about. Leave empty if every line is a full address.', '/about-এর মতো পাথ সম্পূর্ণ করতে ব্যবহৃত হয়। প্রতিটি লাইন পূর্ণ ঠিকানা হলে খালি রাখুন।')}
              value={form.base}
              onChange={(base) => set({ base })}
              mono
              spellCheck={false}
              placeholder="https://example.com"
            />
            <div className="stack">
              <TextField
                label={t('Default date (optional)', 'ডিফল্ট তারিখ (ঐচ্ছিক)')}
                hint={t('YYYY-MM-DD, for lines that have no date. Empty means no date.', 'যেসব লাইনে তারিখ নেই তাদের জন্য YYYY-MM-DD। খালি মানে তারিখ নেই।')}
                value={form.lastmod}
                onChange={(lastmod) => set({ lastmod })}
                mono
                spellCheck={false}
                placeholder={today}
              />
              <div className="row">
                <Button size="sm" onClick={() => set({ lastmod: today })}>
                  {t('Use today’s date', 'আজকের তারিখ দিন')}
                </Button>
              </div>
            </div>
          </div>
          {form.mode === 'sitemap' ? (
            <div className="grid grid--opts">
              <SelectField
                label={t('Change frequency (optional)', 'পরিবর্তনের হার (ঐচ্ছিক)')}
                hint={t('Google ignores this value.', 'Google এই মান উপেক্ষা করে।')}
                value={form.changefreq}
                onChange={(changefreq) => set({ changefreq: changefreq as ChangeFreq | '' })}
                options={[{ value: '', label: t('Leave out', 'বাদ দিন') }, ...CHANGE_FREQUENCIES.map((f) => ({ value: f, label: f }))]}
              />
              <TextField
                label={t('Priority (optional)', 'অগ্রাধিকার (ঐচ্ছিক)')}
                hint={t('0.0 to 1.0. Google ignores this value.', '০.০ থেকে ১.০। Google এই মান উপেক্ষা করে।')}
                value={form.priority}
                onChange={(priority) => set({ priority })}
                mono
                spellCheck={false}
                placeholder="0.5"
              />
            </div>
          ) : null}
        </div>
      </Panel>

      <EditorPanel
        title={form.mode === 'sitemap' ? t('Addresses', 'ঠিকানা') : t('Sitemap addresses', 'সাইটম্যাপের ঠিকানা')}
        icon="list"
        value={form.list}
        onChange={(list) => set({ list })}
        placeholder={form.mode === 'sitemap' ? 'https://example.com/\n/about\n/blog/post 2026-12-01' : '/sitemap-pages.xml\n/sitemap-posts.xml 2026-12-01'}
        errorLine={errorLine}
        size="default"
        actions={
          <Button size="sm" onClick={() => set({ list: form.mode === 'sitemap' ? SAMPLE_PAGES : SAMPLE_INDEX })}>
            {m.common.loadSample}
          </Button>
        }
        footer={t('One address per line: a full address or a path starting with /. Add a date after a space if you want one. Lines starting with # are comments.', 'প্রতি লাইনে একটি ঠিকানা: পূর্ণ ঠিকানা বা / দিয়ে শুরু হওয়া পাথ। চাইলে স্পেসের পরে তারিখ দিন। # দিয়ে শুরু লাইন মন্তব্য।')}
      />

      <ProblemList
        problems={problems}
        titles={{ error: t('Fix this first', 'আগে এটি ঠিক করুন'), warning: t('Worth a second look', 'আরেকবার দেখুন'), info: t('Good to know', 'জেনে রাখুন') }}
        lineLabel={(n) => t(`Line ${n}`, `লাইন ${n}`)}
      />

      <ResultPanel
        title={fileName}
        icon="file-code"
        value={built.xml}
        language="xml"
        filename={fileName}
        mime="application/xml"
        size="auto"
        wrap
        lineNumbers={false}
        empty={empty ? t('Add addresses to see the file.', 'ফাইল দেখতে ঠিকানা যোগ করুন।') : t('Fix the problem above to see the file.', 'ফাইল দেখতে ওপরের সমস্যাটি ঠিক করুন।')}
      />

      <section aria-label={t('Summary', 'সারাংশ')} className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 8.5rem), 1fr))' }}>
        <Stat label={form.mode === 'sitemap' ? t('Addresses listed', 'তালিকাভুক্ত ঠিকানা') : t('Sitemaps listed', 'তালিকাভুক্ত সাইটম্যাপ')} value={parsed.entries.length.toLocaleString('en')} />
        <Stat label={t('File size', 'ফাইলের আকার')} value={built.ok ? formatBytes(built.bytes) : '–'} />
        <Stat label={t('Repeats left out', 'বাদ পড়া পুনরাবৃত্তি')} value={parsed.duplicates.toLocaleString('en')} />
      </section>

      {robotsLine ? (
        <Panel title={t('Tell crawlers where it is', 'ক্রলারকে জানান এটি কোথায়')} icon="shield-check" actions={<CopyButton text={robotsLine} label={t('Copy line', 'লাইন কপি')} />}>
          <p style={{ margin: 0, fontSize: 'var(--fs-sm)', color: 'var(--text-dim)' }}>
            {t('After you upload the file, add this line to your robots.txt (the Robots.txt Generator can write the whole file):', 'ফাইলটি আপলোডের পরে আপনার robots.txt-এ এই লাইনটি যোগ করুন (Robots.txt Generator পুরো ফাইলই লিখে দিতে পারে):')}
          </p>
          <pre className="codeblock" style={{ margin: '0.5rem 0 0' }}>
            <code>{robotsLine}</code>
          </pre>
        </Panel>
      ) : null}

      <Status kind="info">
        {t(
          `A sitemap holds up to ${MAX_SITEMAP_URLS.toLocaleString('en')} addresses and ${formatBytes(MAX_SITEMAP_BYTES)} uncompressed, and every address must be on the same host as the file. It is a hint to search engines; it does not guarantee that a page is crawled or indexed. Your list is processed in your browser and is not sent anywhere.`,
          `একটি sitemap-এ সর্বোচ্চ ${MAX_SITEMAP_URLS.toLocaleString('en')}টি ঠিকানা ও কম্প্রেস ছাড়া ${formatBytes(MAX_SITEMAP_BYTES)} থাকতে পারে, এবং প্রতিটি ঠিকানা ফাইলের একই হোস্টে হতে হবে। এটি সার্চ ইঞ্জিনের জন্য একটি ইঙ্গিত; পেজ ক্রল বা ইনডেক্স হবেই এমন নিশ্চয়তা নয়। আপনার তালিকা আপনার ব্রাউজারেই প্রক্রিয়া হয়, কোথাও পাঠানো হয় না।`,
        )}
      </Status>
    </div>
  );
}
