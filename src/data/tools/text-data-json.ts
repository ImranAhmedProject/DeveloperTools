import type { ToolMeta } from './types';

/** Tool metadata: JSON tools (formatter, validator, minifier). */
export const jsonTools: ToolMeta[] = [
  {
    slug: 'json-formatter',
    category: 'text-data',
    title: { en: 'JSON Formatter', bn: 'JSON ফরম্যাটার' },
    description: {
      en: 'Format and pretty-print JSON with 2 spaces, 4 spaces or tabs. Large numbers and escapes are preserved exactly, and errors show the line, column and a hint.',
      bn: '২ স্পেস, ৪ স্পেস বা ট্যাব দিয়ে JSON ফরম্যাট ও সুন্দরভাবে সাজান। বড় সংখ্যা ও এস্কেপ হুবহু থাকে, আর ত্রুটিতে লাইন, কলাম ও ইঙ্গিত দেখানো হয়।'
    },
    keywords: ['json pretty print', 'beautify json', 'indent json', 'format json online', 'sort keys'],
    icon: 'braces',
    related: ['json-validator', 'json-minifier', 'json-to-yaml', 'json-schema-validator'],
    guide: {
      en: {
        how: [
          'Paste your JSON into the **Input** box, drop in a file with **Upload**, or press **Sample**.',
          'Choose the indentation (2 spaces, 4 spaces or tab). Tick **Sort keys** if you want properties ordered A → Z at every level.',
          'The formatted result appears on the right as you type. Use **Copy** or **Download**, or **Use as input** to keep editing the result.',
          'If the JSON is invalid, the tool shows the line, column and a hint. For common mistakes (comments, trailing commas, single quotes, unquoted keys) **Try to fix automatically** offers a repaired version.'
        ],
        tips: [
          'Numbers and string escapes are kept exactly as written: `12345678901234567890` and `1.50` are not rounded or rewritten.',
          'Sorting keys changes the order of properties only; arrays keep their order.'
        ],
        limits: [
          'JSON allows duplicate keys, but most parsers keep only the last one. The tool still formats the document and shows a warning.',
          'Everything runs in your browser. Very large documents (several MB) may take a moment.'
        ],
        faq: [
          { q: 'Why is my JSON reported as invalid when it works in JavaScript?', a: 'JavaScript object literals allow single quotes, unquoted keys, comments and trailing commas. JSON (RFC 8259) does not.' },
          { q: 'Does formatting change my data?', a: 'No. Only whitespace is changed (and the order of keys, if you tick **Sort keys**).' }
        ],
        learnMore: [
          { label: 'RFC 8259 — The JSON Data Interchange Format', url: 'https://www.rfc-editor.org/rfc/rfc8259', kind: 'spec' },
          { label: 'MDN — Working with JSON', url: 'https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Scripting/JSON', kind: 'reference' }
        ]
      }
    }
  },
  {
    slug: 'json-validator',
    category: 'text-data',
    title: { en: 'JSON Validator', bn: 'JSON ভ্যালিডেটর' },
    description: {
      en: 'Check whether text is valid JSON. Get the exact line and column of the first error, a plain-language explanation, duplicate-key warnings and a summary of the document.',
      bn: 'টেক্সট বৈধ JSON কি না যাচাই করুন। প্রথম ত্রুটির সঠিক লাইন ও কলাম, সহজ ব্যাখ্যা, ডুপ্লিকেট কী-এর সতর্কতা এবং ডকুমেন্টের সারাংশ পান।'
    },
    keywords: ['validate json', 'json lint', 'json syntax check', 'is this valid json', 'json error'],
    icon: 'circle-check',
    related: ['json-formatter', 'json-minifier', 'json-schema-validator', 'yaml-formatter'],
    guide: {
      en: {
        how: [
          'Paste your JSON into the **Input** box (or load the **Valid sample** / **Invalid sample**).',
          'A green **Valid JSON** badge appears with a summary: root type, number of keys, objects and arrays, maximum depth and size.',
          'If something is wrong you get the line and column, an explanation, a hint and the offending line with a caret under the error.',
          'Press **Try to fix automatically** to repair common mistakes, then validate again.'
        ],
        tips: ['The validator reports the **first** error. Fix it and the next one (if any) appears immediately.'],
        limits: [
          'This tool checks **syntax** (RFC 8259). To check that data has the right shape, use the JSON Schema Validator.',
          'Duplicate keys are legal JSON but usually a mistake, so they are reported as warnings.'
        ],
        learnMore: [{ label: 'RFC 8259 — The JSON Data Interchange Format', url: 'https://www.rfc-editor.org/rfc/rfc8259', kind: 'spec' }]
      }
    }
  },
  {
    slug: 'json-minifier',
    category: 'text-data',
    title: { en: 'JSON Minifier', bn: 'JSON মিনিফায়ার' },
    description: {
      en: 'Remove all whitespace from JSON to make it as small as possible for APIs, config files and storage. Shows exactly how many bytes you save.',
      bn: 'API, কনফিগ ফাইল ও স্টোরেজের জন্য JSON থেকে সব হোয়াইটস্পেস সরিয়ে যতটা সম্ভব ছোট করুন। কত বাইট সাশ্রয় হলো তা দেখানো হয়।'
    },
    keywords: ['compress json', 'minify json', 'json one line', 'remove whitespace', 'json size'],
    icon: 'scissors',
    related: ['json-formatter', 'json-validator', 'javascript-minifier', 'css-minifier'],
    guide: {
      en: {
        how: [
          'Paste your JSON into the **Input** box or upload a file.',
          'The minified single-line version appears on the right, with the number of bytes saved.',
          'Use **Copy** or **Download** to take the result with you.'
        ],
        tips: ['Minifying never changes values: numbers, strings and escapes are kept exactly. Tick **Sort keys** if you want a canonical key order.'],
        limits: ['Minified JSON is smaller on the wire, but servers usually compress responses (gzip/Brotli) anyway, so the real saving over HTTP is smaller than the figure shown.']
      }
    }
  }
];
