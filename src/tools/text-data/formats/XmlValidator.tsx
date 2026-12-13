'use client';

import { TextTool, type TextToolConfig } from '@/tools/shared/TextTool';
import { runXmlValidate } from './runners';

const VALID = `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <title>ImranTech updates</title>
  <entry id="1" updated="2026-12-01T09:00:00Z">
    <title>Developer Resources launched</title>
    <summary type="text">Tools, guides and cheat sheets for developers.</summary>
  </entry>
</feed>`;

const MISMATCH = `<order id="42">
  <customer>
    <name>Imran</name>
  </customer>
  <total>350</totel>
</order>`;

const ENTITY = `<note>
  <body>Fish&nbsp;&amp;&nbsp;chips</body>
</note>`;

const UNQUOTED = `<item id=7 name="pen"/>`;

const config: TextToolConfig = {
  inputLabel: { en: 'XML', bn: 'XML' },
  placeholder: { en: 'Paste XML to check…', bn: 'যাচাই করতে XML পেস্ট করুন…' },
  outputLabel: { en: 'Structure', bn: 'কাঠামো' },
  samples: [
    { label: { en: 'Valid sample', bn: 'সঠিক নমুনা' }, text: VALID },
    { label: { en: 'Mismatched tag', bn: 'ট্যাগ মেলেনি' }, text: MISMATCH },
    { label: { en: 'Unknown entity', bn: 'অজানা এনটিটি' }, text: ENTITY },
    { label: { en: 'Unquoted attribute', bn: 'কোট ছাড়া অ্যাট্রিবিউট' }, text: UNQUOTED }
  ],
  run: runXmlValidate,
  filename: 'structure.txt',
  mime: 'text/plain',
  accept: '.xml,.svg,.xsd,.xsl,.xslt,.rss,.atom,.kml,.gpx,text/xml,application/xml'
};

export default function XmlValidator() {
  return <TextTool config={config} />;
}
