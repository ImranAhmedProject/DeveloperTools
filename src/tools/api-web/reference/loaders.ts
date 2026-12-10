import type { ToolLoaderMap } from '@/data/tools/types';

/** slug → lazy import (HTTP status / header / MIME references and the cookie guide). Add one line per tool; the slug must exist in TOOL_SLUGS. */
export const loaders: ToolLoaderMap = {};
