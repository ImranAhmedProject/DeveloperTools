'use client';

import { TextTool } from '@/tools/shared/TextTool';
import { radixConfig } from './radix-config';

const config = radixConfig(2);

export default function BinaryConverter() {
  return <TextTool config={config} />;
}
