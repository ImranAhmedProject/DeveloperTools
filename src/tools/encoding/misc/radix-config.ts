import { bytesToDigits } from '@/lib/codec/radix';
import type { OptionDef, TextToolConfig } from '@/tools/shared/TextTool';
import { runRadix } from './runners';

const HELLO = 'Hello, ImranTech! 👋';
const bytesOf = (text: string) => new TextEncoder().encode(text);
const format = { separator: 'space', prefix: false, upper: false, perLine: 0 } as const;

/** The Binary and Hexadecimal converters are the same tool with a different base: text ⇄ bytes, and numbers between bases. */
export function radixConfig(base: 2 | 16): TextToolConfig {
  const name = base === 2 ? { en: 'Binary', bn: 'বাইনারি' } : { en: 'Hex', bn: 'হেক্স' };
  const numberTo = base === 2 ? '2' : '16';
  const inNumberMode = (o: Record<string, string | boolean | number>) => o.mode === 'number';
  const options: OptionDef[] = [
    {
      id: 'mode',
      kind: 'segmented',
      label: { en: 'Convert', bn: 'রূপান্তর' },
      default: 'text',
      options: [
        { value: 'text', label: { en: `Text → ${name.en}`, bn: `টেক্সট → ${name.bn}` } },
        { value: 'bytes', label: { en: `${name.en} → Text`, bn: `${name.bn} → টেক্সট` } },
        { value: 'number', label: { en: 'Numbers', bn: 'সংখ্যা' } }
      ]
    },
    {
      id: 'separator',
      kind: 'select',
      label: { en: 'Separator', bn: 'বিভাজক' },
      default: 'space',
      visible: (o) => o.mode === 'text',
      options: [
        { value: 'space', label: { en: 'Space', bn: 'স্পেস' } },
        { value: 'none', label: { en: 'None', bn: 'কিছু নয়' } },
        { value: 'comma', label: { en: 'Comma', bn: 'কমা' } },
        { value: 'colon', label: { en: 'Colon', bn: 'কোলন' } },
        { value: 'newline', label: { en: 'New line', bn: 'নতুন লাইন' } }
      ]
    },
    {
      id: 'perLine',
      kind: 'select',
      label: { en: 'Bytes per line', bn: 'প্রতি লাইনে বাইট' },
      default: '0',
      visible: (o) => o.mode === 'text',
      options: [
        { value: '0', label: { en: 'No line breaks', bn: 'লাইন ব্রেক নয়' } },
        { value: '8', label: { en: '8', bn: '৮' } },
        { value: '16', label: { en: '16', bn: '১৬' } },
        { value: '32', label: { en: '32', bn: '৩২' } }
      ]
    },
    {
      id: 'from',
      kind: 'select',
      label: { en: 'Input base', bn: 'ইনপুটের বেস' },
      default: 'auto',
      hint: { en: 'Auto-detect reads 0x, 0b and 0o prefixes and treats everything else as decimal.', bn: 'Auto-detect 0x, 0b ও 0o প্রিফিক্স পড়ে এবং বাকি সব দশমিক ধরে।' },
      visible: inNumberMode,
      options: [
        { value: 'auto', label: { en: 'Auto-detect', bn: 'Auto-detect' } },
        { value: '10', label: { en: 'Decimal', bn: 'দশমিক' } },
        { value: '2', label: { en: 'Binary', bn: 'বাইনারি' } },
        { value: '8', label: { en: 'Octal', bn: 'অক্টাল' } },
        { value: '16', label: { en: 'Hexadecimal', bn: 'হেক্সাডেসিমাল' } }
      ]
    },
    {
      id: 'to',
      kind: 'select',
      label: { en: 'Output base', bn: 'আউটপুটের বেস' },
      default: numberTo,
      visible: inNumberMode,
      options: [
        { value: '2', label: { en: 'Binary', bn: 'বাইনারি' } },
        { value: '8', label: { en: 'Octal', bn: 'অক্টাল' } },
        { value: '10', label: { en: 'Decimal', bn: 'দশমিক' } },
        { value: '16', label: { en: 'Hexadecimal', bn: 'হেক্সাডেসিমাল' } }
      ]
    },
    {
      id: 'twos',
      kind: 'select',
      label: { en: 'Negative numbers', bn: 'ঋণাত্মক সংখ্যা' },
      default: '0',
      visible: (o) => inNumberMode(o) && o.to !== '10',
      options: [
        { value: '0', label: { en: 'Minus sign', bn: 'মাইনাস চিহ্ন' } },
        { value: '8', label: { en: '8-bit two’s complement', bn: '৮-বিট two’s complement' } },
        { value: '16', label: { en: '16-bit two’s complement', bn: '১৬-বিট two’s complement' } },
        { value: '32', label: { en: '32-bit two’s complement', bn: '৩২-বিট two’s complement' } },
        { value: '64', label: { en: '64-bit two’s complement', bn: '৬৪-বিট two’s complement' } }
      ]
    },
    {
      id: 'group',
      kind: 'select',
      label: { en: 'Group digits', bn: 'ডিজিট গ্রুপ' },
      default: '0',
      visible: (o) => inNumberMode(o) && o.to !== '10',
      options: [
        { value: '0', label: { en: 'No grouping', bn: 'গ্রুপ নয়' } },
        { value: '2', label: { en: 'By 2', bn: '২টি করে' } },
        { value: '4', label: { en: 'By 4', bn: '৪টি করে' } },
        { value: '8', label: { en: 'By 8', bn: '৮টি করে' } }
      ]
    },
    { id: 'prefix', kind: 'check', label: { en: base === 2 ? 'Add 0b prefix' : 'Add 0x prefix', bn: base === 2 ? '0b প্রিফিক্স যোগ করুন' : '0x প্রিফিক্স যোগ করুন' }, default: false, visible: (o) => o.mode !== 'bytes' },
    { id: 'upper', kind: 'check', label: { en: 'Uppercase letters (A–F)', bn: 'বড় হাতের অক্ষর (A–F)' }, default: false, visible: (o) => (o.mode === 'text' && base === 16) || (inNumberMode(o) && o.to === '16') },
    { id: 'pad', kind: 'check', label: { en: 'Pad to whole bytes', bn: 'পূর্ণ বাইটে প্যাড করুন' }, default: false, visible: (o) => inNumberMode(o) && (o.to === '2' || o.to === '16') }
  ];
  const text = bytesToDigits(bytesOf('Hello World'), base, format);
  return {
    placeholder: { en: 'Type or paste the text, the bytes or the numbers to convert (depending on the mode)…', bn: 'রূপান্তরের টেক্সট, বাইট বা সংখ্যা লিখুন বা পেস্ট করুন (মোড অনুযায়ী)…' },
    outputLabel: { en: 'Result', bn: 'ফলাফল' },
    samples: [
      { text: HELLO, options: { mode: 'text' } },
      { label: { en: `${name.en} sample`, bn: `${name.bn} নমুনা` }, text, options: { mode: 'bytes' } },
      {
        label: { en: 'Numbers', bn: 'সংখ্যা' },
        text: base === 2 ? '255\n0b1010\n0xFF\n-42\n1000000' : '255\n65535\n0b1111\n3735928559\n-1',
        options: base === 2 ? { mode: 'number', from: 'auto', to: '2', twos: '0' } : { mode: 'number', from: 'auto', to: '16', twos: '0', upper: true }
      }
    ],
    options,
    run: (input, o) => runRadix(base, input, o),
    filename: base === 2 ? 'binary.txt' : 'hex.txt',
    mime: 'text/plain',
    accept: '.txt,text/plain',
    swappable: true,
    wrapInput: true,
    wrapOutput: true
  };
}
