import type { ToolLoaderMap } from '@/data/tools/types';

/** slug → lazy import (Base64 / URL / HTML entity / SHA-256). Add one line per tool; the slug must exist in TOOL_SLUGS. */
export const loaders: ToolLoaderMap = {};
