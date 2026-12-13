'use client';

import { TextTool, type TextToolConfig } from '@/tools/shared/TextTool';
import { runCaseConvert } from './runners';

const style = (value: string, en: string, bn: string = en) => ({ value, label: { en, bn } });

const config: TextToolConfig = {
  placeholder: { en: 'Type or paste the text to convert…', bn: 'রূপান্তর করার টেক্সট লিখুন বা পেস্ট করুন…' },
  outputLabel: { en: 'Converted', bn: 'রূপান্তরিত' },
  samples: [
    { text: 'the quick brown fox jumps over the lazy dog. it was NASA\'s idea!' },
    { label: { en: 'Variable names', bn: 'ভেরিয়েবলের নাম' }, text: 'user first name\nUserLastName\nemail_address\nHTTPServerError' }
  ],
  options: [
    {
      id: 'kind',
      kind: 'select',
      label: { en: 'Convert to', bn: 'রূপান্তর হবে' },
      default: 'title',
      options: [
        style('upper', 'UPPER CASE', 'সব বড় হাতের (UPPER CASE)'),
        style('lower', 'lower case', 'সব ছোট হাতের (lower case)'),
        style('title', 'Title Case (small words stay lower)', 'Title Case (ছোট শব্দ ছোট হাতের)'),
        style('capitalize', 'Capitalize Every Word', 'প্রতিটি শব্দের প্রথম অক্ষর বড় (Capitalize Every Word)'),
        style('sentence', 'Sentence case', 'Sentence case (বাক্যের শুরু বড়)'),
        style('camel', 'camelCase'),
        style('pascal', 'PascalCase'),
        style('snake', 'snake_case'),
        style('constant', 'CONSTANT_CASE'),
        style('kebab', 'kebab-case'),
        style('train', 'Train-Case'),
        style('dot', 'dot.case'),
        style('path', 'path/case'),
        style('alternating', 'aLtErNaTiNg cAsE'),
        style('toggle', 'tOGGLE cASE (swap)', 'tOGGLE cASE (উল্টে দিন)')
      ]
    }
  ],
  run: runCaseConvert,
  filename: 'converted.txt',
  mime: 'text/plain',
  accept: '.txt,.md,text/plain',
  swappable: true,
  wrapInput: true,
  wrapOutput: true
};

export default function TextCaseConverter() {
  return <TextTool config={config} />;
}
