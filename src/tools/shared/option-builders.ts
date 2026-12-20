/** Small builders for the option controls of text tools (see TextTool.tsx). */
import type { OptionDef } from './TextTool';

type Bi = { en: string; bn: string };

export const opt = (value: string, en: string, bn: string): { value: string; label: Bi } => ({ value, label: { en, bn } });
export const check = (id: string, en: string, bn: string, def: boolean): OptionDef => ({ id, kind: 'check', label: { en, bn }, default: def });
