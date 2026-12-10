'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Icon } from '@/components/ui/Icon';
import { STORAGE_KEYS } from '@/data/site';
import { fmt } from '@/i18n';
import { useI18n } from '@/i18n/LocaleProvider';
import { cx } from '@/lib/cx';
import { search } from '@/lib/search/engine';
import { useSearchIndex } from '@/lib/search/useSearchIndex';
import { useRecent } from '@/lib/storage';
import { Highlight, TYPE_ICON } from './parts';

/**
 * Inline search field with instant suggestions (same engine and index as the command palette).
 * Enter opens the suggestion you arrowed to; with none selected it opens an exact title match, otherwise the full results page.
 * Without JavaScript the form still submits to /search?q=… .
 */
export function SearchBox({ size = 'md', autoFocus = false }: { size?: 'md' | 'lg'; autoFocus?: boolean }) {
  const { locale, m, href } = useI18n();
  const router = useRouter();
  const uid = useId();
  const listId = `${uid}-list`;
  const optId = (i: number): string => `${uid}-opt-${i}`;
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const [active, setActive] = useState(-1);
  const timer = useRef<number | undefined>(undefined);
  const recent = useRecent(STORAGE_KEYS.recentSearches, 8);
  const { index } = useSearchIndex(locale, focused);

  const q = query.trim();
  const hits = useMemo(() => (index && q ? search(index, q, { limit: 6 }) : []), [index, q]);
  const open = focused && hits.length > 0;
  const activeIdx = open && active < hits.length ? active : -1;

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const openUrl = (url: string) => {
    if (q.length >= 2) recent.push(q);
    setFocused(false);
    router.push(url);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const chosen = activeIdx >= 0 ? hits[activeIdx] : undefined;
    if (chosen) return openUrl(chosen.record.url);
    const top = hits[0];
    if (top && top.score >= 100) return openUrl(top.record.url); // an exact title match
    if (q) openUrl(href(`/search?q=${encodeURIComponent(q)}`));
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' && hits.length) {
      e.preventDefault();
      setFocused(true);
      setActive((activeIdx + 1) % hits.length);
    } else if (e.key === 'ArrowUp' && hits.length) {
      e.preventDefault();
      setFocused(true);
      setActive(activeIdx <= 0 ? hits.length - 1 : activeIdx - 1);
    } else if (e.key === 'Escape') {
      setActive(-1);
      setFocused(false);
    }
  };

  return (
    <form role="search" action={href('/search')} method="get" onSubmit={submit} className={cx('sbox', size === 'lg' && 'sbox--lg')}>
      <Icon name="search" className="sbox__icon" />
      <input
        className="sbox__input"
        name="q"
        type="search"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={activeIdx >= 0 ? optId(activeIdx) : undefined}
        aria-label={m.search.label}
        placeholder={m.home.searchPlaceholder}
        value={query}
        autoFocus={autoFocus}
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        enterKeyHint="search"
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(-1);
          setFocused(true);
        }}
        onFocus={() => {
          window.clearTimeout(timer.current);
          setFocused(true);
        }}
        onBlur={() => {
          timer.current = window.setTimeout(() => setFocused(false), 120);
        }}
        onKeyDown={onKeyDown}
      />
      {query ? (
        <button
          type="button"
          className="sbox__clear"
          aria-label={m.common.clear}
          onClick={(e) => {
            setQuery('');
            setActive(-1);
            e.currentTarget.parentElement?.querySelector('input')?.focus();
          }}
        >
          <Icon name="close" />
        </button>
      ) : null}
      <button type="submit" className="btn btn--primary sbox__go">
        <span className="sbox__go-text">{m.controls.search}</span>
        <Icon name="arrow-right" />
      </button>

      {open ? (
        <ul id={listId} role="listbox" aria-label={m.search.suggestions} className="sbox__list">
          {hits.map((hit, i) => (
            <li
              key={hit.record.id}
              id={optId(i)}
              role="option"
              aria-selected={i === activeIdx}
              className="sopt"
              onMouseDown={(e) => e.preventDefault()}
              onMouseMove={() => {
                if (active !== i) setActive(i);
              }}
              onClick={() => openUrl(hit.record.url)}
            >
              <span className="sopt__icon">
                <Icon name={TYPE_ICON[hit.record.type]} />
              </span>
              <span className="sopt__main">
                <span className="sopt__title">
                  <Highlight text={hit.record.title} ranges={hit.titleRanges} />
                </span>
                <span className="sopt__desc">{hit.record.desc}</span>
              </span>
              <span className="badge sopt__type">{m.search.types[hit.record.type]}</span>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="sr-only" role="status" aria-live="polite">
        {open ? fmt(m.a11y.resultsCount, { n: hits.length }) : ''}
      </div>
    </form>
  );
}
