import type { ToolLoaderMap } from '@/data/tools/types';

/** slug → lazy import for Markdown / text utility / diff tools. Add one line per tool; the slug must exist in TOOL_SLUGS. */
export const loaders: ToolLoaderMap = {};
