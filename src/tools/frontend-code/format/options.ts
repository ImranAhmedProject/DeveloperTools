/** Option controls shared by the formatter and minifier tools of this group. */
import type { OptionDef } from '@/tools/shared/TextTool';
import { check, opt } from '@/tools/shared/option-builders';

export const indentOption: OptionDef = {
  id: 'indent',
  kind: 'segmented',
  label: { en: 'Indent', bn: 'ইন্ডেন্ট' },
  default: '2',
  options: [opt('2', '2 spaces', '2 স্পেস'), opt('4', '4 spaces', '4 স্পেস'), opt('tab', 'Tab', 'ট্যাব')]
};

export const widthOption: OptionDef = {
  id: 'width',
  kind: 'number',
  label: { en: 'Line width', bn: 'লাইনের প্রস্থ' },
  default: 80,
  min: 20,
  max: 400,
  step: 10,
  hint: { en: 'Longer lines are broken', bn: 'এর চেয়ে লম্বা লাইন ভাঙা হয়' }
};

export const singleQuoteOption: OptionDef = check('singleQuote', 'Single quotes', 'একক কোটেশন', false);

export { check, opt };
