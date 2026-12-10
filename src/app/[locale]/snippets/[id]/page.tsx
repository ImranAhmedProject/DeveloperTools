import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { FavoriteButton } from '@/components/cards/FavoriteButton';
import { RecentTracker } from '@/components/cards/RecentTracker';
import { Section } from '@/components/cards/Section';
import { SnippetCard, snippetLangLabel } from '@/components/cards/SnippetCard';
import { JsonLd } from '@/components/JsonLd';
import { PageHeader } from '@/components/PageHeader';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { Callout } from '@/components/ui/Callout';
import { CodeBlock } from '@/components/ui/CodeBlock';
import { Badge } from '@/components/ui/Misc';
import { Icon } from '@/components/ui/Icon';
import { RichText } from '@/components/ui/RichText';
import { STORAGE_KEYS } from '@/data/site';
import { ALL_SNIPPETS, getSnippet, getSnippetCategory, highlightLangOf, type Snippet } from '@/data/snippets';
import { getMessages } from '@/i18n';
import { localizePath } from '@/i18n/locales';
import { requireLocale } from '@/lib/page-locale';
import { absoluteUrl, breadcrumbLd, buildMetadata } from '@/lib/seo';
import { withLocales } from '@/lib/static-params';
import { tr } from '@/lib/tr';

type Props = { params: Promise<{ locale: string; id: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => withLocales(ALL_SNIPPETS.map((s) => ({ id: s.id })));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = await requireLocale(params);
  const { id } = await params;
  const s = getSnippet(id);
  if (!s) return {};
  return buildMetadata({ locale, path: `/snippets/${s.id}`, title: `${s.title[locale]} (${snippetLangLabel(s.lang)})`, description: s.description[locale] });
}

/** Snippets that share the most tags first, then the same category, then the same language. */
function similar(of: Snippet, limit = 3): Snippet[] {
  return ALL_SNIPPETS.filter((s) => s.id !== of.id)
    .map((s) => ({ s, score: s.tags.filter((t) => of.tags.includes(t)).length * 3 + (s.category === of.category ? 2 : 0) + (s.lang === of.lang ? 1 : 0) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((x) => x.s);
}

export default async function SnippetPage({ params }: Props) {
  const locale = await requireLocale(params);
  const { id } = await params;
  const snippet = getSnippet(id);
  if (!snippet) notFound();
  const m = getMessages(locale);
  const category = getSnippetCategory(snippet.category);
  const lang = highlightLangOf(snippet.lang);
  const more = similar(snippet);

  return (
    <div className="container page snippage">
      <JsonLd data={breadcrumbLd(locale, [{ name: m.nav.home, path: '/' }, { name: m.snippets.title, path: '/snippets' }, { name: snippet.title[locale] }])} />
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'SoftwareSourceCode',
          name: snippet.title[locale],
          description: snippet.description[locale],
          programmingLanguage: snippetLangLabel(snippet.lang),
          url: absoluteUrl(locale, `/snippets/${snippet.id}`),
          codeSampleType: 'code snippet'
        }}
      />
      <Breadcrumbs
        label={m.a11y.breadcrumb}
        items={[{ label: m.nav.home, href: localizePath(locale, '/') }, { label: m.snippets.title, href: localizePath(locale, '/snippets') }, { label: snippet.title[locale] }]}
      />
      <PageHeader title={snippet.title[locale]} intro={snippet.description[locale]} icon="code-xml">
        <div className="docmeta">
          <Badge tone="accent">{snippetLangLabel(snippet.lang)}</Badge>
          {category ? <Badge>{category.title[locale]}</Badge> : null}
          <FavoriteButton storageKey={STORAGE_KEYS.favSnippets} id={snippet.id} withLabel addLabel={m.snippets.addFavorite} removeLabel={m.snippets.removeFavorite} />
        </div>
      </PageHeader>

      <div className="prose snipbody">
        <CodeBlock code={snippet.code} lang={lang} title={snippet.title.en} />
        {snippet.usage ? (
          <section aria-labelledby="usage">
            <h2 id="usage">{m.snippets.usage}</h2>
            <CodeBlock code={snippet.usage} lang={snippet.usageLang ?? lang} />
          </section>
        ) : null}
        {snippet.notes ? (
          <Callout kind="tip" title={tr(locale, 'Notes', 'নোট')}>
            <p>
              <RichText text={snippet.notes} locale={locale} />
            </p>
          </Callout>
        ) : null}
      </div>

      {more.length > 0 ? (
        <Section id="more" title={m.snippets.relatedSnippets} locale={locale}>
          <div className="cards cards--wide">
            {more.map((s) => (
              <SnippetCard key={s.id} snippet={s} locale={locale} previewLines={6} />
            ))}
          </div>
        </Section>
      ) : null}

      <p>
        <Link className="link" href={localizePath(locale, '/snippets')}>
          <Icon name="arrow-left" /> {m.snippets.backToLibrary}
        </Link>
      </p>
      <RecentTracker storageKey={STORAGE_KEYS.recentSnippets} id={snippet.id} />
    </div>
  );
}
