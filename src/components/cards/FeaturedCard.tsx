import Link from 'next/link';
import { Badge } from '@/components/ui/Misc';
import { Icon } from '@/components/ui/Icon';
import type { HomeFeatured } from '@/data/home';
import { getMessages } from '@/i18n';
import { resolveRelated } from '@/lib/related';
import { getCheatsheet } from '@/data/cheatsheets';
import { getDoc } from '@/data/docs';
import { getGuide } from '@/data/guides';
import { getTool } from '@/data/tools';
import type { Locale } from '@/types';

export interface FeaturedView {
  key: string;
  title: string;
  text: string;
  href: string;
  icon: Parameters<typeof Icon>[0]['name'];
  kind: string;
}

/** Resolves the curated "Featured Resources" entries; entries whose target does not exist are dropped. */
export function resolveFeatured(entries: readonly HomeFeatured[], locale: Locale): FeaturedView[] {
  const m = getMessages(locale);
  const out: FeaturedView[] = [];
  for (const e of entries) {
    const [r] = resolveRelated([e], locale);
    if (!r) continue;
    let text = '';
    if (e.type === 'doc') text = getDoc(e.category, e.slug)?.summary[locale] ?? '';
    else if (e.type === 'cheatsheet') text = getCheatsheet(e.slug)?.description[locale] ?? '';
    else if (e.type === 'guide') text = getGuide(e.slug)?.summary[locale] ?? '';
    else text = getTool(e.slug)?.description[locale] ?? '';
    const kind = { doc: m.search.types.doc, cheatsheet: m.search.types.cheatsheet, guide: m.search.types.guide, tool: m.search.types.tool }[e.type];
    out.push({ key: `${e.type}:${r.href}`, title: r.title, text, href: r.href, icon: r.icon, kind });
  }
  return out;
}

export function FeaturedCard({ item }: { item: FeaturedView }) {
  return (
    <article className="card card--link">
      <span className="card__icon">
        <Icon name={item.icon} />
      </span>
      <h3 className="card__title">
        <Link href={item.href} className="card__stretch">
          {item.title}
        </Link>
      </h3>
      <p className="card__text">{item.text}</p>
      <div className="card__meta">
        <Badge>{item.kind}</Badge>
      </div>
    </article>
  );
}
