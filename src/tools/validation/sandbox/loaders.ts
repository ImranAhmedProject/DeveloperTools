import type { ToolLoaderMap } from '@/data/tools/types';

/** slug → lazy import (HTML previewer, CSS playground, JavaScript playground (sandboxed iframe)). Add one line per tool; the slug must exist in TOOL_SLUGS. */
export const loaders: ToolLoaderMap = {};
