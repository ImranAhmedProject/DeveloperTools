import type { Metadata } from 'next';
import Link from 'next/link';
import { Explorer, ExplorerGroup, ExplorerItem, type ExplorerEntry } from '@/components/cards/Explorer';
import { QuickRows } from '@/components/cards/QuickRows';
import { ToolCard } from '@/components/cards/ToolCard';
import { JsonLd } from '@/components/JsonLd';
import { PageHeader } from '@/components/PageHeader';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { Icon } from '@/components/ui/Icon';
import { STORAGE_KEYS } from '@/data/site';
import { ALL_TOOLS, TOOL_CATEGORIES } from '@/data/tools';
import { fmt, getMessages, localDigits } from '@/i18n';
import { localizePath } from '@/i18n/locales';
import { requireLocale } from '@/lib/page-locale';
import { breadcrumbLd, buildMetadata, collectionLd } from '@/lib/seo';

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = await requireLocale(params);
  const m = getMessages(locale);
  return buildMetadata({ locale, path: '/tools', title: m.tools.title, description: m.tools.intro });
}

export default async function ToolsPage({ params }: Props) {
  const locale = await requireLocale(params);
  const m = getMessages(locale);

  const groups = TOOL_CATEGORIES.map((category) => ({ category, tools: ALL_TOOLS.filter((t) => t.category === category.id) })).filter((g) => g.tools.length > 0);
  const entries: ExplorerEntry[] = ALL_TOOLS.map((t) => ({
    key: t.slug,
    group: t.category,
    text: [t.title.en, t.title[locale], t.description[locale], t.keywords.join(' '), t.slug.replace(/-/g, ' ')].join(' ')
  }));
  const quick = ALL_TOOLS.map((t) => ({ id: t.slug, title: t.title[locale], href: `/tools/${t.slug}`, icon: t.icon }));

  return (
    <div className="container page">
      <JsonLd data={breadcrumbLd(locale, [{ name: m.nav.home, path: '/' }, { name: m.tools.title }])} />
      <JsonLd data={collectionLd(locale, { name: m.tools.title, description: m.tools.intro, path: '/tools', items: ALL_TOOLS.map((t) => ({ name: t.title[locale], path: `/tools/${t.slug}` })) })} />
      <Breadcrumbs label={m.a11y.breadcrumb} items={[{ label: m.nav.home, href: localizePath(locale, '/') }, { label: m.tools.title }]} />
      <PageHeader title={m.tools.title} intro={m.tools.intro} icon="wrench" />
      <QuickRows items={quick} favoritesKey={STORAGE_KEYS.favTools} recentKey={STORAGE_KEYS.recentTools} favoritesLabel={m.tools.favorites} recentLabel={m.tools.recentlyUsed} clearLabel={m.common.clear} />
      <Explorer
        entries={entries}
        groups={groups.map((g) => ({ id: g.category.id, label: g.category.title[locale] }))}
        groupsLabel={m.tools.category}
        searchLabel={m.tools.searchLabel}
        searchPlaceholder={m.tools.searchPlaceholder}
        countTemplate={m.tools.count}
        countOneTemplate={m.tools.countOne}
        emptyTitle={m.tools.empty}
        emptyHint={m.tools.emptyHint}
      >
        <div className="stack stack--lg">
          {groups.map(({ category, tools }) => (
            <ExplorerGroup key={category.id} itemKeys={tools.map((t) => t.slug)}>
              <section className="catblock" aria-labelledby={`cat-${category.id}`}>
                <header className="catblock__head">
                  <span className="card__icon">
                    <Icon name={category.icon} />
                  </span>
                  <div className="catblock__intro">
                    <h2 id={`cat-${category.id}`} className="catblock__title">
                      <Link href={localizePath(locale, `/tools/category/${category.id}`)}>{category.title[locale]}</Link>
                    </h2>
                    <p>{category.description[locale]}</p>
                  </div>
                  <span className="badge">{fmt(m.tools.count, { n: localDigits(tools.length, locale) })}</span>
                </header>
                <div className="cards">
                  {tools.map((t) => (
                    <ExplorerItem key={t.slug} itemKey={t.slug}>
                      <ToolCard tool={t} locale={locale} />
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
