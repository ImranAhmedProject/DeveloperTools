import Link from 'next/link';
import { Badge } from '@/components/ui/Misc';
import { Icon } from '@/components/ui/Icon';
import type { Cheatsheet } from '@/data/cheatsheets';
import { fmt, getMessages, localDigits } from '@/i18n';
import { localizePath } from '@/i18n/locales';
import type { Locale } from '@/types';

export const countEntries = (sheet: Cheatsheet): number => sheet.sections.reduce((n, s) => n + s.items.length, 0);

export function CheatsheetCard({ sheet, locale }: { sheet: Cheatsheet; locale: Locale }) {
  const m = getMessages(locale);
  return (
    <article className="card card--link">
      <span className="card__icon">
        <Icon name={sheet.icon} />
      </span>
      <h3 className="card__title">
        <Link href={localizePath(locale, `/cheatsheets/${sheet.slug}`)} className="card__stretch">
          {sheet.title[locale]}
        </Link>
      </h3>
      <p className="card__text">{sheet.description[locale]}</p>
      <div className="card__meta">
        <Badge>{fmt(m.cheatsheets.entries, { n: localDigits(countEntries(sheet), locale) })}</Badge>
      </div>
    </article>
  );
}
