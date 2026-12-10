import type { ToolLoaderMap } from '@/data/tools/types';

/** slug → lazy import (random number / string / password / QR / lorem ipsum). Add one line per tool; the slug must exist in TOOL_SLUGS. */
export const loaders: ToolLoaderMap = {};
