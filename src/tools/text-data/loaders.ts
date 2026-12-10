import type { ToolLoaderMap } from '@/data/tools/types';
import { loaders as formats } from './formats/loaders';
import { loaders as json } from './json/loaders';
import { loaders as text } from './text/loaders';

/** The "text-data" group is implemented in three folders (json, formats, text), each with its own loaders.ts. */
export const loaders: ToolLoaderMap = { ...json, ...formats, ...text };
