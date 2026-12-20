'use client';

import { useMemo } from 'react';
import { useI18n } from '@/i18n/LocaleProvider';
import { parseColor, toHex } from '@/lib/color/color';

const MAX_SWATCHES = 24;

interface Chip {
  label: string;
  css: string;
  hex: string;
}

/** A row of small color chips, one per line of input that is a readable color, so a typo is visible at a glance. Display only. */
export function ColorSwatches({ input }: { input: string }) {
  const { t } = useI18n();
  const { chips, more } = useMemo(() => {
    const list: Chip[] = [];
    let total = 0;
    for (const raw of input.split(/\r?\n/)) {
      const text = raw.trim();
      if (text === '') continue;
      const wrapped = /^[a-z]+\(/i.test(text) || text.startsWith('#') || /^transparent$/i.test(text) ? text : /^[+-]?[\d.]+[\s,]/.test(text) ? `rgb(${text})` : text;
      const r = parseColor(wrapped, { bareHex: true });
      if (!r.ok) continue;
      total += 1;
      if (list.length < MAX_SWATCHES) {
        const { r: red, g, b, a } = r.color;
        list.push({ label: text, css: `rgb(${Math.round(red)} ${Math.round(g)} ${Math.round(b)} / ${Math.round(a * 1000) / 1000})`, hex: toHex(r.color) });
      }
    }
    return { chips: list, more: total - list.length };
  }, [input]);

  if (chips.length === 0) return null;
  return (
    <section aria-label={t('Color preview', 'রঙের প্রিভিউ')} className="panel" style={{ padding: 'var(--space-3) var(--space-4)' }}>
      <ul className="row" style={{ margin: 0, padding: 0, listStyle: 'none', gap: 'var(--space-3) var(--space-4)', flexWrap: 'wrap' }}>
        {chips.map((c, i) => (
          <li key={i} className="row" style={{ gap: 'var(--space-2)', minWidth: 0 }}>
            <span className="swatch" aria-hidden="true" style={{ width: '1.75rem', height: '1.75rem', flex: 'none' }}>
              <span style={{ background: c.css }} />
            </span>
            <span className="mono small" title={c.hex}>
              {c.label.length > 28 ? `${c.label.slice(0, 26)}…` : c.label}
            </span>
          </li>
        ))}
        {more > 0 ? <li className="small dim">{t(`+ ${more} more`, `+ আরও ${more}টি`)}</li> : null}
      </ul>
    </section>
  );
}
