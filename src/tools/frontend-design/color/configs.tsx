import type { ReactNode } from 'react';
import type { Direction } from '@/lib/css/units';
import type { OptionDef, OptionValues, TextToolConfig } from '@/tools/shared/TextTool';
import { ColorSwatches } from './ColorSwatches';
import { runHexToRgb, runHslConverter, runRgbToHex, runUnits } from './runners';
import { UnitReference } from './UnitReference';

const MODE_OPTION: OptionDef = {
  id: 'mode',
  kind: 'segmented',
  label: { en: 'Input is', bn: 'ইনপুট' },
  default: 'values',
  options: [
    { value: 'values', label: { en: 'A list of colors', bn: 'রঙের তালিকা' } },
    { value: 'css', label: { en: 'CSS code', bn: 'CSS কোড' } }
  ]
};

const inValues = (o: OptionValues): boolean => o.mode !== 'css';

function swatchNotice({ input, options }: { input: string; options: OptionValues }): ReactNode {
  return options.mode === 'css' ? null : <ColorSwatches input={input} />;
}

/* ------------------------------------------------------------------------------------------------- HEX → RGB */

export const hexToRgbConfig: TextToolConfig = {
  inputLabel: { en: 'Hex colors', bn: 'হেক্স রঙ' },
  placeholder: { en: 'One hex color per line: #ff5733, #f53 or ff5733', bn: 'প্রতি লাইনে একটি হেক্স রঙ: #ff5733, #f53 বা ff5733' },
  outputLabel: { en: 'RGB', bn: 'RGB' },
  samples: [
    { text: '#ff5733\n#1e90ff\n#0f0\n#00000080\n#F0F8FF', options: { mode: 'values' } },
    {
      label: { en: 'CSS sample', bn: 'CSS নমুনা' },
      text: '.card {\n  color: #1a1a2e;\n  background: #f5f5f5;\n  border: 1px solid #e0e0e0cc;\n  box-shadow: 0 2px 8px #0003;\n}\n\n#header a:hover { color: #ff5733; }',
      options: { mode: 'css' }
    }
  ],
  options: [
    MODE_OPTION,
    {
      id: 'style',
      kind: 'select',
      label: { en: 'Write as', bn: 'লেখার ধরন' },
      default: 'comma',
      hint: { en: '“Numbers only” applies to a list of colors; CSS code uses the comma or space style.', bn: '“শুধু সংখ্যা” রঙের তালিকার জন্য; CSS কোডে কমা বা স্পেস স্টাইল ব্যবহার হয়।' },
      options: [
        { value: 'comma', label: { en: 'rgb(255, 87, 51)', bn: 'rgb(255, 87, 51)' } },
        { value: 'space', label: { en: 'rgb(255 87 51)', bn: 'rgb(255 87 51)' } },
        { value: 'numbers', label: { en: 'Numbers only: 255, 87, 51', bn: 'শুধু সংখ্যা: 255, 87, 51' } }
      ]
    },
    {
      id: 'detail',
      kind: 'select',
      label: { en: 'Show', bn: 'দেখান' },
      default: 'rgb',
      visible: inValues,
      options: [
        { value: 'rgb', label: { en: 'RGB only', bn: 'শুধু RGB' } },
        { value: 'all', label: { en: 'Every format (RGB, HSL, HWB, OKLCH)', bn: 'সব ফরম্যাট (RGB, HSL, HWB, OKLCH)' } }
      ]
    },
    { id: 'showOriginal', kind: 'check', label: { en: 'Show each color beside its result', bn: 'প্রতিটি রঙ ফলাফলের পাশে দেখান' }, default: false, visible: (o) => inValues(o) && o.detail !== 'all' }
  ],
  run: runHexToRgb,
  notice: swatchNotice,
  outputLanguage: 'css',
  inputLanguage: 'css',
  filename: (o) => (o.mode === 'css' ? 'colors-rgb.css' : 'colors-rgb.txt'),
  mime: 'text/plain',
  swappable: false,
  accept: '.css,.txt,.scss,.less,text/css,text/plain'
};

/* ------------------------------------------------------------------------------------------------- RGB → HEX */

export const rgbToHexConfig: TextToolConfig = {
  inputLabel: { en: 'RGB colors', bn: 'RGB রঙ' },
  placeholder: { en: 'One color per line: rgb(255, 87, 51), rgb(255 87 51 / 50%) or 255, 87, 51', bn: 'প্রতি লাইনে একটি রঙ: rgb(255, 87, 51), rgb(255 87 51 / 50%) বা 255, 87, 51' },
  outputLabel: { en: 'Hex', bn: 'হেক্স' },
  samples: [
    { text: 'rgb(255, 87, 51)\nrgb(30 144 255)\n15, 255, 15\nrgba(0, 0, 0, 0.5)\nrgb(100% 50% 0% / 25%)', options: { mode: 'values' } },
    {
      label: { en: 'CSS sample', bn: 'CSS নমুনা' },
      text: '.card {\n  color: rgb(26, 26, 46);\n  background: rgb(245 245 245);\n  border: 1px solid rgba(224, 224, 224, 0.8);\n  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.2);\n}\n\n.badge { color: rgb(var(--r) var(--g) var(--b)); }',
      options: { mode: 'css' }
    }
  ],
  options: [
    MODE_OPTION,
    { id: 'upper', kind: 'check', label: { en: 'Uppercase letters (#FF5733)', bn: 'বড় হাতের অক্ষর (#FF5733)' }, default: false },
    { id: 'short', kind: 'check', label: { en: 'Short form when possible (#f80)', bn: 'সম্ভব হলে সংক্ষিপ্ত রূপ (#f80)' }, default: false },
    {
      id: 'alpha',
      kind: 'select',
      label: { en: 'Transparency', bn: 'স্বচ্ছতা' },
      default: 'auto',
      hint: { en: 'Auto adds two digits only when the color is not fully opaque (#ff573380).', bn: 'অটো মোডে রঙ পুরোপুরি অস্বচ্ছ না হলেই দুটি অতিরিক্ত ডিজিট যোগ হয় (#ff573380)।' },
      options: [
        { value: 'auto', label: { en: 'Auto', bn: 'অটো' } },
        { value: 'always', label: { en: 'Always add (8 digits)', bn: 'সবসময় যোগ করুন (৮ ডিজিট)' } },
        { value: 'never', label: { en: 'Never (ignore alpha)', bn: 'কখনো নয় (alpha উপেক্ষা)' } }
      ]
    },
    { id: 'showOriginal', kind: 'check', label: { en: 'Show each color beside its result', bn: 'প্রতিটি রঙ ফলাফলের পাশে দেখান' }, default: false, visible: inValues }
  ],
  run: runRgbToHex,
  notice: swatchNotice,
  outputLanguage: 'css',
  inputLanguage: 'css',
  filename: (o) => (o.mode === 'css' ? 'colors-hex.css' : 'colors-hex.txt'),
  mime: 'text/plain',
  accept: '.css,.txt,.scss,.less,text/css,text/plain'
};

/* ------------------------------------------------------------------------------------------------- any color → HSL (and the rest) */

export const hslConfig: TextToolConfig = {
  inputLabel: { en: 'Colors', bn: 'রঙ' },
  placeholder: { en: 'One color per line: #ff5733, rgb(…), hsl(…), hwb(…) or oklch(…)', bn: 'প্রতি লাইনে একটি রঙ: #ff5733, rgb(…), hsl(…), hwb(…) বা oklch(…)' },
  outputLabel: { en: 'Result', bn: 'ফলাফল' },
  samples: [{ text: '#ff5733\nrgb(30, 144, 255)\nhsl(120 60% 40%)\nhwb(200 10% 20%)\noklch(0.7 0.15 150)\n#0f08' }, { label: { en: 'All formats', bn: 'সব ফরম্যাট' }, text: '#1e90ff\nhsl(340, 82%, 52%)', options: { target: 'all' } }],
  options: [
    {
      id: 'target',
      kind: 'select',
      label: { en: 'Convert to', bn: 'রূপান্তর করুন' },
      default: 'hsl',
      options: [
        { value: 'hsl', label: { en: 'HSL', bn: 'HSL' } },
        { value: 'rgb', label: { en: 'RGB', bn: 'RGB' } },
        { value: 'hex', label: { en: 'Hex', bn: 'হেক্স' } },
        { value: 'hwb', label: { en: 'HWB', bn: 'HWB' } },
        { value: 'oklch', label: { en: 'OKLCH', bn: 'OKLCH' } },
        { value: 'all', label: { en: 'All formats', bn: 'সব ফরম্যাট' } }
      ]
    },
    {
      id: 'syntax',
      kind: 'select',
      label: { en: 'Function style', bn: 'ফাংশনের স্টাইল' },
      default: 'comma',
      visible: (o) => ['hsl', 'rgb', 'all'].includes(String(o.target)),
      options: [
        { value: 'comma', label: { en: 'Commas: hsl(11, 100%, 60%)', bn: 'কমা: hsl(11, 100%, 60%)' } },
        { value: 'space', label: { en: 'Spaces: hsl(11 100% 60%)', bn: 'স্পেস: hsl(11 100% 60%)' } }
      ]
    },
    {
      id: 'digits',
      kind: 'select',
      label: { en: 'Decimals', bn: 'দশমিক ঘর' },
      default: '0',
      hint: { en: 'Whole numbers are tidy; more decimals convert back to exactly the same color.', bn: 'পূর্ণসংখ্যা পরিষ্কার দেখায়; বেশি দশমিক ঘর থাকলে ফিরতি রূপান্তরে হুবহু একই রঙ আসে।' },
      visible: (o) => ['hsl', 'hwb', 'all'].includes(String(o.target)),
      options: [
        { value: '0', label: { en: 'None (11)', bn: 'নেই (11)' } },
        { value: '1', label: { en: '1 decimal (10.6)', bn: '১ ঘর (10.6)' } },
        { value: '2', label: { en: '2 decimals (10.59)', bn: '২ ঘর (10.59)' } }
      ]
    },
    { id: 'showOriginal', kind: 'check', label: { en: 'Show each color beside its result', bn: 'প্রতিটি রঙ ফলাফলের পাশে দেখান' }, default: false, visible: (o) => o.target !== 'all' }
  ],
  run: runHslConverter,
  notice: ({ input }): ReactNode => <ColorSwatches input={input} />,
  outputLanguage: 'css',
  inputLanguage: 'css',
  filename: 'colors.txt',
  mime: 'text/plain'
};

/* ------------------------------------------------------------------------------------------------- px ⇄ rem */

export function unitConfig(dir: Direction): TextToolConfig {
  const toRem = dir === 'px-to-rem';
  const src = toRem ? 'px' : 'rem';
  const dst = toRem ? 'rem' : 'px';
  const options: OptionDef[] = [
    {
      id: 'mode',
      kind: 'segmented',
      label: { en: 'Input is', bn: 'ইনপুট' },
      default: 'values',
      options: [
        { value: 'values', label: { en: 'A list of values', bn: 'মানের তালিকা' } },
        { value: 'css', label: { en: 'CSS code', bn: 'CSS কোড' } }
      ]
    },
    {
      id: 'base',
      kind: 'number',
      label: { en: 'Root font size (px)', bn: 'রুট ফন্ট সাইজ (px)' },
      default: 16,
      min: 1,
      max: 200,
      step: 1,
      hint: { en: '1rem equals the font size of the html element. Browsers start at 16px; change this only if your CSS sets html { font-size } to something else (for example 62.5% = 10px).', bn: '1rem মানে html এলিমেন্টের ফন্ট সাইজ। ব্রাউজারে ডিফল্ট 16px; আপনার CSS-এ html { font-size } অন্য কিছু (যেমন 62.5% = 10px) হলে তবেই এটি বদলান।' }
    },
    {
      id: 'precision',
      kind: 'number',
      label: { en: 'Decimal places', bn: 'দশমিক ঘর' },
      default: toRem ? 4 : 2,
      min: 0,
      max: 8,
      step: 1
    },
    ...(toRem
      ? ([
          {
            id: 'keepAtMost',
            kind: 'number',
            label: { en: 'Keep px up to (px)', bn: 'এই পর্যন্ত px-ই রাখুন (px)' },
            default: 1,
            min: 0,
            max: 100,
            step: 0.5,
            hint: { en: 'Thin lines such as 1px borders usually stay in px. Use 0 to convert everything.', bn: '1px বর্ডারের মতো সরু রেখা সাধারণত px-ই থাকে। সবকিছু রূপান্তর করতে 0 দিন।' },
            visible: (o: OptionValues) => o.mode === 'css'
          }
        ] as OptionDef[])
      : []),
    { id: 'showOriginal', kind: 'check', label: { en: 'Show each input beside its result', bn: 'প্রতিটি ইনপুট ফলাফলের পাশে দেখান' }, default: false, visible: inValues }
  ];
  return {
    inputLabel: { en: `${src} values`, bn: `${src} মান` },
    placeholder: toRem
      ? { en: 'One list per line: 16, 24px, 12px 20px  (or switch to CSS code and paste a stylesheet)', bn: 'প্রতি লাইনে একটি তালিকা: 16, 24px, 12px 20px  (অথবা CSS কোড বেছে স্টাইলশিট পেস্ট করুন)' }
      : { en: 'One list per line: 1.5, 2rem, 0.5rem 1rem  (or switch to CSS code and paste a stylesheet)', bn: 'প্রতি লাইনে একটি তালিকা: 1.5, 2rem, 0.5rem 1rem  (অথবা CSS কোড বেছে স্টাইলশিট পেস্ট করুন)' },
    outputLabel: { en: dst, bn: dst },
    samples: [
      toRem ? { text: '12\n14px\n16px\n24px 32px\n48', options: { mode: 'values' } } : { text: '0.75\n1rem\n1.25rem 2rem\n3', options: { mode: 'values' } },
      toRem
        ? {
            label: { en: 'CSS sample', bn: 'CSS নমুনা' },
            text: '.card {\n  width: 320px;\n  padding: 16px 24px;\n  margin: 0 auto 32px;\n  border: 1px solid #ddd;\n  border-radius: 8px;\n  font: 14px/1.5 system-ui, sans-serif;\n  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);\n}\n\n@media (min-width: 768px) {\n  .card { width: 480px; }\n}',
            options: { mode: 'css' }
          }
        : {
            label: { en: 'CSS sample', bn: 'CSS নমুনা' },
            text: '.card {\n  width: 20rem;\n  padding: 1rem 1.5rem;\n  margin: 0 auto 2rem;\n  border: 1px solid #ddd;\n  border-radius: 0.5rem;\n  font: 0.875rem/1.5 system-ui, sans-serif;\n}\n\n@media (min-width: 48rem) {\n  .card { width: 30rem; }\n}',
            options: { mode: 'css' }
          }
    ],
    options,
    run: (input, o) => runUnits(dir, input, o),
    notice: ({ options: o }): ReactNode => <UnitReference dir={dir} base={Number(o.base) || 16} />,
    outputLanguage: 'css',
    inputLanguage: 'css',
    filename: (o) => (o.mode === 'css' ? `converted-${dst}.css` : `converted-${dst}.txt`),
    mime: 'text/plain',
    accept: '.css,.txt,.scss,.less,text/css,text/plain'
  };
}
