'use client';

import { TextTool, type TextToolConfig } from '@/tools/shared/TextTool';
import { check, opt } from './options';
import { runJsonToCsv } from './runners';

const SAMPLE = `[
  { "id": 1, "name": "Pen", "price": 1.5, "dimensions": { "width": 1, "height": 14 }, "tags": ["stationery", "blue"] },
  { "id": 2, "name": "Notebook, A5", "price": 3.25, "dimensions": { "width": 15, "height": 21 }, "tags": [] },
  { "id": 3, "name": "কলম", "price": 0.8, "in_stock": true }
]`;

const FORMULAS = `[
  { "name": "Imran", "note": "=HYPERLINK(\\"https://example.com\\", \\"Click\\")" },
  { "name": "Rahim", "note": "+8801700000000" },
  { "name": "Karim", "note": "-5 degrees" }
]`;

const INVALID = `[
  { "id": 1, "name": "Pen" },
  { "id": 2, "name": "Notebook" ,
]`;

const config: TextToolConfig = {
  inputLabel: { en: 'JSON', bn: 'JSON' },
  placeholder: { en: 'Paste a JSON array of objects (or one object) here…', bn: 'এখানে অবজেক্টের JSON অ্যারে (বা একটি অবজেক্ট) পেস্ট করুন…' },
  outputLabel: { en: 'CSV', bn: 'CSV' },
  samples: [{ text: SAMPLE }, { label: { en: 'Spreadsheet formulas', bn: 'স্প্রেডশিট ফর্মুলা' }, text: FORMULAS }, { label: { en: 'Invalid sample', bn: 'ভুল নমুনা' }, text: INVALID }],
  options: [
    {
      id: 'delimiter',
      kind: 'select',
      label: { en: 'Separator', bn: 'বিভাজক' },
      default: ',',
      options: [opt(',', 'Comma ,', 'কমা ,'), opt(';', 'Semicolon ;', 'সেমিকোলন ;'), opt('tab', 'Tab', 'ট্যাব'), opt('|', 'Pipe |', 'পাইপ |')]
    },
    check('header', 'Write a header row', 'হেডার সারি লিখুন', true),
    check('flatten', 'Flatten nested objects (a.b)', 'নেস্টেড অবজেক্ট সমতল করুন (a.b)', true),
    {
      id: 'arrays',
      kind: 'select',
      label: { en: 'Arrays', bn: 'অ্যারে' },
      default: 'json',
      options: [opt('json', 'As JSON text', 'JSON টেক্সট হিসেবে'), opt('join', 'Joined with “; ”', '“; ” দিয়ে জোড়া'), opt('index', 'One column per item (tags.0, tags.1)', 'প্রতি আইটেমে একটি কলাম (tags.0, tags.1)')]
    },
    check('quoteAll', 'Quote every value', 'প্রতিটি মান কোটে রাখুন', false),
    { id: 'eol', kind: 'segmented', label: { en: 'Line ends', bn: 'লাইনের শেষ' }, default: 'lf', options: [opt('lf', 'LF', 'LF'), opt('crlf', 'CRLF (Windows)', 'CRLF (Windows)')] },
    check('bom', 'Add a byte order mark (helps Excel read non-English text)', 'byte order mark যোগ করুন (Excel-এ ইংরেজি ছাড়া টেক্সট পড়তে সাহায্য করে)', false),
    check('guard', 'Protect against spreadsheet formula injection', 'স্প্রেডশিট ফর্মুলা ইনজেকশন থেকে সুরক্ষা', false)
  ],
  run: runJsonToCsv,
  filename: (o) => (o.delimiter === 'tab' ? 'data.tsv' : 'data.csv'),
  mime: 'text/csv',
  accept: '.json,application/json',
  swappable: true
};

export default function JsonToCsv() {
  return <TextTool config={config} />;
}
