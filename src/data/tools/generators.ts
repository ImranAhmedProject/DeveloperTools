import { generatorsRandomTools } from './generators-random';
import { generatorsFilesTools } from './generators-files';
import type { ToolMeta } from './types';

/** The "generators" group is implemented by 2 authors, each with a metadata file of their own. */
export const generatorTools: ToolMeta[] = [...generatorsRandomTools, ...generatorsFilesTools];
