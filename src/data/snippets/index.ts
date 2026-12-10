import { cssSnippets } from '@/content/snippets/css';
import { htmlSnippets } from '@/content/snippets/html';
import { javascriptSnippets } from '@/content/snippets/javascript';
import { nodejsSnippets } from '@/content/snippets/nodejs';
import { phpSnippets } from '@/content/snippets/php';
import { pythonSnippets } from '@/content/snippets/python';
import { reactSnippets } from '@/content/snippets/react';
import { sqlSnippets } from '@/content/snippets/sql';
import { typescriptSnippets } from '@/content/snippets/typescript';
import type { Snippet } from './types';

export { SNIPPET_CATEGORIES, SNIPPET_LANGS, getSnippetCategory, highlightLangOf } from './categories';
export type { Snippet, SnippetCategory, SnippetCategoryId, SnippetLang } from './types';

export const ALL_SNIPPETS: readonly Snippet[] = [...htmlSnippets, ...cssSnippets, ...javascriptSnippets, ...typescriptSnippets, ...reactSnippets, ...nodejsSnippets, ...phpSnippets, ...pythonSnippets, ...sqlSnippets];

export const getSnippet = (id: string): Snippet | undefined => ALL_SNIPPETS.find((s) => s.id === id);
