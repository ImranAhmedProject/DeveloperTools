import { ALL_CHEATSHEETS } from '@/data/cheatsheets';
import type { DocBlock } from '@/data/content-types';
import { ALL_DOCS, getDocCategory } from '@/data/docs';
import { ALL_GUIDES } from '@/data/guides';
import { ALL_RESOURCES, getResourceCategory } from '@/data/resources';
import { ALL_SNIPPETS, getSnippetCategory } from '@/data/snippets';
import { ALL_TOOLS, TOOL_CATEGORIES } from '@/data/tools';
import { localizePath } from '@/i18n/locales';
import type { Locale } from '@/types';
import type { SearchRecord } from './types';

/**
 * Builds the compact search index for one language from the content registries. Used by the static route handler
 * (`/search-index/<locale>`) and by tests. The registries may be incomplete while content is being added; nothing here assumes counts.
 */

/** Inline markup (`code`, **bold**, [label](url)) → plain text. */
const plain = (s: string): string =>
  s
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[`*]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

const cap = (s: string, n: number): string => (s.length > n ? s.slice(0, n) : s);
const join = (parts: Array<string | undefined>): string => Array.from(new Set(parts.filter((p): p is string => Boolean(p)).join(' ').split(/\s+/))).join(' ');

function blockText(b: DocBlock): string {
  switch (b.type) {
    case 'p':
    case 'callout':
      return plain(b.text);
    case 'list':
      return b.items.map(plain).join(' ');
    case 'table':
      return [...b.head, ...b.rows.flat()].map(plain).join(' ');
    case 'code':
      return '';
  }
}

export function buildSearchIndex(locale: Locale): SearchRecord[] {
  const out: SearchRecord[] = [];
  const url = (path: string): string => localizePath(locale, path);

  for (const t of ALL_TOOLS) {
    const guide = t.guide[locale] ?? t.guide.en;
    const category = TOOL_CATEGORIES.find((c) => c.id === t.category);
    out.push({
      id: `tool:${t.slug}`,
      type: 'tool',
      title: t.title[locale],
      url: url(`/tools/${t.slug}`),
      desc: t.description[locale],
      keywords: join([...t.keywords, t.title.en, t.slug.replace(/-/g, ' ')]),
      category: category?.title[locale],
      content: cap(plain([...guide.how, ...(guide.tips ?? []), ...(guide.faq?.map((f) => f.q) ?? [])].join(' ')), 900)
    });
  }

  for (const a of ALL_DOCS) {
    const body = [...a.intro.map(blockText), ...a.sections.flatMap((s) => [s.heading, ...s.blocks.map(blockText)])].join(' ');
    out.push({
      id: `doc:${a.category}/${a.slug}`,
      type: 'doc',
      title: a.title[locale],
      url: url(`/docs/${a.category}/${a.slug}`),
      desc: a.summary[locale],
      keywords: join([...a.keywords, a.title.en]),
      category: getDocCategory(a.category)?.title[locale],
      content: cap(body.replace(/\s+/g, ' ').trim(), 1500)
    });
  }

  for (const c of ALL_CHEATSHEETS) {
    const body = c.sections.flatMap((s) => [s.title, ...s.items.map((i) => `${plain(i.desc)} ${i.code.split('\n')[0] ?? ''}`)]).join(' ');
    out.push({
      id: `cheatsheet:${c.slug}`,
      type: 'cheatsheet',
      title: c.title[locale],
      url: url(`/cheatsheets/${c.slug}`),
      desc: c.description[locale],
      keywords: join([...c.keywords, c.title.en]),
      content: cap(body.replace(/\s+/g, ' ').trim(), 1500)
    });
  }

  for (const s of ALL_SNIPPETS) {
    out.push({
      id: `snippet:${s.id}`,
      type: 'snippet',
      title: s.title[locale],
      url: url(`/snippets/${s.id}`),
      desc: s.description[locale],
      keywords: join([...s.tags, s.lang, s.title.en]),
      category: getSnippetCategory(s.category)?.title[locale],
      content: cap(s.code.replace(/\s+/g, ' ').trim(), 700)
    });
  }

  for (const r of ALL_RESOURCES) {
    out.push({
      id: `resource:${r.id}`,
      type: 'resource',
      title: r.name,
      url: url(`/resources#${r.id}`),
      desc: r.description,
      keywords: join(r.tags),
      category: getResourceCategory(r.category)?.title[locale],
      external: r.url
    });
  }

  for (const g of ALL_GUIDES) {
    const body = [...g.prerequisites.map(plain), ...g.steps.map((s) => s.title)].join(' ');
    out.push({
      id: `guide:${g.slug}`,
      type: 'guide',
      title: g.title[locale],
      url: url(`/guides/${g.slug}`),
      desc: g.summary[locale],
      keywords: join([...g.keywords, g.title.en]),
      content: cap(body, 900)
    });
  }

  return out;
}
