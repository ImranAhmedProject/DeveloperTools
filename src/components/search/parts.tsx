import type { ReactNode } from 'react';
import type { IconName } from '@/components/ui/Icon';
import type { Range, SearchType } from '@/lib/search/types';

export const TYPE_ICON: Record<SearchType, IconName> = {
  tool: 'wrench',
  doc: 'book-open',
  cheatsheet: 'clipboard',
  snippet: 'code-xml',
  resource: 'library',
  guide: 'graduation-cap'
};

/** Text with the matching parts wrapped in <mark class="hl"> (ranges index `text`). */
export function Highlight({ text, ranges }: { text: string; ranges: readonly Range[] }) {
  if (ranges.length === 0) return <>{text}</>;
  const out: ReactNode[] = [];
  let at = 0;
  ranges.forEach(([a, b], i) => {
    if (a > at) out.push(text.slice(at, a));
    out.push(
      <mark key={i} className="hl">
        {text.slice(a, b)}
      </mark>
    );
    at = b;
  });
  if (at < text.length) out.push(text.slice(at));
  return <>{out}</>;
}

/** 'https://www.example.com/x' → 'example.com' ('' when the address is not a valid URL). */
export function hostOf(url: string | undefined): string {
  if (!url) return '';
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}
