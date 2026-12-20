'use client';

import { TextTool } from '@/tools/shared/TextTool';
import { unitConfig } from './configs';

const config = unitConfig('rem-to-px');

export default function RemToPx() {
  return <TextTool config={config} />;
}
