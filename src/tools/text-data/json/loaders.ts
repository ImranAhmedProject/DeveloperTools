import type { ToolLoaderMap } from '@/data/tools/types';

/** slug → lazy import for the "text-data" group. Add one line per tool; the slug must exist in TOOL_SLUGS. */
export const loaders: ToolLoaderMap = {
  'json-formatter': () => import('./JsonFormatter'),
  'json-validator': () => import('./JsonValidator'),
  'json-minifier': () => import('./JsonMinifier')
};
