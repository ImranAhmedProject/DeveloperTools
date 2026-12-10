export type SearchType = 'tool' | 'doc' | 'cheatsheet' | 'snippet' | 'resource' | 'guide';

export const SEARCH_TYPES: readonly SearchType[] = ['tool', 'doc', 'cheatsheet', 'snippet', 'resource', 'guide'];

export const isSearchType = (v: unknown): v is SearchType => typeof v === 'string' && (SEARCH_TYPES as readonly string[]).includes(v);

/** One entry of the static search index (`/search-index/<locale>`). Compact on purpose: it is downloaded once, on first use. */
export interface SearchRecord {
  /** `<type>:<key>` — unique. */
  id: string;
  type: SearchType;
  title: string;
  /** Internal address, already prefixed for the language (resources point to `/resources#<id>`). */
  url: string;
  desc: string;
  /** Extra words (synonyms, tags, English title), space separated. */
  keywords: string;
  /** Localised category label. */
  category?: string;
  /** Body text used only for matching and snippets (truncated). */
  content?: string;
  /** Resources only: the external website (shown as the host name). */
  external?: string;
}

export interface SearchOptions {
  types?: readonly SearchType[];
  limit?: number;
}

/** Half-open [start, end) ranges into the ORIGINAL (not normalised) string. */
export type Range = [number, number];

export interface SearchHit {
  record: SearchRecord;
  score: number;
  /** Highlight ranges inside `record.title`. */
  titleRanges: Range[];
}
