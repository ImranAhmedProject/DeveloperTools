'use client';

import { TextTool } from '@/tools/shared/TextTool';
import { rgbToHexConfig } from './configs';

export default function RgbToHex() {
  return <TextTool config={rgbToHexConfig} />;
}
