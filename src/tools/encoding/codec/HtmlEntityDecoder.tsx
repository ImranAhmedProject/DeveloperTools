'use client';

import { TextTool, type TextToolConfig } from '@/tools/shared/TextTool';
import { runEntityDecode } from './runners';

const config: TextToolConfig = {
  placeholder: { en: 'Paste text with HTML entities, for example &lt;p&gt;Caf&eacute; &copy; 2026&lt;/p&gt;…', bn: 'HTML entity-সহ টেক্সট পেস্ট করুন, যেমন &lt;p&gt;Caf&eacute; &copy; 2026&lt;/p&gt;…' },
  inputLabel: { en: 'Escaped', bn: 'এস্কেপড' },
  outputLabel: { en: 'Decoded', bn: 'ডিকোডেড' },
  samples: [
    { text: '&lt;p class=&quot;note&quot;&gt;Caf&eacute; &mdash; 5 &euro; &#10003; &#x1F600; &copy; 2026&lt;/p&gt;' },
    { label: { en: 'With problems', bn: 'সমস্যাসহ' }, text: '&lt;b&gt; &foo; &#0; &#xD800; &amp &copy 2026 &amp;amp;' }
  ],
  run: (input) => runEntityDecode(input),
  filename: 'decoded.txt',
  mime: 'text/plain',
  accept: '.html,.htm,.txt,text/plain,text/html',
  swappable: true,
  wrapInput: true,
  wrapOutput: true
};

export default function HtmlEntityDecoder() {
  return <TextTool config={config} />;
}
