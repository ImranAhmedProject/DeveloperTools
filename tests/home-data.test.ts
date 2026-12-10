import { describe, expect, it } from 'vitest';
import { CHEATSHEET_MANIFEST } from '@/data/cheatsheets';
import { DOC_TOPICS } from '@/data/docs';
import { GUIDE_MANIFEST } from '@/data/guides';
import { HOME_CHEATSHEETS, HOME_DOC_HIGHLIGHTS, HOME_FEATURED, HOME_GUIDES, HOME_POPULAR_TOOLS, HOME_RECENT_TOOLS, HOME_UTILITIES } from '@/data/home';
import { TOOL_SLUGS } from '@/data/tools';

const unique = (list: readonly string[]): boolean => new Set(list).size === list.length;

describe('curated home page lists point at things that exist in the manifests', () => {
  const tools = new Set<string>(TOOL_SLUGS);
  const sheets = new Set(CHEATSHEET_MANIFEST.map((c) => c.slug));
  const guides = new Set(GUIDE_MANIFEST.map((g) => g.slug));
  const topics = new Set(DOC_TOPICS.map((t) => `${t.category}/${t.slug}`));

  it.each([
    ['popular tools', HOME_POPULAR_TOOLS],
    ['recent tools', HOME_RECENT_TOOLS],
    ['utilities', HOME_UTILITIES]
  ])('%s are valid tool slugs, without duplicates', (_name, list) => {
    expect(list.filter((s) => !tools.has(s))).toEqual([]);
    expect(unique(list)).toBe(true);
  });

  it('cheatsheet and guide lists are valid', () => {
    expect(HOME_CHEATSHEETS.filter((s) => !sheets.has(s))).toEqual([]);
    expect(HOME_GUIDES.filter((s) => !guides.has(s))).toEqual([]);
    expect(unique(HOME_CHEATSHEETS)).toBe(true);
    expect(unique(HOME_GUIDES)).toBe(true);
  });

  it('featured resources resolve', () => {
    const broken = HOME_FEATURED.filter((f) => {
      if (f.type === 'tool') return !tools.has(f.slug);
      if (f.type === 'cheatsheet') return !sheets.has(f.slug);
      if (f.type === 'guide') return !guides.has(f.slug);
      return !topics.has(`${f.category}/${f.slug}`);
    });
    expect(broken).toEqual([]);
  });

  it('documentation highlights belong to their category', () => {
    const broken: string[] = [];
    for (const [category, slugs] of Object.entries(HOME_DOC_HIGHLIGHTS)) {
      for (const slug of slugs) if (!topics.has(`${category}/${slug}`)) broken.push(`${category}/${slug}`);
    }
    expect(broken).toEqual([]);
  });
});
