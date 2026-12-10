import type { ToolLoaderMap } from '@/data/tools/types';
import { loaders as reference } from './reference/loaders';
import { loaders as network } from './network/loaders';

/** The "api-web" group is implemented in 2 folders, each with its own loaders.ts. */
export const loaders: ToolLoaderMap = { ...reference, ...network };
