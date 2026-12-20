'use client';

import { TextTool } from '@/tools/shared/TextTool';
import { hexToRgbConfig } from './configs';

export default function HexToRgb() {
  return <TextTool config={hexToRgbConfig} />;
}
