import type { ResourceCategory } from './types';

export const RESOURCE_CATEGORIES: readonly ResourceCategory[] = [
  { id: 'official-docs', title: { en: 'Official Documentation', bn: 'অফিশিয়াল ডকুমেন্টেশন' }, description: { en: 'Reference documentation maintained by the technologies’ own projects and standards bodies.', bn: 'প্রযুক্তির নিজস্ব প্রজেক্ট ও স্ট্যান্ডার্ড সংস্থার রেফারেন্স ডকুমেন্টেশন।' } },
  { id: 'learning', title: { en: 'Programming Learning Websites', bn: 'প্রোগ্রামিং শেখার ওয়েবসাইট' }, description: { en: 'Courses, tutorials and practice platforms for learning to code.', bn: 'কোডিং শেখার কোর্স, টিউটোরিয়াল ও অনুশীলনের প্ল্যাটফর্ম।' } },
  { id: 'api-directories', title: { en: 'API Directories', bn: 'API ডিরেক্টরি' }, description: { en: 'Places to discover public APIs and API specifications.', bn: 'পাবলিক API ও API স্পেসিফিকেশন খোঁজার জায়গা।' } },
  { id: 'icons', title: { en: 'Icon Libraries', bn: 'আইকন লাইব্রেরি' }, description: { en: 'Open-source icon sets for interfaces and documents.', bn: 'ইন্টারফেস ও ডকুমেন্টের জন্য ওপেন-সোর্স আইকন সেট।' } },
  { id: 'typography', title: { en: 'Typography & Font Resources', bn: 'টাইপোগ্রাফি ও ফন্ট রিসোর্স' }, description: { en: 'Font libraries and typography references.', bn: 'ফন্ট লাইব্রেরি ও টাইপোগ্রাফি রেফারেন্স।' } },
  { id: 'color', title: { en: 'Color Palette Websites', bn: 'কালার প্যালেট ওয়েবসাইট' }, description: { en: 'Tools for building, testing and choosing color palettes.', bn: 'রঙের প্যালেট তৈরি, পরীক্ষা ও বাছাইয়ের টুল।' } },
  { id: 'ui-libraries', title: { en: 'UI Component Libraries', bn: 'UI কম্পোনেন্ট লাইব্রেরি' }, description: { en: 'Component libraries and design systems for building interfaces faster.', bn: 'দ্রুত ইন্টারফেস তৈরির কম্পোনেন্ট লাইব্রেরি ও ডিজাইন সিস্টেম।' } },
  { id: 'css', title: { en: 'CSS Resources', bn: 'CSS রিসোর্স' }, description: { en: 'Guides, references and tools focused on CSS.', bn: 'CSS-কেন্দ্রিক গাইড, রেফারেন্স ও টুল।' } },
  { id: 'javascript-libraries', title: { en: 'JavaScript Libraries', bn: 'JavaScript লাইব্রেরি' }, description: { en: 'Widely used JavaScript and TypeScript libraries and frameworks.', bn: 'বহুল ব্যবহৃত JavaScript ও TypeScript লাইব্রেরি ও ফ্রেমওয়ার্ক।' } },
  { id: 'testing', title: { en: 'Testing Tools', bn: 'টেস্টিং টুল' }, description: { en: 'Frameworks and services for unit, integration and end-to-end testing.', bn: 'ইউনিট, ইন্টিগ্রেশন ও এন্ড-টু-এন্ড টেস্টিংয়ের ফ্রেমওয়ার্ক ও সার্ভিস।' } },
  { id: 'platforms', title: { en: 'Development Platforms', bn: 'ডেভেলপমেন্ট প্ল্যাটফর্ম' }, description: { en: 'Runtimes, editors, package registries and platforms developers build on.', bn: 'রানটাইম, এডিটর, প্যাকেজ রেজিস্ট্রি ও ডেভেলপারদের ব্যবহৃত প্ল্যাটফর্ম।' } },
  { id: 'cloud-deploy', title: { en: 'Cloud & Deployment Services', bn: 'ক্লাউড ও ডিপ্লয়মেন্ট সার্ভিস' }, description: { en: 'Hosting, deployment and cloud platforms.', bn: 'হোস্টিং, ডিপ্লয়মেন্ট ও ক্লাউড প্ল্যাটফর্ম।' } },
  { id: 'git', title: { en: 'Git & Version Control', bn: 'Git ও ভার্সন কন্ট্রোল' }, description: { en: 'Git itself, hosting services and learning resources for version control.', bn: 'Git নিজে, হোস্টিং সার্ভিস ও ভার্সন কন্ট্রোল শেখার রিসোর্স।' } },
  { id: 'open-source', title: { en: 'Open-Source Projects', bn: 'ওপেন-সোর্স প্রজেক্ট' }, description: { en: 'Foundations and guides for finding and contributing to open-source projects.', bn: 'ওপেন-সোর্স প্রজেক্ট খোঁজা ও তাতে অবদান রাখার ফাউন্ডেশন ও গাইড।' } }
];

export const getResourceCategory = (id: string) => RESOURCE_CATEGORIES.find((c) => c.id === id);
