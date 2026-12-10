import type { MetadataRoute } from 'next';
import { ALL_CHEATSHEETS } from '@/data/cheatsheets';
import { ALL_DOCS, DOC_CATEGORIES, docsInCategory } from '@/data/docs';
import { ALL_GUIDES } from '@/data/guides';
import { LOCALES } from '@/data/site';
import { ALL_SNIPPETS } from '@/data/snippets';
import { ALL_TOOLS, TOOL_CATEGORIES, toolsInCategory } from '@/data/tools';
import { absoluteUrl } from '@/lib/seo';

/** The date the structure of the site (lists, tools, text) last changed. Update it with each release; pages with a review date use that instead. */
const SITE_LASTMOD = '2026-12-09';

interface Entry {
  path: string;
  lastModified?: string;
  priority: number;
  changeFrequency: 'weekly' | 'monthly' | 'yearly';
}

export const dynamic = 'force-static';

export default function sitemap(): MetadataRoute.Sitemap {
  const entries: Entry[] = [
    { path: '/', priority: 1, changeFrequency: 'weekly' },
    { path: '/tools', priority: 0.9, changeFrequency: 'weekly' },
    { path: '/docs', priority: 0.9, changeFrequency: 'weekly' },
    { path: '/cheatsheets', priority: 0.8, changeFrequency: 'monthly' },
    { path: '/snippets', priority: 0.8, changeFrequency: 'monthly' },
    { path: '/resources', priority: 0.7, changeFrequency: 'monthly' },
    { path: '/guides', priority: 0.8, changeFrequency: 'monthly' },
    { path: '/about', priority: 0.4, changeFrequency: 'yearly' },
    { path: '/privacy', priority: 0.3, changeFrequency: 'yearly' },
    ...TOOL_CATEGORIES.filter((c) => toolsInCategory(c.id).length > 0).map((c): Entry => ({ path: `/tools/category/${c.id}`, priority: 0.7, changeFrequency: 'monthly' })),
    ...ALL_TOOLS.map((t): Entry => ({ path: `/tools/${t.slug}`, priority: 0.8, changeFrequency: 'monthly' })),
    ...DOC_CATEGORIES.filter((c) => docsInCategory(c.id).length > 0).map((c): Entry => ({ path: `/docs/${c.id}`, priority: 0.7, changeFrequency: 'monthly' })),
    ...ALL_DOCS.map((d): Entry => ({ path: `/docs/${d.category}/${d.slug}`, lastModified: d.reviewed, priority: 0.7, changeFrequency: 'monthly' })),
    ...ALL_CHEATSHEETS.map((c): Entry => ({ path: `/cheatsheets/${c.slug}`, lastModified: c.reviewed, priority: 0.7, changeFrequency: 'monthly' })),
    ...ALL_SNIPPETS.map((s): Entry => ({ path: `/snippets/${s.id}`, priority: 0.5, changeFrequency: 'monthly' })),
    ...ALL_GUIDES.map((g): Entry => ({ path: `/guides/${g.slug}`, lastModified: g.reviewed, priority: 0.7, changeFrequency: 'monthly' }))
  ];

  return entries.flatMap((e) =>
    LOCALES.map((locale) => ({
      url: absoluteUrl(locale, e.path),
      lastModified: e.lastModified ?? SITE_LASTMOD,
      changeFrequency: e.changeFrequency,
      priority: e.priority,
      alternates: { languages: { en: absoluteUrl('en', e.path), bn: absoluteUrl('bn', e.path) } }
    }))
  );
}
