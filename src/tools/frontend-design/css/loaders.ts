import type { ToolLoaderMap } from '@/data/tools/types';

/** slug → lazy import (CSS generators and playgrounds). Add one line per tool; the slug must exist in TOOL_SLUGS. */
export const loaders: ToolLoaderMap = {
  'css-gradient-generator': () => import('./GradientGenerator'),
  'css-box-shadow-generator': () => import('./ShadowGenerator'),
  'css-border-radius-generator': () => import('./RadiusGenerator'),
  'css-clamp-calculator': () => import('./ClampCalculator'),
  'css-flexbox-playground': () => import('./FlexboxPlayground'),
  'css-grid-playground': () => import('./GridPlayground')
};
