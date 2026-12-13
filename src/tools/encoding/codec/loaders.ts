import type { ToolLoaderMap } from '@/data/tools/types';

/** slug → lazy import (Base64 / URL / HTML entity / SHA-256). Add one line per tool; the slug must exist in TOOL_SLUGS. */
export const loaders: ToolLoaderMap = {
  'base64-encoder': () => import('./Base64Encoder'),
  'base64-decoder': () => import('./Base64Decoder'),
  'url-encoder': () => import('./UrlEncoder'),
  'url-decoder': () => import('./UrlDecoder'),
  'html-entity-encoder': () => import('./HtmlEntityEncoder'),
  'html-entity-decoder': () => import('./HtmlEntityDecoder'),
  'sha256-generator': () => import('./Sha256Generator')
};
