import Link from 'next/link';
import { Badge } from '@/components/ui/Misc';
import { Icon } from '@/components/ui/Icon';
import type { DocArticle, DocCategory } from '@/data/docs';
import { fmt, getMessages, localDigits } from '@/i18n';
import { localizePath } from '@/i18n/locales';
import type { Locale } from '@/types';

/** A documentation category with its article count and a few topic links. */
export function DocCategoryCard({ category, count, topics, locale }: { category: DocCategory; count: number; topics: readonly DocArticle[]; locale: Locale }) {
  const m = getMessages(locale);
  return (
    <article className="card card--link doccat">
      <span className="card__icon">
        <Icon name={category.icon} />
      </span>
      <h3 className="card__title">
        <Link href={localizePath(locale, `/docs/${category.id}`)} className="card__stretch">
          {category.title[locale]}
        </Link>
      </h3>
      <p className="card__text">{category.description[locale]}</p>
      {topics.length > 0 ? (
        <ul className="doccat__topics">
          {topics.map((d) => (
            <li key={d.slug}>
              <Link href={localizePath(locale, `/docs/${d.category}/${d.slug}`)}>{d.title[locale]}</Link>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="card__meta">
        <Badge>{fmt(m.docs.articles, { n: localDigits(count, locale) })}</Badge>
      </div>
    </article>
  );
}
