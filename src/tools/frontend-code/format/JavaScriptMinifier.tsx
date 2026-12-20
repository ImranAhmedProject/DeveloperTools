'use client';

import { MAX_FORMAT_CHARS } from '@/lib/code/format';
import { TextTool, type AsyncTextToolConfig } from '@/tools/shared/TextTool';
import { check, opt } from './options';
import { runJsMinify } from './runners';
import { JS_MINIFY_INVALID, JS_MINIFY_MODULE, JS_MINIFY_SAMPLE } from './samples';

const config: AsyncTextToolConfig = {
  inputLabel: { en: 'JavaScript', bn: 'JavaScript' },
  placeholder: { en: 'Paste JavaScript here…', bn: 'এখানে JavaScript পেস্ট করুন…' },
  outputLabel: { en: 'Minified JavaScript', bn: 'মিনিফাই করা JavaScript' },
  outputLanguage: 'javascript',
  samples: [
    { text: JS_MINIFY_SAMPLE, options: { module: false } },
    { label: { en: 'ES module sample', bn: 'ES module নমুনা' }, text: JS_MINIFY_MODULE, options: { module: true } },
    { label: { en: 'Invalid sample', bn: 'ভুল নমুনা' }, text: JS_MINIFY_INVALID, options: { module: false } }
  ],
  options: [
    check('compress', 'Compress (shorten the code)', 'কম্প্রেস (কোড ছোট করুন)', true),
    check('mangle', 'Mangle local names', 'লোকাল নাম ছোট করুন', true),
    check('module', 'ES module (strict mode, shortens top-level names, allows top-level await)', 'ES module (স্ট্রিক্ট মোড, টপ-লেভেল নাম ছোট করে, টপ-লেভেল await চলে)', false),
    { ...check('toplevel', 'Also rename and remove top-level names', 'টপ-লেভেল নামও ছোট ও অব্যবহৃত অংশ সরান', false), visible: (v) => v.module !== true },
    { ...check('dropConsole', 'Remove console calls (console.log, console.warn …)', 'console কল সরান (console.log, console.warn …)', false), visible: (v) => v.compress !== false },
    check('keepNames', 'Keep function and class names', 'ফাংশন ও ক্লাসের নাম রাখুন', false),
    {
      id: 'comments',
      kind: 'select',
      label: { en: 'Comments', bn: 'কমেন্ট' },
      default: 'license',
      options: [opt('license', 'Keep license comments', 'লাইসেন্স কমেন্ট রাখুন'), opt('all', 'Keep all comments', 'সব কমেন্ট রাখুন'), opt('none', 'Remove all comments', 'সব কমেন্ট সরান')]
    },
    {
      id: 'ecma',
      kind: 'select',
      label: { en: 'Syntax the minifier may use', bn: 'মিনিফায়ার যে সিনট্যাক্স ব্যবহার করতে পারে' },
      default: '5',
      options: [opt('5', 'ES5 (safest)', 'ES5 (সবচেয়ে নিরাপদ)'), opt('2015', 'ES2015 and newer', 'ES2015 ও নতুন'), opt('2020', 'ES2020 and newer', 'ES2020 ও নতুন')],
      hint: { en: 'Limits what the minifier adds. It does not rewrite code you wrote', bn: 'মিনিফায়ার নিজে কী যোগ করবে তা সীমিত করে। আপনার লেখা কোড বদলায় না' }
    }
  ],
  runAsync: runJsMinify,
  filename: 'script.min.js',
  mime: 'text/javascript',
  accept: '.js,.mjs,.cjs,text/javascript',
  swappable: true,
  wrapOutput: true,
  maxChars: MAX_FORMAT_CHARS
};

export default function JavaScriptMinifier() {
  return <TextTool config={config} />;
}
