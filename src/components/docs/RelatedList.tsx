import Link from 'next/link';
import { Icon } from '@/components/ui/Icon';
import { getMessages } from '@/i18n';
import type { ResolvedRelated } from '@/lib/related';
import type { Locale } from '@/types';

export function RelatedList({ items, locale }: { items: readonly ResolvedRelated[]; locale: Locale }) {
  const m = getMessages(locale);
  const label = { doc: m.search.types.doc, tool: m.search.types.tool, cheatsheet: m.search.types.cheatsheet, guide: m.search.types.guide } as const;
  return (
    <ul className="relatedlist">
      {items.map((r) => (
        <li key={r.href}>
          <Link href={r.href} className="chip">
            <Icon name={r.icon} />
            <span>{r.title}</span>
            <span className="chip__n">{label[r.type]}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
