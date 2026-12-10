'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { openSearch } from '@/components/search/events';
import { Icon } from '@/components/ui/Icon';
import { isNavActive, NAV_ITEMS } from '@/data/nav';
import { PORTFOLIO_URL } from '@/data/site';
import { useI18n } from '@/i18n/LocaleProvider';
import { pathWithoutLocale } from '@/lib/locale-routing';
import { LocaleSwitch } from './LocaleSwitch';
import { Logo } from './Logo';
import { MobileDrawer } from './MobileDrawer';
import { ThemeMenu } from './ThemeMenu';
import { useIsMac } from './useIsMac';
import { useSidebar } from './useSidebar';

/**
 * Sticky header. Narrow screens: logo, search, menu button (the drawer holds everything else).
 * From 64rem: sidebar toggle, theme, language and "Back to Portfolio" appear. From 85rem the navigation links sit in the bar itself.
 */
export function SiteHeader() {
  const { m, href } = useI18n();
  const rest = pathWithoutLocale(usePathname() ?? '/');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const { collapsed, toggle } = useSidebar();
  const mac = useIsMac();

  return (
    <header className="site-header">
      <div className="site-header__bar">
        <button
          type="button"
          id="sidebar-toggle"
          className="iconbtn site-header__sidebar"
          aria-expanded={!collapsed}
          aria-controls="sidebar"
          aria-label={collapsed ? m.controls.showSidebar : m.controls.hideSidebar}
          title={collapsed ? m.controls.showSidebar : m.controls.hideSidebar}
          onClick={toggle}
        >
          <Icon name="panel-left" />
        </button>

        <Link className="logo" href={href('/')} aria-label={`${m.meta.siteName} — ${m.nav.home}`}>
          <Logo brand={m.meta.brand} sub={m.meta.shortName} />
        </Link>

        <nav className="site-nav" aria-label={m.a11y.primaryNav}>
          <ul>
            {NAV_ITEMS.map((item) => (
              <li key={item.key}>
                <Link href={href(item.href)} aria-current={isNavActive(rest, item) ? 'page' : undefined} title={m.nav[item.key]}>
                  {m.navShort[item.key]}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="site-header__tools">
          <button type="button" className="search-trigger" onClick={() => openSearch()} aria-label={m.controls.search} aria-keyshortcuts="Control+K Meta+K" title={m.controls.searchTitle}>
            <Icon name="search" />
            <span className="search-trigger__label">{m.controls.search}…</span>
            <kbd className="kbd search-trigger__kbd" aria-hidden="true">
              {mac ? '⌘K' : 'Ctrl K'}
            </kbd>
          </button>
          <ThemeMenu className="site-header__theme" />
          <LocaleSwitch className="site-header__lang" />
          <a className="btn btn--outline btn--sm site-header__portfolio" href={PORTFOLIO_URL} rel="noopener" aria-label={m.controls.backToPortfolio} title={m.controls.backToPortfolioHint}>
            <Icon name="arrow-left" />
            <span className="portfolio-long">{m.controls.backToPortfolio}</span>
            <span className="portfolio-short" aria-hidden="true">{m.controls.backToPortfolioShort}</span>
          </a>
          <button
            type="button"
            className="iconbtn site-header__menu"
            aria-label={m.a11y.openMenu}
            aria-expanded={drawerOpen}
            aria-controls="mobile-drawer"
            onClick={() => setDrawerOpen(true)}
          >
            <Icon name="menu" />
          </button>
        </div>
      </div>
      <MobileDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} />
    </header>
  );
}
