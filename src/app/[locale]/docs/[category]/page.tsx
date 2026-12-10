import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { DocCard } from '@/components/cards/DocCard';
import { JsonLd } from '@/components/JsonLd';
import { PageHeader } from '@/components/PageHeader';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { Icon } from '@/components/ui/Icon';
import { DOC_CATEGORIES, docsInCategory, getDocCategory } from '@/data/docs';
import { fmt, getMessages, localDigits } from '@/i18n';
import { localizePath } from '@/i18n/locales';
import { requireLocale } from '@/lib/page-locale';
import { breadcrumbLd, buildMetadata, collectionLd } from '@/lib/seo';
import { withLocales } from '@/lib/static-params';

type Props = { params: Promise<{ locale: string; category: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => withLocales(DOC_CATEGORIES.filter((c) => docsInCategory(c.id).length > 0).map((c) => ({ category: c.id })));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = await requireLocale(params);
  const { category } = await params;
  const cat = getDocCategory(category);
  if (!cat) return {};
  return buildMetadata({ locale, path: `/docs/${cat.id}`, title: cat.title[locale], description: cat.description[locale] });
}

export default async function DocCategoryPage({ params }: Props) {
  const locale = await requireLocale(params);
  const { category } = await params;
  const cat = getDocCategory(category);
  if (!cat) notFound();
  const docs = docsInCategory(cat.id);
  if (docs.length === 0) notFound();
  const m = getMessages(locale);
  const others = DOC_CATEGORIES.filter((c) => c.id !== cat.id && docsInCategory(c.id).length > 0);

  return (
    <div className="container page">
      <JsonLd data={breadcrumbLd(locale, [{ name: m.nav.home, path: '/' }, { name: m.docs.title, path: '/docs' }, { name: cat.title[locale] }])} />
      <JsonLd data={collectionLd(locale, { name: cat.title[locale], description: cat.description[locale], path: `/docs/${cat.id}`, items: docs.map((d) => ({ name: d.title[locale], path: `/docs/${d.category}/${d.slug}` })) })} />
      <Breadcrumbs
        label={m.a11y.breadcrumb}
        items={[{ label: m.nav.home, href: localizePath(locale, '/') }, { label: m.docs.title, href: localizePath(locale, '/docs') }, { label: cat.title[locale] }]}
      />
      <PageHeader title={cat.title[locale]} intro={cat.description[locale]} icon={cat.icon}>
        <p className="pghead__meta">{fmt(m.docs.articles, { n: localDigits(docs.length, locale) })}</p>
      </PageHeader>
      <div className="cards">
        {docs.map((d) => (
          <DocCard key={d.slug} doc={d} locale={locale} />
        ))}
      </div>
      {others.length > 0 ? (
        <nav aria-label={m.docs.categories} className="catnav">
          <h2 className="catnav__title">{m.docs.categories}</h2>
          <ul>
            {others.map((c) => (
              <li key={c.id}>
                <Link className="chip" href={localizePath(locale, `/docs/${c.id}`)}>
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
