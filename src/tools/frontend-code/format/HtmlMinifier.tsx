'use client';

import { MAX_FORMAT_CHARS } from '@/lib/code/format';
import { TextTool, type AsyncTextToolConfig } from '@/tools/shared/TextTool';
import { check } from './options';
import { runHtmlMinify } from './runners';
import { HTML_MINIFY_BROKEN, HTML_MINIFY_SAMPLE } from './samples';

const config: AsyncTextToolConfig = {
  inputLabel: { en: 'HTML', bn: 'HTML' },
  placeholder: { en: 'Paste HTML here…', bn: 'এখানে HTML পেস্ট করুন…' },
  outputLabel: { en: 'Minified HTML', bn: 'মিনিফাই করা HTML' },
  outputLanguage: 'xml',
  samples: [{ text: HTML_MINIFY_SAMPLE }, { label: { en: 'Sample with problems', bn: 'সমস্যাযুক্ত নমুনা' }, text: HTML_MINIFY_BROKEN }],
  options: [
    check('keepComments', 'Keep comments', 'কমেন্ট রাখুন', false),
    check('blockSpaces', 'Remove spaces around block elements (smaller; can change the look if your CSS makes blocks inline)', 'ব্লক এলিমেন্টের আশেপাশের স্পেস সরান (ছোট; CSS ব্লককে ইনলাইন করলে চেহারা বদলাতে পারে)', false),
    check('embedded', 'Minify <style>, <script>, JSON scripts and style attributes', '<style>, <script>, JSON স্ক্রিপ্ট ও style অ্যাট্রিবিউট মিনিফাই করুন', true),
    check('shortAttributes', 'Shorten attributes (disabled="disabled" → disabled, extra spaces in class)', 'অ্যাট্রিবিউট ছোট করুন (disabled="disabled" → disabled, class-এর বাড়তি স্পেস)', true),
    check('unquote', 'Remove quotes around attribute values where allowed', 'যেখানে সম্ভব অ্যাট্রিবিউট ভ্যালুর কোটেশন সরান', false),
    check('removeEmpty', 'Remove empty class, style, id and on… attributes', 'ফাঁকা class, style, id ও on… অ্যাট্রিবিউট সরান', false)
  ],
  runAsync: runHtmlMinify,
  filename: 'index.min.html',
  mime: 'text/html',
  accept: '.html,.htm,.xhtml,text/html',
  swappable: true,
  wrapOutput: true,
  maxChars: MAX_FORMAT_CHARS
};

export default function HtmlMinifier() {
  return <TextTool config={config} />;
}
