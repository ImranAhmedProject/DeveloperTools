'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, type MouseEvent } from 'react';
import { openSearch } from '@/components/search/events';
import { Icon } from '@/components/ui/Icon';
import { isNavActive, NAV_ITEMS } from '@/data/nav';
import { PORTFOLIO_URL } from '@/data/site';
import { useI18n } from '@/i18n/LocaleProvider';
import { pathWithoutLocale } from '@/lib/locale-routing';
import { LocaleSwitch } from './LocaleSwitch';
import { Logo } from './Logo';
import { ThemeMenu } from './ThemeMenu';
import { ToolNav } from './ToolNav';

/**
 * Mobile / narrow-screen menu: a native <dialog> opened with showModal() — focus is trapped inside, Esc and a click on the backdrop
 * close it, and focus returns to the menu button. It also closes whenever the page changes.
 */
export function MobileDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { m, href } = useI18n();
  const rest = pathWithoutLocale(usePathname() ?? '/');
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      document.documentElement.dataset.lock = 'true';
    }
    if (!open && dialog.open) dialog.close();
    if (!open) delete document.documentElement.dataset.lock;
  }, [open]);

  // close when the address changes (a link inside was followed)
  useEffect(() => {
    onClose();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a change of page should close the drawer
  }, [rest]);

  const onClick = (e: MouseEvent<HTMLDialogElement>) => {
    if (e.target === e.currentTarget) onClose(); // backdrop
    else if ((e.target as HTMLElement).closest('a')) onClose();
  };

  return (
    <dialog ref={ref} id="mobile-drawer" className="drawer" aria-label={m.a11y.primaryNav} onClose={onClose} onClick={onClick}>
      <div className="drawer__head">
        <Link className="logo" href={href('/')}>
          <Logo brand={m.meta.brand} sub={m.meta.shortName} />
        </Link>
        <button type="button" className="iconbtn" aria-label={m.a11y.closeMenu} onClick={onClose}>
          <Icon name="close" />
        </button>
      </div>
      <div className="drawer__body">
        <nav aria-label={m.a11y.primaryNav}>
          <ul className="drawer__nav">
            {NAV_ITEMS.map((item) => (
              <li key={item.key}>
                <Link className="drawer__link" href={href(item.href)} aria-current={isNavActive(rest, item) ? 'page' : undefined}>
                  <Icon name={item.icon} />
                  {m.nav[item.key]}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="drawer__actions">
          <a className="btn btn--outline btn--block" href={PORTFOLIO_URL} rel="noopener" title={m.controls.backToPortfolioHint}>
            <Icon name="arrow-left" />
            {m.controls.backToPortfolio}
          </a>
          <button
            type="button"
            className="btn btn--block"
            onClick={() => {
              onClose();
              openSearch();
            }}
          >
            <Icon name="search" />
            {m.search.title}
          </button>
        </div>
        <ToolNav idPrefix="drawer" />
        <div className="drawer__controls">
          <div className="drawer__row">
            <span className="drawer__label">{m.controls.theme}</span>
            <ThemeMenu labels />
          </div>
          <div className="drawer__row">
            <span className="drawer__label">{m.controls.language}</span>
            <LocaleSwitch />
          </div>
        </div>
      </div>
    </dialog>
  );
}
