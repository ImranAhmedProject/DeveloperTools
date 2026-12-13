'use client';

import { TextTool, type TextToolConfig } from '@/tools/shared/TextTool';
import { check, opt } from './options';
import { runXmlFormat } from './runners';

const SAMPLE = `<?xml version="1.0" encoding="UTF-8"?>
<catalog xmlns:dc="http://purl.org/dc/elements/1.1/"><!-- two books -->
<book id="bk101" lang="en"><dc:title>XML Developer's Guide</dc:title><author>Gambardella, Matthew</author><price currency="USD">44.95</price>
<description><![CDATA[An in-depth look at creating <applications> with XML.]]></description></book>
<book id="bk102" lang="bn"><dc:title>এক্সএমএল পরিচিতি</dc:title><author>Imran Ahmed</author><price currency="BDT">350</price><note/></book>
</catalog>`;

const INVALID = `<catalog>
  <book id="bk101">
    <title>Unclosed tag
    <price>9.99</price>
  </book>
</catalog>`;

const config: TextToolConfig = {
  inputLabel: { en: 'XML', bn: 'XML' },
  placeholder: { en: 'Paste XML here…', bn: 'এখানে XML পেস্ট করুন…' },
  outputLabel: { en: 'Formatted XML', bn: 'ফরম্যাট করা XML' },
  outputLanguage: 'xml',
  samples: [{ text: SAMPLE }, { label: { en: 'Invalid sample', bn: 'ভুল নমুনা' }, text: INVALID }],
  options: [
    { id: 'mode', kind: 'segmented', label: { en: 'Mode', bn: 'মোড' }, default: 'format', options: [opt('format', 'Format', 'ফরম্যাট'), opt('minify', 'Minify', 'মিনিফাই')] },
    { id: 'indent', kind: 'segmented', label: { en: 'Indent', bn: 'ইন্ডেন্ট' }, default: '2', options: [opt('2', '2 spaces', '2 স্পেস'), opt('4', '4 spaces', '4 স্পেস'), opt('tab', 'Tab', 'ট্যাব')] },
    {
      id: 'empty',
      kind: 'select',
      label: { en: 'Empty elements', bn: 'ফাঁকা এলিমেন্ট' },
      default: 'keep',
      options: [opt('keep', 'Keep as written', 'যেমন আছে তেমন'), opt('self-close', 'Self-closing <a/>', 'সেলফ-ক্লোজিং <a/>'), opt('expand', 'Expanded <a></a>', 'প্রসারিত <a></a>')]
    },
    { id: 'wrap', kind: 'number', label: { en: 'Wrap attributes at', bn: 'অ্যাট্রিবিউট র‍্যাপ' }, default: 0, min: 0, max: 1000, step: 10, hint: { en: 'Characters per tag; 0 = never', bn: 'প্রতি ট্যাগে অক্ষর; 0 = কখনও নয়' } },
    check('sortAttributes', 'Sort attributes A–Z', 'অ্যাট্রিবিউট A–Z সাজান', false),
    check('comments', 'Keep comments', 'কমেন্ট রাখুন', true),
    check('declaration', 'Keep the XML declaration', 'XML ঘোষণা (<?xml ?>) রাখুন', true)
  ],
  run: runXmlFormat,
  filename: (o) => (o.mode === 'minify' ? 'data.min.xml' : 'data.xml'),
  mime: 'application/xml',
  accept: '.xml,.svg,.xsd,.xsl,.xslt,.rss,.atom,.kml,.gpx,text/xml,application/xml',
  swappable: true
};

export default function XmlFormatter() {
  return <TextTool config={config} />;
}
