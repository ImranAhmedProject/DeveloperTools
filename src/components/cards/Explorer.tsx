'use client';
import { createContext, useContext, useId, useMemo, useState, type ReactNode } from 'react';
import { Icon } from '@/components/ui/Icon';
import { EmptyState } from '@/components/ui/Misc';
import { fmt, localDigits } from '@/i18n';
import { useI18n } from '@/i18n/LocaleProvider';
import { cx } from '@/lib/cx';
import { normalizeText, tokenize } from '@/lib/search/engine';
import { useFavorites } from '@/lib/storage';

/**
 * A small, generic filter for lists of server-rendered cards.
 *
 * The server renders every card once (so the HTML is complete without JavaScript) and wraps each in <ExplorerItem itemKey>.
 * This component only decides which keys are visible; hidden cards get the `hidden` attribute. No HTML is shipped as props.
 * Optional extras: group chips, a category select, a "flag" toggle (e.g. official sources only) and a favourites-only toggle.
 */
export interface ExplorerEntry {
  key: string;
  /** Searchable text (any case). Every word of the query must appear in it. */
  text: string;
  group?: string;
  category?: string;
  flag?: boolean;
}

export interface ExplorerOption {
  id: string;
  label: string;
}

interface Visible {
  visible: ReadonlySet<string>;
}
const VisibleContext = createContext<Visible | null>(null);

export interface ExplorerProps {
  entries: readonly ExplorerEntry[];
  /** Chips that filter by `entry.group`. */
  groups?: readonly ExplorerOption[];
  groupsLabel?: string;
  /** A select that filters by `entry.category`. */
  categories?: readonly ExplorerOption[];
  categoriesLabel?: string;
  allCategoriesLabel?: string;
  /** A checkbox that keeps only entries with `flag: true`. */
  flagLabel?: string;
  /** A checkbox that keeps only favourites stored under this localStorage key. */
  favoritesKey?: string;
  favoritesLabel?: string;
  searchLabel: string;
  searchPlaceholder: string;
  /** '{n} tools' */
  countTemplate: string;
  countOneTemplate?: string;
  emptyTitle: string;
  emptyHint?: string;
  className?: string;
  children: ReactNode;
}

const NO_KEY = 'idr-unused';

export function Explorer({
  entries,
  groups,
  groupsLabel,
  categories,
  categoriesLabel,
  allCategoriesLabel,
  flagLabel,
  favoritesKey,
  favoritesLabel,
  searchLabel,
  searchPlaceholder,
  countTemplate,
  countOneTemplate,
  emptyTitle,
  emptyHint,
  className,
  children
}: ExplorerProps) {
  const { locale, m } = useI18n();
  const uid = useId();
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState('');
  const [category, setCategory] = useState('');
  const [flagOnly, setFlagOnly] = useState(false);
  const [favOnly, setFavOnly] = useState(false);
  const fav = useFavorites(favoritesKey ?? NO_KEY);

  const prepared = useMemo(() => entries.map((e) => ({ ...e, norm: normalizeText(e.text) })), [entries]);
  const tokens = useMemo(() => tokenize(query), [query]);

  const { visible, counts, total } = useMemo(() => {
    const vis = new Set<string>();
    const per = new Map<string, number>();
    let all = 0;
    for (const e of prepared) {
      if (!tokens.every((t) => e.norm.includes(t))) continue;
      if (category && e.category !== category) continue;
      if (flagOnly && !e.flag) continue;
      if (favoritesKey && favOnly && !fav.has(e.key)) continue;
      all++; // counts per group ignore the group filter itself, so chips show what each would give
      if (e.group) per.set(e.group, (per.get(e.group) ?? 0) + 1);
      if (!group || e.group === group) vis.add(e.key);
    }
    return { visible: vis, counts: per, total: all };
  }, [prepared, tokens, category, flagOnly, favOnly, group, favoritesKey, fav]);

  const filtering = query !== '' || group !== '' || category !== '' || flagOnly || favOnly;
  const n = visible.size;
  const countText = n === 1 && countOneTemplate ? countOneTemplate : fmt(countTemplate, { n: localDigits(n, locale) });
  const reset = () => {
    setQuery('');
    setGroup('');
    setCategory('');
    setFlagOnly(false);
    setFavOnly(false);
  };

  return (
    <div className={cx('explorer', className)}>
      <div className="explorer__bar">
        <div className="explorer__search">
          <Icon name="search" className="explorer__icon" />
          <input
            className="input explorer__input"
            type="search"
            aria-label={searchLabel}
            placeholder={searchPlaceholder}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            enterKeyHint="search"
          />
          {query ? (
            <button type="button" className="explorer__clear" aria-label={m.common.clear} onClick={() => setQuery('')}>
              <Icon name="close" />
            </button>
          ) : null}
        </div>
        {categories && categories.length > 0 ? (
          <select className="select explorer__select" aria-label={categoriesLabel} value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">{allCategoriesLabel ?? m.common.all}</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        ) : null}
        {flagLabel ? (
          <label className="check">
            <input type="checkbox" checked={flagOnly} onChange={(e) => setFlagOnly(e.target.checked)} />
            <span>{flagLabel}</span>
          </label>
        ) : null}
        {favoritesKey ? (
          <label className="check">
            <input type="checkbox" checked={favOnly} onChange={(e) => setFavOnly(e.target.checked)} />
            <span>{favoritesLabel ?? m.tools.favorites}</span>
          </label>
        ) : null}
      </div>

      {groups && groups.length > 0 ? (
        <div className="explorer__chips" role="group" aria-label={groupsLabel}>
          <button type="button" className="chip" aria-pressed={group === ''} onClick={() => setGroup('')}>
            {m.common.all}
            <span className="chip__n">{localDigits(total, locale)}</span>
          </button>
          {groups.map((g) => (
            <button key={g.id} type="button" className="chip" aria-pressed={group === g.id} onClick={() => setGroup(group === g.id ? '' : g.id)}>
              {g.label}
              <span className="chip__n">{localDigits(counts.get(g.id) ?? 0, locale)}</span>
            </button>
          ))}
        </div>
      ) : null}

      <p className="explorer__count" role="status" aria-live="polite" id={`${uid}-count`}>
        {countText}
      </p>

      <VisibleContext.Provider value={{ visible }}>{children}</VisibleContext.Provider>

      {n === 0 ? (
        <EmptyState
          title={emptyTitle}
          action={
            filtering ? (
              <button type="button" className="btn btn--sm" onClick={reset}>
                {m.common.reset}
              </button>
            ) : undefined
          }
        >
          {emptyHint}
        </EmptyState>
      ) : null}
    </div>
  );
}

/** Wraps one server-rendered card. Hidden (not removed) when the filter excludes it. */
export function ExplorerItem({ itemKey, children }: { itemKey: string; children: ReactNode }) {
  const ctx = useContext(VisibleContext);
  return (
    <div className="explorer__item" hidden={ctx ? !ctx.visible.has(itemKey) : false}>
      {children}
    </div>
  );
}

/** Wraps a titled block of items; hidden as a whole when none of its items is visible. */
export function ExplorerGroup({ itemKeys, className, children }: { itemKeys: readonly string[]; className?: string; children: ReactNode }) {
  const ctx = useContext(VisibleContext);
  const hidden = ctx ? !itemKeys.some((k) => ctx.visible.has(k)) : false;
  return (
    <div className={className} hidden={hidden}>
      {children}
    </div>
  );
}
