import { LOCALES } from '@/data/site';
import { isLocale } from '@/i18n/locales';
import { buildSearchIndex } from '@/lib/search/build';

/** Static search index per language: GET /search-index/en and /search-index/bn. Generated at build time. */
export const dynamic = 'force-static';
export const dynamicParams = false;

export function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }));
}

export async function GET(_request: Request, context: { params: Promise<{ locale: string }> }) {
  const { locale } = await context.params;
  if (!isLocale(locale)) return new Response('Not found', { status: 404 });
  return Response.json(buildSearchIndex(locale), {
    headers: { 'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400' }
  });
}
