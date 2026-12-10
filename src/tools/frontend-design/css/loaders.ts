import type { ToolLoaderMap } from '@/data/tools/types';

/** slug → lazy import (gradient / box-shadow / border-radius / flexbox / grid / clamp). Add one line per tool; the slug must exist in TOOL_SLUGS. */
export const loaders: ToolLoaderMap = {};
