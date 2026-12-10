import type { IconName } from '@/components/ui/Icon';
import type { Bi, LinkRef } from '@/types';
import type { RelatedRef } from '../content-types';

export interface CheatItem {
  /** The copyable text: a command, snippet, selector, pattern … (can be multi-line). */
  code: string;
  /** What it does. One short line; inline markup allowed (`code`, **bold**). */
  desc: string;
  /** Optional longer example shown under the entry. */
  example?: string;
  /** Highlight language override (defaults to the cheatsheet's language). */
  lang?: string;
}

export interface CheatSection {
  title: string;
  note?: string;
  items: CheatItem[];
}

/** What a cheatsheet author writes. Title, description, icon and language come from the manifest (data/cheatsheets/manifest.ts). */
export interface CheatsheetContent {
  slug: string;
  sections: CheatSection[];
  /** Real, stable links to official references. */
  official: LinkRef[];
  related?: RelatedRef[];
  /** ISO date of the last review. */
  reviewed: string;
}

export interface CheatsheetMeta {
  slug: string;
  title: Bi;
  description: Bi;
  icon: IconName;
  /** Default highlight language. */
  lang: string;
  keywords: string[];
}

export interface Cheatsheet extends CheatsheetMeta, Omit<CheatsheetContent, 'slug'> {}
