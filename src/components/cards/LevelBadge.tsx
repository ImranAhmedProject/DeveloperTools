import { Badge } from '@/components/ui/Misc';
import { getMessages } from '@/i18n';
import type { Level } from '@/data/content-types';
import type { Locale } from '@/types';

const TONE = { beginner: 'success', intermediate: 'info', advanced: 'warning' } as const;

export function LevelBadge({ level, locale }: { level: Level; locale: Locale }) {
  return <Badge tone={TONE[level]}>{getMessages(locale).docs.levels[level]}</Badge>;
}
