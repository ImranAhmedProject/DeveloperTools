import type { ToolLoaderMap } from '@/data/tools/types';

/** slug → lazy import (SVG viewer + optimizer, meta tag, favicon and Open Graph generators). Add one line per tool; the slug must exist in TOOL_SLUGS. */
export const loaders: ToolLoaderMap = {};
