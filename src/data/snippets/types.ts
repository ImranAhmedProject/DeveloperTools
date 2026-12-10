import type { Bi } from '@/types';

export type SnippetLang = 'html' | 'css' | 'javascript' | 'typescript' | 'react' | 'nodejs' | 'php' | 'python' | 'sql';

export type SnippetCategoryId =
  | 'layout' | 'ui' | 'forms' | 'dom' | 'async' | 'data' | 'strings' | 'utilities' | 'react-patterns' | 'api' | 'database' | 'files' | 'security' | 'performance' | 'accessibility' | 'testing';

export interface SnippetCategory {
  id: SnippetCategoryId;
  title: Bi;
}

export interface Snippet {
  /** Unique, URL-safe id: /snippets/<id>. Convention: '<lang>-<what-it-does>' (e.g. 'js-debounce'). */
  id: string;
  title: Bi;
  /** One or two sentences: what it does and when to use it. */
  description: Bi;
  lang: SnippetLang;
  category: SnippetCategoryId;
  /** Lower-case search tags. */
  tags: string[];
  /** The snippet itself — complete, correct, copy-ready (3–40 lines). */
  code: string;
  /** A short usage example showing how to call/use it. */
  usage?: string;
  /** Highlight language of `usage` if it differs from the snippet's language (e.g. HTML usage for a CSS snippet). */
  usageLang?: string;
  /** Gotchas, browser support, security notes. Inline markup allowed. */
  notes?: string;
  /** Shown on the homepage ("Code Snippet Library"). Mark about 6 snippets in total, across different languages. */
  featured?: boolean;
}
