import Link from 'next/link';
import { Badge } from '@/components/ui/Misc';
import { Icon } from '@/components/ui/Icon';
import { getDocCategory, type DocArticle } from '@/data/docs';
import { localizePath } from '@/i18n/locales';
import type { Locale } from '@/types';
import { LevelBadge } from './LevelBadge';

export function DocCard({ doc, locale, showCategory = false }: { doc: DocArticle; locale: Locale; showCategory?: boolean }) {
  const category = getDocCategory(doc.category);
  return (
    <article className="card card--link doccard">
      <span className="card__icon">
        <Icon name={category?.icon ?? 'book-open'} />
      </span>
      <h3 className="card__title">
        <Link href={localizePath(locale, `/docs/${doc.category}/${doc.slug}`)} className="card__stretch">
          {doc.title[locale]}
        </Link>
      </h3>
      <p className="card__text">{doc.summary[locale]}</p>
      <div className="card__meta">
        <LevelBadge level={doc.level} locale={locale} />
        {showCategory && category ? <Badge>{category.title[locale]}</Badge> : null}
      </div>
    </article>
  );
}
