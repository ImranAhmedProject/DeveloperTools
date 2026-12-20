'use client';

import { TextTool, type AsyncTextToolConfig } from '@/tools/shared/TextTool';
import { check, opt } from './options';
import { runCssMinify } from './runners';
import { CSS_MINIFY_INVALID, CSS_MINIFY_MODERN, CSS_MINIFY_SAMPLE } from './samples';

const config: AsyncTextToolConfig = {
  inputLabel: { en: 'CSS', bn: 'CSS' },
  placeholder: { en: 'Paste CSS here…', bn: 'এখানে CSS পেস্ট করুন…' },
  outputLabel: { en: 'Minified CSS', bn: 'মিনিফাই করা CSS' },
  outputLanguage: 'css',
  samples: [{ text: CSS_MINIFY_SAMPLE }, { label: { en: 'Modern CSS sample', bn: 'আধুনিক CSS নমুনা' }, text: CSS_MINIFY_MODERN }, { label: { en: 'Invalid sample', bn: 'ভুল নমুনা' }, text: CSS_MINIFY_INVALID }],
  options: [
    {
      id: 'comments',
      kind: 'select',
      label: { en: 'Comments', bn: 'কমেন্ট' },
      default: 'important',
      options: [opt('important', 'Keep /*! important */ comments', '/*! গুরুত্বপূর্ণ */ কমেন্ট রাখুন'), opt('first', 'Keep only the first /*! */ comment', 'শুধু প্রথম /*! */ কমেন্ট রাখুন'), opt('none', 'Remove all comments', 'সব কমেন্ট সরান')]
    },
    check('restructure', 'Merge and reorder rules (smaller; only safe if your CSS does not depend on rule order or hacks)', 'রুল মার্জ ও পুনর্বিন্যাস (ছোট; CSS রুলের ক্রম বা হ্যাকের ওপর নির্ভর না করলেই নিরাপদ)', false)
  ],
  runAsync: runCssMinify,
  filename: 'styles.min.css',
  mime: 'text/css',
  accept: '.css,text/css',
  swappable: true,
  wrapOutput: true,
  maxChars: 1_000_000
};

export default function CssMinifier() {
  return <TextTool config={config} />;
}
