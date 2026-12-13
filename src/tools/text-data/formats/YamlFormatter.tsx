'use client';

import { TextTool, type TextToolConfig } from '@/tools/shared/TextTool';
import { check, indentSeqOption, sortKeysOption, spacesOption, yamlWidthOption } from './options';
import { runYamlFormat } from './runners';

const SAMPLE = `# docker-compose style file with messy spacing

version:   "3.9"
x-defaults: &defaults
    restart:  unless-stopped
    environment: {LOG_LEVEL: info,   TZ: Asia/Dhaka}


services:
    web:
        <<: *defaults
        image: nginx:1.27
        ports: ['8080:80',   "8443:443"]   # host:container
        command: >
            nginx -g
            "daemon off;"
    db:
        <<: *defaults
        image: postgres:16
        volumes:
          - db-data:/var/lib/postgresql/data
volumes:
    db-data:
`;

const INVALID = `services:
  web:
    image: nginx
    ports:
\t  - "8080:80"
`;

const config: TextToolConfig = {
  inputLabel: { en: 'YAML', bn: 'YAML' },
  placeholder: { en: 'Paste YAML here…', bn: 'এখানে YAML পেস্ট করুন…' },
  outputLabel: { en: 'Formatted YAML', bn: 'ফরম্যাট করা YAML' },
  outputLanguage: 'yaml',
  samples: [{ text: SAMPLE }, { label: { en: 'Invalid sample', bn: 'ভুল নমুনা' }, text: INVALID }],
  options: [spacesOption, indentSeqOption, sortKeysOption, check('block', 'Write lists and mappings in block style', 'লিস্ট ও ম্যাপিং ব্লক স্টাইলে লিখুন', false), yamlWidthOption],
  run: runYamlFormat,
  filename: 'formatted.yaml',
  mime: 'application/yaml',
  accept: '.yaml,.yml,text/yaml,application/yaml',
  swappable: true,
  maxChars: 2_000_000
};

export default function YamlFormatter() {
  return <TextTool config={config} />;
}
