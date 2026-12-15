'use client';

import { TextTool } from '@/tools/shared/TextTool';
import { radixConfig } from './radix-config';

const config = radixConfig(16);

export default function HexConverter() {
  return <TextTool config={config} />;
}
