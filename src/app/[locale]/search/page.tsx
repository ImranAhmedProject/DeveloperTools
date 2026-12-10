import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { SearchPage } from '@/components/search/SearchPage';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { getMessages } from '@/i18n';
import { isLocale, localizePath } from '@/i18n/locales';

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const m = getMessages(locale);
  // a results page is never worth indexing
  return { title: m.search.title, description: m.search.placeholder, robots: { index: false, follow: true } };
}

export default async function SearchRoute({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const m = getMessages(locale);
  return (
    <div className="container page">
      <Breadcrumbs label={m.a11y.breadcrumb} items={[{ label: m.nav.home, href: localizePath(locale, '/') }, { label: m.search.title }]} />
      <h1>{m.search.title}</h1>
      {/* useSearchParams needs a Suspense boundary on statically generated pages */}
      <Suspense fallback={<p className="dim">{m.search.loading}</p>}>
        <SearchPage />
      </Suspense>
    </div>
  );
}
