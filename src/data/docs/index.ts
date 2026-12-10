import { backendArticles } from '@/content/docs/backend';
import { databaseArticles } from '@/content/docs/databases';
import { frontendArticles } from '@/content/docs/frontend';
import { securityArticles } from '@/content/docs/security';
import { seoPerformanceArticles } from '@/content/docs/seo-performance';
import { webDevelopmentArticles } from '@/content/docs/web-development';
import { workflowArticles } from '@/content/docs/workflow';
import { DOC_CATEGORIES } from './categories';
import { DOC_TOPICS } from './topics';
import type { DocArticle, DocArticleContent, DocCategoryId } from './types';

export { DOC_CATEGORIES, getDocCategory } from './categories';
export { DOC_TOPICS } from './topics';
export type { DocArticle, DocArticleContent, DocCategoryId, DocCategory, DocSection } from './types';

const CONTENT: DocArticleContent[] = [...webDevelopmentArticles, ...frontendArticles, ...backendArticles, ...databaseArticles, ...workflowArticles, ...securityArticles, ...seoPerformanceArticles];

const key = (category: string, slug: string): string => `${category}/${slug}`;
const contentByKey = new Map(CONTENT.map((a) => [key(a.category, a.slug), a]));

/** All articles that have both a topic title and a body, in topic order. */
export const ALL_DOCS: readonly DocArticle[] = DOC_TOPICS.flatMap((topic) => {
  const body = contentByKey.get(key(topic.category, topic.slug));
  return body ? [{ ...body, title: topic.title }] : [];
});

export const getDoc = (category: string, slug: string): DocArticle | undefined => ALL_DOCS.find((a) => a.category === category && a.slug === slug);
export const docsInCategory = (id: DocCategoryId): DocArticle[] => ALL_DOCS.filter((a) => a.category === id);
export const DOC_CATEGORY_IDS = DOC_CATEGORIES.map((c) => c.id);
