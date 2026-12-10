import type { IconName } from '@/components/ui/Icon';
import type { Bi, LinkRef } from '@/types';
import type { DocBlock, Level, RelatedRef } from '../content-types';

export interface GuideMeta {
  slug: string;
  title: Bi;
  summary: Bi;
  icon: IconName;
  level: Level;
  /** Estimated reading time in minutes. */
  minutes: number;
  keywords: string[];
}

export interface GuideStep {
  /** Step title (English), e.g. 'Create the repository'. The step number is added by the page. */
  title: string;
  blocks: DocBlock[];
}

/**
 * What a guide author writes: a practical, step-by-step learning guide (longer and more task-oriented than a reference article).
 * The page shows: title → summary → prerequisites → steps (numbered, with highlighted code) → checklist → next steps → official links.
 */
export interface GuideContent {
  slug: string;
  /** 1–3 blocks of introduction (English): who the guide is for and what they will have at the end. */
  intro: DocBlock[];
  /** 2–5 short bullet items (English, inline markup allowed). */
  prerequisites: string[];
  /** 5–9 steps. */
  steps: GuideStep[];
  /** 4–8 yes/no checks the reader can use to confirm they did it right. */
  checklist: string[];
  /** 2–4 suggested follow-ups. */
  next: RelatedRef[];
  official: LinkRef[];
  /** ISO date of the last review. */
  reviewed: string;
}

export interface Guide extends GuideMeta, Omit<GuideContent, 'slug'> {}
