import type { ToolLoaderMap } from '@/data/tools/types';

/** slug → lazy import (HTML / CSS / JavaScript formatters and minifiers). Add one line per tool; the slug must exist in TOOL_SLUGS. */
export const loaders: ToolLoaderMap = {
  'html-formatter': () => import('./HtmlFormatter'),
  'css-formatter': () => import('./CssFormatter'),
  'javascript-formatter': () => import('./JavaScriptFormatter'),
  'html-minifier': () => import('./HtmlMinifier'),
  'css-minifier': () => import('./CssMinifier'),
  'javascript-minifier': () => import('./JavaScriptMinifier')
};
