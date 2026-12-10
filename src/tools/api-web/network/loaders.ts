import type { ToolLoaderMap } from '@/data/tools/types';

/** slug → lazy import (URL + query parser, REST API tester, header inspector, browser info, user-agent parser). Add one line per tool; the slug must exist in TOOL_SLUGS. */
export const loaders: ToolLoaderMap = {};
