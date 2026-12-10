import type { ComponentType } from 'react';
import type { IconName } from '@/components/ui/Icon';
import type { Bi, LinkRef } from '@/types';
import type { ToolSlug } from './slugs';

export type ToolCategoryId = 'text-data' | 'encoding' | 'frontend' | 'generators' | 'validation' | 'api-web';

export interface ToolCategory {
  id: ToolCategoryId;
  title: Bi;
  description: Bi;
  icon: IconName;
}

/** The "explanation and usage guide" shown under every tool. Plain strings; inline markup allowed: `code`, **bold**, [label](https://…). */
export interface ToolGuide {
  /** Numbered steps. */
  how: string[];
  tips?: string[];
  /** Things to know: limits, accuracy caveats (for example "decoding is not verification"). */
  limits?: string[];
  faq?: Array<{ q: string; a: string }>;
  /** Official specs / docs. Only real, stable URLs. */
  learnMore?: LinkRef[];
}

export interface ToolMeta {
  slug: ToolSlug;
  category: ToolCategoryId;
  /** Also listed under these categories (e.g. the UUID generator is both Encoding and Generators). */
  alsoIn?: ToolCategoryId[];
  /** Short tool name (page title, cards, search). Technical terms stay in English in Bangla too. */
  title: Bi;
  /** One or two sentences (page description, cards, meta description). */
  description: Bi;
  /** Extra search words (synonyms, related terms, in English). */
  keywords: string[];
  icon: IconName;
  related?: ToolSlug[];
  /**
   * Changes the privacy note shown on the tool page:
   *  - 'user-url'  → the tool sends requests from the browser to an address the user enters (REST API tester)
   *  - 'this-site' → the tool makes one request to this website itself (request header inspector)
   *  - omitted     → the tool runs entirely in the browser (the default)
   */
  network?: 'user-url' | 'this-site';
  guide: { en: ToolGuide; bn?: ToolGuide };
}

export type ToolLoader = () => Promise<{ default: ComponentType }>;
export type ToolLoaderMap = Partial<Record<ToolSlug, ToolLoader>>;
