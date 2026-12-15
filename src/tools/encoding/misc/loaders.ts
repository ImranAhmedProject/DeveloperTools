import type { ToolLoaderMap } from '@/data/tools/types';

/** slug → lazy import (JWT / Unicode / binary / hex / UUID / Unix timestamp). Add one line per tool; the slug must exist in TOOL_SLUGS. */
export const loaders: ToolLoaderMap = {
  'binary-converter': () => import('./BinaryConverter'),
  'hex-converter': () => import('./HexConverter'),
  'unicode-converter': () => import('./UnicodeConverter'),
  'uuid-generator': () => import('./UuidGenerator'),
  'unix-timestamp-converter': () => import('./UnixTimestampConverter'),
  'jwt-decoder': () => import('./JwtDecoder')
};
