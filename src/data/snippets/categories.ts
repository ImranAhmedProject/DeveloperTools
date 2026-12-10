import type { SnippetCategory, SnippetLang } from './types';

export const SNIPPET_CATEGORIES: readonly SnippetCategory[] = [
  { id: 'layout', title: { en: 'Layout & Responsive', bn: 'লেআউট ও রেসপনসিভ' } },
  { id: 'ui', title: { en: 'UI Components & Effects', bn: 'UI কম্পোনেন্ট ও ইফেক্ট' } },
  { id: 'forms', title: { en: 'Forms & Validation', bn: 'ফর্ম ও ভ্যালিডেশন' } },
  { id: 'dom', title: { en: 'DOM & Events', bn: 'DOM ও ইভেন্ট' } },
  { id: 'async', title: { en: 'Async & Networking', bn: 'অ্যাসিঙ্ক ও নেটওয়ার্কিং' } },
  { id: 'data', title: { en: 'Data & Collections', bn: 'ডেটা ও কালেকশন' } },
  { id: 'strings', title: { en: 'Strings, Dates & Numbers', bn: 'স্ট্রিং, তারিখ ও সংখ্যা' } },
  { id: 'utilities', title: { en: 'Utilities & Helpers', bn: 'ইউটিলিটি ও হেল্পার' } },
  { id: 'react-patterns', title: { en: 'React Patterns', bn: 'React প্যাটার্ন' } },
  { id: 'api', title: { en: 'APIs & Servers', bn: 'API ও সার্ভার' } },
  { id: 'database', title: { en: 'Database & Queries', bn: 'ডেটাবেস ও কোয়েরি' } },
  { id: 'files', title: { en: 'Files & I/O', bn: 'ফাইল ও I/O' } },
  { id: 'security', title: { en: 'Security', bn: 'সিকিউরিটি' } },
  { id: 'performance', title: { en: 'Performance', bn: 'পারফরম্যান্স' } },
  { id: 'accessibility', title: { en: 'Accessibility', bn: 'অ্যাক্সেসিবিলিটি' } },
  { id: 'testing', title: { en: 'Testing & Debugging', bn: 'টেস্টিং ও ডিবাগিং' } }
];

export const SNIPPET_LANGS: ReadonlyArray<{ id: SnippetLang; label: string; highlight: string }> = [
  { id: 'html', label: 'HTML', highlight: 'html' },
  { id: 'css', label: 'CSS', highlight: 'css' },
  { id: 'javascript', label: 'JavaScript', highlight: 'javascript' },
  { id: 'typescript', label: 'TypeScript', highlight: 'typescript' },
  { id: 'react', label: 'React', highlight: 'tsx' },
  { id: 'nodejs', label: 'Node.js', highlight: 'javascript' },
  { id: 'php', label: 'PHP', highlight: 'php' },
  { id: 'python', label: 'Python', highlight: 'python' },
  { id: 'sql', label: 'SQL', highlight: 'sql' }
];

export const getSnippetCategory = (id: string): SnippetCategory | undefined => SNIPPET_CATEGORIES.find((c) => c.id === id);
export const highlightLangOf = (lang: SnippetLang): string => SNIPPET_LANGS.find((l) => l.id === lang)?.highlight ?? 'text';
