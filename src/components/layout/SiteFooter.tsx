import Link from 'next/link';
import { Icon } from '@/components/ui/Icon';
import { DOC_CATEGORIES, docsInCategory } from '@/data/docs';
import { NAV_ITEMS, POPULAR_TOOL_SLUGS } from '@/data/nav';
import { PORTFOLIO_URL } from '@/data/site';
import { getTool } from '@/data/tools';
import { fmt, getMessages } from '@/i18n';
import { localizePath } from '@/i18n/locales';
import type { Locale } from '@/types';
import { LogoMark } from './Logo';

/** Footer: brand, Explore, Popular tools, Knowledge, ImranTech. A server component (the year is fixed at build time). */
export function SiteFooter({ locale }: { locale: Locale }) {
  const m = getMessages(locale);
  const href = (path: string): string => localizePath(locale, path);
  // Only categories that actually have articles; an empty category has no page.
  const docCategories = DOC_CATEGORIES.filter((c) => docsInCategory(c.id).length > 0);
  const popular = POPULAR_TOOL_SLUGS.map((slug) => getTool(slug)).filter((t): t is NonNullable<typeof t> => Boolean(t));

  return (
    <footer className="site-footer">
      <div className="site-footer__inner">
        <div className="site-footer__grid">
          <div className="site-footer__brand">
            <Link className="logo" href={href('/')} aria-label={`${m.meta.siteName} — ${m.nav.home}`}>
              <LogoMark />
              <span className="logo__text">
                <span className="logo__name">{m.meta.brand}</span>
                <span className="logo__sub">{m.meta.shortName}</span>
              </span>
            </Link>
            <p>{m.footer.blurb}</p>
            <p className="site-footer__private">
              <Icon name="shield-check" />
              <span>{m.footer.local}</span>
            </p>
          </div>

          <nav aria-label={m.a11y.footerNav} className="site-footer__nav">
            <h2>{m.footer.explore}</h2>
            <ul>
              {NAV_ITEMS.map((item) => (
                <li key={item.key}>
                  <Link href={href(item.href)}>{m.nav[item.key]}</Link>
                </li>
              ))}
            </ul>
          </nav>

          {popular.length > 0 ? (
            <div className="site-footer__nav">
              <h2>{m.footer.popular}</h2>
              <ul>
                {popular.map((tool) => (
                  <li key={tool.slug}>
                    <Link href={href(`/tools/${tool.slug}`)}>{tool.title[locale]}</Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="site-footer__nav">
            <h2>{m.nav.docs}</h2>
            <ul>
              {docCategories.length > 0 ? (
                docCategories.map((c) => (
                  <li key={c.id}>
                    <Link href={href(`/docs/${c.id}`)}>{c.title[locale]}</Link>
                  </li>
                ))
              ) : (
                <li>
                  <Link href={href('/docs')}>{m.nav.docs}</Link>
                </li>
              )}
            </ul>
          </div>

          <div className="site-footer__nav">
            <h2>{m.footer.imrantech}</h2>
            <ul>
              <li>
                <a href={PORTFOLIO_URL} rel="noopener">
                  {m.controls.backToPortfolio}
                </a>
              </li>
              <li>
                <Link href={href('/about')}>{m.footer.about}</Link>
              </li>
              <li>
                <Link href={href('/privacy')}>{m.footer.privacy}</Link>
              </li>
              <li>
                <a href="/sitemap.xml">{m.footer.sitemap}</a>
              </li>
            </ul>
          </div>
        </div>

        <div className="site-footer__bottom">
          <p>{fmt(m.footer.rights, { year: new Date().getFullYear() })}</p>
          <p>{m.footer.platform}</p>
        </div>
      </div>
    </footer>
  );
}
