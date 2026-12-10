import { apiWebTools } from './api-web';
import { TOOL_CATEGORIES } from './categories';
import { TOOL_SLUGS } from './slugs';
import { encodingTools } from './encoding';
import { frontendCodeTools } from './frontend-code';
import { frontendDesignTools } from './frontend-design';
import { generatorTools } from './generators';
import { textDataTools } from './text-data';
import { validationTools } from './validation';
import type { ToolCategory, ToolCategoryId, ToolMeta } from './types';

export { TOOL_CATEGORIES } from './categories';
export type { ToolMeta, ToolCategory, ToolCategoryId, ToolGuide } from './types';
export { TOOL_SLUGS, type ToolSlug } from './slugs';

const ORDER = new Map<string, number>(TOOL_SLUGS.map((slug, i) => [slug, i]));

/** Every registered tool, in the order of TOOL_SLUGS (which is also the order of the categories A–F). */
export const ALL_TOOLS: readonly ToolMeta[] = [...textDataTools, ...encodingTools, ...frontendCodeTools, ...frontendDesignTools, ...generatorTools, ...validationTools, ...apiWebTools].sort(
  (a, b) => (ORDER.get(a.slug) ?? 0) - (ORDER.get(b.slug) ?? 0)
);

const bySlug = new Map<string, ToolMeta>(ALL_TOOLS.map((t) => [t.slug, t]));
export const getTool = (slug: string): ToolMeta | undefined => bySlug.get(slug);

/** Tools listed in a category (primary category first, then tools that list it in `alsoIn`). */
export function toolsInCategory(id: ToolCategoryId): ToolMeta[] {
  return [...ALL_TOOLS.filter((t) => t.category === id), ...ALL_TOOLS.filter((t) => t.category !== id && t.alsoIn?.includes(id))];
}

export const categoryOf = (tool: ToolMeta): ToolCategory => TOOL_CATEGORIES.find((c) => c.id === tool.category) ?? (TOOL_CATEGORIES[0] as ToolCategory);
