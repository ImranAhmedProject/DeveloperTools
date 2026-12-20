'use client';

import { MAX_FORMAT_CHARS } from '@/lib/code/format';
import { TextTool, type AsyncTextToolConfig } from '@/tools/shared/TextTool';
import { indentOption, opt, singleQuoteOption, widthOption } from './options';
import { runCssFormat } from './runners';
import { CSS_FORMAT_INVALID, CSS_FORMAT_SAMPLE, SCSS_FORMAT_SAMPLE } from './samples';

const config: AsyncTextToolConfig = {
  inputLabel: { en: 'CSS', bn: 'CSS' },
  placeholder: { en: 'Paste CSS, SCSS or Less here…', bn: 'এখানে CSS, SCSS বা Less পেস্ট করুন…' },
  outputLabel: { en: 'Formatted CSS', bn: 'ফরম্যাট করা CSS' },
  outputLanguage: 'css',
  samples: [
    { text: CSS_FORMAT_SAMPLE },
    { label: { en: 'SCSS sample', bn: 'SCSS নমুনা' }, text: SCSS_FORMAT_SAMPLE, options: { language: 'scss' } },
    { label: { en: 'Invalid sample', bn: 'ভুল নমুনা' }, text: CSS_FORMAT_INVALID, options: { language: 'css' } }
  ],
  options: [
    { id: 'language', kind: 'segmented', label: { en: 'Language', bn: 'ভাষা' }, default: 'css', options: [opt('css', 'CSS', 'CSS'), opt('scss', 'SCSS', 'SCSS'), opt('less', 'Less', 'Less')] },
    indentOption,
    widthOption,
    singleQuoteOption
  ],
  runAsync: runCssFormat,
  filename: (o) => `formatted.${o.language === 'scss' ? 'scss' : o.language === 'less' ? 'less' : 'css'}`,
  mime: 'text/css',
  accept: '.css,.scss,.less,text/css',
  swappable: true,
  maxChars: MAX_FORMAT_CHARS
};

export default function CssFormatter() {
  return <TextTool config={config} />;
}
