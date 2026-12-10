import { formatTools } from './text-data-formats';
import { jsonTools } from './text-data-json';
import { textTools } from './text-data-text';
import type { ToolMeta } from './types';

/** The "text-data" group is implemented by three authors, each with a metadata file of their own. */
export const textDataTools: ToolMeta[] = [...jsonTools, ...formatTools, ...textTools];
