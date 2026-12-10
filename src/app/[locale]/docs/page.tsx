import type { Metadata } from 'next';
import Link from 'next/link';
import { DocCard } from '@/components/cards/DocCard';
import { Explorer, ExplorerGroup, ExplorerItem, type ExplorerEntry } from '@/components/cards/Explorer';
import { JsonLd } from '@/components/JsonLd';
import { PageHeader } from '@/components/PageHeader';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { Icon } from '@/components/ui/Icon';
import { ALL_DOCS, DOC_CATEGORIES, docsInCategory } from '@/data/docs';
import { fmt, getMessages, localDigits } from '@/i18n';
import { localizePath } from '@/i18n/locales';
import { requireLocale } from '@/lib/page-locale';
import { breadcrumbLd, buildMetadata, collectionLd } from '@/lib/seo';
import { tr } from '@/lib/tr';

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = await requireLocale(params);
  const m = getMessages(locale);
  return buildMetadata({ locale, path: '/docs', title: m.docs.title, description: m.docs.intro });
}

export default async function DocsPage({ params }: Props) {
  const locale = await requireLocale(params);
  const m = getMessages(locale);
  const groups = DOC_CATEGORIES.map((category) => ({ category, docs: docsInCategory(category.id) })).filter((g) => g.docs.length > 0);
  const entries: ExplorerEntry[] = ALL_DOCS.map((d) => ({
    key: `${d.category}/${d.slug}`,
    group: d.category,
    text: [d.title.en, d.title[locale], d.summary[locale], d.keywords.join(' ')].join(' ')
  }));

  return (
    <div className="container page">
      <JsonLd data={breadcrumbLd(locale, [{ name: m.nav.home, path: '/' }, { name: m.docs.title }])} />
      <JsonLd data={collectionLd(locale, { name: m.docs.title, description: m.docs.intro, path: '/docs', items: ALL_DOCS.map((d) => ({ name: d.title[locale], path: `/docs/${d.category}/${d.slug}` })) })} />
      <Breadcrumbs label={m.a11y.breadcrumb} items={[{ label: m.nav.home, href: localizePath(locale, '/') }, { label: m.docs.title }]} />
      <PageHeader title={m.docs.title} intro={m.docs.intro} icon="book-open" />
      <Explorer
        entries={entries}
        groups={groups.map((g) => ({ id: g.category.id, label: g.category.title[locale] }))}
        groupsLabel={m.docs.categories}
        searchLabel={m.docs.searchPlaceholder}
        searchPlaceholder={m.docs.searchPlaceholder}
        countTemplate={m.docs.articles}
        emptyTitle={tr(locale, 'No articles match your search.', 'কোনো নিবন্ধ মেলেনি।')}
        emptyHint={m.tools.emptyHint}
      >
        <div className="stack stack--lg">
          {groups.map(({ category, docs }) => (
            <ExplorerGroup key={category.id} itemKeys={docs.map((d) => `${d.category}/${d.slug}`)}>
              <section className="catblock" aria-labelledby={`cat-${category.id}`}>
                <header className="catblock__head">
                  <span className="card__icon">
                    <Icon name={category.icon} />
                  </span>
                  <div className="catblock__intro">
                    <h2 id={`cat-${category.id}`} className="catblock__title">
                      <Link href={localizePath(locale, `/docs/${category.id}`)}>{category.title[locale]}</Link>
                    </h2>
                    <p>{category.description[locale]}</p>
                  </div>
                  <span className="badge">{fmt(m.docs.articles, { n: localDigits(docs.length, locale) })}</span>
                </header>
                <div className="cards">
                  {docs.map((d) => (
                    <ExplorerItem key={d.slug} itemKey={`${d.category}/${d.slug}`}>
                      <DocCard doc={d} locale={locale} />
                    </ExplorerItem>
                  ))}
                </div>
              </section>
            </ExplorerGroup>
          ))}
        </div>
      </Explorer>
    </div>
  );
}
