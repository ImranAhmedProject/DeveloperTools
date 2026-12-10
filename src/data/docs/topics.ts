import type { Bi } from '@/types';
import type { DocCategoryId } from './types';

/**
 * The fixed list of documentation topics: URL = /docs/<category>/<slug>. Titles live here (one source of truth);
 * the article bodies live in src/content/docs/<category>.ts. tests/content.test.ts checks that each topic has exactly one article.
 */
export interface DocTopic {
  category: DocCategoryId;
  slug: string;
  title: Bi;
}

const t = (category: DocCategoryId, slug: string, en: string, bn: string = en): DocTopic => ({ category, slug, title: { en, bn } });

export const DOC_TOPICS: readonly DocTopic[] = [
  // Web Development
  t('web-development', 'html', 'HTML'),
  t('web-development', 'css', 'CSS'),
  t('web-development', 'javascript', 'JavaScript'),
  t('web-development', 'typescript', 'TypeScript'),
  t('web-development', 'responsive-web-design', 'Responsive Web Design', 'রেসপনসিভ ওয়েব ডিজাইন'),
  t('web-development', 'dom-manipulation', 'DOM Manipulation', 'DOM ম্যানিপুলেশন'),
  t('web-development', 'web-components', 'Web Components', 'ওয়েব কম্পোনেন্ট'),
  t('web-development', 'browser-apis', 'Browser APIs', 'ব্রাউজার API'),
  t('web-development', 'progressive-web-apps', 'Progressive Web Apps', 'প্রোগ্রেসিভ ওয়েব অ্যাপ (PWA)'),
  t('web-development', 'web-accessibility', 'Web Accessibility', 'ওয়েব অ্যাক্সেসিবিলিটি'),
  // Frontend Development
  t('frontend', 'react', 'React'),
  t('frontend', 'nextjs', 'Next.js'),
  t('frontend', 'component-architecture', 'Component Architecture', 'কম্পোনেন্ট আর্কিটেকচার'),
  t('frontend', 'state-management', 'State Management', 'স্টেট ম্যানেজমেন্ট'),
  t('frontend', 'routing', 'Routing', 'রাউটিং'),
  t('frontend', 'server-components', 'Server Components', 'সার্ভার কম্পোনেন্ট'),
  t('frontend', 'client-components', 'Client Components', 'ক্লায়েন্ট কম্পোনেন্ট'),
  t('frontend', 'frontend-performance', 'Frontend Performance', 'ফ্রন্টএন্ড পারফরম্যান্স'),
  // Backend Development
  t('backend', 'nodejs', 'Node.js'),
  t('backend', 'expressjs', 'Express.js'),
  t('backend', 'php', 'PHP'),
  t('backend', 'python', 'Python'),
  t('backend', 'laravel', 'Laravel'),
  t('backend', 'rest-apis', 'REST APIs', 'REST API'),
  t('backend', 'authentication', 'Authentication', 'অথেনটিকেশন'),
  t('backend', 'database-integration', 'Database Integration', 'ডেটাবেস ইন্টিগ্রেশন'),
  t('backend', 'backend-architecture', 'Backend Architecture', 'ব্যাকএন্ড আর্কিটেকচার'),
  // Databases
  t('databases', 'mysql', 'MySQL'),
  t('databases', 'postgresql', 'PostgreSQL'),
  t('databases', 'mongodb', 'MongoDB'),
  t('databases', 'firebase', 'Firebase'),
  t('databases', 'firestore', 'Firestore'),
  t('databases', 'database-design', 'Database Design', 'ডেটাবেস ডিজাইন'),
  t('databases', 'sql-queries', 'SQL Queries', 'SQL কোয়েরি'),
  t('databases', 'database-security', 'Database Security', 'ডেটাবেস সিকিউরিটি'),
  // Developer Workflow
  t('workflow', 'git', 'Git'),
  t('workflow', 'github', 'GitHub'),
  t('workflow', 'git-commands', 'Git Commands', 'Git কমান্ড'),
  t('workflow', 'linux-commands', 'Linux Commands', 'Linux কমান্ড'),
  t('workflow', 'terminal-commands', 'Terminal Commands', 'টার্মিনাল কমান্ড'),
  t('workflow', 'npm', 'npm'),
  t('workflow', 'package-management', 'Package Management', 'প্যাকেজ ম্যানেজমেন্ট'),
  t('workflow', 'environment-variables', 'Environment Variables', 'এনভায়রনমেন্ট ভ্যারিয়েবল'),
  t('workflow', 'docker', 'Docker'),
  t('workflow', 'deployment', 'Deployment', 'ডিপ্লয়মেন্ট'),
  // Security
  t('security', 'owasp-fundamentals', 'OWASP Fundamentals', 'OWASP-এর মূল ধারণা'),
  t('security', 'xss', 'Cross-Site Scripting (XSS)', 'ক্রস-সাইট স্ক্রিপ্টিং (XSS)'),
  t('security', 'csrf', 'Cross-Site Request Forgery (CSRF)', 'ক্রস-সাইট রিকোয়েস্ট ফরজারি (CSRF)'),
  t('security', 'sql-injection', 'SQL Injection', 'SQL Injection'),
  t('security', 'authentication', 'Authentication', 'অথেনটিকেশন'),
  t('security', 'authorization', 'Authorization', 'অথরাইজেশন'),
  t('security', 'password-security', 'Password Security', 'পাসওয়ার্ড সিকিউরিটি'),
  t('security', 'api-security', 'API Security', 'API সিকিউরিটি'),
  t('security', 'https', 'HTTPS'),
  t('security', 'secure-coding-practices', 'Secure Coding Practices', 'নিরাপদ কোডিং চর্চা'),
  // SEO & Performance
  t('seo-performance', 'technical-seo', 'Technical SEO', 'টেকনিক্যাল SEO'),
  t('seo-performance', 'core-web-vitals', 'Core Web Vitals'),
  t('seo-performance', 'website-optimization', 'Website Optimization', 'ওয়েবসাইট অপটিমাইজেশন'),
  t('seo-performance', 'image-optimization', 'Image Optimization', 'ইমেজ অপটিমাইজেশন'),
  t('seo-performance', 'metadata', 'Metadata', 'মেটাডেটা'),
  t('seo-performance', 'structured-data', 'Structured Data', 'স্ট্রাকচার্ড ডেটা'),
  t('seo-performance', 'sitemap', 'Sitemap', 'সাইটম্যাপ'),
  t('seo-performance', 'robots-txt', 'Robots.txt'),
  t('seo-performance', 'caching', 'Caching', 'ক্যাশিং')
];
