'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useMemo, useState } from 'react';
import { Icon } from '@/components/ui/Icon';
import { STORAGE_KEYS } from '@/data/site';
import { useI18n } from '@/i18n/LocaleProvider';
import { pathWithoutLocale } from '@/lib/locale-routing';
import { useFavorites, useRecent } from '@/lib/storage';
import { useNavData, type NavTool } from './NavData';

/**
 * "Tool categories": every category is a disclosure (button + list) that lists its tools. The category of the current tool opens by
 * default; the visitor's own toggles win afterwards. Favourites and recently used tools (stored only in this browser) appear on top.
 * Used by the desktop sidebar and by the mobile drawer (`idPrefix` keeps the element ids unique).
 */
export function ToolNav({ idPrefix, onNavigate }: { idPrefix: string; onNavigate?: () => void }) {
  const { m, t, href } = useI18n();
  const { categories } = useNavData();
  const rest = pathWithoutLocale(usePathname() ?? '/');
  const favorites = useFavorites(STORAGE_KEYS.favTools);
  const recent = useRecent(STORAGE_KEYS.recentTools);
  const [userOpen, setUserOpen] = useState<Record<string, boolean>>({});

  const bySlug = useMemo(() => {
    const map = new Map<string, NavTool>();
    for (const c of categories) for (const tool of c.tools) if (!map.has(tool.slug)) map.set(tool.slug, tool);
    return map;
  }, [categories]);

  const activeSlug = /^\/tools\/(?!category\/)([^/]+)/.exec(rest)?.[1];
  const activeCategory = /^\/tools\/category\/([^/]+)/.exec(rest)?.[1] ?? categories.find((c) => c.tools.some((tool) => tool.slug === activeSlug))?.id;
  const isOpen = (id: string): boolean => userOpen[id] ?? id === activeCategory;

  const quick = (title: string, slugs: string[]) => {
    const tools = slugs.map((s) => bySlug.get(s)).filter((x): x is NavTool => Boolean(x)).slice(0, 5);
    if (tools.length === 0) return null;
    return (
      <div className="toolnav__quick">
        <p className="toolnav__label">{title}</p>
        <ul className="toolnav__list toolnav__list--flat">
          {tools.map((tool) => (
            <li key={tool.slug}>
              <Link className="toolnav__link" href={href(`/tools/${tool.slug}`)} aria-current={tool.slug === activeSlug ? 'page' : undefined} onClick={onNavigate}>
                <Icon name={tool.icon} />
                <span>{tool.title}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    );
  };

  return (
    <nav className="toolnav" aria-label={t('Tool categories', 'টুল ক্যাটাগরি')}>
      <Link className="toolnav__all" href={href('/tools')} aria-current={rest === '/tools' ? 'page' : undefined} onClick={onNavigate}>
        <Icon name="layout-grid" />
        <span>{m.tools.title}</span>
      </Link>
      {quick(m.tools.favorites, favorites.list)}
      {quick(m.tools.recentlyUsed, recent.list)}
      {categories.map((c) => {
        const open = isOpen(c.id);
        const listId = `${idPrefix}-cat-${c.id}`;
        return (
          <div className="toolnav__group" key={c.id}>
            <button type="button" className="toolnav__toggle" aria-expanded={open} aria-controls={listId} onClick={() => setUserOpen((prev) => ({ ...prev, [c.id]: !open }))}>
              <Icon name={c.icon} />
              <span className="toolnav__name">{c.title}</span>
              <span className="toolnav__count" aria-hidden="true">{c.tools.length}</span>
              <Icon name="chevron-right" className="toolnav__chev" />
            </button>
            <ul id={listId} className="toolnav__list" hidden={!open}>
              {c.tools.map((tool) => (
                <li key={tool.slug}>
                  <Link className="toolnav__link" href={href(`/tools/${tool.slug}`)} aria-current={tool.slug === activeSlug ? 'page' : undefined} onClick={onNavigate}>
                    <Icon name={tool.icon} />
                    <span>{tool.title}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}
