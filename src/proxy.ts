import { NextResponse, type NextRequest } from 'next/server';
import { LOCALE_COOKIE } from '@/data/site';
import { decideLocaleRoute } from '@/lib/locale-routing';

/** Next 16 "proxy" (formerly middleware): language prefix handling only. It never sets cookies and never reads Accept-Language. */
export function proxy(request: NextRequest) {
  const decision = decideLocaleRoute(request.nextUrl.pathname, request.cookies.get(LOCALE_COOKIE)?.value);
  if (decision.action === 'next') return NextResponse.next();
  const url = request.nextUrl.clone(); // keeps the query string
  url.pathname = decision.pathname;
  return decision.action === 'redirect' ? NextResponse.redirect(url, decision.status) : NextResponse.rewrite(url);
}

export const config = {
  // Everything except framework files, API routes, the sandbox, the search index, fonts and anything that has a file extension
  // (robots.txt, sitemap.xml, manifest.webmanifest, icons, images …).
  matcher: ['/((?!_next/|api/|sandbox/|search-index/|fonts/|opengraph-image|icon|apple-icon|.*\\..*).*)']
};
