import type { ToolLoader } from '@/data/tools/types';
import { loaders as apiWeb } from './api-web/loaders';
import { loaders as encoding } from './encoding/loaders';
import { loaders as frontendCode } from './frontend-code/loaders';
import { loaders as frontendDesign } from './frontend-design/loaders';
import { loaders as generators } from './generators/loaders';
import { loaders as textData } from './text-data/loaders';
import { loaders as validation } from './validation/loaders';

/**
 * slug → lazy import of the tool's UI component. Each tool group keeps its own loaders.ts, merged here.
 * The component is only downloaded on that tool's page (the homepage never loads Prettier, Terser, SVGO, QR …).
 */
export const TOOL_LOADERS: Record<string, ToolLoader | undefined> = { ...textData, ...encoding, ...frontendCode, ...frontendDesign, ...generators, ...validation, ...apiWeb };
