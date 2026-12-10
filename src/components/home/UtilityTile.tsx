import Link from 'next/link';
import { Icon } from '@/components/ui/Icon';
import type { ToolMeta } from '@/data/tools';
import { localizePath } from '@/i18n/locales';
import type { Locale } from '@/types';

/** A compact one-click link to a frequently used tool. */
export function UtilityTile({ tool, locale }: { tool: ToolMeta; locale: Locale }) {
  return (
    <Link href={localizePath(locale, `/tools/${tool.slug}`)} className="utiltile">
      <span className="utiltile__icon">
        <Icon name={tool.icon} />
      </span>
      <span className="utiltile__title">{tool.title[locale]}</span>
    </Link>
  );
}
