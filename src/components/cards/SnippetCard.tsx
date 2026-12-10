import Link from 'next/link';
import { Badge } from '@/components/ui/Misc';
import { CopyButton } from '@/components/ui/CopyButton';
import { Icon } from '@/components/ui/Icon';
import { STORAGE_KEYS } from '@/data/site';
import { SNIPPET_LANGS, getSnippetCategory, highlightLangOf, type Snippet } from '@/data/snippets';
import { getMessages } from '@/i18n';
import { localizePath } from '@/i18n/locales';
import { highlightCode } from '@/lib/highlight';
import type { Locale } from '@/types';
import { FavoriteButton } from './FavoriteButton';

export const snippetLangLabel = (lang: Snippet['lang']): string => SNIPPET_LANGS.find((l) => l.id === lang)?.label ?? lang;

/** A snippet with a highlighted preview (first lines, highlighted on the server), a copy button that copies ALL of the code, and a link to the detail page. */
export function SnippetCard({ snippet, locale, previewLines = 8 }: { snippet: Snippet; locale: Locale; previewLines?: number }) {
  const m = getMessages(locale);
  const lines = snippet.code.replace(/\n+$/, '').split('\n');
  const truncated = lines.length > previewLines;
  const preview = lines.slice(0, previewLines).join('\n');
  const category = getSnippetCategory(snippet.category);
  return (
    <article className="card snipcard">
      <div className="snipcard__head">
        <Badge tone="accent">{snippetLangLabel(snippet.lang)}</Badge>
        {category ? <Badge>{category.title[locale]}</Badge> : null}
        <FavoriteButton storageKey={STORAGE_KEYS.favSnippets} id={snippet.id} addLabel={m.snippets.addFavorite} removeLabel={m.snippets.removeFavorite} className="snipcard__fav" />
      </div>
      <h3 className="card__title">
        <Link href={localizePath(locale, `/snippets/${snippet.id}`)}>{snippet.title[locale]}</Link>
      </h3>
      <p className="card__text">{snippet.description[locale]}</p>
      <div className="snipcard__code">
        <pre tabIndex={0}>
          <code className="hljs" dangerouslySetInnerHTML={{ __html: highlightCode(preview, highlightLangOf(snippet.lang)) }} />
        </pre>
        {truncated ? <span className="snipcard__fade" aria-hidden="true" /> : null}
      </div>
      <div className="snipcard__foot">
        <CopyButton text={snippet.code} variant="ghost" />
        <Link href={localizePath(locale, `/snippets/${snippet.id}`)} className="snipcard__open">
          {m.snippets.open}
          <Icon name="arrow-right" />
        </Link>
      </div>
    </article>
  );
}
