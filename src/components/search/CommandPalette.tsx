'use client';
import { usePathname, useRouter } from 'next/navigation';
import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type MouseEvent } from 'react';
import { rememberLocale } from '@/components/layout/locale-cookie';
import { useTheme } from '@/components/layout/theme';
import { Icon, type IconName } from '@/components/ui/Icon';
import { POPULAR_TOOL_SLUGS } from '@/data/nav';
import { PORTFOLIO_URL, STORAGE_KEYS } from '@/data/site';
import { fmt } from '@/i18n';
import { localizePath } from '@/i18n/locales';
import { useI18n } from '@/i18n/LocaleProvider';
import { pathWithoutLocale } from '@/lib/locale-routing';
import { countByType, search } from '@/lib/search/engine';
import { SEARCH_TYPES, type SearchHit, type SearchRecord, type SearchType } from '@/lib/search/types';
import { useSearchIndex } from '@/lib/search/useSearchIndex';
import { useRecent } from '@/lib/storage';
import type { Locale, ThemePreference } from '@/types';
import { OPEN_SEARCH_EVENT } from './events';
import { Highlight, TYPE_ICON } from './parts';

type Row =
  | { kind: 'hit'; hit: SearchHit }
  | { kind: 'recent'; query: string }
  | { kind: 'action'; label: string; hint?: string; icon: IconName; run: () => void }
  | { kind: 'suggest'; record: SearchRecord }
  | { kind: 'all' };

interface Section {
  key: string;
  label?: string;
  onClear?: () => void;
  rows: Row[];
}

const optId = (i: number): string => `idr-pal-opt-${i}`;

function isTyping(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
}

/**
 * Global command palette: Ctrl/⌘+K (or "/" outside text fields, or the header button) opens it.
 * A native <dialog> with the combobox + listbox pattern: ↑/↓/Home/End move the active option (aria-activedescendant), Enter opens it, Esc closes.
 */
export function CommandPalette() {
  const { m } = useI18n();
  const [open, setOpen] = useState(false);
  const [session, setSession] = useState({ id: 0, seed: '' });
  const dialogRef = useRef<HTMLDialogElement>(null);

  const show = useCallback((seed = '') => {
    setSession((s) => ({ id: s.id + 1, seed }));
    setOpen(true);
  }, []);
  const hide = useCallback(() => setOpen(false), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const isOpen = dialogRef.current?.open ?? false;
      if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (isOpen) hide();
        else show();
        return;
      }
      if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey && !isOpen && !isTyping(e.target) && !document.querySelector('dialog[open]')) {
        e.preventDefault();
        show();
      }
    };
    const onOpenEvent = (e: Event) => show((e as CustomEvent<{ query?: string } | undefined>).detail?.query ?? '');
    window.addEventListener('keydown', onKey);
    window.addEventListener(OPEN_SEARCH_EVENT, onOpenEvent);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener(OPEN_SEARCH_EVENT, onOpenEvent);
    };
  }, [show, hide]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      document.documentElement.dataset.lock = 'true';
      dialog.querySelector<HTMLInputElement>('input')?.focus();
    }
    if (!open && dialog.open) dialog.close();
    if (!open) delete document.documentElement.dataset.lock;
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      className="palette"
      aria-label={m.search.dialogLabel}
      onClose={hide}
      onClick={(e: MouseEvent<HTMLDialogElement>) => {
        if (e.target === e.currentTarget) hide();
      }}
    >
      {open ? <PaletteBody key={session.id} seed={session.seed} onClose={hide} /> : null}
    </dialog>
  );
}

function PaletteBody({ seed, onClose }: { seed: string; onClose: () => void }) {
  const { locale, m, t, href } = useI18n();
  const router = useRouter();
  const rest = pathWithoutLocale(usePathname() ?? '/');
  const { index, status, reload } = useSearchIndex(locale, true);
  const recent = useRecent(STORAGE_KEYS.recentSearches, 8);
  const { pref, setPref } = useTheme();
  const [query, setQuery] = useState(seed);
  const [type, setType] = useState<SearchType | 'all'>('all');
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const q = query.trim();
  const hitsAll = useMemo(() => (index && q ? search(index, q, { limit: 200 }) : []), [index, q]);
  const counts = useMemo(() => countByType(hitsAll), [hitsAll]);
  const shown = useMemo(() => (type === 'all' ? hitsAll : hitsAll.filter((h) => h.record.type === type)).slice(0, 24), [hitsAll, type]);
  const suggestions = useMemo<SearchRecord[]>(() => {
    if (!index) return [];
    const byId = new Map(index.map((r) => [r.id, r]));
    return POPULAR_TOOL_SLUGS.map((slug) => byId.get(`tool:${slug}`)).filter((r): r is SearchRecord => Boolean(r));
  }, [index]);

  const go = (url: string) => {
    if (q.length >= 2) recent.push(q);
    onClose();
    router.push(url);
  };
  const searchPageUrl = href(`/search?q=${encodeURIComponent(q)}${type !== 'all' ? `&type=${type}` : ''}`);

  const other: Locale = locale === 'en' ? 'bn' : 'en';
  const nextTheme: ThemePreference = pref === 'system' ? 'light' : pref === 'light' ? 'dark' : 'system';
  const themeName: Record<ThemePreference, string> = { system: m.controls.themeSystem, light: m.controls.themeLight, dark: m.controls.themeDark };
  const actions: Row[] = [
    { kind: 'action', icon: 'sun', label: t('Change theme', 'থিম পরিবর্তন করুন'), hint: `${themeName[pref]} → ${themeName[nextTheme]}`, run: () => setPref(nextTheme) },
    {
      kind: 'action',
      icon: 'languages',
      label: other === 'bn' ? 'বাংলায় দেখুন' : 'Switch to English',
      hint: other === 'bn' ? 'Bangla' : 'English',
      run: () => {
        rememberLocale(other);
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- a full page load on purpose: <html lang> and the fonts change with the language
        window.location.assign(`${localizePath(other, rest)}${window.location.search}${window.location.hash}`);
      }
    },
    { kind: 'action', icon: 'arrow-left', label: m.controls.backToPortfolio, run: () => window.location.assign(PORTFOLIO_URL) },
    { kind: 'action', icon: 'layout-grid', label: m.nav.tools, run: () => router.push(href('/tools')) }
  ];

  const sections: Section[] = [];
  const suggestRows: Row[] = suggestions.map((record) => ({ kind: 'suggest', record }));
  if (!q) {
    if (recent.list.length > 0) sections.push({ key: 'recent', label: m.search.recent, onClear: recent.clear, rows: recent.list.map((query): Row => ({ kind: 'recent', query })) });
    sections.push({ key: 'actions', label: t('Quick actions', 'দ্রুত অ্যাকশন'), rows: actions });
    if (suggestRows.length > 0) sections.push({ key: 'suggest', label: m.search.suggestions, rows: suggestRows });
  } else if (shown.length > 0) {
    sections.push({ key: 'hits', rows: [...shown.map((hit): Row => ({ kind: 'hit', hit })), { kind: 'all' }] });
  } else if (status === 'ready' && suggestRows.length > 0) {
    sections.push({ key: 'suggest', label: m.search.suggestions, rows: suggestRows });
  }

  const rows = sections.flatMap((s) => s.rows);
  const starts = sections.reduce<number[]>((acc, s, i) => {
    acc.push(i === 0 ? 0 : (acc[i - 1] as number) + (sections[i - 1] as Section).rows.length);
    return acc;
  }, []);
  const activeIdx = rows.length > 0 ? Math.min(active, rows.length - 1) : -1;

  useEffect(() => {
    if (activeIdx >= 0) document.getElementById(optId(activeIdx))?.scrollIntoView({ block: 'nearest' });
  }, [activeIdx]);

  const activate = (row: Row | undefined) => {
    if (!row) {
      if (q) go(searchPageUrl);
      return;
    }
    switch (row.kind) {
      case 'hit':
        return go(row.hit.record.url);
      case 'suggest':
        return go(row.record.url);
      case 'all':
        return go(searchPageUrl);
      case 'recent':
        setQuery(row.query);
        setActive(0);
        inputRef.current?.focus();
        return;
      case 'action':
        onClose();
        row.run();
        return;
    }
  };

  const onKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing) return;
    const n = rows.length;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (n) setActive((activeIdx + 1) % n);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (n) setActive((activeIdx - 1 + n) % n);
    } else if (e.key === 'Home' && n) {
      e.preventDefault();
      setActive(0);
    } else if (e.key === 'End' && n) {
      e.preventDefault();
      setActive(n - 1);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      activate(rows[activeIdx]);
    }
  };

  const rowContent = (row: Row) => {
    switch (row.kind) {
      case 'hit': {
        const r = row.hit.record;
        return (
          <>
            <span className="sopt__icon">
              <Icon name={TYPE_ICON[r.type]} />
            </span>
            <span className="sopt__main">
              <span className="sopt__title">
                <Highlight text={r.title} ranges={row.hit.titleRanges} />
              </span>
              <span className="sopt__desc">
                {r.category ? `${r.category} · ` : ''}
                {r.desc}
              </span>
            </span>
            <span className="badge sopt__type">{m.search.types[r.type]}</span>
          </>
        );
      }
      case 'suggest':
        return (
          <>
            <span className="sopt__icon">
              <Icon name={TYPE_ICON[row.record.type]} />
            </span>
            <span className="sopt__main">
              <span className="sopt__title">{row.record.title}</span>
              <span className="sopt__desc">{row.record.desc}</span>
            </span>
          </>
        );
      case 'recent':
        return (
          <>
            <span className="sopt__icon">
              <Icon name="history" />
            </span>
            <span className="sopt__main">
              <span className="sopt__title">{row.query}</span>
            </span>
          </>
        );
      case 'action':
        return (
          <>
            <span className="sopt__icon">
              <Icon name={row.icon} />
            </span>
            <span className="sopt__main">
              <span className="sopt__title">{row.label}</span>
              {row.hint ? <span className="sopt__desc">{row.hint}</span> : null}
            </span>
          </>
        );
      case 'all':
        return (
          <>
            <span className="sopt__icon">
              <Icon name="arrow-right" />
            </span>
            <span className="sopt__main">
              <span className="sopt__title">{m.search.seeAll}</span>
              <span className="sopt__desc">“{q}”</span>
            </span>
          </>
        );
    }
  };

  const live = !q
    ? ''
    : status === 'loading' || status === 'idle'
      ? m.search.loading
      : status === 'error'
        ? m.search.loadFailed
        : hitsAll.length === 0
          ? fmt(m.search.noResults, { q })
          : fmt(m.search.resultsFor, { n: hitsAll.length, q });

  return (
    <div className="palette__panel">
      <div className="palette__field">
        <Icon name="search" />
        <input
          ref={inputRef}
          className="palette__input"
          type="text"
          role="combobox"
          aria-expanded={rows.length > 0}
          aria-controls="idr-pal-list"
          aria-activedescendant={activeIdx >= 0 ? optId(activeIdx) : undefined}
          aria-autocomplete="list"
          aria-label={m.search.label}
          placeholder={m.search.placeholder}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
          }}
          onKeyDown={onKeyDown}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          enterKeyHint="search"
        />
        <button type="button" className="iconbtn palette__close" aria-label={m.a11y.close} onClick={onClose}>
          <Icon name="close" />
        </button>
      </div>

      {q && hitsAll.length > 0 ? (
        <div className="palette__chips" role="group" aria-label={t('Filter by type', 'ধরন অনুযায়ী ফিল্টার')}>
          <button
            type="button"
            className="chip"
            aria-pressed={type === 'all'}
            onClick={() => {
              setType('all');
              setActive(0);
            }}
          >
            {m.search.all} <span className="chip__n">{hitsAll.length}</span>
          </button>
          {SEARCH_TYPES.filter((ty) => counts[ty] > 0).map((ty) => (
            <button
              key={ty}
              type="button"
              className="chip"
              aria-pressed={type === ty}
              onClick={() => {
                setType(ty);
                setActive(0);
              }}
            >
              {m.search.typesPlural[ty]} <span className="chip__n">{counts[ty]}</span>
            </button>
          ))}
        </div>
      ) : null}

      <ul id="idr-pal-list" role="listbox" aria-label={m.search.title} className="palette__results">
        {sections.map((section, si) => (
          <Fragment key={section.key}>
            {section.label ? (
              <li role="presentation" className="palette__label">
                <span>{section.label}</span>
                {section.onClear ? (
                  <button type="button" className="palette__clear" onClick={section.onClear}>
                    {m.search.clearRecent}
                  </button>
                ) : null}
              </li>
            ) : null}
            {section.rows.map((row, ri) => {
              const idx = (starts[si] as number) + ri;
              return (
                <li
                  key={`${section.key}-${ri}`}
                  id={optId(idx)}
                  role="option"
                  aria-selected={idx === activeIdx}
                  className="sopt"
                  onMouseMove={() => {
                    if (active !== idx) setActive(idx);
                  }}
                  onClick={() => activate(row)}
                >
                  {rowContent(row)}
                </li>
              );
            })}
          </Fragment>
        ))}
      </ul>

      {q && (status === 'loading' || status === 'idle') ? (
        <p className="palette__note">
          <span className="spinner" aria-hidden="true" /> {m.search.loading}
        </p>
      ) : null}
      {status === 'error' ? (
        <div className="palette__note palette__note--error">
          <span>{m.search.loadFailed}</span>
          <button type="button" className="btn btn--sm" onClick={reload}>
            {m.errors.tryAgain}
          </button>
        </div>
      ) : null}
      {q && status === 'ready' && hitsAll.length === 0 ? (
        <div className="palette__note">
          <strong>{fmt(m.search.noResults, { q })}</strong>
          <span>{m.search.noResultsHint}</span>
        </div>
      ) : null}

      <div className="palette__foot" aria-hidden="true">
        <span>
          <kbd className="kbd">↑</kbd> <kbd className="kbd">↓</kbd> {m.search.hintNavigate}
        </span>
        <span>
          <kbd className="kbd">↵</kbd> {m.search.hintOpen}
        </span>
        <span>
          <kbd className="kbd">esc</kbd> {m.search.hintClose}
        </span>
      </div>
      <div className="sr-only" role="status" aria-live="polite">
        {live}
      </div>
    </div>
  );
}
