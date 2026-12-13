'use client';

import { TextTool, type TextToolConfig } from '@/tools/shared/TextTool';
import { check, indentSeqOption, sortKeysOption, spacesOption, yamlWidthOption } from './options';
import { runJsonToYaml } from './runners';

const SAMPLE = `{
  "name": "imrantech-api",
  "version": "1.4.0",
  "private": true,
  "scripts": { "build": "next build", "test": "vitest run" },
  "keywords": ["developer", "tools", "বাংলাদেশ"],
  "limits": { "timeoutSeconds": 30, "ratio": 0.75, "retries": null }
}`;

const TRICKY = `{
  "country": "NO",
  "enabled": "yes",
  "version": "1.10",
  "zip": "01234",
  "released": "2026-12-01",
  "message": "line one\\nline two\\n"
}`;

const INVALID = `{
  "name": "demo",
  "tags": ["a", "b",],
}`;

const config: TextToolConfig = {
  inputLabel: { en: 'JSON', bn: 'JSON' },
  placeholder: { en: 'Paste JSON here…', bn: 'এখানে JSON পেস্ট করুন…' },
  outputLabel: { en: 'YAML', bn: 'YAML' },
  outputLanguage: 'yaml',
  samples: [{ text: SAMPLE }, { label: { en: 'Tricky strings', bn: 'জটিল স্ট্রিং' }, text: TRICKY }, { label: { en: 'Invalid sample', bn: 'ভুল নমুনা' }, text: INVALID }],
  options: [
    spacesOption,
    indentSeqOption,
    sortKeysOption,
    yamlWidthOption,
    check('quote', 'Quote words older parsers misread (yes, no, on, off, dates…)', 'পুরোনো পার্সার ভুল পড়ে এমন শব্দে কোট দিন (yes, no, on, off, তারিখ…)', true)
  ],
  run: runJsonToYaml,
  filename: 'data.yaml',
  mime: 'application/yaml',
  accept: '.json,application/json',
  swappable: true,
  maxChars: 2_000_000
};

export default function JsonToYaml() {
  return <TextTool config={config} />;
}
