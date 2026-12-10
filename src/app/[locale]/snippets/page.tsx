import type { Metadata } from 'next';
import { Explorer, ExplorerItem, type ExplorerEntry } from '@/components/cards/Explorer';
import { QuickRows } from '@/components/cards/QuickRows';
import { SnippetCard, snippetLangLabel } from '@/components/cards/SnippetCard';
import { JsonLd } from '@/components/JsonLd';
import { PageHeader } from '@/components/PageHeader';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { STORAGE_KEYS } from '@/data/site';
import { ALL_SNIPPETS, SNIPPET_CATEGORIES, SNIPPET_LANGS } from '@/data/snippets';
import { getMessages } from '@/i18n';
import { localizePath } from '@/i18n/locales';
import { requireLocale } from '@/lib/page-locale';
import { breadcrumbLd, buildMetadata, collectionLd } from '@/lib/seo';

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = await requireLocale(params);
  const m = getMessages(locale);
  return buildMetadata({ locale, path: '/snippets', title: m.snippets.title, description: m.snippets.intro });
}

export default async function SnippetsPage({ params }: Props) {
  const locale = await requireLocale(params);
  const m = getMessages(locale);
  const langs = SNIPPET_LANGS.filter((l) => ALL_SNIPPETS.some((s) => s.lang === l.id));
  const categories = SNIPPET_CATEGORIES.filter((c) => ALL_SNIPPETS.some((s) => s.category === c.id));
  const entries: ExplorerEntry[] = ALL_SNIPPETS.map((s) => ({
    key: s.id,
    group: s.lang,
    category: s.category,
    // Title, tags AND the code itself are searchable (whitespace collapsed to keep the page small).
    text: [s.title.en, s.title[locale], s.description[locale], s.tags.join(' '), snippetLangLabel(s.lang), s.code.replace(/\s+/g, ' ')].join(' ')
  }));
  const quick = ALL_SNIPPETS.map((s) => ({ id: s.id, title: s.title[locale], href: `/snippets/${s.id}` }));

  return (
    <div className="container page">
      <JsonLd data={breadcrumbLd(locale, [{ name: m.nav.home, path: '/' }, { name: m.snippets.title }])} />
      <JsonLd data={collectionLd(locale, { name: m.snippets.title, description: m.snippets.intro, path: '/snippets', items: ALL_SNIPPETS.map((s) => ({ name: s.title[locale], path: `/snippets/${s.id}` })) })} />
      <Breadcrumbs label={m.a11y.breadcrumb} items={[{ label: m.nav.home, href: localizePath(locale, '/') }, { label: m.snippets.title }]} />
      <PageHeader title={m.snippets.title} intro={m.snippets.intro} icon="code-xml" />
      <QuickRows items={quick} favoritesKey={STORAGE_KEYS.favSnippets} recentKey={STORAGE_KEYS.recentSnippets} favoritesLabel={m.snippets.favorites} recentLabel={m.snippets.recent} clearLabel={m.snippets.clearRecent} />
      <Explorer
        entries={entries}
        groups={langs.map((l) => ({ id: l.id, label: l.label }))}
        groupsLabel={m.snippets.language}
        categories={categories.map((c) => ({ id: c.id, label: c.title[locale] }))}
        categoriesLabel={m.snippets.category}
        allCategoriesLabel={m.snippets.allCategories}
        favoritesKey={STORAGE_KEYS.favSnippets}
        favoritesLabel={m.snippets.favoritesOnly}
        searchLabel={m.snippets.searchLabel}
        searchPlaceholder={m.snippets.searchPlaceholder}
        countTemplate={m.snippets.results}
        emptyTitle={m.snippets.empty}
        emptyHint={m.snippets.emptyHint}
      >
        <div className="cards cards--wide">
          {ALL_SNIPPETS.map((s) => (
            <ExplorerItem key={s.id} itemKey={s.id}>
              <SnippetCard snippet={s} locale={locale} />
            </ExplorerItem>
          ))}
        </div>
      </Explorer>
    </div>
  );
}
