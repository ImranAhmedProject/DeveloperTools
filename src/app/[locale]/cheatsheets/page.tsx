import type { Metadata } from 'next';
import { CheatsheetCard } from '@/components/cards/CheatsheetCard';
import { Explorer, ExplorerItem, type ExplorerEntry } from '@/components/cards/Explorer';
import { JsonLd } from '@/components/JsonLd';
import { PageHeader } from '@/components/PageHeader';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { ALL_CHEATSHEETS } from '@/data/cheatsheets';
import { getMessages } from '@/i18n';
import { localizePath } from '@/i18n/locales';
import { requireLocale } from '@/lib/page-locale';
import { breadcrumbLd, buildMetadata, collectionLd } from '@/lib/seo';
import { tr } from '@/lib/tr';

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = await requireLocale(params);
  const m = getMessages(locale);
  return buildMetadata({ locale, path: '/cheatsheets', title: m.cheatsheets.title, description: m.cheatsheets.intro });
}

export default async function CheatsheetsPage({ params }: Props) {
  const locale = await requireLocale(params);
  const m = getMessages(locale);
  const entries: ExplorerEntry[] = ALL_CHEATSHEETS.map((c) => ({ key: c.slug, text: [c.title.en, c.title[locale], c.description[locale], c.keywords.join(' ')].join(' ') }));
  return (
    <div className="container page">
      <JsonLd data={breadcrumbLd(locale, [{ name: m.nav.home, path: '/' }, { name: m.cheatsheets.title }])} />
      <JsonLd data={collectionLd(locale, { name: m.cheatsheets.title, description: m.cheatsheets.intro, path: '/cheatsheets', items: ALL_CHEATSHEETS.map((c) => ({ name: c.title[locale], path: `/cheatsheets/${c.slug}` })) })} />
      <Breadcrumbs label={m.a11y.breadcrumb} items={[{ label: m.nav.home, href: localizePath(locale, '/') }, { label: m.cheatsheets.title }]} />
      <PageHeader title={m.cheatsheets.title} intro={m.cheatsheets.intro} icon="clipboard" />
      <Explorer
        entries={entries}
        searchLabel={m.cheatsheets.searchAll}
        searchPlaceholder={m.cheatsheets.searchAll}
        countTemplate={m.cheatsheets.sheets}
        emptyTitle={tr(locale, 'No cheatsheets match your search.', 'কোনো চিটশিট মেলেনি।')}
        emptyHint={m.tools.emptyHint}
      >
        <div className="cards">
          {ALL_CHEATSHEETS.map((c) => (
            <ExplorerItem key={c.slug} itemKey={c.slug}>
              <CheatsheetCard sheet={c} locale={locale} />
            </ExplorerItem>
          ))}
        </div>
      </Explorer>
    </div>
  );
}
