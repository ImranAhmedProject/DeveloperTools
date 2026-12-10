/** Human-readable byte size: 1536 → '1.5 KB'. */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB', 'TB'];
  let v = bytes / 1024;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  return `${v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(1) : v.toFixed(2)} ${units[i]}`;
}

/** UTF-8 byte length of a string. */
export function utf8Length(text: string): number {
  return new TextEncoder().encode(text).length;
}

/** Number of lines (an empty string has 0, 'a' has 1, 'a\n' has 2). */
export function countLines(text: string): number {
  return text === '' ? 0 : text.split('\n').length;
}

export function formatNumber(n: number, locale = 'en'): string {
  return new Intl.NumberFormat(locale === 'bn' ? 'en' : locale).format(n);
}

/** Percentage change string: (80, 100) → '-20.0%'. */
export function percentChange(after: number, before: number): string {
  if (before === 0) return '0%';
  const p = ((after - before) / before) * 100;
  return `${p > 0 ? '+' : ''}${p.toFixed(1)}%`;
}
