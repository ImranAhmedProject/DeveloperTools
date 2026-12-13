'use client';

import { TextTool, type TextToolConfig } from '@/tools/shared/TextTool';
import { check, jsonIndentOption, opt } from './options';
import { runCsvToJson } from './runners';

const SAMPLE = `id,name,price,in_stock,notes
1,Pen,1.50,true,
2,"Notebook, A5",3.25,false,"Says ""premium"" on the cover"
3,"কলম",0.80,true,line one
`;

const SEMICOLON = `Name;City;Amount
Imran;Dhaka;1200,50
Rahim;"Cox's Bazar";980
`;

const INVALID = `id,name
1,"Pen
2,Notebook
`;

const config: TextToolConfig = {
  inputLabel: { en: 'CSV', bn: 'CSV' },
  placeholder: { en: 'Paste CSV here (the first row can hold the column names)…', bn: 'এখানে CSV পেস্ট করুন (প্রথম সারিতে কলামের নাম থাকতে পারে)…' },
  outputLabel: { en: 'JSON', bn: 'JSON' },
  outputLanguage: 'json',
  samples: [{ text: SAMPLE }, { label: { en: 'Semicolon file', bn: 'সেমিকোলন ফাইল' }, text: SEMICOLON }, { label: { en: 'Invalid sample', bn: 'ভুল নমুনা' }, text: INVALID }],
  options: [
    {
      id: 'delimiter',
      kind: 'select',
      label: { en: 'Separator', bn: 'বিভাজক' },
      default: 'auto',
      options: [opt('auto', 'Detect automatically', 'নিজে শনাক্ত করুন'), opt(',', 'Comma ,', 'কমা ,'), opt(';', 'Semicolon ;', 'সেমিকোলন ;'), opt('tab', 'Tab', 'ট্যাব'), opt('|', 'Pipe |', 'পাইপ |')]
    },
    check('header', 'First row is the header', 'প্রথম সারি হেডার', true),
    check('infer', 'Detect numbers and true/false', 'সংখ্যা ও true/false শনাক্ত করুন', true),
    {
      id: 'empty',
      kind: 'select',
      label: { en: 'Empty cells', bn: 'ফাঁকা ঘর' },
      default: 'string',
      options: [opt('string', 'Empty string ""', 'ফাঁকা স্ট্রিং ""'), opt('null', 'null', 'null')]
    },
    check('skipEmpty', 'Skip empty rows', 'ফাঁকা সারি বাদ দিন', true),
    check('trim', 'Trim spaces around values', 'মানের চারপাশের স্পেস ছাঁটুন', false),
    jsonIndentOption
  ],
  run: runCsvToJson,
  filename: 'data.json',
  mime: 'application/json',
  accept: '.csv,.tsv,.txt,text/csv,text/tab-separated-values,text/plain'
};

export default function CsvToJson() {
  return <TextTool config={config} />;
}
