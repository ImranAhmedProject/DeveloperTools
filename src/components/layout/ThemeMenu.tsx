'use client';
import { useRef, type KeyboardEvent } from 'react';
import { Icon, type IconName } from '@/components/ui/Icon';
import { useI18n } from '@/i18n/LocaleProvider';
import { cx } from '@/lib/cx';
import type { ThemePreference } from '@/types';
import { useTheme } from './theme';

const ORDER: ThemePreference[] = ['system', 'light', 'dark'];
const ICONS: Record<ThemePreference, IconName> = { system: 'laptop', light: 'sun', dark: 'moon' };

/** System / Light / Dark as a radio group (arrow keys move and select). `labels` shows the words next to the icons. */
export function ThemeMenu({ labels = false, className }: { labels?: boolean; className?: string }) {
  const { m } = useI18n();
  const { pref, setPref } = useTheme();
  const group = useRef<HTMLDivElement>(null);
  const text: Record<ThemePreference, string> = { system: m.controls.themeSystem, light: m.controls.themeLight, dark: m.controls.themeDark };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = ORDER[(ORDER.indexOf(pref) + step + ORDER.length) % ORDER.length] as ThemePreference;
    setPref(next);
    group.current?.querySelector<HTMLButtonElement>(`[data-value="${next}"]`)?.focus();
  };

  return (
    <div ref={group} role="radiogroup" aria-label={m.controls.theme} className={cx('theme', labels && 'theme--labels', className)} onKeyDown={onKeyDown}>
      {ORDER.map((value) => (
        <button
          key={value}
          type="button"
          role="radio"
          data-value={value}
          aria-checked={pref === value}
          aria-label={labels ? undefined : text[value]}
          title={text[value]}
          tabIndex={pref === value ? 0 : -1}
          className="theme__btn"
          onClick={() => setPref(value)}
        >
          <Icon name={ICONS[value]} />
          {labels ? <span>{text[value]}</span> : null}
        </button>
      ))}
    </div>
  );
}
