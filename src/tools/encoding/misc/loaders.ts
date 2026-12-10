import type { ToolLoaderMap } from '@/data/tools/types';

/** slug → lazy import (JWT / Unicode / binary / hex / UUID / Unix timestamp). Add one line per tool; the slug must exist in TOOL_SLUGS. */
export const loaders: ToolLoaderMap = {};
