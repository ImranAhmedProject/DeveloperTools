import Link from 'next/link';
import { SearchBox } from '@/components/search/SearchBox';
import { Icon } from '@/components/ui/Icon';
import { buttonClass } from '@/components/ui/Button';
import { getMessages, localDigits } from '@/i18n';
import { localizePath } from '@/i18n/locales';
import type { Locale } from '@/types';

export interface HeroStat {
  key: string;
  value: number;
  label: string;
}

/** Search terms offered under the search box. Each leads to the normal search page. */
const POPULAR_TERMS = ['JSON', 'Base64', 'JWT', 'Regex', 'Git', 'React', 'CSS Grid', 'SQL'] as const;

/** The home page hero: calm, static background (no video, no animation), the one h1, two actions, instant search and live counts. */
export function Hero({ locale, stats }: { locale: Locale; stats: readonly HeroStat[] }) {
  const m = getMessages(locale);
  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="container hero__inner">
        <p className="hero__eyebrow">
          <Icon name="shield-check" />
          {m.home.eyebrow}
        </p>
        <h1 id="hero-title" className="hero__title">
          {m.home.heroTitle}
        </h1>
        <p className="hero__text">{m.home.heroText}</p>
        <div className="hero__actions">
          <Link href={localizePath(locale, '/tools')} className={buttonClass('primary', 'lg')}>
            {m.home.exploreTools}
            <Icon name="arrow-right" />
          </Link>
          <Link href={localizePath(locale, '/docs')} className={buttonClass('outline', 'lg')}>
            {m.home.browseDocs}
          </Link>
        </div>
        <div className="hero__search">
          <SearchBox size="lg" />
        </div>
        <div className="hero__popular">
          <span className="hero__popular-label">{m.home.popularSearches}</span>
          <ul>
            {POPULAR_TERMS.map((term) => (
              <li key={term}>
                <Link href={localizePath(locale, `/search?q=${encodeURIComponent(term)}`)} className="chip">
                  {term}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        {stats.length > 0 ? (
          <dl className="hero__stats">
            {stats.map((s) => (
              <div key={s.key} className="hero__stat">
                <dt>{s.label}</dt>
                <dd>{localDigits(s.value, locale)}</dd>
              </div>
            ))}
          </dl>
        ) : null}
      </div>
    </section>
  );
}
