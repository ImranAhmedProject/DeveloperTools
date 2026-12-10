import type { DocCategoryId } from './docs/types';
import type { ToolSlug } from './tools/slugs';

/**
 * Curated selections for the home page. Slugs are checked against the registries by tests/home-data.test.ts.
 * A slug whose item does not exist (yet) is skipped, and a section without any item is not rendered at all.
 */

export const HOME_POPULAR_TOOLS: readonly ToolSlug[] = [
  'json-formatter', 'base64-encoder', 'jwt-decoder', 'regex-tester', 'url-encoder', 'uuid-generator', 'unix-timestamp-converter', 'sha256-generator'
];

export const HOME_RECENT_TOOLS: readonly ToolSlug[] = [
  'css-clamp-calculator', 'css-grid-playground', 'svg-optimizer', 'open-graph-generator', 'json-schema-validator', 'password-strength-analyzer', 'request-header-inspector', 'user-agent-parser'
];

export const HOME_UTILITIES: readonly ToolSlug[] = [
  'word-counter', 'text-case-converter', 'hex-to-rgb', 'px-to-rem', 'qr-code-generator', 'password-generator', 'url-parser', 'lorem-ipsum-generator', 'whitespace-cleaner', 'html-entity-encoder'
];

export type HomeFeatured =
  | { type: 'doc'; category: DocCategoryId; slug: string }
  | { type: 'cheatsheet'; slug: string }
  | { type: 'guide'; slug: string }
  | { type: 'tool'; slug: ToolSlug };

/** "Featured Resources": hand-picked entry points into the platform's own documentation, references and guides. */
export const HOME_FEATURED: readonly HomeFeatured[] = [
  { type: 'guide', slug: 'web-development-roadmap' },
  { type: 'doc', category: 'web-development', slug: 'javascript' },
  { type: 'cheatsheet', slug: 'regex' },
  { type: 'doc', category: 'security', slug: 'owasp-fundamentals' },
  { type: 'cheatsheet', slug: 'http-status-codes' },
  { type: 'guide', slug: 'web-security-checklist' }
];

/** Topic links shown on each documentation category card (the first ones that exist are used). */
export const HOME_DOC_HIGHLIGHTS: Record<DocCategoryId, readonly string[]> = {
  'web-development': ['html', 'css', 'javascript'],
  frontend: ['react', 'nextjs', 'state-management'],
  backend: ['nodejs', 'rest-apis', 'authentication'],
  databases: ['mysql', 'postgresql', 'firestore'],
  workflow: ['git', 'npm', 'docker'],
  security: ['owasp-fundamentals', 'xss', 'csrf'],
  'seo-performance': ['core-web-vitals', 'technical-seo', 'caching']
};

export const HOME_CHEATSHEETS: readonly string[] = ['html', 'css', 'javascript', 'typescript', 'react', 'git', 'regex', 'sql'];

export const HOME_GUIDES: readonly string[] = [
  'web-development-roadmap', 'git-and-github-for-beginners', 'debugging-step-by-step', 'web-security-checklist', 'custom-domain-dns-and-ssl', 'technical-seo-basics'
];
