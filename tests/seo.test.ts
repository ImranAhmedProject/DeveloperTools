import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import manifest from '@/app/manifest';
import robots from '@/app/robots';
import sitemap from '@/app/sitemap';
import { JsonLd } from '@/components/JsonLd';
import { ALL_TOOLS } from '@/data/tools';
import { SITE_URL } from '@/data/site';
import { absoluteUrl, breadcrumbLd, buildMetadata, faqLd, toolLd, webSiteLd } from '@/lib/seo';

describe('absolute URLs', () => {
  it('English has no prefix and the home page has no trailing slash', () => {
    expect(absoluteUrl('en', '/')).toBe(SITE_URL);
    expect(absoluteUrl('en', '/tools')).toBe(`${SITE_URL}/tools`);
  });
  it('Bangla lives under /bn', () => {
    expect(absoluteUrl('bn', '/')).toBe(`${SITE_URL}/bn`);
    expect(absoluteUrl('bn', '/tools/json-formatter')).toBe(`${SITE_URL}/bn/tools/json-formatter`);
  });
  it('the canonical host is the developer subdomain by default', () => {
    expect(SITE_URL).toBe('https://developer.imrantech.cyou');
  });
});

describe('buildMetadata', () => {
  const meta = buildMetadata({ locale: 'bn', path: '/docs/security/xss', title: 'XSS', description: 'About XSS', type: 'article' });
  it('sets canonical and language alternates', () => {
    expect(meta.alternates?.canonical).toBe(`${SITE_URL}/bn/docs/security/xss`);
    expect(meta.alternates?.languages).toEqual({
      en: `${SITE_URL}/docs/security/xss`,
      bn: `${SITE_URL}/bn/docs/security/xss`,
      'x-default': `${SITE_URL}/docs/security/xss`
    });
  });
  it('adds Open Graph and Twitter data with a 1200×630 image', () => {
    const og = meta.openGraph as { type: string; locale: string; alternateLocale: string[]; images: Array<{ width: number; height: number; url: string }>; title: string };
    expect(og.type).toBe('article');
    expect(og.locale).toBe('bn_BD');
    expect(og.alternateLocale).toEqual(['en_US']);
    expect(og.images[0]).toMatchObject({ url: '/og-default.png', width: 1200, height: 630 });
    expect(og.title).toBe('XSS · ImranTech Developer Resources');
    expect((meta.twitter as { card: string }).card).toBe('summary_large_image');
  });
  it('is indexable unless noindex is requested', () => {
    expect(meta.robots).toBeUndefined();
    expect(buildMetadata({ locale: 'en', path: '/search', title: 'Search', description: 'x', noindex: true }).robots).toEqual({ index: false, follow: true });
  });
  it('can use the title as given (home page)', () => {
    expect(buildMetadata({ locale: 'en', path: '/', title: 'Home', description: 'x', absoluteTitle: true }).title).toEqual({ absolute: 'Home' });
  });
});

describe('JSON-LD', () => {
  it('breadcrumbs are numbered from 1 and the last item has no link', () => {
    const ld = breadcrumbLd('en', [{ name: 'Home', path: '/' }, { name: 'Tools', path: '/tools' }, { name: 'JSON' }]);
    expect(ld.itemListElement.map((i) => i.position)).toEqual([1, 2, 3]);
    expect(ld.itemListElement[0]).toMatchObject({ item: SITE_URL });
    expect(ld.itemListElement[2]).not.toHaveProperty('item');
  });
  it('FAQ answers have their markup removed', () => {
    const ld = faqLd([{ q: 'What is `JSON`?', a: 'See [the spec](https://www.json.org) for **details**.' }]);
    expect(ld.mainEntity[0]?.name).toBe('What is JSON?');
    expect(ld.mainEntity[0]?.acceptedAnswer.text).toBe('See the spec for details.');
  });
  it('describes a tool as a free developer web application', () => {
    const ld = toolLd('en', { name: 'JSON Formatter', description: 'd', path: '/tools/json-formatter' });
    expect(ld).toMatchObject({ '@type': 'WebApplication', applicationCategory: 'DeveloperApplication', isAccessibleForFree: true, url: `${SITE_URL}/tools/json-formatter` });
  });
  it('the website entry offers a search action', () => {
    const ld = webSiteLd('en', 'd');
    expect(ld.potentialAction.target.urlTemplate).toBe(`${SITE_URL}/search?q={search_term_string}`);
  });
  it('never lets content close the script element', () => {
    const html = renderToStaticMarkup(JsonLd({ data: { text: '</script><script>alert(1)</script>' } }));
    expect(html).not.toContain('</script><script>');
    expect(html).toContain('\\u003c/script>');
  });
});

describe('sitemap, robots, manifest', () => {
  const entries = sitemap();
  const urls = entries.map((e) => e.url);
  it('lists every tool in both languages with alternates', () => {
    for (const t of ALL_TOOLS) {
      expect(urls).toContain(`${SITE_URL}/tools/${t.slug}`);
      expect(urls).toContain(`${SITE_URL}/bn/tools/${t.slug}`);
    }
    const home = entries.find((e) => e.url === SITE_URL);
    expect(home?.alternates?.languages).toEqual({ en: SITE_URL, bn: `${SITE_URL}/bn` });
  });
  it('has unique URLs and leaves out search', () => {
    expect(new Set(urls).size).toBe(urls.length);
    expect(urls.some((u) => u.includes('/search'))).toBe(false);
  });
  it('robots keeps crawlers out of the API, the sandbox and search', () => {
    const r = robots();
    const rule = Array.isArray(r.rules) ? r.rules[0] : r.rules;
    expect(rule?.disallow).toEqual(expect.arrayContaining(['/api/', '/sandbox/', '/search']));
    expect(r.sitemap).toBe(`${SITE_URL}/sitemap.xml`);
  });
  it('the manifest icons exist in /public', () => {
    const m = manifest();
    expect(m.start_url).toBe('/');
    for (const icon of m.icons ?? []) expect(existsSync(join(process.cwd(), 'public', icon.src))).toBe(true);
  });
  it('the Open Graph image and the touch icon exist in /public', () => {
    expect(existsSync(join(process.cwd(), 'public/og-default.png'))).toBe(true);
    expect(existsSync(join(process.cwd(), 'public/apple-touch-icon.png'))).toBe(true);
  });
});
