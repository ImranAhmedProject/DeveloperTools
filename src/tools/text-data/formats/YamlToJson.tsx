'use client';

import { TextTool, type TextToolConfig } from '@/tools/shared/TextTool';
import { check, jsonIndentOption, sortKeysOption } from './options';
import { runYamlToJson } from './runners';

const SAMPLE = `# CI configuration with a shared block
defaults: &defaults
  image: node:22
  retries: 2

build:
  <<: *defaults
  script: [npm ci, npm run build]

test:
  <<: *defaults
  retries: 0
  script:
    - npm test
  allow_failure: false
  coverage: 91.50
  id: 12345678901234567890
`;

const MULTI = `# Two YAML documents in one file
name: first
items: [1, 2, 3]
---
name: second
enabled: yes
`;

const INVALID = `name: demo
tags:
  - a
  - b
 - c
`;

const config: TextToolConfig = {
  inputLabel: { en: 'YAML', bn: 'YAML' },
  placeholder: { en: 'Paste YAML here…', bn: 'এখানে YAML পেস্ট করুন…' },
  outputLabel: { en: 'JSON', bn: 'JSON' },
  outputLanguage: 'json',
  samples: [{ text: SAMPLE }, { label: { en: 'Two documents', bn: 'দুটি ডকুমেন্ট' }, text: MULTI }, { label: { en: 'Invalid sample', bn: 'ভুল নমুনা' }, text: INVALID }],
  options: [jsonIndentOption, sortKeysOption, check('merge', 'Resolve merge keys (<<: *anchor)', 'মার্জ কী (<<: *anchor) প্রয়োগ করুন', true)],
  run: runYamlToJson,
  filename: 'data.json',
  mime: 'application/json',
  accept: '.yaml,.yml,text/yaml,application/yaml',
  swappable: true,
  maxChars: 2_000_000
};

export default function YamlToJson() {
  return <TextTool config={config} />;
}
