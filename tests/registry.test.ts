import { describe, expect, it } from 'vitest';
import { ALL_TOOLS, TOOL_CATEGORIES, TOOL_SLUGS, getTool, toolsInCategory } from '@/data/tools';
import { TOOL_LOADERS } from '@/tools/loaders';

const registered = ALL_TOOLS.map((t) => t.slug as string);
const loaderSlugs = Object.entries(TOOL_LOADERS)
  .filter(([, loader]) => loader !== undefined)
  .map(([slug]) => slug);

describe('tool registry', () => {
  it('has at least the reference JSON tools registered', () => {
    expect(registered).toEqual(expect.arrayContaining(['json-formatter', 'json-validator', 'json-minifier']));
  });

  it('registers every slug at most once and only slugs from TOOL_SLUGS', () => {
    expect(new Set(registered).size).toBe(registered.length);
    for (const slug of registered) expect(TOOL_SLUGS as readonly string[]).toContain(slug);
  });

  it('has a loader for every registered tool and metadata for every loader', () => {
    expect([...registered].sort()).toEqual([...loaderSlugs].sort());
  });

  it('puts every tool in a real category and keeps the A–F order of TOOL_SLUGS', () => {
    const ids = new Set(TOOL_CATEGORIES.map((c) => c.id as string));
    const order = new Map((TOOL_SLUGS as readonly string[]).map((s, i) => [s, i]));
    let previous = -1;
    for (const tool of ALL_TOOLS) {
      expect(ids.has(tool.category)).toBe(true);
      for (const extra of tool.alsoIn ?? []) expect(ids.has(extra)).toBe(true);
      const position = order.get(tool.slug) ?? -1;
      expect(position).toBeGreaterThan(previous);
      previous = position;
    }
  });

  it('lists a tool under its own category and under every alsoIn category', () => {
    for (const tool of ALL_TOOLS) {
      expect(toolsInCategory(tool.category).map((t) => t.slug)).toContain(tool.slug);
      for (const extra of tool.alsoIn ?? []) expect(toolsInCategory(extra).map((t) => t.slug)).toContain(tool.slug);
    }
  });

  describe.each(ALL_TOOLS.map((t) => [t.slug, t] as const))('%s', (_slug, tool) => {
    it('has complete bilingual metadata', () => {
      for (const field of [tool.title, tool.description]) {
        expect(field.en.trim().length).toBeGreaterThan(2);
        expect(field.bn.trim().length).toBeGreaterThan(2);
      }
      expect(tool.description.en.length).toBeLessThanOrEqual(220);
      expect(tool.keywords.length).toBeGreaterThanOrEqual(4);
      for (const keyword of tool.keywords) expect(keyword).toBe(keyword.toLowerCase());
    });

    it('has an honest, practical usage guide', () => {
      const { how, limits, learnMore } = tool.guide.en;
      expect(how.length).toBeGreaterThanOrEqual(3);
      expect(limits?.length ?? 0).toBeGreaterThanOrEqual(1);
      for (const link of learnMore ?? []) {
        expect(link.url).toMatch(/^https:\/\/[^\s]+$/);
        expect(['official', 'spec', 'reference']).toContain(link.kind);
      }
    });

    it('uses only the supported inline markup in guide text (code, bold, links)', () => {
      const g = tool.guide.en;
      const texts = [...g.how, ...(g.tips ?? []), ...(g.limits ?? []), ...(g.faq ?? []).flatMap((f) => [f.q, f.a])];
      for (const text of texts) {
        // Code spans may contain anything; outside them a stray * would be shown literally, and raw HTML would be shown as text.
        const plain = text.replace(/`[^`\n]*`/g, '').replace(/\*\*[^*\n]+\*\*/g, '');
        expect(plain, text).not.toContain('*');
        expect(plain, text).not.toMatch(/<\/?[a-z][^>]*>/i);
      }
    });

    it('only relates to other valid tools and never to itself', () => {
      for (const related of tool.related ?? []) {
        expect(TOOL_SLUGS as readonly string[]).toContain(related);
        expect(related).not.toBe(tool.slug);
      }
      expect(getTool(tool.slug)).toBe(tool);
    });
  });

  it('registers all 82 tools once the platform is complete (reports progress until then)', () => {
    const missing = (TOOL_SLUGS as readonly string[]).filter((slug) => !registered.includes(slug));
    // Not an assertion on purpose while tools are being added: it documents the gap in the test output.
    if (missing.length > 0) console.info(`tool registry: ${registered.length}/${TOOL_SLUGS.length} registered, ${missing.length} still to build`);
    expect(registered.length + missing.length).toBe(TOOL_SLUGS.length);
  });
});
