import { describe, expect, it } from 'vitest';
import { ALL_CHEATSHEETS, CHEATSHEET_MANIFEST } from '@/data/cheatsheets';
import { ALL_DOCS, DOC_CATEGORIES, DOC_TOPICS, getDoc } from '@/data/docs';
import { ALL_GUIDES, GUIDE_MANIFEST } from '@/data/guides';
import { ALL_RESOURCES, RESOURCE_CATEGORIES } from '@/data/resources';
import { ALL_SNIPPETS, SNIPPET_CATEGORIES, SNIPPET_LANGS } from '@/data/snippets';
import { getTool } from '@/data/tools';
import type { DocBlock, RelatedRef } from '@/data/content-types';
import type { LinkRef } from '@/types';

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const SHORTENERS = /^(?:www\.)?(?:bit\.ly|t\.co|goo\.gl|tinyurl\.com|ow\.ly|buff\.ly|is\.gd|rebrand\.ly|cutt\.ly|shorturl\.at)$/i;

function expectLinks(links: readonly LinkRef[] | undefined) {
  for (const link of links ?? []) {
    const url = new URL(link.url); // throws on an invalid URL
    expect(url.protocol).toBe('https:');
    expect(url.hostname).not.toMatch(/^(localhost|127\.|10\.|192\.168\.)/);
    expect(url.hostname).not.toMatch(SHORTENERS);
    expect(link.label.trim().length).toBeGreaterThan(2);
    expect(['official', 'spec', 'reference']).toContain(link.kind);
  }
}

function textOf(blocks: readonly DocBlock[]): string {
  return blocks
    .map((b) => (b.type === 'p' || b.type === 'callout' ? b.text : b.type === 'list' ? b.items.join(' ') : b.type === 'code' ? b.code : b.rows.flat().join(' ')))
    .join(' ');
}

function expectRelated(refs: readonly RelatedRef[] | undefined) {
  for (const ref of refs ?? []) {
    if (ref.type === 'tool') expect(getTool(ref.slug), `related tool ${ref.slug}`).toBeDefined();
    if (ref.type === 'doc') expect(DOC_TOPICS.some((t) => t.category === ref.category && t.slug === ref.slug), `related doc ${ref.category}/${ref.slug}`).toBe(true);
    if (ref.type === 'cheatsheet') expect(CHEATSHEET_MANIFEST.some((c) => c.slug === ref.slug), `related cheatsheet ${ref.slug}`).toBe(true);
    if (ref.type === 'guide') expect(GUIDE_MANIFEST.some((g) => g.slug === ref.slug), `related guide ${ref.slug}`).toBe(true);
  }
}

describe('manifests', () => {
  it('lists 64 documentation topics in 7 categories, each topic once', () => {
    expect(DOC_CATEGORIES).toHaveLength(7);
    expect(DOC_TOPICS).toHaveLength(64);
    const keys = DOC_TOPICS.map((t) => `${t.category}/${t.slug}`);
    expect(new Set(keys).size).toBe(keys.length);
    const categories = new Set(DOC_CATEGORIES.map((c) => c.id as string));
    for (const topic of DOC_TOPICS) expect(categories.has(topic.category)).toBe(true);
  });

  it('lists 20 cheatsheets, 13 guides and 14 resource categories', () => {
    expect(CHEATSHEET_MANIFEST).toHaveLength(20);
    expect(GUIDE_MANIFEST).toHaveLength(13);
    expect(RESOURCE_CATEGORIES).toHaveLength(14);
  });
});

describe('documentation articles', () => {
  it('only publishes articles that belong to a manifest topic', () => {
    for (const article of ALL_DOCS) expect(DOC_TOPICS.some((t) => t.category === article.category && t.slug === article.slug)).toBe(true);
  });

  it.each(ALL_DOCS.map((a) => [`${a.category}/${a.slug}`, a] as const))('%s is complete and consistent', (_key, article) => {
    expect(article.title.en.length).toBeGreaterThan(2);
    expect(article.title.bn.length).toBeGreaterThan(2);
    expect(article.summary.en.length).toBeGreaterThan(30);
    expect(article.summary.bn.length).toBeGreaterThan(10);
    expect(article.intro.length).toBeGreaterThanOrEqual(1);
    expect(article.sections.length).toBeGreaterThanOrEqual(3);
    for (const section of article.sections) {
      expect(section.heading.trim().length).toBeGreaterThan(2);
      expect(section.blocks.length).toBeGreaterThan(0);
    }
    expect(textOf(article.example.blocks).length).toBeGreaterThan(40);
    expect(article.mistakes.length).toBeGreaterThanOrEqual(3);
    expect(article.practices.length).toBeGreaterThanOrEqual(3);
    expect(article.official.length).toBeGreaterThanOrEqual(1);
    expect(article.reviewed).toMatch(DATE);
    const words = [article.intro, ...article.sections.map((s) => s.blocks), article.example.blocks].map(textOf).join(' ').split(/\s+/).length;
    expect(words).toBeGreaterThan(350);
    expectLinks(article.official);
    expectRelated(article.related);
    expect(getDoc(article.category, article.slug)).toBe(article);
  });
});

describe('cheatsheets', () => {
  it('only publishes cheatsheets that are in the manifest', () => {
    for (const sheet of ALL_CHEATSHEETS) expect(CHEATSHEET_MANIFEST.some((m) => m.slug === sheet.slug)).toBe(true);
  });

  it.each(ALL_CHEATSHEETS.map((c) => [c.slug, c] as const))('%s is complete', (_slug, sheet) => {
    expect(sheet.sections.length).toBeGreaterThanOrEqual(5);
    const titles = sheet.sections.map((s) => s.title);
    expect(new Set(titles).size).toBe(titles.length);
    for (const section of sheet.sections) {
      expect(section.items.length).toBeGreaterThanOrEqual(3);
      for (const item of section.items) {
        expect(item.code.trim().length).toBeGreaterThan(0);
        expect(item.desc.trim().length).toBeGreaterThan(3);
      }
    }
    expect(sheet.reviewed).toMatch(DATE);
    expectLinks(sheet.official);
    expectRelated(sheet.related);
  });
});

describe('code snippets', () => {
  it('has unique ids that start with their language prefix style', () => {
    const ids = ALL_SNIPPETS.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)+$/);
  });

  it.each(ALL_SNIPPETS.map((s) => [s.id, s] as const))('%s is well-formed', (_id, snippet) => {
    expect(SNIPPET_LANGS.map((l) => l.id as string)).toContain(snippet.lang);
    expect(SNIPPET_CATEGORIES.map((c) => c.id as string)).toContain(snippet.category);
    expect(snippet.title.en.length).toBeGreaterThan(2);
    expect(snippet.title.bn.length).toBeGreaterThan(2);
    expect(snippet.description.en.length).toBeGreaterThan(10);
    expect(snippet.description.bn.length).toBeGreaterThan(5);
    expect(snippet.tags.length).toBeGreaterThanOrEqual(2);
    for (const tag of snippet.tags) expect(tag).toBe(tag.toLowerCase());
    const lines = snippet.code.trimEnd().split('\n').length;
    expect(lines).toBeGreaterThanOrEqual(2);
    expect(lines).toBeLessThanOrEqual(80);
    expect(snippet.code).not.toMatch(/\b(TODO|FIXME|lorem ipsum)\b/i);
  });
});

describe('guides', () => {
  it('only publishes guides that are in the manifest', () => {
    for (const guide of ALL_GUIDES) expect(GUIDE_MANIFEST.some((m) => m.slug === guide.slug)).toBe(true);
  });

  it.each(ALL_GUIDES.map((g) => [g.slug, g] as const))('%s is complete', (_slug, guide) => {
    expect(guide.steps.length).toBeGreaterThanOrEqual(5);
    expect(guide.steps.length).toBeLessThanOrEqual(10);
    expect(guide.checklist.length).toBeGreaterThanOrEqual(4);
    expect(guide.official.length).toBeGreaterThanOrEqual(1);
    expect(guide.reviewed).toMatch(DATE);
    expectLinks(guide.official);
    expectRelated(guide.next);
  });
});

describe('resource directory', () => {
  it('uses unique https URLs, no link shorteners and known categories', () => {
    const urls = ALL_RESOURCES.map((r) => new URL(r.url).href.replace(/\/$/, ''));
    expect(new Set(urls).size).toBe(urls.length);
    const ids = new Set(ALL_RESOURCES.map((r) => r.id));
    expect(ids.size).toBe(ALL_RESOURCES.length);
    const categories = new Set(RESOURCE_CATEGORIES.map((c) => c.id as string));
    for (const resource of ALL_RESOURCES) {
      const url = new URL(resource.url);
      expect(url.protocol).toBe('https:');
      expect(url.hostname).not.toMatch(SHORTENERS);
      expect(url.search).not.toMatch(/(?:^|[?&])(?:ref|aff|affiliate|utm_[a-z]+)=/i);
      expect(categories.has(resource.category)).toBe(true);
      expect(resource.description.trim().length).toBeGreaterThan(20);
      expect(resource.verified).toMatch(DATE);
      expect(resource.tags.length).toBeGreaterThanOrEqual(1);
    }
  });
});
