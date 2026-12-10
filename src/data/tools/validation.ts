import { validationChecksTools } from './validation-checks';
import { validationSandboxTools } from './validation-sandbox';
import type { ToolMeta } from './types';

/** The "validation" group is implemented by 2 authors, each with a metadata file of their own. */
export const validationTools: ToolMeta[] = [...validationChecksTools, ...validationSandboxTools];
