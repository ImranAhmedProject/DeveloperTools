import type { ToolLoaderMap } from '@/data/tools/types';

/** slug → lazy import (CSS snippet, robots.txt, sitemap, HTML / CSS reset / JS boilerplate). Add one line per tool; the slug must exist in TOOL_SLUGS. */
export const loaders: ToolLoaderMap = {
  'robots-txt-generator': () => import('./RobotsTxtGenerator'),
  'sitemap-generator': () => import('./SitemapGenerator'),
  'css-reset-generator': () => import('./CssResetGenerator'),
  'html-boilerplate-generator': () => import('./HtmlBoilerplateGenerator'),
  'javascript-boilerplate-generator': () => import('./JavaScriptBoilerplateGenerator'),
  'css-snippet-generator': () => import('./CssSnippetGenerator')
};
