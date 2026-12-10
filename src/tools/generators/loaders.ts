import type { ToolLoaderMap } from '@/data/tools/types';
import { loaders as random } from './random/loaders';
import { loaders as files } from './files/loaders';

/** The "generators" group is implemented in 2 folders, each with its own loaders.ts. */
export const loaders: ToolLoaderMap = { ...random, ...files };
