import { encodingCodecTools } from './encoding-codec';
import { encodingMiscTools } from './encoding-misc';
import type { ToolMeta } from './types';

/** The "encoding" group is implemented by 2 authors, each with a metadata file of their own. */
export const encodingTools: ToolMeta[] = [...encodingCodecTools, ...encodingMiscTools];
