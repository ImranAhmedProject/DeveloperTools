import type { Metadata } from 'next';
import { ClearStorage } from '@/components/privacy/ClearStorage';
import { JsonLd } from '@/components/JsonLd';
import { PageHeader } from '@/components/PageHeader';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { LOCALE_COOKIE, STORAGE_KEYS } from '@/data/site';
import { fmt, getMessages } from '@/i18n';
import { localizePath } from '@/i18n/locales';
import { requireLocale } from '@/lib/page-locale';
import { breadcrumbLd, buildMetadata } from '@/lib/seo';
import { formatDate, tr } from '@/lib/tr';

type Props = { params: Promise<{ locale: string }> };

/** Update this date whenever the policy text or the list of stored items changes. */
const POLICY_UPDATED = '2026-12-09';

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = await requireLocale(params);
  const m = getMessages(locale);
  return buildMetadata({ locale, path: '/privacy', title: m.privacy.title, description: m.privacy.intro });
}

export default async function PrivacyPage({ params }: Props) {
  const locale = await requireLocale(params);
  const m = getMessages(locale);
  const stored: Array<{ key: string; kind: string; purpose: string }> = [
    { key: STORAGE_KEYS.theme, kind: 'localStorage', purpose: tr(locale, 'Your theme choice (light, dark or system).', 'আপনার থিমের পছন্দ (লাইট, ডার্ক বা সিস্টেম)।') },
    { key: STORAGE_KEYS.sidebar, kind: 'localStorage', purpose: tr(locale, 'Whether the sidebar is open or collapsed.', 'সাইডবার খোলা না বন্ধ।') },
    { key: STORAGE_KEYS.favTools, kind: 'localStorage', purpose: tr(locale, 'Tools you marked as favorites.', 'যেসব টুল আপনি ফেভারিট করেছেন।') },
    { key: STORAGE_KEYS.recentTools, kind: 'localStorage', purpose: tr(locale, 'The tools you opened most recently (names only).', 'সম্প্রতি খোলা টুল (শুধু নাম)।') },
    { key: STORAGE_KEYS.favSnippets, kind: 'localStorage', purpose: tr(locale, 'Snippets you marked as favorites.', 'যেসব স্নিপেট আপনি ফেভারিট করেছেন।') },
    { key: STORAGE_KEYS.recentSnippets, kind: 'localStorage', purpose: tr(locale, 'The snippets you viewed most recently.', 'সম্প্রতি দেখা স্নিপেট।') },
    { key: STORAGE_KEYS.recentSearches, kind: 'localStorage', purpose: tr(locale, 'Your recent search phrases, so they can be suggested again.', 'আপনার সাম্প্রতিক সার্চ, যাতে আবার সাজেস্ট করা যায়।') },
    { key: LOCALE_COOKIE, kind: tr(locale, 'cookie (1 year)', 'কুকি (১ বছর)'), purpose: tr(locale, 'Set only when you pick a language, so the next visit opens in that language.', 'শুধু ভাষা বেছে নিলে সেট হয়, যাতে পরের বার সেই ভাষায় খোলে।') }
  ];
  const cols = { key: tr(locale, 'Name', 'নাম'), kind: tr(locale, 'Type', 'ধরন'), purpose: tr(locale, 'Purpose', 'উদ্দেশ্য') };

  return (
    <div className="container page">
      <JsonLd data={breadcrumbLd(locale, [{ name: m.nav.home, path: '/' }, { name: m.privacy.title }])} />
      <Breadcrumbs label={m.a11y.breadcrumb} items={[{ label: m.nav.home, href: localizePath(locale, '/') }, { label: m.privacy.title }]} />
      <PageHeader title={m.privacy.title} intro={m.privacy.intro} icon="shield-check">
        <p className="pghead__meta">{fmt(m.privacy.updated, { date: formatDate(POLICY_UPDATED, locale) })}</p>
      </PageHeader>
      <div className="prose">
        {m.privacy.sections.map((s, i) => (
          <section key={i} aria-labelledby={`p-${i}`}>
            <h2 id={`p-${i}`}>{s.title}</h2>
            <p>{s.body}</p>
          </section>
        ))}
        <section aria-labelledby="p-stored">
          <h2 id="p-stored">{tr(locale, 'Everything this site stores in your browser', 'এই সাইট আপনার ব্রাউজারে যা কিছু সংরক্ষণ করে')}</h2>
          <div className="table-wrap" tabIndex={0}>
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">{cols.key}</th>
                  <th scope="col">{cols.kind}</th>
                  <th scope="col">{cols.purpose}</th>
                </tr>
              </thead>
              <tbody>
                {stored.map((r) => (
                  <tr key={r.key}>
                    <td>
                      <code>{r.key}</code>
                    </td>
                    <td>{r.kind}</td>
                    <td>{r.purpose}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>{tr(locale, 'These are preferences only. None of them contains what you type into a tool, and none is sent anywhere by this site.', 'এগুলো শুধুই পছন্দ। কোনোটিতেই আপনি টুলে যা লেখেন তা থাকে না, এবং এই সাইট এগুলো কোথাও পাঠায় না।')}</p>
          <ClearStorage />
        </section>
      </div>
    </div>
  );
}
