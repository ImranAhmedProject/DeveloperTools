import type { IconName } from '@/components/ui/Icon';
import type { ToolSlug } from '@/data/tools/slugs';

export type NavKey = 'home' | 'tools' | 'docs' | 'cheatsheets' | 'snippets' | 'resources' | 'guides' | 'about';

export interface NavItem {
  key: NavKey;
  /** Path without language prefix. */
  href: string;
  icon: IconName;
}

/** Main navigation, in display order. Labels come from `m.nav[key]` (long) and `m.navShort[key]` (compact). */
export const NAV_ITEMS: readonly NavItem[] = [
  { key: 'home', href: '/', icon: 'home' },
  { key: 'tools', href: '/tools', icon: 'wrench' },
  { key: 'docs', href: '/docs', icon: 'book-open' },
  { key: 'cheatsheets', href: '/cheatsheets', icon: 'clipboard' },
  { key: 'snippets', href: '/snippets', icon: 'code-xml' },
  { key: 'resources', href: '/resources', icon: 'library' },
  { key: 'guides', href: '/guides', icon: 'graduation-cap' },
  { key: 'about', href: '/about', icon: 'info' }
];

/** `rest` is the pathname without the language prefix. */
export const isNavActive = (rest: string, item: NavItem): boolean => (item.href === '/' ? rest === '/' : rest === item.href || rest.startsWith(`${item.href}/`));

/** Footer and palette suggestions: only the ones that exist in the registry are rendered. */
export const POPULAR_TOOL_SLUGS: readonly ToolSlug[] = ['json-formatter', 'base64-encoder', 'jwt-decoder', 'regex-tester', 'uuid-generator', 'qr-code-generator'];
