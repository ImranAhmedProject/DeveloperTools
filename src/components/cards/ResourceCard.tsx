import { Badge } from '@/components/ui/Misc';
import { Icon } from '@/components/ui/Icon';
import type { Resource } from '@/data/resources';
import { getMessages } from '@/i18n';
import { formatDate, tr } from '@/lib/tr';
import type { Locale } from '@/types';

/** "https://www.example.com/docs" → "example.com". Shown so people see where the link goes before they click. */
export function hostName(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

export function ResourceCard({ resource, locale }: { resource: Resource; locale: Locale }) {
  const m = getMessages(locale);
  return (
    <article className="card card--link rescard" id={`r-${resource.id}`}>
      <div className="rescard__top">
        <h3 className="card__title">
          <a href={resource.url} target="_blank" rel="noopener noreferrer" className="card__stretch">
            {resource.name}
            <span className="sr-only"> {m.a11y.external}</span>
          </a>
        </h3>
        <Icon name="arrow-up-right" className="rescard__go" />
      </div>
      <p className="card__text">{resource.description}</p>
      <p className="rescard__host mono">{hostName(resource.url)}</p>
      <div className="card__meta">
        {resource.official ? (
          <Badge tone="success" icon="badge-check">
            {m.resources.official}
          </Badge>
        ) : (
          <Badge icon="globe">{tr(locale, 'Third-party', 'তৃতীয় পক্ষ')}</Badge>
        )}
        <span className="xsmall faint">{tr(locale, 'Checked', 'যাচাই')} {formatDate(resource.verified, locale)}</span>
      </div>
    </article>
  );
}
