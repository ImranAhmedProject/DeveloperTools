/** Small builders for the option controls that the XML, YAML and CSV tools share. */
import type { OptionDef } from '@/tools/shared/TextTool';

type Bi = { en: string; bn: string };

export const opt = (value: string, en: string, bn: string): { value: string; label: Bi } => ({ value, label: { en, bn } });
export const check = (id: string, en: string, bn: string, def: boolean): OptionDef => ({ id, kind: 'check', label: { en, bn }, default: def });

/** 2 or 4 spaces (YAML). */
export const spacesOption: OptionDef = {
  id: 'indent',
  kind: 'segmented',
  label: { en: 'Indent', bn: 'ইন্ডেন্ট' },
  default: '2',
  options: [opt('2', '2 spaces', '2 স্পেস'), opt('4', '4 spaces', '4 স্পেস')]
};

/** Indentation of JSON output, including a minified choice. */
export const jsonIndentOption: OptionDef = {
  id: 'indent',
  kind: 'segmented',
  label: { en: 'JSON indent', bn: 'JSON ইন্ডেন্ট' },
  default: '2',
  options: [opt('2', '2 spaces', '2 স্পেস'), opt('4', '4 spaces', '4 স্পেস'), opt('tab', 'Tab', 'ট্যাব'), opt('0', 'Minified', 'মিনিফাইড')]
};

export const indentSeqOption: OptionDef = check('indentSeq', 'Indent list items under their key', 'লিস্ট আইটেম কী-এর নিচে ইন্ডেন্ট করুন', true);
export const sortKeysOption: OptionDef = check('sort', 'Sort keys A–Z', 'কী A–Z সাজান', false);

export const yamlWidthOption: OptionDef = {
  id: 'width',
  kind: 'select',
  label: { en: 'Wrap long text', bn: 'লম্বা টেক্সট র‍্যাপ' },
  default: '0',
  options: [opt('0', 'Never', 'কখনও নয়'), opt('80', 'At 80 characters', '80 অক্ষরে'), opt('120', 'At 120 characters', '120 অক্ষরে')],
  hint: { en: 'With “Never”, folded text written with “>” is joined onto one line.', bn: '“কখনও নয়” হলে “>” দিয়ে লেখা ভাঁজ করা টেক্সট এক লাইনে জোড়া লাগে।' }
};
