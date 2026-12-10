import type { ToolLoaderMap } from '@/data/tools/types';
import { loaders as format } from './format/loaders';
import { loaders as assets } from './assets/loaders';

/** The "frontend-code" group is implemented in 2 folders, each with its own loaders.ts. */
export const loaders: ToolLoaderMap = { ...format, ...assets };
