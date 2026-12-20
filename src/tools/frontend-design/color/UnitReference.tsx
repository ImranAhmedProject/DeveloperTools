'use client';

import { useI18n } from '@/i18n/LocaleProvider';
import type { Direction } from '@/lib/css/units';
import { referenceRemRows, referenceRows } from '@/lib/css/units';

/** A collapsible quick-reference table for the chosen root font size. Display only. */
export function UnitReference({ dir, base }: { dir: Direction; base: number }) {
  const { t } = useI18n();
  const size = Math.min(200, Math.max(1, base));
  const toRem = dir === 'px-to-rem';
  const rows = toRem ? referenceRows(size).map((r) => ({ from: `${r.px}px`, to: `${r.rem}rem` })) : referenceRemRows(size, 3).map((r) => ({ from: `${r.rem}rem`, to: `${r.px}px` }));
  return (
    <details className="panel" style={{ padding: 'var(--space-3) var(--space-4)' }}>
      <summary style={{ cursor: 'pointer', fontWeight: 600 }}>{t(`Quick reference at ${size}px`, `${size}px-এ দ্রুত রেফারেন্স`)}</summary>
      <div className="table-wrap" role="region" aria-label={t('Common sizes', 'প্রচলিত সাইজ')} tabIndex={0} style={{ marginTop: 'var(--space-3)' }}>
        <table className="table">
          <thead>
            <tr>
              <th scope="col">{toRem ? 'px' : 'rem'}</th>
              <th scope="col">{toRem ? 'rem' : 'px'}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.from}>
                <td className="mono">{r.from}</td>
                <td className="mono">{r.to}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
