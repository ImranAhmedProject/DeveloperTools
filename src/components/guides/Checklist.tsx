'use client';
import { useId, useState, type ReactNode } from 'react';
import { localDigits } from '@/i18n';
import { useI18n } from '@/i18n/LocaleProvider';

/** A checklist the reader can tick off. The state lives only in memory (nothing is stored). Items are server-rendered nodes. */
export function Checklist({ items }: { items: readonly ReactNode[] }) {
  const { locale, t } = useI18n();
  const uid = useId();
  const [done, setDone] = useState<ReadonlySet<number>>(new Set());
  const toggle = (i: number) =>
    setDone((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
  const total = items.length;
  const pct = total === 0 ? 0 : Math.round((done.size / total) * 100);
  return (
    <div className="checklist">
      <ul className="checklist__list">
        {items.map((node, i) => (
          <li key={i}>
            <label className="check">
              <input type="checkbox" checked={done.has(i)} onChange={() => toggle(i)} aria-describedby={`${uid}-progress`} />
              <span className={done.has(i) ? 'checklist__done' : undefined}>{node}</span>
            </label>
          </li>
        ))}
      </ul>
      <p className="checklist__progress small" id={`${uid}-progress`} role="status" aria-live="polite">
        {t(`${done.size} of ${total} done`, `${localDigits(total, locale)}টির মধ্যে ${localDigits(done.size, locale)}টি সম্পন্ন`)}
        {done.size > 0 ? (
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => setDone(new Set())}>
            {t('Reset', 'রিসেট')}
          </button>
        ) : null}
        <span className="sr-only">{pct}%</span>
      </p>
    </div>
  );
}
