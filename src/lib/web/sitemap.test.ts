import { describe, expect, it } from 'vitest';
import { parseXml, type XmlElement, type XmlNode } from '@/lib/formats/xml';
import {
  CHANGE_FREQUENCIES,
  MAX_LOC_LENGTH,
  MAX_SITEMAP_URLS,
  SITEMAP_NS,
  buildIndex,
  buildUrlset,
  escapeXml,
  isW3cDate,
  isoDate,
  parseEntries,
  type Entry,
} from './sitemap';

const elements = (node: XmlElement): XmlElement[] => node.children.filter((c: XmlNode): c is XmlElement => c.type === 'element');
/** The parser keeps text as written, so undo the five XML escapes here the way a real XML reader would. */
const unescapeXml = (s: string) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
const textOf = (node: XmlElement) => unescapeXml(node.children.map((c: XmlNode) => (c.type === 'text' ? c.value : '')).join(''));

function readUrlset(xml: string) {
  const parsed = parseXml(xml);
  if (!parsed.ok) throw new Error(`not well-formed: ${parsed.error.message}`);
  const root = parsed.doc.root;
  return {
    root,
    items: elements(root).map((u) => Object.fromEntries(elements(u).map((c) => [c.name, textOf(c)]))),
    order: elements(root).map((u) => elements(u).map((c) => c.name)),
  };
}

const opts = { lastmod: '', changefreq: '' as const, priority: '' };

describe('isW3cDate', () => {
  it.each(['2026', '2026-12', '2026-12-31', '2026-12-31T08:30Z', '2026-12-31T08:30:15+06:00', '2026-12-31T08:30:15.123-05:30', '2024-02-29'])('accepts %s', (d) => {
    expect(isW3cDate(d)).toBe(true);
  });
  it.each(['', '2026-13-01', '2026-00-10', '2026-02-29', '2026-04-31', '2026-12-31T24:00Z', '2026-12-31T08:60Z', '2026-12-31T08:30', '2026-12-31 08:30Z', '12/31/2026', '2026-1-1', '2026-12-31T08:30:15+25:00', 'today', '2026-12-31T08:30:61Z'])('rejects %j', (d) => {
    expect(isW3cDate(d)).toBe(false);
  });
});

describe('escapeXml', () => {
  it('escapes the five characters the protocol lists', () => {
    expect(escapeXml(`a&b<c>d"e'f`)).toBe('a&amp;b&lt;c&gt;d&quot;e&apos;f');
  });
  it('does not double-escape an already-escaped sequence by mistake', () => {
    expect(escapeXml('&amp;')).toBe('&amp;amp;');
  });
});

describe('isoDate', () => {
  it('formats the local date', () => {
    expect(isoDate(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
    expect(isoDate(new Date(2026, 11, 31, 0, 0))).toBe('2026-12-31');
  });
});

describe('parseEntries', () => {
  it('reads full addresses, paths, dates and comments', () => {
    const r = parseEntries(['# pages', 'https://example.com/', '/about 2026-12-01', '', '  https://example.com/blog/post-1\t2026-11-30T10:00:00+06:00 '].join('\n'), 'https://example.com');
    expect(r.problems).toEqual([]);
    expect(r.entries).toEqual([
      { loc: 'https://example.com/', line: 2 },
      { loc: 'https://example.com/about', lastmod: '2026-12-01', line: 3 },
      { loc: 'https://example.com/blog/post-1', lastmod: '2026-11-30T10:00:00+06:00', line: 5 },
    ]);
  });

  it('writes addresses the way a browser would: escaped, lower-case host, no default port', () => {
    const ok = parseEntries('HTTPS://Example.COM:443/ü?x=1&y=2\nhttps://example.com\nhttps://bücher.example/x', '');
    expect(ok.entries.map((e) => e.loc)).toEqual(['https://example.com/%C3%BC?x=1&y=2', 'https://example.com/', 'https://xn--bcher-kva.example/x']);
  });

  it('removes #fragments with a warning', () => {
    const r = parseEntries('https://example.com/page#section', '');
    expect(r.entries[0]?.loc).toBe('https://example.com/page');
    expect(r.problems).toEqual([{ level: 'warning', line: 1, message: 'Crawlers ignore everything after “#”, so it was removed.' }]);
  });

  it('lists a repeated address once and says so', () => {
    const r = parseEntries('https://example.com/a\nhttps://example.com/a#x\nhttps://EXAMPLE.com/a', '');
    expect(r.entries).toHaveLength(1);
    expect(r.duplicates).toBe(2);
    expect(r.problems.some((p) => p.level === 'info' && p.message.startsWith('2 repeated addresses were'))).toBe(true);
  });

  it('keeps the first date of a repeated address', () => {
    const r = parseEntries('https://example.com/a 2026-01-01\nhttps://example.com/a 2026-02-02', '');
    expect(r.entries).toEqual([{ loc: 'https://example.com/a', lastmod: '2026-01-01', line: 1 }]);
  });

  it('reports bad lines with their line numbers', () => {
    const r = parseEntries(['/needs-base', 'example.com/no-scheme', 'ftp://example.com/x', 'https://u:p@example.com/x', 'https://example.com/a b c', 'https://example.com/ok 2026-13-40', '//evil.example/x', 'https://', 'mailto:a@b.c'].join('\n'), '');
    const byLine = new Map(r.problems.map((p) => [p.line, p.message]));
    expect(byLine.get(1)).toContain('Fill in the site address');
    expect(byLine.get(2)).toContain('not a valid address');
    expect(byLine.get(3)).toContain('Only http://');
    expect(byLine.get(4)).toContain('user name or password');
    expect(byLine.get(5)).toContain('one address per line');
    expect(byLine.get(6)).toContain('not a valid date');
    expect(byLine.get(7)).toContain('not a valid address');
    expect(byLine.get(8)).toContain('not a valid address');
    expect(byLine.get(9)).toContain('Only http://');
    expect(r.entries).toEqual([]);
  });

  it('rejects an address of 2,048 characters or more, and accepts 2,047', () => {
    const base = 'https://example.com/';
    const ok = parseEntries(base + 'a'.repeat(MAX_LOC_LENGTH - base.length), '');
    expect(ok.entries).toHaveLength(1);
    expect(ok.entries[0]?.loc.length).toBe(MAX_LOC_LENGTH);
    const long = parseEntries(base + 'a'.repeat(MAX_LOC_LENGTH - base.length + 1), '');
    expect(long.entries).toHaveLength(0);
    expect(long.problems[0]?.message).toContain('fewer than 2,048');
  });

  it('checks the site address', () => {
    expect(parseEntries('/a', 'example.com').problems.some((p) => p.level === 'error' && p.message.includes('site address'))).toBe(true);
    expect(parseEntries('/a', 'ftp://example.com').problems.some((p) => p.level === 'error')).toBe(true);
    const withPath = parseEntries('/a', 'https://example.com/blog/?x=1');
    expect(withPath.entries[0]?.loc).toBe('https://example.com/a');
    expect(withPath.problems.some((p) => p.level === 'info')).toBe(true);
  });

  it('warns when addresses are on different hosts or protocols', () => {
    const r = parseEntries('https://example.com/a\nhttp://example.com/b\nhttps://www.example.com/c', '');
    expect(r.problems.some((p) => p.level === 'warning' && p.message.includes('3 different hosts or protocols'))).toBe(true);
  });

  it('warns about a date in the future when it knows today’s date', () => {
    const r = parseEntries('https://example.com/a 2027-01-01\nhttps://example.com/b 2026-12-31', '', '2026-12-31');
    expect(r.problems.map((p) => `${p.line}:${p.level}`)).toEqual(['1:warning']);
  });

  it('stops at 50,000 addresses with one clear message', () => {
    const lines = Array.from({ length: MAX_SITEMAP_URLS + 5 }, (_, i) => `https://example.com/${i}`).join('\n');
    const r = parseEntries(lines, '');
    expect(r.entries).toHaveLength(MAX_SITEMAP_URLS);
    expect(r.problems.filter((p) => p.level === 'error')).toHaveLength(1);
    expect(r.problems[0]?.message).toContain('sitemap index');
  });
});

describe('buildUrlset', () => {
  const entries: Entry[] = [
    { loc: 'https://example.com/', line: 1 },
    { loc: 'https://example.com/a?x=1&y=2', lastmod: '2026-12-01', line: 2 },
  ];

  it('writes a well-formed urlset in the order the schema requires', () => {
    const r = buildUrlset(entries, { lastmod: '2026-12-22', changefreq: 'weekly', priority: '0.8' });
    expect(r.ok).toBe(true);
    expect(r.xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n')).toBe(true);
    const { root, items, order } = readUrlset(r.xml);
    expect(root.name).toBe('urlset');
    expect(root.attrs.find((a) => a.name === 'xmlns')?.value).toBe(SITEMAP_NS);
    expect(items).toEqual([
      { loc: 'https://example.com/', lastmod: '2026-12-22', changefreq: 'weekly', priority: '0.8' },
      { loc: 'https://example.com/a?x=1&y=2', lastmod: '2026-12-01', changefreq: 'weekly', priority: '0.8' },
    ]);
    for (const o of order) expect(o).toEqual(['loc', 'lastmod', 'changefreq', 'priority']);
    expect(r.xml).toContain('<loc>https://example.com/a?x=1&amp;y=2</loc>');
    expect(r.bytes).toBe(new TextEncoder().encode(r.xml).length);
  });

  it('leaves out what was not asked for', () => {
    const r = buildUrlset([entries[0] as Entry], opts);
    expect(r.xml).toBe(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="${SITEMAP_NS}">\n  <url>\n    <loc>https://example.com/</loc>\n  </url>\n</urlset>\n`);
  });

  it('escapes every special character in an address and keeps the text intact when parsed', () => {
    const loc = `https://example.com/a?x=1&y=<2>&z='3'&w="4"`;
    const r = buildUrlset([{ loc, line: 1 }], opts);
    expect(readUrlset(r.xml).items[0]?.loc).toBe(loc);
  });

  it('accepts every change frequency and the whole priority range', () => {
    for (const f of CHANGE_FREQUENCIES) expect(buildUrlset(entries, { ...opts, changefreq: f }).ok).toBe(true);
    for (const p of ['0', '0.0', '0.5', '1', '1.0', '0.75']) expect(buildUrlset(entries, { ...opts, priority: p }).ok, p).toBe(true);
  });

  it('refuses bad settings instead of writing an invalid file', () => {
    for (const priority of ['1.5', '-0.1', 'high', '0.123', '.5']) {
      const r = buildUrlset(entries, { ...opts, priority });
      expect(r.ok, priority).toBe(false);
      expect(r.xml).toBe('');
    }
    expect(buildUrlset(entries, { ...opts, lastmod: 'yesterday' }).ok).toBe(false);
    expect(buildUrlset(entries, { ...opts, changefreq: 'sometimes' as never }).ok).toBe(false);
    expect(buildUrlset([], opts).problems[0]?.message).toContain('at least one');
  });

  it('refuses more than 50,000 addresses', () => {
    const many = Array.from({ length: MAX_SITEMAP_URLS + 1 }, (_, i) => ({ loc: `https://example.com/${i}`, line: i + 1 }));
    expect(buildUrlset(many, opts).ok).toBe(false);
    expect(buildUrlset(many.slice(0, MAX_SITEMAP_URLS), opts).ok).toBe(true);
  });

  it('refuses a file over 50 MB', () => {
    const loc = `https://example.com/${'a'.repeat(2000)}`;
    const many = Array.from({ length: 30_000 }, (_, i) => ({ loc: `${loc}${i}`, line: i + 1 }));
    const r = buildUrlset(many, opts);
    expect(r.ok).toBe(false);
    expect(r.problems.some((p) => p.message.includes('50 MB'))).toBe(true);
  });

  it('round-trips through the parser', () => {
    const text = ['https://example.com/', 'https://example.com/ü?q=a&b=c 2026-05-05', 'https://example.com/x'].join('\n');
    const parsed = parseEntries(text, '');
    const xml = buildUrlset(parsed.entries, { lastmod: '', changefreq: 'monthly', priority: '' }).xml;
    expect(readUrlset(xml).items.map((i) => i.loc)).toEqual(parsed.entries.map((e) => e.loc));
  });
});

describe('buildIndex', () => {
  it('writes a sitemapindex', () => {
    const r = buildIndex(
      [
        { loc: 'https://example.com/sitemap-pages.xml', lastmod: '2026-12-01', line: 1 },
        { loc: 'https://example.com/sitemap-posts.xml', line: 2 },
      ],
      { lastmod: '2026-12-22' },
    );
    expect(r.ok).toBe(true);
    const parsed = parseXml(r.xml);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.doc.root.name).toBe('sitemapindex');
    const items = elements(parsed.doc.root).map((s) => ({ name: s.name, ...Object.fromEntries(elements(s).map((c) => [c.name, textOf(c)])) }));
    expect(items).toEqual([
      { name: 'sitemap', loc: 'https://example.com/sitemap-pages.xml', lastmod: '2026-12-01' },
      { name: 'sitemap', loc: 'https://example.com/sitemap-posts.xml', lastmod: '2026-12-22' },
    ]);
  });
  it('refuses an empty list and bad dates', () => {
    expect(buildIndex([], { lastmod: '' }).ok).toBe(false);
    expect(buildIndex([{ loc: 'https://example.com/s.xml', line: 1 }], { lastmod: '2026-99-99' }).ok).toBe(false);
  });
});
