import { TOOL_CATEGORIES, toolsInCategory } from '@/data/tools';
import type { Locale } from '@/types';
import type { NavData } from './NavData';

/** Server-side: categories with their tools, in one language. Empty categories are left out (the registry may still be growing). */
export function buildNavData(locale: Locale): NavData {
  return {
    categories: TOOL_CATEGORIES.map((c) => ({
      id: c.id,
      title: c.title[locale],
      icon: c.icon,
      tools: toolsInCategory(c.id).map((t) => ({ slug: t.slug, title: t.title[locale], icon: t.icon }))
    })).filter((c) => c.tools.length > 0)
  };
}
