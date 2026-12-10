import { apiWebReferenceTools } from './api-web-reference';
import { apiWebNetworkTools } from './api-web-network';
import type { ToolMeta } from './types';

/** The "api-web" group is implemented by 2 authors, each with a metadata file of their own. */
export const apiWebTools: ToolMeta[] = [...apiWebReferenceTools, ...apiWebNetworkTools];
