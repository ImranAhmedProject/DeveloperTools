'use client';

import { TextTool, type TextToolConfig } from '@/tools/shared/TextTool';
import { runEntityEncode } from './runners';

const config: TextToolConfig = {
  placeholder: { en: 'Type or paste the text or HTML to escape…', bn: 'এস্কেপ করার টেক্সট বা HTML লিখুন বা পেস্ট করুন…' },
  outputLabel: { en: 'Escaped', bn: 'এস্কেপড' },
  samples: [
    { text: '<a href="/search?q=a&b">Tom & Jerry’s café — price: 5 € ✓ 😀</a>' },
    { label: { en: 'Script tag', bn: 'Script ট্যাগ' }, text: '<script>alert("x & y")</script>' }
  ],
  options: [
    {
      id: 'mode',
      kind: 'segmented',
      label: { en: 'Reference style', bn: 'Reference-এর ধরন' },
      default: 'basic',
      options: [
        { value: 'basic', label: { en: 'Basic (& < > " \')', bn: 'Basic (& < > " \')' } },
        { value: 'named', label: { en: 'Named (&eacute;)', bn: 'Named (&eacute;)' } },
        { value: 'decimal', label: { en: 'Decimal (&#233;)', bn: 'Decimal (&#233;)' } },
        { value: 'hex', label: { en: 'Hex (&#xE9;)', bn: 'Hex (&#xE9;)' } }
      ]
    },
    { id: 'everything', kind: 'check', label: { en: 'Also encode ASCII letters and digits (not in Basic)', bn: 'ASCII অক্ষর ও অঙ্কও এনকোড করুন (Basic-এ নয়)' }, default: false }
  ],
  run: runEntityEncode,
  filename: 'escaped.html',
  mime: 'text/html',
  accept: '.html,.htm,.txt,text/plain,text/html',
  wrapInput: true,
  wrapOutput: true
};

export default function HtmlEntityEncoder() {
  return <TextTool config={config} />;
}
