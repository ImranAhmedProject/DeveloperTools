import type { ToolLoaderMap } from '@/data/tools/types';
import { loaders as css } from './css/loaders';
import { loaders as color } from './color/loaders';

/** The "frontend-design" group is implemented in 2 folders, each with its own loaders.ts. */
export const loaders: ToolLoaderMap = { ...css, ...color };
