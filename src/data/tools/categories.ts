import type { ToolCategory, ToolCategoryId } from './types';

export const TOOL_CATEGORIES: readonly ToolCategory[] = [
  {
    id: 'text-data',
    title: { en: 'Text & Data Tools', bn: 'টেক্সট ও ডেটা টুল' },
    description: { en: 'Format, validate and convert JSON, XML, YAML and CSV; edit Markdown; clean, count and compare text.', bn: 'JSON, XML, YAML ও CSV ফরম্যাট, যাচাই ও রূপান্তর; Markdown সম্পাদনা; টেক্সট পরিষ্কার, গণনা ও তুলনা।' },
    icon: 'braces'
  },
  {
    id: 'encoding',
    title: { en: 'Encoding & Decoding Tools', bn: 'এনকোডিং ও ডিকোডিং টুল' },
    description: { en: 'Base64, URL and HTML entities, JWT inspection, Unicode, binary, hex, hashes, UUIDs and timestamps.', bn: 'Base64, URL ও HTML এনটিটি, JWT পরীক্ষা, Unicode, বাইনারি, হেক্স, হ্যাশ, UUID ও টাইমস্ট্যাম্প।' },
    icon: 'binary'
  },
  {
    id: 'frontend',
    title: { en: 'HTML, CSS & Frontend Tools', bn: 'HTML, CSS ও ফ্রন্টএন্ড টুল' },
    description: { en: 'Formatters and minifiers, CSS generators and playgrounds, units, colors, SVG and meta-tag tools.', bn: 'ফরম্যাটার ও মিনিফায়ার, CSS জেনারেটর ও প্লেগ্রাউন্ড, ইউনিট, রঙ, SVG ও মেটা-ট্যাগ টুল।' },
    icon: 'code-xml'
  },
  {
    id: 'generators',
    title: { en: 'Developer Generators', bn: 'ডেভেলপার জেনারেটর' },
    description: { en: 'Random values, passwords, QR codes, placeholder text and ready-to-use boilerplate.', bn: 'র‍্যান্ডম মান, পাসওয়ার্ড, QR কোড, প্লেসহোল্ডার টেক্সট ও ব্যবহারযোগ্য বয়লারপ্লেট।' },
    icon: 'wand'
  },
  {
    id: 'validation',
    title: { en: 'Validation & Testing Tools', bn: 'ভ্যালিডেশন ও টেস্টিং টুল' },
    description: { en: 'Regex, JSON Schema, URLs, e-mail format, sandboxed HTML/CSS/JS playgrounds, code diffs and password strength.', bn: 'Regex, JSON Schema, URL, ইমেইল ফরম্যাট, স্যান্ডবক্সড HTML/CSS/JS প্লেগ্রাউন্ড, কোড ডিফ ও পাসওয়ার্ড শক্তি।' },
    icon: 'badge-check'
  },
  {
    id: 'api-web',
    title: { en: 'API & Web Development Utilities', bn: 'API ও ওয়েব ডেভেলপমেন্ট ইউটিলিটি' },
    description: { en: 'HTTP references, URL and query parsing, a REST API tester, header inspection and browser information.', bn: 'HTTP রেফারেন্স, URL ও কোয়েরি পার্সিং, REST API টেস্টার, হেডার পরীক্ষা ও ব্রাউজার তথ্য।' },
    icon: 'webhook'
  }
];

export const TOOL_CATEGORY_IDS = TOOL_CATEGORIES.map((c) => c.id) as ToolCategoryId[];
export const getToolCategory = (id: string): ToolCategory | undefined => TOOL_CATEGORIES.find((c) => c.id === id);
