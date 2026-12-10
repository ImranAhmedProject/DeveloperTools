'use client';
import Link from 'next/link';
import { SearchBox } from '@/components/search/SearchBox';
import { useNavData } from '@/components/layout/NavData';
import { buttonClass } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { PORTFOLIO_URL, SITE_NAME } from '@/data/site';
import { useI18n } from '@/i18n/LocaleProvider';

/** Friendly 404 inside the site layout: search, popular tools and the sections, plus Back to Portfolio. */
export default function NotFound() {
  const { m, href, locale } = useI18n();
  const nav = useNavData();
  const popular = nav.categories.flatMap((c) => c.tools).slice(0, 6);
  const sections: Array<{ path: string; label: string }> = [
    { path: '/tools', label: m.nav.tools },
    { path: '/docs', label: m.nav.docs },
    { path: '/cheatsheets', label: m.nav.cheatsheets },
    { path: '/snippets', label: m.nav.snippets },
    { path: '/resources', label: m.nav.resources },
    { path: '/guides', label: m.nav.guides }
  ];
  return (
    <div className="container page notfound" data-locale={locale}>
      <title>{`${m.errors.notFoundTitle} · ${SITE_NAME}`}</title>
      <meta name="robots" content="noindex" />
      <header className="notfound__head">
        <p className="notfound__code" aria-hidden="true">
          404
        </p>
        <h1>{m.errors.notFoundTitle}</h1>
        <p className="pghead__intro">{m.errors.notFoundText}</p>
        <div className="notfound__search">
          <SearchBox />
        </div>
        <div className="hero__actions">
          <Link href={href('/')} className={buttonClass('primary')}>
            <Icon name="home" />
            {m.errors.goHome}
          </Link>
          <a href={PORTFOLIO_URL} rel="noopener" className={buttonClass('outline')}>
            <Icon name="arrow-left" />
            {m.controls.backToPortfolio}
          </a>
        </div>
      </header>
      <nav aria-label={m.a11y.primaryNav} className="catnav">
        <h2 className="catnav__title">{m.search.browse}</h2>
        <ul>
          {sections.map((s) => (
            <li key={s.path}>
              <Link className="chip" href={href(s.path)}>
                {s.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      {popular.length > 0 ? (
        <nav aria-label={m.footer.popular} className="catnav">
          <h2 className="catnav__title">{m.footer.popular}</h2>
          <ul>
            {popular.map((t) => (
              <li key={t.slug}>
                <Link className="chip" href={href(`/tools/${t.slug}`)}>
                  <Icon name={t.icon} />
                  {t.title}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}
    </div>
  );
}
