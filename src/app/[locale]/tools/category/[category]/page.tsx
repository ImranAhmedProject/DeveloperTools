import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ToolCard } from '@/components/cards/ToolCard';
import { JsonLd } from '@/components/JsonLd';
import { PageHeader } from '@/components/PageHeader';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { Icon } from '@/components/ui/Icon';
import { TOOL_CATEGORIES, toolsInCategory } from '@/data/tools';
import { getToolCategory } from '@/data/tools/categories';
import { fmt, getMessages, localDigits } from '@/i18n';
import { localizePath } from '@/i18n/locales';
import { requireLocale } from '@/lib/page-locale';
import { breadcrumbLd, buildMetadata, collectionLd } from '@/lib/seo';
import { withLocales } from '@/lib/static-params';

type Props = { params: Promise<{ locale: string; category: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => withLocales(TOOL_CATEGORIES.filter((c) => toolsInCategory(c.id).length > 0).map((c) => ({ category: c.id })));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = await requireLocale(params);
  const { category } = await params;
  const cat = getToolCategory(category);
  if (!cat) return {};
  return buildMetadata({ locale, path: `/tools/category/${cat.id}`, title: cat.title[locale], description: cat.description[locale] });
}

export default async function ToolCategoryPage({ params }: Props) {
  const locale = await requireLocale(params);
  const { category } = await params;
  const cat = getToolCategory(category);
  if (!cat) notFound();
  const tools = toolsInCategory(cat.id);
  if (tools.length === 0) notFound();
  const m = getMessages(locale);
  const others = TOOL_CATEGORIES.filter((c) => c.id !== cat.id && toolsInCategory(c.id).length > 0);

  return (
    <div className="container page">
      <JsonLd data={breadcrumbLd(locale, [{ name: m.nav.home, path: '/' }, { name: m.tools.title, path: '/tools' }, { name: cat.title[locale] }])} />
      <JsonLd data={collectionLd(locale, { name: cat.title[locale], description: cat.description[locale], path: `/tools/category/${cat.id}`, items: tools.map((t) => ({ name: t.title[locale], path: `/tools/${t.slug}` })) })} />
      <Breadcrumbs
        label={m.a11y.breadcrumb}
        items={[{ label: m.nav.home, href: localizePath(locale, '/') }, { label: m.tools.title, href: localizePath(locale, '/tools') }, { label: cat.title[locale] }]}
      />
      <PageHeader title={cat.title[locale]} intro={cat.description[locale]} icon={cat.icon}>
        <p className="pghead__meta">{fmt(m.tools.count, { n: localDigits(tools.length, locale) })}</p>
      </PageHeader>
      <div className="cards">
        {tools.map((t) => (
          <ToolCard key={t.slug} tool={t} locale={locale} />
        ))}
      </div>
      {others.length > 0 ? (
        <nav aria-label={m.tools.allCategories} className="catnav">
          <h2 className="catnav__title">{m.tools.allCategories}</h2>
          <ul>
            {others.map((c) => (
              <li key={c.id}>
                <Link className="chip" href={localizePath(locale, `/tools/category/${c.id}`)}>
                  <Icon name={c.icon} />
                  {c.title[locale]}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}
    </div>
  );
}
