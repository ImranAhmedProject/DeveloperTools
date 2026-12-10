import type { Locale } from '@/types';

const trimSlash = (v: string): string => v.replace(/\/+$/, '');

/** Canonical address of THIS platform. */
export const SITE_URL = trimSlash(process.env.NEXT_PUBLIC_SITE_URL?.trim() || 'https://developer.imrantech.cyou');
/** The main portfolio. Every "Back to Portfolio" link goes here — never to a route of this app. */
export const PORTFOLIO_URL = `${trimSlash(process.env.NEXT_PUBLIC_PORTFOLIO_URL?.trim() || 'https://www.imrantech.cyou')}/`;

export const LOCALES: readonly Locale[] = ['en', 'bn'];
export const DEFAULT_LOCALE: Locale = 'en';
export const LOCALE_COOKIE = 'NEXT_LOCALE';
export const OG_LOCALE: Record<Locale, string> = { en: 'en_US', bn: 'bn_BD' };

export const SITE_NAME = 'ImranTech Developer Resources';

/** localStorage keys. Only preferences, favourites and recently-viewed lists are ever stored — never user input. */
export const STORAGE_KEYS = {
  theme: 'idr-theme',
  sidebar: 'idr-sidebar',
  favTools: 'idr-fav-tools',
  recentTools: 'idr-recent-tools',
  favSnippets: 'idr-fav-snippets',
  recentSnippets: 'idr-recent-snippets',
  recentSearches: 'idr-recent-searches'
} as const;
