import type { ToolLoaderMap } from '@/data/tools/types';
import { loaders as checks } from './checks/loaders';
import { loaders as sandbox } from './sandbox/loaders';

/** The "validation" group is implemented in 2 folders, each with its own loaders.ts. */
export const loaders: ToolLoaderMap = { ...checks, ...sandbox };
