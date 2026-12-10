import type { Metadata } from 'next';
import { Explorer, ExplorerItem, type ExplorerEntry } from '@/components/cards/Explorer';
import { GuideCard } from '@/components/cards/GuideCard';
import { JsonLd } from '@/components/JsonLd';
import { PageHeader } from '@/components/PageHeader';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { ALL_GUIDES } from '@/data/guides';
import { getMessages } from '@/i18n';
import { localizePath } from '@/i18n/locales';
import { requireLocale } from '@/lib/page-locale';
import { breadcrumbLd, buildMetadata, collectionLd } from '@/lib/seo';
import { tr } from '@/lib/tr';

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = await requireLocale(params);
  const m = getMessages(locale);
  return buildMetadata({ locale, path: '/guides', title: m.guides.title, description: m.guides.intro });
}

export default async function GuidesPage({ params }: Props) {
  const locale = await requireLocale(params);
  const m = getMessages(locale);
  const levels = (['beginner', 'intermediate', 'advanced'] as const).filter((l) => ALL_GUIDES.some((g) => g.level === l)).map((id) => ({ id, label: m.docs.levels[id] }));
  const entries: ExplorerEntry[] = ALL_GUIDES.map((g) => ({ key: g.slug, group: g.level, text: [g.title.en, g.title[locale], g.summary[locale], g.keywords.join(' ')].join(' ') }));
  return (
    <div className="container page">
      <JsonLd data={breadcrumbLd(locale, [{ name: m.nav.home, path: '/' }, { name: m.guides.title }])} />
      <JsonLd data={collectionLd(locale, { name: m.guides.title, description: m.guides.intro, path: '/guides', items: ALL_GUIDES.map((g) => ({ name: g.title[locale], path: `/guides/${g.slug}` })) })} />
      <Breadcrumbs label={m.a11y.breadcrumb} items={[{ label: m.nav.home, href: localizePath(locale, '/') }, { label: m.guides.title }]} />
      <PageHeader title={m.guides.title} intro={m.guides.intro} icon="graduation-cap" />
      <Explorer
        entries={entries}
        groups={levels}
        groupsLabel={m.guides.level}
        searchLabel={tr(locale, 'Search guides', 'গাইড খুঁজুন')}
        searchPlaceholder={tr(locale, 'Search guides…', 'গাইড খুঁজুন…')}
        countTemplate={tr(locale, '{n} guides', '{n}টি গাইড')}
        emptyTitle={tr(locale, 'No guides match your search.', 'কোনো গাইড মেলেনি।')}
        emptyHint={m.tools.emptyHint}
      >
        <div className="cards">
          {ALL_GUIDES.map((g) => (
            <ExplorerItem key={g.slug} itemKey={g.slug}>
              <GuideCard guide={g} locale={locale} />
            </ExplorerItem>
          ))}
        </div>
      </Explorer>
    </div>
  );
}
