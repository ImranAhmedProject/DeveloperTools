import type { Bi, LinkRef } from '@/types';
import type { DocCategoryId } from './docs/types';

/**
 * Content blocks shared by documentation articles and guides.
 * Inline markup allowed in every `text` / list item / table cell: `code`, **bold**, [label](https://…) or [label](/internal/path).
 * Never put raw HTML in content — it is not interpreted.
 */
export type DocBlock =
  | { type: 'p'; text: string }
  | { type: 'list'; items: string[]; ordered?: boolean }
  | { type: 'code'; lang: string; code: string; title?: string }
  /** fact = a verified technical fact · simplified = a simplified explanation that skips edge cases · tip · warning */
  | { type: 'callout'; kind: 'fact' | 'simplified' | 'tip' | 'warning'; text: string }
  | { type: 'table'; head: string[]; rows: string[][] };

export type RelatedRef =
  | { type: 'doc'; category: DocCategoryId; slug: string }
  | { type: 'tool'; slug: string }
  | { type: 'cheatsheet'; slug: string }
  | { type: 'guide'; slug: string };

export type Level = 'beginner' | 'intermediate' | 'advanced';

export type { Bi, LinkRef };
