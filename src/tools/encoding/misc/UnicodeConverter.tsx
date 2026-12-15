'use client';

import { TextTool, type TextToolConfig } from '@/tools/shared/TextTool';
import { runUnicode } from './runners';

const config: TextToolConfig = {
  placeholder: { en: 'Type or paste text, or text with escapes such as \\u0041 or U+1F600…', bn: 'টেক্সট, বা \\u0041 / U+1F600-এর মতো escape সহ টেক্সট লিখুন বা পেস্ট করুন…' },
  outputLabel: { en: 'Result', bn: 'ফলাফল' },
  samples: [
    { text: 'Hello, বাংলা! é 😀', options: { mode: 'escape' } },
    { label: { en: 'Escapes', bn: 'Escape' }, text: 'Caf\\u00E9 \\u{1F600} \\uD83D\\uDE80 U+0041 &#x42; &#67; \\n(new line)', options: { mode: 'unescape' } },
    { label: { en: 'Hidden characters', bn: 'লুকানো অক্ষর' }, text: 'admin​@example.com ‮evil.txt', options: { mode: 'inspect' } }
  ],
  options: [
    {
      id: 'mode',
      kind: 'segmented',
      label: { en: 'Convert', bn: 'রূপান্তর' },
      default: 'escape',
      options: [
        { value: 'escape', label: { en: 'Text → Escapes', bn: 'টেক্সট → Escape' } },
        { value: 'unescape', label: { en: 'Escapes → Text', bn: 'Escape → টেক্সট' } },
        { value: 'inspect', label: { en: 'Inspect characters', bn: 'অক্ষর পরীক্ষা' } }
      ]
    },
    {
      id: 'style',
      kind: 'select',
      label: { en: 'Style', bn: 'স্টাইল' },
      default: 'js',
      visible: (o) => o.mode === 'escape',
      options: [
        { value: 'js', label: { en: '\\u0041 (JavaScript, JSON)', bn: '\\u0041 (JavaScript, JSON)' } },
        { value: 'es6', label: { en: '\\u{1F600} (ES6)', bn: '\\u{1F600} (ES6)' } },
        { value: 'u+', label: { en: 'U+0041 (code points)', bn: 'U+0041 (code point)' } },
        { value: 'html-hex', label: { en: '&#x41; (HTML hex)', bn: '&#x41; (HTML hex)' } },
        { value: 'html-dec', label: { en: '&#65; (HTML decimal)', bn: '&#65; (HTML decimal)' } },
        { value: 'css', label: { en: '\\41 (CSS)', bn: '\\41 (CSS)' } },
        { value: 'python', label: { en: '\\x41 \\u0041 \\U0001F600 (Python)', bn: '\\x41 \\u0041 \\U0001F600 (Python)' } }
      ]
    },
    { id: 'ascii', kind: 'check', label: { en: 'Keep plain ASCII as it is', bn: 'সাধারণ ASCII যেমন আছে তেমন রাখুন' }, default: true, visible: (o) => o.mode === 'escape' && o.style !== 'u+' },
    { id: 'controls', kind: 'check', label: { en: 'Also read \\n, \\t and \\\\', bn: '\\n, \\t ও \\\\ ও পড়ুন' }, default: true, visible: (o) => o.mode === 'unescape' },
    { id: 'css', kind: 'check', label: { en: 'Also read CSS escapes (\\1F600)', bn: 'CSS escape (\\1F600) ও পড়ুন' }, default: false, visible: (o) => o.mode === 'unescape' }
  ],
  run: runUnicode,
  filename: 'unicode.txt',
  mime: 'text/plain',
  accept: '.txt,.js,.json,.css,.html,text/plain',
  swappable: true,
  wrapInput: true,
  wrapOutput: (o) => o.mode !== 'inspect'
};

export default function UnicodeConverter() {
  return <TextTool config={config} />;
}
