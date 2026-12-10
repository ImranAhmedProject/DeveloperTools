import type { ToolLoaderMap } from '@/data/tools/types';

/** slug → lazy import (CSS snippet, robots.txt, sitemap, HTML / CSS reset / JS boilerplate). Add one line per tool; the slug must exist in TOOL_SLUGS. */
export const loaders: ToolLoaderMap = {};
