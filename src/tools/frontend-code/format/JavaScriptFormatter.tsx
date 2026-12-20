'use client';

import { MAX_FORMAT_CHARS } from '@/lib/code/format';
import { TextTool, type AsyncTextToolConfig } from '@/tools/shared/TextTool';
import { check, indentOption, opt, singleQuoteOption, widthOption } from './options';
import { runJsFormat } from './runners';
import { JSX_FORMAT_SAMPLE, JS_FORMAT_INVALID, JS_FORMAT_SAMPLE } from './samples';

const config: AsyncTextToolConfig = {
  inputLabel: { en: 'JavaScript', bn: 'JavaScript' },
  placeholder: { en: 'Paste JavaScript here…', bn: 'এখানে JavaScript পেস্ট করুন…' },
  outputLabel: { en: 'Formatted JavaScript', bn: 'ফরম্যাট করা JavaScript' },
  outputLanguage: 'javascript',
  samples: [{ text: JS_FORMAT_SAMPLE }, { label: { en: 'JSX sample', bn: 'JSX নমুনা' }, text: JSX_FORMAT_SAMPLE }, { label: { en: 'Invalid sample', bn: 'ভুল নমুনা' }, text: JS_FORMAT_INVALID }],
  options: [
    indentOption,
    widthOption,
    check('semi', 'Semicolons', 'সেমিকোলন', true),
    singleQuoteOption,
    {
      id: 'trailingComma',
      kind: 'select',
      label: { en: 'Trailing commas', bn: 'শেষের কমা' },
      default: 'all',
      options: [opt('all', 'All (ES2017+)', 'সব জায়গায় (ES2017+)'), opt('es5', 'ES5 (objects and arrays)', 'ES5 (অবজেক্ট ও অ্যারে)'), opt('none', 'None', 'কোথাও নয়')]
    },
    {
      id: 'arrowParens',
      kind: 'select',
      label: { en: 'Arrow function parentheses', bn: 'অ্যারো ফাংশনের বন্ধনী' },
      default: 'always',
      options: [opt('always', 'Always: (x) => x', 'সবসময়: (x) => x'), opt('avoid', 'Avoid: x => x', 'এড়িয়ে: x => x')]
    },
    check('bracketSpacing', 'Spaces inside { braces }', 'বন্ধনী { } এর ভেতরে স্পেস', true),
    {
      id: 'quoteProps',
      kind: 'select',
      label: { en: 'Quote object keys', bn: 'অবজেক্ট কী-তে কোটেশন' },
      default: 'as-needed',
      options: [opt('as-needed', 'Only when needed', 'শুধু দরকারে'), opt('consistent', 'Consistent within an object', 'একটি অবজেক্টে একই রকম'), opt('preserve', 'Keep as written', 'যেমন লেখা তেমন')]
    }
  ],
  runAsync: runJsFormat,
  filename: 'formatted.js',
  mime: 'text/javascript',
  accept: '.js,.mjs,.cjs,.jsx,text/javascript',
  swappable: true,
  maxChars: MAX_FORMAT_CHARS
};

export default function JavaScriptFormatter() {
  return <TextTool config={config} />;
}
