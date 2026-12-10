/**
 * Language routing, as pure functions (used by src/proxy.ts and unit-tested in tests/proxy.test.ts).
 *
 * English is the default and has no URL prefix; Bangla lives under /bn. Internally every page is rendered from app/[locale]/…,
 * so an unprefixed request is rewritten to /en/… . The language is never guessed from the Accept-Language header — only an
 * explicit choice (the NEXT_LOCALE cookie, set by the language switch) redirects an unprefixed address to /bn.
 */
export type RouteDecision =
  | { action: 'next' }
  | { action: 'redirect'; status: 307 | 308; pathname: string }
  | { action: 'rewrite'; pathname: string };

const isPrefix = (pathname: string, prefix: string): boolean => pathname === prefix || pathname.startsWith(`${prefix}/`);

export function decideLocaleRoute(pathname: string, cookieLocale: string | undefined): RouteDecision {
  // /en and /en/* are not public addresses: send them to the canonical unprefixed URL (permanent).
  if (isPrefix(pathname, '/en')) return { action: 'redirect', status: 308, pathname: pathname.slice(3) || '/' };
  // Bangla pages are served as they are.
  if (isPrefix(pathname, '/bn')) return { action: 'next' };
  // Unprefixed: honour an explicit Bangla choice, otherwise render English.
  if (cookieLocale === 'bn') return { action: 'redirect', status: 307, pathname: pathname === '/' ? '/bn' : `/bn${pathname}` };
  return { action: 'rewrite', pathname: pathname === '/' ? '/en' : `/en${pathname}` };
}

/**
 * The pathname without any language prefix, for client components. Statically generated pages know their INTERNAL path
 * ('/en/tools') while the browser shows the public one ('/tools'), so both are accepted and give the same result.
 *   '/en/tools' → '/tools' · '/tools' → '/tools' · '/bn/tools' → '/tools' · '/bn' → '/'
 */
export function pathWithoutLocale(pathname: string): string {
  const m = /^\/(en|bn)(?=\/|$)/.exec(pathname);
  return m ? pathname.slice(m[0].length) || '/' : pathname || '/';
}
