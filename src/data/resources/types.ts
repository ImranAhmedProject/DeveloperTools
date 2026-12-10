import type { Bi } from '@/types';

export type ResourceCategoryId =
  | 'official-docs'
  | 'learning'
  | 'api-directories'
  | 'icons'
  | 'typography'
  | 'color'
  | 'ui-libraries'
  | 'css'
  | 'javascript-libraries'
  | 'testing'
  | 'platforms'
  | 'cloud-deploy'
  | 'git'
  | 'open-source';

export interface ResourceCategory {
  id: ResourceCategoryId;
  title: Bi;
  description: Bi;
}

export interface Resource {
  /** Unique, URL-safe id (kebab-case). */
  id: string;
  name: string;
  category: ResourceCategoryId;
  /** Short, factual description in English (1–2 sentences, no marketing language). */
  description: string;
  /** The project's own, canonical website. https only. Must have been verified to load. */
  url: string;
  /** Lower-case search tags. */
  tags: string[];
  /**
   * true  → the website is the maintainer's own (official) site of the technology/product it is about.
   * false → a third-party site (a tutorial platform, a community directory …). Never mark a third-party site as official.
   */
  official: boolean;
  /** ISO date (YYYY-MM-DD) on which the URL was last verified. */
  verified: string;
  /** Shown on the homepage ("Useful Developer Websites"). Mark about 8 entries in total — the most universally useful ones. */
  featured?: boolean;
}
