import { Badge } from '@/components/ui/Misc';
import { Icon } from '@/components/ui/Icon';
import type { LinkRef } from '@/data/content-types';
import { getMessages } from '@/i18n';
import type { Locale } from '@/types';

/** External references. Each link says honestly what the source is (official / specification / reference) and opens in a new tab. */
export function LinkList({ links, locale }: { links: readonly LinkRef[]; locale: Locale }) {
  const m = getMessages(locale);
  const kind = { official: m.docs.sourceOfficial, spec: m.docs.sourceSpec, reference: m.docs.sourceReference } as const;
  const tone = { official: 'success', spec: 'info', reference: undefined } as const;
  return (
    <ul className="linklist">
      {links.map((l) => (
        <li key={l.url}>
          <a href={l.url} target="_blank" rel="noopener noreferrer">
            <span>
              {l.label}
              <span className="sr-only"> {m.a11y.external}</span>
            </span>
            <Icon name="arrow-up-right" />
          </a>
          <Badge tone={tone[l.kind]}>{kind[l.kind]}</Badge>
        </li>
      ))}
    </ul>
  );
}
