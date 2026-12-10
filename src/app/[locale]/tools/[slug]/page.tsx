import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { FavoriteButton } from '@/components/cards/FavoriteButton';
import { RecentTracker } from '@/components/cards/RecentTracker';
import { Section } from '@/components/cards/Section';
import { ToolCard } from '@/components/cards/ToolCard';
import { JsonLd } from '@/components/JsonLd';
import { PageHeader } from '@/components/PageHeader';
import { ToolGuideView } from '@/components/tool/ToolGuideView';
import { ToolHost } from '@/components/tool/ToolHost';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { Icon } from '@/components/ui/Icon';
import { Status } from '@/components/ui/Status';
import { STORAGE_KEYS } from '@/data/site';
import { ALL_TOOLS, categoryOf, getTool, toolsInCategory, type ToolMeta } from '@/data/tools';
import { getMessages } from '@/i18n';
import { localizePath } from '@/i18n/locales';
import { requireLocale } from '@/lib/page-locale';
import { breadcrumbLd, buildMetadata, faqLd, toolLd } from '@/lib/seo';
import { withLocales } from '@/lib/static-params';
import { tr } from '@/lib/tr';

type Props = { params: Promise<{ locale: string; slug: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => withLocales(ALL_TOOLS.map((t) => ({ slug: t.slug })));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = await requireLocale(params);
  const { slug } = await params;
  const tool = getTool(slug);
  if (!tool) return {};
  return buildMetadata({ locale, path: `/tools/${tool.slug}`, title: tool.title[locale], description: tool.description[locale] });
}

export default async function ToolPage({ params }: Props) {
  const locale = await requireLocale(params);
  const { slug } = await params;
  const tool = getTool(slug);
  if (!tool) notFound();

  const m = getMessages(locale);
  const category = categoryOf(tool);
  const guide = locale === 'bn' && tool.guide.bn ? tool.guide.bn : tool.guide.en;
  const guideEnglishOnly = locale === 'bn' && !tool.guide.bn;
  const related = (tool.related ?? []).flatMap((s) => {
    const t = getTool(s);
    return t ? [t] : [];
  });
  const more: ToolMeta[] = toolsInCategory(tool.category)
    .filter((t) => t.slug !== tool.slug && !related.includes(t))
    .slice(0, 6);
  const note = tool.network === 'user-url' ? m.tools.privacyNoteRequest : tool.network === 'this-site' ? m.tools.privacyNoteSelf : m.tools.privacyNote;
  const path = `/tools/${tool.slug}`;

  return (
    <div className="container page toolpage">
      <JsonLd data={toolLd(locale, { name: tool.title[locale], description: tool.description[locale], path })} />
      <JsonLd
        data={breadcrumbLd(locale, [
          { name: m.nav.home, path: '/' },
          { name: m.tools.title, path: '/tools' },
          { name: category.title[locale], path: `/tools/category/${category.id}` },
          { name: tool.title[locale] }
        ])}
      />
      {guide.faq && guide.faq.length > 0 ? <JsonLd data={faqLd(guide.faq)} /> : null}

      <Breadcrumbs
        label={m.a11y.breadcrumb}
        items={[
          { label: m.nav.home, href: localizePath(locale, '/') },
          { label: m.tools.title, href: localizePath(locale, '/tools') },
          { label: category.title[locale], href: localizePath(locale, `/tools/category/${category.id}`) },
          { label: tool.title[locale] }
        ]}
      />

      <PageHeader
        title={tool.title[locale]}
        intro={tool.description[locale]}
        icon={tool.icon}
        eyebrow={<Link href={localizePath(locale, `/tools/category/${category.id}`)}>{category.title[locale]}</Link>}
      >
        <div className="toolhead__meta">
          <FavoriteButton storageKey={STORAGE_KEYS.favTools} id={tool.slug} withLabel />
          <p className="toolnote">
            <Icon name={tool.network ? 'globe' : 'shield-check'} />
            <span>{note}</span>
          </p>
        </div>
      </PageHeader>

      <section aria-labelledby="workspace-title" className="toolworkspace">
        <h2 id="workspace-title" className="sr-only">
          {tr(locale, 'Workspace', 'ওয়ার্কস্পেস')}
        </h2>
        <ToolHost slug={tool.slug} />
      </section>

      {guideEnglishOnly ? <Status kind="info">{m.tools.guideEnglishOnly}</Status> : null}
      <ToolGuideView guide={guide} locale={locale} />

      {related.length > 0 ? (
        <Section id="related-tools" title={m.tools.related} locale={locale}>
          <div className="cards">
            {related.map((t) => (
              <ToolCard key={t.slug} tool={t} locale={locale} />
            ))}
          </div>
        </Section>
      ) : null}

      {more.length > 0 ? (
        <Section id="more-tools" title={m.tools.inCategory} text={category.title[locale]} locale={locale} href={`/tools/category/${category.id}`} linkLabel={m.common.viewAll}>
          <div className="cards">
            {more.map((t) => (
              <ToolCard key={t.slug} tool={t} locale={locale} />
            ))}
          </div>
        </Section>
      ) : null}

      <RecentTracker storageKey={STORAGE_KEYS.recentTools} id={tool.slug} />
    </div>
  );
}
