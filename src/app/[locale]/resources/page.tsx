import type { Metadata } from 'next';
import { Explorer, ExplorerGroup, ExplorerItem, type ExplorerEntry } from '@/components/cards/Explorer';
import { hostName, ResourceCard } from '@/components/cards/ResourceCard';
import { JsonLd } from '@/components/JsonLd';
import { PageHeader } from '@/components/PageHeader';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { Status } from '@/components/ui/Status';
import { ALL_RESOURCES, RESOURCE_CATEGORIES, resourcesInCategory } from '@/data/resources';
import { fmt, getMessages, localDigits } from '@/i18n';
import { localizePath } from '@/i18n/locales';
import { requireLocale } from '@/lib/page-locale';
import { breadcrumbLd, buildMetadata, collectionLd } from '@/lib/seo';
import { formatDate, tr } from '@/lib/tr';

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = await requireLocale(params);
  const m = getMessages(locale);
  return buildMetadata({ locale, path: '/resources', title: m.resources.title, description: m.resources.intro });
}

export default async function ResourcesPage({ params }: Props) {
  const locale = await requireLocale(params);
  const m = getMessages(locale);
  const groups = RESOURCE_CATEGORIES.map((category) => ({ category, items: resourcesInCategory(category.id) })).filter((g) => g.items.length > 0);
  const entries: ExplorerEntry[] = ALL_RESOURCES.map((r) => ({
    key: r.id,
    flag: r.official,
    text: [r.name, r.description, r.tags.join(' '), hostName(r.url)].join(' ')
  }));
  const lastChecked = ALL_RESOURCES.map((r) => r.verified).sort().at(-1);

  return (
    <div className="container page">
      <JsonLd data={breadcrumbLd(locale, [{ name: m.nav.home, path: '/' }, { name: m.resources.title }])} />
      <JsonLd data={collectionLd(locale, { name: m.resources.title, description: m.resources.intro, path: '/resources', items: [] })} />
      <Breadcrumbs label={m.a11y.breadcrumb} items={[{ label: m.nav.home, href: localizePath(locale, '/') }, { label: m.resources.title }]} />
      <PageHeader title={m.resources.title} intro={m.resources.intro} icon="library" />
      <Status kind="info">
        {m.resources.externalNote}
        {lastChecked ? <> {fmt(m.resources.reviewed, { date: formatDate(lastChecked, locale) })}. {tr(locale, 'Each card shows the date its link was checked. Sites marked “Third-party” are not the official site of a technology.', 'প্রতিটি কার্ডে লিংক যাচাইয়ের তারিখ দেখানো আছে। “তৃতীয় পক্ষ” চিহ্নিত সাইট কোনো প্রযুক্তির অফিশিয়াল সাইট নয়।')}</> : null}
      </Status>

      {groups.length > 0 ? (
        <nav className="catnav" aria-label={m.resources.allCategories}>
          <h2 className="catnav__title">{m.resources.allCategories}</h2>
          <ul>
            {groups.map((g) => (
              <li key={g.category.id}>
                <a className="chip" href={`#cat-${g.category.id}`}>
                  {g.category.title[locale]}
                  <span className="chip__n">{localDigits(g.items.length, locale)}</span>
                </a>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}

      <Explorer
        entries={entries}
        flagLabel={tr(locale, 'Official sources only', 'শুধু অফিশিয়াল সোর্স')}
        searchLabel={m.resources.searchLabel}
        searchPlaceholder={m.resources.searchPlaceholder}
        countTemplate={m.resources.count}
        emptyTitle={m.resources.empty}
        emptyHint={m.resources.emptyHint}
      >
        <div className="stack stack--lg">
          {groups.map(({ category, items }) => (
            <ExplorerGroup key={category.id} itemKeys={items.map((r) => r.id)}>
              <section className="catblock" aria-labelledby={`cat-${category.id}-title`} id={`cat-${category.id}`}>
                <header className="catblock__head">
                  <div className="catblock__intro">
                    <h2 id={`cat-${category.id}-title`} className="catblock__title">
                      {category.title[locale]}
                    </h2>
                    <p>{category.description[locale]}</p>
                  </div>
                </header>
                <div className="cards">
                  {items.map((r) => (
                    <ExplorerItem key={r.id} itemKey={r.id}>
                      <ResourceCard resource={r} locale={locale} />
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
