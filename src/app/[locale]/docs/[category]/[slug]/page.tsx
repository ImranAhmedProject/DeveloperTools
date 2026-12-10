import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { LevelBadge } from '@/components/cards/LevelBadge';
import { Section } from '@/components/cards/Section';
import { AnchorHeading } from '@/components/docs/AnchorHeading';
import { DocBlocks } from '@/components/docs/DocBlocks';
import { LinkList } from '@/components/docs/LinkList';
import { PrevNext } from '@/components/docs/PrevNext';
import { RelatedList } from '@/components/docs/RelatedList';
import { TocNarrow, TocWide, uniqueId, type TocItem } from '@/components/docs/Toc';
import { JsonLd } from '@/components/JsonLd';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { RichText } from '@/components/ui/RichText';
import { Status } from '@/components/ui/Status';
import { ALL_DOCS, docsInCategory, getDoc, getDocCategory } from '@/data/docs';
import { fmt, getMessages } from '@/i18n';
import { localizePath } from '@/i18n/locales';
import { requireLocale } from '@/lib/page-locale';
import { resolveRelated } from '@/lib/related';
import { articleLd, breadcrumbLd, buildMetadata } from '@/lib/seo';
import { slugify } from '@/lib/slug';
import { withLocales } from '@/lib/static-params';
import { formatDate } from '@/lib/tr';

type Props = { params: Promise<{ locale: string; category: string; slug: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => withLocales(ALL_DOCS.map((d) => ({ category: d.category, slug: d.slug })));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = await requireLocale(params);
  const { category, slug } = await params;
  const doc = getDoc(category, slug);
  if (!doc) return {};
  return buildMetadata({ locale, path: `/docs/${doc.category}/${doc.slug}`, title: doc.title[locale], description: doc.summary[locale], type: 'article' });
}

export default async function DocPage({ params }: Props) {
  const locale = await requireLocale(params);
  const { category, slug } = await params;
  const doc = getDoc(category, slug);
  const cat = getDocCategory(category);
  if (!doc || !cat) notFound();
  const m = getMessages(locale);
  const path = `/docs/${doc.category}/${doc.slug}`;

  // Unique anchors: the fixed sections keep their ids; a section heading that would collide gets a numeric suffix.
  const used = new Set(['example', 'mistakes', 'practices', 'related', 'official']);
  const sectionIds = doc.sections.map((s) => uniqueId(slugify(s.heading), used));
  const related = resolveRelated(doc.related, locale);
  const toc: TocItem[] = [
    ...doc.sections.map((s, i) => ({ id: sectionIds[i] as string, label: s.heading })),
    { id: 'example', label: m.docs.practicalExample },
    { id: 'mistakes', label: m.docs.commonMistakes },
    { id: 'practices', label: m.docs.bestPractices },
    ...(related.length > 0 ? [{ id: 'related', label: m.docs.relatedTopics }] : []),
    { id: 'official', label: m.docs.official }
  ];
  const hasLegendCallouts = [...doc.intro, ...doc.sections.flatMap((s) => s.blocks), ...doc.example.blocks].some((b) => b.type === 'callout' && (b.kind === 'fact' || b.kind === 'simplified'));

  const siblings = docsInCategory(doc.category);
  const at = siblings.findIndex((d) => d.slug === doc.slug);
  const prevDoc = at > 0 ? siblings[at - 1] : undefined;
  const nextDoc = at >= 0 ? siblings[at + 1] : undefined;
  const link = (d: typeof prevDoc) => (d ? { title: d.title[locale], href: localizePath(locale, `/docs/${d.category}/${d.slug}`) } : undefined);

  return (
    <div className="container page">
      <JsonLd data={articleLd(locale, { headline: doc.title[locale], description: doc.summary[locale], path, dateModified: doc.reviewed })} />
      <JsonLd data={breadcrumbLd(locale, [{ name: m.nav.home, path: '/' }, { name: m.docs.title, path: '/docs' }, { name: cat.title[locale], path: `/docs/${cat.id}` }, { name: doc.title[locale] }])} />
      <Breadcrumbs
        label={m.a11y.breadcrumb}
        items={[
          { label: m.nav.home, href: localizePath(locale, '/') },
          { label: m.docs.title, href: localizePath(locale, '/docs') },
          { label: cat.title[locale], href: localizePath(locale, `/docs/${cat.id}`) },
          { label: doc.title[locale] }
        ]}
      />
      <div className="docpage">
        <article className="docpage__main">
          <header className="pghead">
            <p className="pghead__eyebrow">
              <Link href={localizePath(locale, `/docs/${cat.id}`)}>{cat.title[locale]}</Link>
            </p>
            <h1>
              <span>{doc.title[locale]}</span>
            </h1>
            <p className="pghead__intro">{doc.summary[locale]}</p>
            <div className="docmeta">
              <LevelBadge level={doc.level} locale={locale} />
              <span className="xsmall faint">{fmt(m.docs.reviewed, { date: formatDate(doc.reviewed, locale) })}</span>
            </div>
          </header>

          {locale === 'bn' ? <Status kind="info">{m.docs.englishOnly}</Status> : null}
          <TocNarrow items={toc} title={m.docs.onThisPage} />
          {hasLegendCallouts ? <p className="doclegend small">{m.docs.legendNote}</p> : null}

          <div className="prose">
            <div className="lead">
              <DocBlocks blocks={doc.intro} locale={locale} />
            </div>
            {doc.sections.map((s, i) => (
              <section key={sectionIds[i]} aria-labelledby={sectionIds[i]}>
                <AnchorHeading id={sectionIds[i] as string}>{s.heading}</AnchorHeading>
                <DocBlocks blocks={s.blocks} locale={locale} />
              </section>
            ))}
            <section aria-labelledby="example">
              <AnchorHeading id="example">{m.docs.practicalExample}</AnchorHeading>
              <h3>{doc.example.title}</h3>
              <DocBlocks blocks={doc.example.blocks} locale={locale} />
            </section>
            <section aria-labelledby="mistakes">
              <AnchorHeading id="mistakes">{m.docs.commonMistakes}</AnchorHeading>
              <ul>
                {doc.mistakes.map((t, i) => (
                  <li key={i}>
                    <RichText text={t} locale={locale} />
                  </li>
                ))}
              </ul>
            </section>
            <section aria-labelledby="practices">
              <AnchorHeading id="practices">{m.docs.bestPractices}</AnchorHeading>
              <ul>
                {doc.practices.map((t, i) => (
                  <li key={i}>
                    <RichText text={t} locale={locale} />
                  </li>
                ))}
              </ul>
            </section>
          </div>

          {related.length > 0 ? (
            <Section id="related" title={m.docs.relatedTopics} locale={locale}>
              <RelatedList items={related} locale={locale} />
            </Section>
          ) : null}
          <Section id="official" title={m.docs.official} locale={locale}>
            <LinkList links={doc.official} locale={locale} />
          </Section>
          <PrevNext prev={link(prevDoc)} next={link(nextDoc)} previousLabel={m.docs.previous} nextLabel={m.docs.next} label={cat.title[locale]} />
        </article>
        <aside className="docpage__side">
          <TocWide items={toc} title={m.docs.onThisPage} />
        </aside>
      </div>
    </div>
  );
}
