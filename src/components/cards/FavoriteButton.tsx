'use client';
import { Icon } from '@/components/ui/Icon';
import { useI18n } from '@/i18n/LocaleProvider';
import { cx } from '@/lib/cx';
import { useFavorites } from '@/lib/storage';

/**
 * Star toggle for favourites (stored only in this browser). `withLabel` shows the words next to the star.
 * Pass `addLabel`/`removeLabel` for items that are not tools (snippets use their own wording).
 */
export function FavoriteButton({
  storageKey,
  id,
  withLabel = false,
  addLabel,
  removeLabel,
  className
}: {
  storageKey: string;
  id: string;
  withLabel?: boolean;
  addLabel?: string;
  removeLabel?: string;
  className?: string;
}) {
  const { m } = useI18n();
  const fav = useFavorites(storageKey);
  const on = fav.has(id);
  const label = on ? (removeLabel ?? m.tools.unfavorite) : (addLabel ?? m.tools.favorite);
  return (
    <button type="button" className={cx('favbtn', on && 'favbtn--on', withLabel && 'favbtn--label btn btn--sm', className)} aria-pressed={on} aria-label={withLabel ? undefined : label} title={label} onClick={() => fav.toggle(id)}>
      <Icon name="star" filled={on} />
      {withLabel ? <span>{label}</span> : null}
    </button>
  );
}
