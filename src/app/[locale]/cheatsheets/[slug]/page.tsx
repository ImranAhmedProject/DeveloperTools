import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { countEntries } from '@/components/cards/CheatsheetCard';
import { Explorer, ExplorerGroup, ExplorerItem, type ExplorerEntry } from '@/components/cards/Explorer';
import { Section } from '@/components/cards/Section';
import { CheatItem } from '@/components/cheatsheets/CheatItem';
import { PrintButton } from '@/components/cheatsheets/PrintButton';
import { LinkList } from '@/components/docs/LinkList';
import { RelatedList } from '@/components/docs/RelatedList';
import { uniqueId } from '@/components/docs/Toc';
import { JsonLd } from '@/components/JsonLd';
import { PageHeader } from '@/components/PageHeader';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { CopyButton } from '@/components/ui/CopyButton';
import { RichText } from '@/components/ui/RichText';
import { ALL_CHEATSHEETS, getCheatsheet } from '@/data/cheatsheets';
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
export const generateStaticParams = () => withLocales(ALL_CHEATSHEETS.map((c) => ({ slug: c.slug })));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = await requireLocale(params);
  const { slug } = await params;
  const sheet = getCheatsheet(slug);
  if (!sheet) return {};
  return buildMetadata({ locale, path: `/cheatsheets/${sheet.slug}`, title: sheet.title[locale], description: sheet.description[locale] });
}

export default async function CheatsheetPage({ params }: Props) {
  const locale = await requireLocale(params);
  const { slug } = await params;
  const sheet = getCheatsheet(slug);
  if (!sheet) notFound();
  const m = getMessages(locale);
  const path = `/cheatsheets/${sheet.slug}`;

  const used = new Set<string>();
  const sections = sheet.sections.map((s, si) => ({
    ...s,
    id: uniqueId(`s-${slugify(s.title)}`, used),
    keys: s.items.map((_, ii) => `${si}:${ii}`)
  }));
  const entries: ExplorerEntry[] = sections.flatMap((s, si) => s.items.map((it, ii) => ({ key: `${si}:${ii}`, text: [s.title, it.code, it.desc, it.example ?? ''].join(' ') })));
  const related = resolveRelated(sheet.related, locale);
  const others = ALL_CHEATSHEETS.filter((c) => c.slug !== sheet.slug);

  return (
    <div className="container page cspage">
      <JsonLd data={articleLd(locale, { headline: sheet.title[locale], description: sheet.description[locale], path, dateModified: sheet.reviewed })} />
      <JsonLd data={breadcrumbLd(locale, [{ name: m.nav.home, path: '/' }, { name: m.cheatsheets.title, path: '/cheatsheets' }, { name: sheet.title[locale] }])} />
      <Breadcrumbs
        label={m.a11y.breadcrumb}
        items={[{ label: m.nav.home, href: localizePath(locale, '/') }, { label: m.cheatsheets.title, href: localizePath(locale, '/cheatsheets') }, { label: sheet.title[locale] }]}
      />
      <PageHeader title={sheet.title[locale]} intro={sheet.description[locale]} icon={sheet.icon}>
        <div className="docmeta">
          <span className="badge">{fmt(m.cheatsheets.entries, { n: localDigits(countEntries(sheet), locale) })}</span>
          <span className="xsmall faint">{fmt(m.docs.reviewed, { date: formatDate(sheet.reviewed, locale) })}</span>
          <PrintButton />
        </div>
      </PageHeader>

      <nav className="csjump" aria-label={m.cheatsheets.sections}>
        <h2 className="csjump__title">{m.cheatsheets.sections}</h2>
        <ul>
          {sections.map((s) => (
            <li key={s.id}>
              <a className="chip" href={`#${s.id}`}>
                {s.title}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <Explorer
        entries={entries}
        searchLabel={m.cheatsheets.searchPlaceholder}
        searchPlaceholder={m.cheatsheets.searchPlaceholder}
        countTemplate={m.cheatsheets.entries}
        emptyTitle={m.cheatsheets.noMatchHint}
        className="cs"
      >
        <div className="stack stack--lg">
          {sections.map((s) => (
            <ExplorerGroup key={s.id} itemKeys={s.keys}>
              <section className="cssection" aria-labelledby={s.id}>
                <header className="cssection__head">
                  <h2 id={s.id}>{s.title}</h2>
                  <CopyButton text={s.items.map((it) => it.code.replace(/\n+$/, '')).join('\n')} label={tr(locale, 'Copy section', 'সেকশন কপি করুন')} variant="ghost" />
                </header>
                {s.note ? (
                  <p className="cssection__note small">
                    <RichText text={s.note} locale={locale} />
                  </p>
                ) : null}
                <div className="cheatlist">
                  {s.items.map((it, ii) => (
                    <ExplorerItem key={s.keys[ii] as string} itemKey={s.keys[ii] as string}>
                      <CheatItem item={it} lang={sheet.lang} locale={locale} />
                    </ExplorerItem>
                  ))}
                </div>
              </section>
            </ExplorerGroup>
          ))}
        </div>
      </Explorer>

      {related.length > 0 ? (
        <Section id="related" title={m.docs.relatedTopics} locale={locale}>
          <RelatedList items={related} locale={locale} />
        </Section>
      ) : null}
      <Section id="official" title={m.cheatsheets.official} locale={locale}>
        <LinkList links={sheet.official} locale={locale} />
      </Section>
      {others.length > 0 ? (
        <nav className="catnav noprint" aria-label={m.cheatsheets.allSheets}>
          <h2 className="catnav__title">{m.cheatsheets.allSheets}</h2>
          <ul>
            {others.map((c) => (
              <li key={c.slug}>
                <Link className="chip" href={localizePath(locale, `/cheatsheets/${c.slug}`)}>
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
