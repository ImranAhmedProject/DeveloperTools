import { describe, expect, it } from 'vitest';
import { decideLocaleRoute, type RouteDecision } from '@/lib/locale-routing';
import { config } from '@/proxy';

const redirect = (status: 307 | 308, pathname: string): RouteDecision => ({ action: 'redirect', status, pathname });
const rewrite = (pathname: string): RouteDecision => ({ action: 'rewrite', pathname });
const next: RouteDecision = { action: 'next' };

describe('decideLocaleRoute', () => {
  const cases: Array<[string, string | undefined, RouteDecision]> = [
    // English is unprefixed: /en/* is never a public address
    ['/en', undefined, redirect(308, '/')],
    ['/en/', undefined, redirect(308, '/')],
    ['/en/tools', undefined, redirect(308, '/tools')],
    ['/en/tools/json-formatter', 'bn', redirect(308, '/tools/json-formatter')],
    // Bangla passes through, whatever the cookie says
    ['/bn', undefined, next],
    ['/bn', 'bn', next],
    ['/bn/tools', 'en', next],
    ['/bn/docs/web-development/html', undefined, next],
    // unprefixed + no choice → English (rewrite)
    ['/', undefined, rewrite('/en')],
    ['/tools', undefined, rewrite('/en/tools')],
    ['/tools/json-formatter', 'en', rewrite('/en/tools/json-formatter')],
    ['/tools', 'something-else', rewrite('/en/tools')],
    // unprefixed + explicit Bangla choice → /bn (temporary redirect)
    ['/', 'bn', redirect(307, '/bn')],
    ['/tools', 'bn', redirect(307, '/bn/tools')],
    ['/docs/backend/nodejs', 'bn', redirect(307, '/bn/docs/backend/nodejs')],
    // look-alike prefixes are ordinary paths
    ['/english', undefined, rewrite('/en/english')],
    ['/enx/tools', undefined, rewrite('/en/enx/tools')],
    ['/bnx', undefined, rewrite('/en/bnx')],
    ['/bnx', 'bn', redirect(307, '/bn/bnx')]
  ];
  it.each(cases)('%s with cookie %s', (pathname, cookie, expected) => {
    expect(decideLocaleRoute(pathname, cookie)).toEqual(expected);
  });
});

describe('proxy matcher', () => {
  const matcher = config.matcher[0] as string;
  const matches = (path: string): boolean => new RegExp(`^${matcher}$`).test(path);

  it('handles page addresses', () => {
    for (const p of ['/', '/tools', '/tools/json-formatter', '/bn', '/bn/docs/web-development/html', '/search', '/about', '/not-a-page']) expect(matches(p), p).toBe(true);
  });
  it('skips framework files, APIs, the sandbox, the search index, fonts and files with extensions', () => {
    for (const p of [
      '/_next/static/chunks/main.js',
      '/api/request-headers',
      '/sandbox/runner.html',
      '/search-index/en',
      '/fonts/inter-latin-wght-normal.woff2',
      '/robots.txt',
      '/sitemap.xml',
      '/manifest.webmanifest',
      '/icon.svg',
      '/icon-192.png',
      '/apple-touch-icon.png',
      '/og-default.png',
      '/favicon.ico'
    ])
      expect(matches(p), p).toBe(false);
  });
});
