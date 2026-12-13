'use client';

import { TextTool, type TextToolConfig } from '@/tools/shared/TextTool';
import { runUrlEncode } from './runners';

const config: TextToolConfig = {
  placeholder: { en: 'Type or paste the text to encode, for example a query value like “café & crème”…', bn: 'এনকোড করার টেক্সট লিখুন বা পেস্ট করুন, যেমন কোয়েরি ভ্যালু “café & crème”…' },
  outputLabel: { en: 'Encoded', bn: 'এনকোডেড' },
  samples: [
    { text: 'café & crème brûlée = 100% ✓ / "quotes"' },
    { label: { en: 'Full URL', bn: 'পূর্ণ URL' }, text: 'https://example.com/search?q=hello world&lang=bn#top' }
  ],
  options: [
    {
      id: 'mode',
      kind: 'segmented',
      label: { en: 'Encoding mode', bn: 'এনকোডিং মোড' },
      default: 'component',
      options: [
        { value: 'component', label: { en: 'Component (a value)', bn: 'Component (একটি মান)' } },
        { value: 'uri', label: { en: 'Full URI', bn: 'পূর্ণ URI' } },
        { value: 'form', label: { en: 'Form (+ for space)', bn: 'Form (স্পেসের জন্য +)' } }
      ]
    },
    { id: 'strict', kind: 'check', label: { en: "Strict RFC 3986 (also encode ! ' ( ) *)", bn: "কঠোর RFC 3986 (! ' ( ) * -ও এনকোড)" }, default: false },
    { id: 'perLine', kind: 'check', label: { en: 'Process each line separately', bn: 'প্রতিটি লাইন আলাদাভাবে প্রক্রিয়া করুন' }, default: false }
  ],
  run: runUrlEncode,
  filename: 'url-encoded.txt',
  mime: 'text/plain',
  accept: '.txt,text/plain',
  wrapInput: true,
  wrapOutput: true
};

export default function UrlEncoder() {
  return <TextTool config={config} />;
}
