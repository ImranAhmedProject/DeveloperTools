import { frontendDesignCssTools } from './frontend-design-css';
import { frontendDesignColorTools } from './frontend-design-color';
import type { ToolMeta } from './types';

/** The "frontend-design" group is implemented by 2 authors, each with a metadata file of their own. */
export const frontendDesignTools: ToolMeta[] = [...frontendDesignCssTools, ...frontendDesignColorTools];
