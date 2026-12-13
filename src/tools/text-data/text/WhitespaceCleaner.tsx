'use client';

import { TextTool, type TextToolConfig } from '@/tools/shared/TextTool';
import { runWhitespaceClean } from './runners';

const check = (id: string, en: string, bn: string, def: boolean) => ({ id, kind: 'check' as const, label: { en, bn }, default: def });
const opt = (value: string, en: string, bn: string) => ({ value, label: { en, bn } });

const config: TextToolConfig = {
  placeholder: { en: 'Paste text with extra spaces, tabs, blank lines or invisible characters…', bn: 'বাড়তি স্পেস, ট্যাব, ফাঁকা লাইন বা অদৃশ্য অক্ষরসহ টেক্সট পেস্ট করুন…' },
  outputLabel: { en: 'Cleaned', bn: 'পরিষ্কার করা' },
  samples: [
    { text: '  Hello   world  \t\n\n\n\nSecond line with a non-breaking space​ and a zero-width space.   \r\n\tIndented with a tab\nLast line\u0007' },
    { label: { en: 'Pasted from the web', bn: 'ওয়েব থেকে পেস্ট করা' }, text: 'Name:  Imran Ahmed  \n\n\nEmail:​ imran@example.com\n\n\n' }
  ],
  options: [
    check('trailing', 'Trim trailing spaces on each line', 'প্রতিটি লাইনের শেষের স্পেস ছাঁটুন', true),
    check('leading', 'Trim leading spaces (removes indentation)', 'শুরুর স্পেস ছাঁটুন (ইন্ডেন্টেশন সরে যায়)', false),
    check('collapse', 'Collapse repeated spaces into one', 'একাধিক স্পেসকে এক স্পেস করুন', false),
    check('keepIndent', 'Keep indentation when collapsing', 'কোলাপ্সের সময় ইন্ডেন্টেশন রাখুন', true),
    {
      id: 'tabs',
      kind: 'select',
      label: { en: 'Tabs', bn: 'ট্যাব' },
      default: 'keep',
      options: [opt('keep', 'Keep', 'রাখুন'), opt('spaces', 'Replace with spaces', 'স্পেস দিয়ে বদলান'), opt('remove', 'Remove', 'মুছুন')]
    },
    { id: 'tabSize', kind: 'number', label: { en: 'Spaces per tab', bn: 'প্রতি ট্যাবে স্পেস' }, default: 4, min: 1, max: 16, step: 1 },
    {
      id: 'blankLines',
      kind: 'select',
      label: { en: 'Blank lines', bn: 'ফাঁকা লাইন' },
      default: 'keep',
      options: [opt('keep', 'Keep', 'রাখুন'), opt('collapse', 'Keep at most one in a row', 'পরপর একটির বেশি নয়'), opt('remove', 'Remove all', 'সব মুছুন')]
    },
    check('unicodeSpaces', 'Replace non-breaking and other Unicode spaces', 'non-breaking ও অন্যান্য Unicode স্পেস সাধারণ স্পেস করুন', true),
    check('zeroWidth', 'Remove zero-width space, word joiner and BOM', 'zero-width স্পেস, word joiner ও BOM মুছুন', true),
    check('joiners', 'Also remove ZWNJ/ZWJ (can break Bangla, Persian and emoji)', 'ZWNJ/ZWJ-ও মুছুন (বাংলা, ফার্সি ও ইমোজি ভেঙে যেতে পারে)', false),
    check('controls', 'Remove control characters', 'কন্ট্রোল অক্ষর মুছুন', true),
    {
      id: 'lineEndings',
      kind: 'select',
      label: { en: 'Line endings', bn: 'লাইনের শেষ চিহ্ন' },
      default: 'keep',
      options: [opt('keep', 'Keep', 'রাখুন'), opt('lf', 'LF (Linux, macOS)', 'LF (Linux, macOS)'), opt('crlf', 'CRLF (Windows)', 'CRLF (Windows)')]
    },
    check('joinLines', 'Join all lines into one line', 'সব লাইন এক লাইনে জুড়ুন', false),
    check('trimEnds', 'Trim blank space at the start and end of the text', 'টেক্সটের শুরু ও শেষের ফাঁকা অংশ ছাঁটুন', false)
  ],
  run: runWhitespaceClean,
  filename: 'cleaned.txt',
  mime: 'text/plain',
  accept: '.txt,.md,.csv,.log,text/plain',
  swappable: true,
  wrapInput: true,
  wrapOutput: true
};

export default function WhitespaceCleaner() {
  return <TextTool config={config} />;
}
