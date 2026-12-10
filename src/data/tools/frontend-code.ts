import { frontendCodeFormatTools } from './frontend-code-format';
import { frontendCodeAssetTools } from './frontend-code-assets';
import type { ToolMeta } from './types';

/** The "frontend-code" group is implemented by 2 authors, each with a metadata file of their own. */
export const frontendCodeTools: ToolMeta[] = [...frontendCodeFormatTools, ...frontendCodeAssetTools];
