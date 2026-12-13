'use client';

import { TextTool, type TextToolConfig } from '@/tools/shared/TextTool';
import { runUrlDecode } from './runners';

const config: TextToolConfig = {
  placeholder: { en: 'Paste percent-encoded text, for example caf%C3%A9%20%26%20cr%C3%A8me…', bn: 'percent-encoded টেক্সট পেস্ট করুন, যেমন caf%C3%A9%20%26%20cr%C3%A8me…' },
  inputLabel: { en: 'Encoded', bn: 'এনকোডেড' },
  outputLabel: { en: 'Decoded', bn: 'ডিকোডেড' },
  samples: [
    { text: 'caf%C3%A9%20%26%20cr%C3%A8me%20br%C3%BBl%C3%A9e%20%3D%20100%25%20%E2%9C%93' },
    { label: { en: 'Query string', bn: 'কোয়েরি স্ট্রিং' }, text: 'q=hello+world&lang=bn&name=Rahim%20Uddin' },
    { label: { en: 'Invalid sample', bn: 'ভুল নমুনা' }, text: 'Discount: 100% sure' }
  ],
  options: [
    { id: 'plus', kind: 'check', label: { en: 'Treat + as space', bn: '+ কে স্পেস ধরুন' }, default: false },
    { id: 'perLine', kind: 'check', label: { en: 'Process each line separately', bn: 'প্রতিটি লাইন আলাদাভাবে প্রক্রিয়া করুন' }, default: false }
  ],
  run: runUrlDecode,
  filename: 'url-decoded.txt',
  mime: 'text/plain',
  accept: '.txt,text/plain',
  swappable: true,
  wrapInput: true,
  wrapOutput: true
};

export default function UrlDecoder() {
  return <TextTool config={config} />;
}
