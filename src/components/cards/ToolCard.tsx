import Link from 'next/link';
import { Badge } from '@/components/ui/Misc';
import { Icon } from '@/components/ui/Icon';
import { categoryOf, type ToolMeta } from '@/data/tools';
import { STORAGE_KEYS } from '@/data/site';
import { localizePath } from '@/i18n/locales';
import type { Locale } from '@/types';
import { FavoriteButton } from './FavoriteButton';

/** A tool as a card: the whole card is one link (the title); the star is a separate button above it. */
export function ToolCard({ tool, locale, showCategory = false }: { tool: ToolMeta; locale: Locale; showCategory?: boolean }) {
  return (
    <article className="card card--link toolcard">
      <div className="toolcard__top">
        <span className="card__icon">
          <Icon name={tool.icon} />
        </span>
        <FavoriteButton storageKey={STORAGE_KEYS.favTools} id={tool.slug} className="toolcard__fav" />
      </div>
      <h3 className="card__title">
        <Link href={localizePath(locale, `/tools/${tool.slug}`)} className="card__stretch">
          {tool.title[locale]}
        </Link>
      </h3>
      <p className="card__text">{tool.description[locale]}</p>
      {showCategory ? (
        <div className="card__meta">
          <Badge>{categoryOf(tool).title[locale]}</Badge>
        </div>
      ) : null}
    </article>
  );
}
