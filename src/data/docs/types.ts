import type { IconName } from '@/components/ui/Icon';
import type { Bi, LinkRef } from '@/types';
import type { DocBlock, Level, RelatedRef } from '../content-types';

export type DocCategoryId = 'web-development' | 'frontend' | 'backend' | 'databases' | 'workflow' | 'security' | 'seo-performance';

export interface DocCategory {
  id: DocCategoryId;
  title: Bi;
  description: Bi;
  icon: IconName;
}

export interface DocSection {
  /** Section heading (English). The anchor id is derived from it. */
  heading: string;
  blocks: DocBlock[];
}

/**
 * What a documentation author writes. The title comes from the fixed topic list (data/docs/topics.ts) so slugs and titles
 * can never drift; the page shows: title → short introduction → structured sections with highlighted code → practical example →
 * common mistakes → best practices → related topics → official documentation.
 */
export interface DocArticleContent {
  slug: string;
  category: DocCategoryId;
  /** One or two sentences, in both languages. Used as the meta description, in search results and on cards. */
  summary: Bi;
  level: Level;
  /** Extra search words (English). */
  keywords: string[];
  /** Short introduction (English), 1–3 blocks. */
  intro: DocBlock[];
  /** 2–5 sections of explanation. Use `callout` blocks of kind 'fact' for verified facts and 'simplified' for simplifications. */
  sections: DocSection[];
  /** A practical, realistic example with code. */
  example: { title: string; blocks: DocBlock[] };
  /** 3–6 common mistakes. Inline markup allowed. */
  mistakes: string[];
  /** 3–6 best practices. Inline markup allowed. */
  practices: string[];
  related: RelatedRef[];
  /** At least one real, stable link. `kind` must be honest: official | spec | reference. */
  official: LinkRef[];
  /** ISO date (YYYY-MM-DD) of the last content review. */
  reviewed: string;
}

export interface DocArticle extends DocArticleContent {
  title: Bi;
}
