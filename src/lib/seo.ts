import type { Metadata } from 'next';
import { LOCALES, OG_LOCALE, PORTFOLIO_URL, SITE_NAME, SITE_URL } from '@/data/site';
import { localizePath } from '@/i18n/locales';
import type { Locale } from '@/types';

/** Absolute public address of a page. English has no prefix: absoluteUrl('en', '/tools') → https://…/tools ; the home page has no trailing slash. */
export function absoluteUrl(locale: Locale, path = '/'): string {
  const local = localizePath(locale, path);
  return local === '/' ? SITE_URL : `${SITE_URL}${local}`;
}

export interface MetaInput {
  locale: Locale;
  /** Path WITHOUT language prefix ('/tools/json-formatter'). */
  path: string;
  title: string;
  description: string;
  type?: 'website' | 'article';
  noindex?: boolean;
  /** Use the title exactly as given (home page) instead of "<title> · ImranTech Developer Resources". */
  absoluteTitle?: boolean;
}

const OG_IMAGE = { url: '/og-default.png', width: 1200, height: 630 };

/** Metadata for every page: title, description, canonical, language alternates, Open Graph, Twitter card and (optionally) noindex. */
export function buildMetadata({ locale, path, title, description, type = 'website', noindex = false, absoluteTitle = false }: MetaInput): Metadata {
  const url = absoluteUrl(locale, path);
  const shownTitle = absoluteTitle ? title : `${title} · ${SITE_NAME}`;
  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    alternates: {
      canonical: url,
      languages: { en: absoluteUrl('en', path), bn: absoluteUrl('bn', path), 'x-default': absoluteUrl('en', path) }
    },
    openGraph: {
      type,
      title: shownTitle,
      description,
      url,
      siteName: SITE_NAME,
      locale: OG_LOCALE[locale],
      alternateLocale: LOCALES.filter((l) => l !== locale).map((l) => OG_LOCALE[l]),
      images: [{ ...OG_IMAGE, alt: SITE_NAME }]
    } as NonNullable<Metadata['openGraph']>,
    twitter: { card: 'summary_large_image', title: shownTitle, description, images: [OG_IMAGE.url] },
    ...(noindex ? { robots: { index: false, follow: true } } : {})
  };
}

/* ───────── JSON-LD (schema.org). Render with <JsonLd data={…} />. ───────── */
const CTX = 'https://schema.org';
const publisher = { '@type': 'Organization', name: 'ImranTech', url: PORTFOLIO_URL };

export function webSiteLd(locale: Locale, description: string) {
  return {
    '@context': CTX,
    '@type': 'WebSite',
    name: SITE_NAME,
    url: absoluteUrl(locale, '/'),
    description,
    inLanguage: locale === 'bn' ? 'bn-BD' : 'en',
    publisher,
    potentialAction: { '@type': 'SearchAction', target: { '@type': 'EntryPoint', urlTemplate: `${SITE_URL}${localizePath(locale, '/search')}?q={search_term_string}` }, 'query-input': 'required name=search_term_string' }
  };
}

export function breadcrumbLd(locale: Locale, items: Array<{ name: string; path?: string }>) {
  return {
    '@context': CTX,
    '@type': 'BreadcrumbList',
    itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, ...(it.path ? { item: absoluteUrl(locale, it.path) } : {}) }))
  };
}

export function toolLd(locale: Locale, tool: { name: string; description: string; path: string }) {
  return {
    '@context': CTX,
    '@type': 'WebApplication',
    name: tool.name,
    description: tool.description,
    url: absoluteUrl(locale, tool.path),
    applicationCategory: 'DeveloperApplication',
    operatingSystem: 'Any (runs in a web browser)',
    browserRequirements: 'Requires JavaScript',
    isAccessibleForFree: true,
    inLanguage: locale === 'bn' ? 'bn-BD' : 'en',
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    publisher
  };
}

export function articleLd(locale: Locale, article: { headline: string; description: string; path: string; dateModified: string }) {
  return {
    '@context': CTX,
    '@type': 'TechArticle',
    headline: article.headline,
    description: article.description,
    url: absoluteUrl(locale, article.path),
    mainEntityOfPage: absoluteUrl(locale, article.path),
    dateModified: article.dateModified,
    inLanguage: 'en',
    author: publisher,
    publisher
  };
}

export function collectionLd(locale: Locale, page: { name: string; description: string; path: string; items?: Array<{ name: string; path: string }> }) {
  return {
    '@context': CTX,
    '@type': 'CollectionPage',
    name: page.name,
    description: page.description,
    url: absoluteUrl(locale, page.path),
    inLanguage: locale === 'bn' ? 'bn-BD' : 'en',
    isPartOf: { '@type': 'WebSite', name: SITE_NAME, url: absoluteUrl(locale, '/') },
    ...(page.items && page.items.length > 0
      ? { mainEntity: { '@type': 'ItemList', itemListElement: page.items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, url: absoluteUrl(locale, it.path) })) } }
      : {})
  };
}

export function faqLd(faq: Array<{ q: string; a: string }>) {
  const plain = (s: string): string => s.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/[`*]/g, '');
  return {
    '@context': CTX,
    '@type': 'FAQPage',
    mainEntity: faq.map((f) => ({ '@type': 'Question', name: plain(f.q), acceptedAnswer: { '@type': 'Answer', text: plain(f.a) } }))
  };
}
