'use client';
import { AppLink } from '@/components/ui/AppLink';
import { Icon, type IconName } from '@/components/ui/Icon';
import { useI18n } from '@/i18n/LocaleProvider';
import { useFavorites, useRecent } from '@/lib/storage';

export interface QuickItem {
  id: string;
  title: string;
  /** Path without language prefix. */
  href: string;
  icon?: IconName;
}

/**
 * "Favorites" and "Recently used" rows. The lists live only in this browser (localStorage); a row with nothing in it is not shown.
 * Items that no longer exist in `items` are skipped.
 */
export function QuickRows({
  items,
  favoritesKey,
  recentKey,
  favoritesLabel,
  recentLabel,
  clearLabel,
  max = 8
}: {
  items: readonly QuickItem[];
  favoritesKey: string;
  recentKey: string;
  favoritesLabel: string;
  recentLabel: string;
  /** When given, the recent row shows a button that clears the list. */
  clearLabel?: string;
  max?: number;
}) {
  const { m } = useI18n();
  const favorites = useFavorites(favoritesKey);
  const recent = useRecent(recentKey);
  const byId = new Map(items.map((i) => [i.id, i]));
  const pick = (ids: readonly string[]): QuickItem[] => ids.flatMap((id) => (byId.has(id) ? [byId.get(id) as QuickItem] : [])).slice(0, max);
  const favItems = pick(favorites.list);
  const recentItems = pick(recent.list);
  if (favItems.length === 0 && recentItems.length === 0) return null;

  const row = (title: string, list: QuickItem[], action?: React.ReactNode) => (
    <section className="quick__row" aria-label={title}>
      <h2 className="quick__title">
        {title}
        {action}
      </h2>
      <ul className="quick__list">
        {list.map((it) => (
          <li key={it.id}>
            <AppLink href={it.href} className="chip">
              {it.icon ? <Icon name={it.icon} /> : null}
              {it.title}
            </AppLink>
          </li>
        ))}
      </ul>
    </section>
  );

  return (
    <div className="quick">
      {favItems.length > 0 ? row(favoritesLabel, favItems) : null}
      {recentItems.length > 0
        ? row(
            recentLabel,
            recentItems,
            clearLabel ? (
              <button type="button" className="btn btn--ghost btn--sm" onClick={recent.clear}>
                {clearLabel}
              </button>
            ) : undefined
          )
        : null}
      <span className="sr-only">{m.snippets.storedLocally}</span>
    </div>
  );
}
