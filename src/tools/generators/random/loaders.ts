import type { ToolLoaderMap } from '@/data/tools/types';

/** slug → lazy import (random number / string / password / QR / lorem ipsum). Add one line per tool; the slug must exist in TOOL_SLUGS. */
export const loaders: ToolLoaderMap = {
  'random-number-generator': () => import('./RandomNumberGenerator'),
  'random-string-generator': () => import('./RandomStringGenerator'),
  'password-generator': () => import('./PasswordGenerator'),
  'qr-code-generator': () => import('./QrCodeGenerator'),
  'lorem-ipsum-generator': () => import('./LoremIpsumGenerator')
};
