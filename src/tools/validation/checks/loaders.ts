import type { ToolLoaderMap } from '@/data/tools/types';

/** slug → lazy import (regex, JSON Schema, URL, email, password strength, code diff). Add one line per tool; the slug must exist in TOOL_SLUGS. */
export const loaders: ToolLoaderMap = {};
