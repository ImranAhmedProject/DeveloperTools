import type { DocCategory } from './types';

export const DOC_CATEGORIES: readonly DocCategory[] = [
  { id: 'web-development', icon: 'globe', title: { en: 'Web Development', bn: 'ওয়েব ডেভেলপমেন্ট' }, description: { en: 'HTML, CSS, JavaScript, TypeScript and the browser platform.', bn: 'HTML, CSS, JavaScript, TypeScript ও ব্রাউজার প্ল্যাটফর্ম।' } },
  { id: 'frontend', icon: 'layout-template', title: { en: 'Frontend Development', bn: 'ফ্রন্টএন্ড ডেভেলপমেন্ট' }, description: { en: 'React, Next.js, component architecture, state, routing and performance.', bn: 'React, Next.js, কম্পোনেন্ট আর্কিটেকচার, স্টেট, রাউটিং ও পারফরম্যান্স।' } },
  { id: 'backend', icon: 'server', title: { en: 'Backend Development', bn: 'ব্যাকএন্ড ডেভেলপমেন্ট' }, description: { en: 'Node.js, Express, PHP, Python, Laravel, REST APIs, authentication and architecture.', bn: 'Node.js, Express, PHP, Python, Laravel, REST API, অথেনটিকেশন ও আর্কিটেকচার।' } },
  { id: 'databases', icon: 'database', title: { en: 'Databases', bn: 'ডেটাবেস' }, description: { en: 'MySQL, PostgreSQL, MongoDB, Firebase, Firestore, design, SQL and security.', bn: 'MySQL, PostgreSQL, MongoDB, Firebase, Firestore, ডিজাইন, SQL ও সিকিউরিটি।' } },
  { id: 'workflow', icon: 'git-branch', title: { en: 'Developer Workflow', bn: 'ডেভেলপার ওয়ার্কফ্লো' }, description: { en: 'Git, GitHub, the terminal, npm, environment variables, Docker and deployment.', bn: 'Git, GitHub, টার্মিনাল, npm, এনভায়রনমেন্ট ভ্যারিয়েবল, Docker ও ডিপ্লয়মেন্ট।' } },
  { id: 'security', icon: 'shield-check', title: { en: 'Security', bn: 'সিকিউরিটি' }, description: { en: 'OWASP, XSS, CSRF, SQL injection, authentication, passwords, APIs and HTTPS.', bn: 'OWASP, XSS, CSRF, SQL injection, অথেনটিকেশন, পাসওয়ার্ড, API ও HTTPS।' } },
  { id: 'seo-performance', icon: 'gauge', title: { en: 'SEO & Performance', bn: 'SEO ও পারফরম্যান্স' }, description: { en: 'Technical SEO, Core Web Vitals, optimization, metadata, structured data and caching.', bn: 'টেকনিক্যাল SEO, Core Web Vitals, অপটিমাইজেশন, মেটাডেটা, স্ট্রাকচার্ড ডেটা ও ক্যাশিং।' } }
];

export const getDocCategory = (id: string): DocCategory | undefined => DOC_CATEGORIES.find((c) => c.id === id);
