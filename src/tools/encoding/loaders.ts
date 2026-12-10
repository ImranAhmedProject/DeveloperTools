import type { ToolLoaderMap } from '@/data/tools/types';
import { loaders as codec } from './codec/loaders';
import { loaders as misc } from './misc/loaders';

/** The "encoding" group is implemented in 2 folders, each with its own loaders.ts. */
export const loaders: ToolLoaderMap = { ...codec, ...misc };
