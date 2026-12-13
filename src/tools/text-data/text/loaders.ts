import type { ToolLoaderMap } from '@/data/tools/types';

/** slug → lazy import for Markdown / text utility / diff tools. Add one line per tool; the slug must exist in TOOL_SLUGS. */
export const loaders: ToolLoaderMap = {
  'markdown-editor': () => import('./MarkdownEditor'),
  'text-case-converter': () => import('./TextCaseConverter'),
  'word-counter': () => import('./WordCounter'),
  'whitespace-cleaner': () => import('./WhitespaceCleaner'),
  'text-diff-checker': () => import('./TextDiffChecker'),
  'line-by-line-compare': () => import('./LineCompare')
};
