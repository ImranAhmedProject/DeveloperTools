'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Icon } from '@/components/ui/Icon';
import { isNavActive, NAV_ITEMS, POPULAR_TOOL_SLUGS } from '@/data/nav';
import { STORAGE_KEYS } from '@/data/site';
import { fmt } from '@/i18n';
import { useI18n } from '@/i18n/LocaleProvider';
import { countByType, highlightRanges, makeSnippet, search } from '@/lib/search/engine';
import { isSearchType, SEARCH_TYPES, type SearchRecord, type SearchType } from '@/lib/search/types';
import { useSearchIndex } from '@/lib/search/useSearchIndex';
import { useRecent } from '@/lib/storage';
import { Highlight, hostOf, TYPE_ICON } from './parts';

const PAGE = 40;

/** The /search page: reads ?q= and ?type=, shows every match with type filters, counts and text excerpts. Everything runs on the static index. */
export function SearchPage() {
  const { locale, m, t, href } = useI18n();
  const router = useRouter();
  const params = useSearchParams();
  const urlQ = params.get('q') ?? '';
  const typeParam = params.get('type');
  const type: SearchType | 'all' = isSearchType(typeParam) ? typeParam : 'all';

  const [draft, setDraft] = useState(urlQ);
  const [seenUrlQ, setSeenUrlQ] = useState(urlQ);
  const [written, setWritten] = useState(urlQ);
  // the address changed from outside (for example the palette's "See all results"): follow it, unless we wrote it ourselves
  if (urlQ !== seenUrlQ) {
    setSeenUrlQ(urlQ);
    if (urlQ !== written) setDraft(urlQ);
  }

  const [more, setMore] = useState({ key: '', extra: 0 });
  const timer = useRef<number | undefined>(undefined);
  const recent = useRecent(STORAGE_KEYS.recentSearches, 8);
  const { index, status, reload } = useSearchIndex(locale, true);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const q = draft.trim();
  const all = useMemo(() => (index && q ? search(index, q, { limit: 400 }) : []), [index, q]);
  const counts = useMemo(() => countByType(all), [all]);
  const filtered = type === 'all' ? all : all.filter((h) => h.record.type === type);
  const key = `${q}|${type}`;
  const visible = filtered.slice(0, PAGE + (more.key === key ? more.extra : 0));

  const popular = useMemo<SearchRecord[]>(() => {
    if (!index) return [];
    const byId = new Map(index.map((r) => [r.id, r]));
    return POPULAR_TOOL_SLUGS.map((slug) => byId.get(`tool:${slug}`)).filter((r): r is SearchRecord => Boolean(r));
  }, [index]);

  const writeUrl = (value: string, ty: SearchType | 'all') => {
    const v = value.trim();
    const qs = `${v ? `q=${encodeURIComponent(v)}` : ''}${ty !== 'all' ? `${v ? '&' : ''}type=${ty}` : ''}`;
    setWritten(v);
    router.replace(`${href('/search')}${qs ? `?${qs}` : ''}`, { scroll: false });
  };

  const onChange = (value: string) => {
    setDraft(value);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => writeUrl(value, type), 400);
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    window.clearTimeout(timer.current);
    if (q.length >= 2) recent.push(q);
    writeUrl(draft, type);
  };

  const chip = (value: SearchType | 'all', label: string, n: number) => (
    <button key={value} type="button" className="chip" aria-pressed={type === value} onClick={() => writeUrl(draft, value)}>
      {label} <span className="chip__n">{n}</span>
    </button>
  );

  return (
    <div className="spage">
      <form role="search" className="sbox sbox--lg" onSubmit={onSubmit}>
        <Icon name="search" className="sbox__icon" />
        <input
          className="sbox__input"
          name="q"
          type="search"
          aria-label={m.search.label}
          placeholder={m.search.placeholder}
          value={draft}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          enterKeyHint="search"
          onChange={(e) => onChange(e.target.value)}
        />
        <button type="submit" className="btn btn--primary sbox__go">
          <span className="sbox__go-text">{m.controls.search}</span>
          <Icon name="arrow-right" />
        </button>
      </form>

      {!q ? (
        <div className="spage__start">
          <p className="dim">{m.search.startTyping}</p>
          {recent.list.length > 0 ? (
            <section aria-labelledby="spage-recent">
              <div className="row row--between">
                <h2 id="spage-recent" className="spage__h">
                  {m.search.recent}
                </h2>
                <button type="button" className="btn btn--ghost btn--sm" onClick={recent.clear}>
                  {m.search.clearRecent}
                </button>
              </div>
              <ul className="spage__chips">
                {recent.list.map((r) => (
                  <li key={r}>
                    <button
                      type="button"
                      className="chip"
                      onClick={() => {
                        setDraft(r);
                        writeUrl(r, type);
                      }}
                    >
                      <Icon name="history" />
                      {r}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          {popular.length > 0 ? (
            <section aria-labelledby="spage-popular">
              <h2 id="spage-popular" className="spage__h">
                {m.search.popular}
              </h2>
              <ul className="spage__chips">
                {popular.map((r) => (
                  <li key={r.id}>
                    <Link className="chip" href={r.url}>
                      <Icon name={TYPE_ICON[r.type]} />
                      {r.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      ) : status === 'error' ? (
        <div className="status status--error" role="alert">
          <Icon name="circle-alert" />
          <div className="status__body">
            <p>{m.search.loadFailed}</p>
            <button type="button" className="btn btn--sm" onClick={reload}>
              {m.errors.tryAgain}
            </button>
          </div>
        </div>
      ) : status !== 'ready' ? (
        <p className="dim" role="status">
          <span className="spinner" aria-hidden="true" /> {m.search.loading}
        </p>
      ) : (
        <>
          <p className="spage__summary" role="status" aria-live="polite">
            {all.length === 0 ? fmt(m.search.noResults, { q }) : fmt(m.search.resultsFor, { n: filtered.length, q })}
          </p>
          {all.length > 0 ? (
            <div className="spage__chips" role="group" aria-label={t('Filter by type', 'ধরন অনুযায়ী ফিল্টার')}>
              {chip('all', m.search.all, all.length)}
              {SEARCH_TYPES.filter((ty) => counts[ty] > 0).map((ty) => chip(ty, m.search.typesPlural[ty], counts[ty]))}
            </div>
          ) : null}

          {visible.length > 0 ? (
            <ol className="spage__list">
              {visible.map((hit) => {
                const r = hit.record;
                const descRanges = highlightRanges(r.desc, q);
                const snippet = descRanges.length === 0 && r.type !== 'snippet' ? makeSnippet(r.content, q) : null;
                return (
                  <li key={r.id} className="spage__item">
                    <p className="spage__meta">
                      <span className="badge">
                        <Icon name={TYPE_ICON[r.type]} />
                        {m.search.types[r.type]}
                      </span>
                      {r.category ? <span>{r.category}</span> : null}
                    </p>
                    <h2 className="spage__title">
                      <Link
                        href={r.url}
                        onClick={() => {
                          if (q.length >= 2) recent.push(q);
                        }}
                      >
                        <Highlight text={r.title} ranges={hit.titleRanges} />
                      </Link>
                    </h2>
                    <p className="spage__desc">
                      <Highlight text={r.desc} ranges={descRanges} />
                    </p>
                    {snippet ? (
                      <p className="spage__snippet">
                        <Highlight text={snippet.text} ranges={snippet.ranges} />
                      </p>
                    ) : null}
                    {r.external ? (
                      <p className="spage__url">
                        <a href={r.external} target="_blank" rel="noopener noreferrer">
                          {hostOf(r.external)}
                          <Icon name="external" />
                          <span className="sr-only"> {m.a11y.external}</span>
                        </a>
                      </p>
                    ) : null}
                  </li>
                );
              })}
            </ol>
          ) : all.length === 0 ? (
            <div className="empty">
              <Icon name="search" />
              <p className="empty__title">{fmt(m.search.noResults, { q })}</p>
              <p>{m.search.noResultsHint}</p>
              <p className="spage__browse">{m.search.browse}</p>
              <ul className="spage__chips spage__chips--center">
                {NAV_ITEMS.filter((item) => ['tools', 'docs', 'cheatsheets', 'snippets', 'resources', 'guides'].includes(item.key) && !isNavActive('/search', item)).map((item) => (
                  <li key={item.key}>
                    <Link className="chip" href={href(item.href)}>
                      <Icon name={item.icon} />
                      {m.nav[item.key]}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {filtered.length > visible.length ? (
            <div className="spage__more">
              <button type="button" className="btn" onClick={() => setMore({ key, extra: (more.key === key ? more.extra : 0) + PAGE })}>
                {m.common.more} ({filtered.length - visible.length})
              </button>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
