import Link from 'next/link';
import { Badge } from '@/components/ui/Misc';
import { Icon } from '@/components/ui/Icon';
import type { Guide } from '@/data/guides';
import { fmt, getMessages, localDigits } from '@/i18n';
import { localizePath } from '@/i18n/locales';
import type { Locale } from '@/types';
import { LevelBadge } from './LevelBadge';

export function GuideCard({ guide, locale }: { guide: Guide; locale: Locale }) {
  const m = getMessages(locale);
  return (
    <article className="card card--link">
      <span className="card__icon">
        <Icon name={guide.icon} />
      </span>
      <h3 className="card__title">
        <Link href={localizePath(locale, `/guides/${guide.slug}`)} className="card__stretch">
          {guide.title[locale]}
        </Link>
      </h3>
      <p className="card__text">{guide.summary[locale]}</p>
      <div className="card__meta">
        <LevelBadge level={guide.level} locale={locale} />
        <Badge icon="clock">{fmt(m.guides.minRead, { n: localDigits(guide.minutes, locale) })}</Badge>
        <Badge>{fmt(m.guides.steps, { n: localDigits(guide.steps.length, locale) })}</Badge>
      </div>
    </article>
  );
}
