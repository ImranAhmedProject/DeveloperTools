'use client';

import { TextTool } from '@/tools/shared/TextTool';
import { hslConfig } from './configs';

export default function HslColorConverter() {
  return <TextTool config={hslConfig} />;
}
