import type { Metadata } from 'next';
import { CheatsheetCard } from '@/components/cards/CheatsheetCard';
import { FeaturedCard, resolveFeatured } from '@/components/cards/FeaturedCard';
import { GuideCard } from '@/components/cards/GuideCard';
import { QuickRows } from '@/components/cards/QuickRows';
import { ResourceCard } from '@/components/cards/ResourceCard';
import { Section } from '@/components/cards/Section';
import { SnippetCard } from '@/components/cards/SnippetCard';
import { ToolCard } from '@/components/cards/ToolCard';
import { DocCategoryCard } from '@/components/home/DocCategoryCard';
import { Hero, type HeroStat } from '@/components/home/Hero';
import { PortfolioBand } from '@/components/home/PortfolioBand';
import { UtilityTile } from '@/components/home/UtilityTile';
import { JsonLd } from '@/components/JsonLd';
import { ALL_CHEATSHEETS, getCheatsheet } from '@/data/cheatsheets';
import { ALL_DOCS, DOC_CATEGORIES, docsInCategory } from '@/data/docs';
import { ALL_GUIDES, getGuide } from '@/data/guides';
import { HOME_CHEATSHEETS, HOME_DOC_HIGHLIGHTS, HOME_FEATURED, HOME_GUIDES, HOME_POPULAR_TOOLS, HOME_RECENT_TOOLS, HOME_UTILITIES } from '@/data/home';
import { ALL_RESOURCES } from '@/data/resources';
import { STORAGE_KEYS } from '@/data/site';
import { ALL_SNIPPETS } from '@/data/snippets';
import { ALL_TOOLS, getTool, type ToolMeta } from '@/data/tools';
import { getMessages } from '@/i18n';
import { requireLocale } from '@/lib/page-locale';
import { buildMetadata, webSiteLd } from '@/lib/seo';

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = await requireLocale(params);
  const m = getMessages(locale);
  return buildMetadata({ locale, path: '/', title: m.meta.title, description: m.meta.description, absoluteTitle: true });
}

const tools = (slugs: readonly string[]): ToolMeta[] => slugs.flatMap((s) => {
  const t = getTool(s);
  return t ? [t] : [];
});

export default async function HomePage({ params }: Props) {
  const locale = await requireLocale(params);
  const m = getMessages(locale);

  const stats: HeroStat[] = [
    { key: 'tools', value: ALL_TOOLS.length, label: m.home.stats.tools },
    { key: 'docs', value: ALL_DOCS.length, label: m.home.stats.docs },
    { key: 'cheatsheets', value: ALL_CHEATSHEETS.length, label: m.home.stats.cheatsheets },
    { key: 'snippets', value: ALL_SNIPPETS.length, label: m.home.stats.snippets },
    { key: 'resources', value: ALL_RESOURCES.length, label: m.home.stats.resources }
  ].filter((s) => s.value > 0);

  const popular = tools(HOME_POPULAR_TOOLS);
  const featured = resolveFeatured(HOME_FEATURED, locale);
  const recent = tools(HOME_RECENT_TOOLS);
  const docCategories = DOC_CATEGORIES.map((category) => {
    const docs = docsInCategory(category.id);
    const wanted = HOME_DOC_HIGHLIGHTS[category.id].flatMap((slug) => docs.filter((d) => d.slug === slug));
    const topics = [...wanted, ...docs.filter((d) => !wanted.includes(d))].slice(0, 3);
    return { category, count: docs.length, topics };
  }).filter((c) => c.count > 0);
  const snippets = ALL_SNIPPETS.filter((s) => s.featured).slice(0, 6);
  const sheets = HOME_CHEATSHEETS.flatMap((s) => {
    const c = getCheatsheet(s);
    return c ? [c] : [];
  });
  const websites = ALL_RESOURCES.filter((r) => r.featured).slice(0, 8);
  const guides = HOME_GUIDES.flatMap((s) => {
    const g = getGuide(s);
    return g ? [g] : [];
  }).concat(ALL_GUIDES.filter((g) => !HOME_GUIDES.includes(g.slug)).slice(0, Math.max(0, 6 - HOME_GUIDES.filter((s) => getGuide(s)).length)));
  const utilities = tools(HOME_UTILITIES);
  const yourTools = ALL_TOOLS.map((t) => ({ id: t.slug, title: t.title[locale], href: `/tools/${t.slug}`, icon: t.icon }));

  return (
    <>
      <JsonLd data={webSiteLd(locale, m.meta.description)} />
      <Hero locale={locale} stats={stats} />
      <div className="container page home">
        <QuickRows items={yourTools} favoritesKey={STORAGE_KEYS.favTools} recentKey={STORAGE_KEYS.recentTools} favoritesLabel={m.home.yourFavorites} recentLabel={m.home.yourRecent} max={6} />

        {popular.length > 0 ? (
          <Section id="popular-tools" title={m.home.popularTools.title} text={m.home.popularTools.text} locale={locale} href="/tools" linkLabel={m.home.viewAllTools}>
            <div className="cards">
              {popular.map((t) => (
                <ToolCard key={t.slug} tool={t} locale={locale} />
              ))}
            </div>
          </Section>
        ) : null}

        {featured.length > 0 ? (
          <Section id="featured" title={m.home.featured.title} text={m.home.featured.text} locale={locale}>
            <div className="cards">
              {featured.map((f) => (
                <FeaturedCard key={f.key} item={f} />
              ))}
            </div>
          </Section>
        ) : null}

        {recent.length > 0 ? (
          <Section id="recent-tools" title={m.home.recent.title} text={m.home.recent.text} locale={locale} href="/tools" linkLabel={m.home.viewAllTools}>
            <div className="cards">
              {recent.map((t) => (
                <ToolCard key={t.slug} tool={t} locale={locale} />
              ))}
            </div>
          </Section>
        ) : null}

        {docCategories.length > 0 ? (
          <Section id="docs" title={m.home.docs.title} text={m.home.docs.text} locale={locale} href="/docs" linkLabel={m.home.viewAllDocs}>
            <div className="cards">
              {docCategories.map((c) => (
                <DocCategoryCard key={c.category.id} category={c.category} count={c.count} topics={c.topics} locale={locale} />
              ))}
            </div>
          </Section>
        ) : null}

        {snippets.length > 0 ? (
          <Section id="snippets" title={m.home.snippets.title} text={m.home.snippets.text} locale={locale} href="/snippets" linkLabel={m.home.viewAllSnippets}>
            <div className="cards cards--wide">
              {snippets.map((s) => (
                <SnippetCard key={s.id} snippet={s} locale={locale} previewLines={7} />
              ))}
            </div>
          </Section>
        ) : null}

        {sheets.length > 0 ? (
          <Section id="references" title={m.home.references.title} text={m.home.references.text} locale={locale} href="/cheatsheets" linkLabel={m.home.viewAllCheatsheets}>
            <div className="cards">
              {sheets.map((c) => (
                <CheatsheetCard key={c.slug} sheet={c} locale={locale} />
              ))}
            </div>
          </Section>
        ) : null}

        {websites.length > 0 ? (
          <Section id="websites" title={m.home.websites.title} text={m.home.websites.text} locale={locale} href="/resources" linkLabel={m.home.viewAllResources}>
            <div className="cards">
              {websites.map((r) => (
                <ResourceCard key={r.id} resource={r} locale={locale} />
              ))}
            </div>
          </Section>
        ) : null}

        {guides.length > 0 ? (
          <Section id="guides" title={m.home.guides.title} text={m.home.guides.text} locale={locale} href="/guides" linkLabel={m.home.viewAllGuides}>
            <div className="cards">
              {guides.map((g) => (
                <GuideCard key={g.slug} guide={g} locale={locale} />
              ))}
            </div>
          </Section>
        ) : null}

        {utilities.length > 0 ? (
          <Section id="utilities" title={m.home.utilities.title} text={m.home.utilities.text} locale={locale}>
            <div className="utilgrid">
              {utilities.map((t) => (
                <UtilityTile key={t.slug} tool={t} locale={locale} />
              ))}
            </div>
          </Section>
        ) : null}

        <PortfolioBand locale={locale} />
      </div>
    </>
  );
}

