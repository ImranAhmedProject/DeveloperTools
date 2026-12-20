'use client';

import { TextTool } from '@/tools/shared/TextTool';
import { unitConfig } from './configs';

const config = unitConfig('px-to-rem');

export default function PxToRem() {
  return <TextTool config={config} />;
}
