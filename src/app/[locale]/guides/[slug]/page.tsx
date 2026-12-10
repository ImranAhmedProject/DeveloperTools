import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { LevelBadge } from '@/components/cards/LevelBadge';
import { Section } from '@/components/cards/Section';
import { AnchorHeading } from '@/components/docs/AnchorHeading';
import { DocBlocks } from '@/components/docs/DocBlocks';
import { LinkList } from '@/components/docs/LinkList';
import { RelatedList } from '@/components/docs/RelatedList';
import { TocNarrow, TocWide, uniqueId, type TocItem } from '@/components/docs/Toc';
import { Checklist } from '@/components/guides/Checklist';
import { JsonLd } from '@/components/JsonLd';
import { Badge } from '@/components/ui/Misc';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { RichText } from '@/components/ui/RichText';
import { Status } from '@/components/ui/Status';
import { ALL_GUIDES, getGuide } from '@/data/guides';
import { fmt, getMessages, localDigits } from '@/i18n';
import { localizePath } from '@/i18n/locales';
import { requireLocale } from '@/lib/page-locale';
import { resolveRelated } from '@/lib/related';
import { articleLd, breadcrumbLd, buildMetadata } from '@/lib/seo';
import { slugify } from '@/lib/slug';
import { withLocales } from '@/lib/static-params';
import { formatDate, tr } from '@/lib/tr';

type Props = { params: Promise<{ locale: string; slug: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => withLocales(ALL_GUIDES.map((g) => ({ slug: g.slug })));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = await requireLocale(params);
  const { slug } = await params;
  const g = getGuide(slug);
  if (!g) return {};
  return buildMetadata({ locale, path: `/guides/${g.slug}`, title: g.title[locale], description: g.summary[locale], type: 'article' });
}

export default async function GuidePage({ params }: Props) {
  const locale = await requireLocale(params);
  const { slug } = await params;
  const guide = getGuide(slug);
  if (!guide) notFound();
  const m = getMessages(locale);
  const path = `/guides/${guide.slug}`;

  const used = new Set(['prerequisites', 'checklist', 'next', 'official']);
  const stepIds = guide.steps.map((s, i) => uniqueId(`step-${i + 1}-${slugify(s.title)}`, used));
  const next = resolveRelated(guide.next, locale);
  const toc: TocItem[] = [
    ...(guide.prerequisites.length > 0 ? [{ id: 'prerequisites', label: m.guides.prerequisites }] : []),
    ...guide.steps.map((s, i) => ({ id: stepIds[i] as string, label: `${localDigits(i + 1, locale)}. ${s.title}` })),
    { id: 'checklist', label: tr(locale, 'Check your work', 'নিজের কাজ যাচাই করুন') },
    ...(next.length > 0 ? [{ id: 'next', label: m.guides.nextSteps }] : []),
    { id: 'official', label: m.docs.official }
  ];
  const others = ALL_GUIDES.filter((g) => g.slug !== guide.slug).slice(0, 3);

  return (
    <div className="container page">
      <JsonLd data={articleLd(locale, { headline: guide.title[locale], description: guide.summary[locale], path, dateModified: guide.reviewed })} />
      <JsonLd data={breadcrumbLd(locale, [{ name: m.nav.home, path: '/' }, { name: m.guides.title, path: '/guides' }, { name: guide.title[locale] }])} />
      <Breadcrumbs
        label={m.a11y.breadcrumb}
        items={[{ label: m.nav.home, href: localizePath(locale, '/') }, { label: m.guides.title, href: localizePath(locale, '/guides') }, { label: guide.title[locale] }]}
      />
      <div className="docpage">
        <article className="docpage__main">
          <header className="pghead">
            <p className="pghead__eyebrow">{m.guides.title}</p>
            <h1>
              <span>{guide.title[locale]}</span>
            </h1>
            <p className="pghead__intro">{guide.summary[locale]}</p>
            <div className="docmeta">
              <LevelBadge level={guide.level} locale={locale} />
              <Badge icon="clock">{fmt(m.guides.minRead, { n: localDigits(guide.minutes, locale) })}</Badge>
              <Badge>{fmt(m.guides.steps, { n: localDigits(guide.steps.length, locale) })}</Badge>
              <span className="xsmall faint">{fmt(m.docs.reviewed, { date: formatDate(guide.reviewed, locale) })}</span>
            </div>
          </header>
          {locale === 'bn' ? <Status kind="info">{m.docs.englishOnly}</Status> : null}
          <TocNarrow items={toc} title={m.docs.onThisPage} />

          <div className="prose">
            <div className="lead">
              <DocBlocks blocks={guide.intro} locale={locale} />
            </div>
            {guide.prerequisites.length > 0 ? (
              <section aria-labelledby="prerequisites">
                <AnchorHeading id="prerequisites">{m.guides.prerequisites}</AnchorHeading>
                <ul>
                  {guide.prerequisites.map((t, i) => (
                    <li key={i}>
                      <RichText text={t} locale={locale} />
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
            {guide.steps.map((s, i) => (
              <section key={stepIds[i]} aria-labelledby={stepIds[i]} className="guidestep">
                <AnchorHeading id={stepIds[i] as string}>
                  <span className="stepnum" aria-hidden="true">
                    {localDigits(i + 1, locale)}
                  </span>
                  <span className="sr-only">{tr(locale, 'Step', 'ধাপ')} {localDigits(i + 1, locale)}: </span>
                  {s.title}
                </AnchorHeading>
                <DocBlocks blocks={s.blocks} locale={locale} />
              </section>
            ))}
            <section aria-labelledby="checklist">
              <AnchorHeading id="checklist">{tr(locale, 'Check your work', 'নিজের কাজ যাচাই করুন')}</AnchorHeading>
              <Checklist items={guide.checklist.map((t, i) => <RichText key={i} text={t} locale={locale} />)} />
            </section>
          </div>

          {next.length > 0 ? (
            <Section id="next" title={m.guides.nextSteps} locale={locale}>
              <RelatedList items={next} locale={locale} />
            </Section>
          ) : null}
          <Section id="official" title={m.docs.official} locale={locale}>
            <LinkList links={guide.official} locale={locale} />
          </Section>
          {others.length > 0 ? (
            <nav className="catnav" aria-label={m.guides.relatedGuides}>
              <h2 className="catnav__title">{m.guides.relatedGuides}</h2>
              <ul>
                {others.map((g) => (
                  <li key={g.slug}>
                    <a className="chip" href={localizePath(locale, `/guides/${g.slug}`)}>
                      {g.title[locale]}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          ) : null}
        </article>
        <aside className="docpage__side">
          <TocWide items={toc} title={m.docs.onThisPage} />
        </aside>
      </div>
    </div>
  );
}
