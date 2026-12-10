import type { Metadata, Viewport } from 'next';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { buildNavData } from '@/components/layout/buildNavData';
import { NavDataProvider } from '@/components/layout/NavData';
import { Sidebar } from '@/components/layout/Sidebar';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { ThemeSync } from '@/components/layout/ThemeSync';
import { CommandPalette } from '@/components/search/CommandPalette';
import { LOCALES, PORTFOLIO_URL, SITE_NAME, SITE_URL, STORAGE_KEYS } from '@/data/site';
import { getMessages } from '@/i18n';
import { isLocale } from '@/i18n/locales';
import { LocaleProvider } from '@/i18n/LocaleProvider';
// CSS order matters: tokens → base → highlight → components → prose → layout → pages
import '@/styles/tokens.css';
import '@/styles/base.css';
import '@/styles/highlight.css';
import '@/styles/components.css';
import '@/styles/prose.css';
import '@/styles/layout.css';
import '@/styles/pages.css';

/** Only the two languages exist; anything else is a 404. */
export const dynamicParams = false;

export function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }));
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  colorScheme: 'light dark',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#0a0b0d' }
  ]
};

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const m = getMessages(locale);
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: m.meta.title, template: `%s · ${SITE_NAME}` },
    description: m.meta.description,
    applicationName: SITE_NAME,
    authors: [{ name: 'ImranTech', url: PORTFOLIO_URL }],
    creator: 'ImranTech',
    robots: { index: true, follow: true },
    formatDetection: { email: false, address: false, telephone: false }
  };
}

/**
 * Runs before the first paint (no flash of the wrong theme): resolves the saved theme choice ("system" by default) and the sidebar state
 * from localStorage and writes them to <html>. Everything is wrapped in try/catch because storage can be blocked.
 */
const INIT_SCRIPT = `(function(){var d=document.documentElement,t=null,s='open';try{t=localStorage.getItem('${STORAGE_KEYS.theme}');s=localStorage.getItem('${STORAGE_KEYS.sidebar}')==='collapsed'?'collapsed':'open'}catch(e){}if(t!=='light'&&t!=='dark'){try{t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}catch(e){t='dark'}}d.setAttribute('data-theme',t);d.setAttribute('data-sidebar',s)})();`;

export default async function LocaleLayout({ children, params }: { children: ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const messages = getMessages(locale);

  return (
    // data-theme="dark" is the no-JavaScript default; the init script replaces it before anything is painted
    <html lang={locale} data-theme="dark" data-sidebar="open" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: INIT_SCRIPT }} />
        <link rel="preload" href="/fonts/inter-latin-wght-normal.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        {locale === 'bn' ? <link rel="preload" href="/fonts/hind-siliguri-bengali-400-normal.woff2" as="font" type="font/woff2" crossOrigin="anonymous" /> : null}
      </head>
      <body>
        <LocaleProvider locale={locale} messages={messages}>
          <NavDataProvider value={buildNavData(locale)}>
            <ThemeSync />
            <a className="skip" href="#main">
              {messages.a11y.skip}
            </a>
            <SiteHeader />
            <div className="shell">
              <Sidebar />
              <main id="main" className="main" tabIndex={-1}>
                {children}
              </main>
            </div>
            <SiteFooter locale={locale} />
            <CommandPalette />
          </NavDataProvider>
        </LocaleProvider>
      </body>
    </html>
  );
}
