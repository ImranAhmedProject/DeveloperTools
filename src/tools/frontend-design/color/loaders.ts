import type { ToolLoaderMap } from '@/data/tools/types';

/** slug → lazy import (px↔rem and color converters / picker). Add one line per tool; the slug must exist in TOOL_SLUGS. */
export const loaders: ToolLoaderMap = {
  'px-to-rem': () => import('./PxToRem'),
  'rem-to-px': () => import('./RemToPx'),
  'color-picker': () => import('./ColorPicker'),
  'hex-to-rgb': () => import('./HexToRgb'),
  'rgb-to-hex': () => import('./RgbToHex'),
  'hsl-color-converter': () => import('./HslColorConverter')
};
