import type { IconName } from '@/components/ui/Icon';
import { getCheatsheet } from '@/data/cheatsheets';
import type { RelatedRef } from '@/data/content-types';
import { getDoc } from '@/data/docs';
import { getGuide } from '@/data/guides';
import { getTool } from '@/data/tools';
import { localizePath } from '@/i18n/locales';
import type { Locale } from '@/types';

export interface ResolvedRelated {
  type: RelatedRef['type'];
  title: string;
  /** Already prefixed for the language. */
  href: string;
  icon: IconName;
}

/** Turns content cross-references into links. References to things that do not exist (yet) are dropped silently. */
export function resolveRelated(refs: readonly RelatedRef[] | undefined, locale: Locale): ResolvedRelated[] {
  const out: ResolvedRelated[] = [];
  for (const ref of refs ?? []) {
    if (ref.type === 'doc') {
      const d = getDoc(ref.category, ref.slug);
      if (d) out.push({ type: 'doc', title: d.title[locale], href: localizePath(locale, `/docs/${d.category}/${d.slug}`), icon: 'book-open' });
    } else if (ref.type === 'tool') {
      const t = getTool(ref.slug);
      if (t) out.push({ type: 'tool', title: t.title[locale], href: localizePath(locale, `/tools/${t.slug}`), icon: t.icon });
    } else if (ref.type === 'cheatsheet') {
      const c = getCheatsheet(ref.slug);
      if (c) out.push({ type: 'cheatsheet', title: c.title[locale], href: localizePath(locale, `/cheatsheets/${c.slug}`), icon: c.icon });
    } else {
      const g = getGuide(ref.slug);
      if (g) out.push({ type: 'guide', title: g.title[locale], href: localizePath(locale, `/guides/${g.slug}`), icon: g.icon });
    }
  }
  return out;
}
