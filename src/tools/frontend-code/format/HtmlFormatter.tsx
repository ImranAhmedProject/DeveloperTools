'use client';

import { MAX_FORMAT_CHARS } from '@/lib/code/format';
import { TextTool, type AsyncTextToolConfig } from '@/tools/shared/TextTool';
import { check, indentOption, opt, widthOption } from './options';
import { runHtmlFormat } from './runners';
import { HTML_FORMAT_INVALID, HTML_FORMAT_SAMPLE } from './samples';

const config: AsyncTextToolConfig = {
  inputLabel: { en: 'HTML', bn: 'HTML' },
  placeholder: { en: 'Paste HTML here…', bn: 'এখানে HTML পেস্ট করুন…' },
  outputLabel: { en: 'Formatted HTML', bn: 'ফরম্যাট করা HTML' },
  outputLanguage: 'xml',
  samples: [{ text: HTML_FORMAT_SAMPLE }, { label: { en: 'Invalid sample', bn: 'ভুল নমুনা' }, text: HTML_FORMAT_INVALID }],
  options: [
    indentOption,
    widthOption,
    {
      id: 'whitespace',
      kind: 'select',
      label: { en: 'Whitespace', bn: 'হোয়াইটস্পেস' },
      default: 'css',
      options: [
        opt('css', 'Respect CSS display (safe)', 'CSS display অনুযায়ী (নিরাপদ)'),
        opt('strict', 'Strict (keep every space)', 'কঠোর (প্রতিটি স্পেস রাখুন)'),
        opt('ignore', 'Ignore (tidiest, may change spacing)', 'উপেক্ষা (সবচেয়ে গোছানো, স্পেসিং বদলাতে পারে)')
      ],
      hint: { en: 'How spaces between inline elements are treated', bn: 'ইনলাইন এলিমেন্টের মাঝের স্পেস কীভাবে সামলানো হবে' }
    },
    check('attrPerLine', 'One attribute per line', 'প্রতি লাইনে একটি অ্যাট্রিবিউট', false),
    check('bracketSameLine', 'Put the closing > on the last attribute line', 'শেষ অ্যাট্রিবিউটের লাইনেই বন্ধনী > রাখুন', false),
    check('embedded', 'Format <script> and <style> too', '<script> ও <style>-ও ফরম্যাট করুন', true)
  ],
  runAsync: runHtmlFormat,
  filename: 'formatted.html',
  mime: 'text/html',
  accept: '.html,.htm,.xhtml,text/html',
  swappable: true,
  maxChars: MAX_FORMAT_CHARS
};

export default function HtmlFormatter() {
  return <TextTool config={config} />;
}
