'use client';
import { useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/ui/Icon';
import { useI18n } from '@/i18n/LocaleProvider';
import { copyText } from '@/lib/clipboard';

/** Copies the address of a heading (page address + #id) so a section can be shared. */
export function CopyLinkButton({ id }: { id: string }) {
  const { t } = useI18n();
  const [done, setDone] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    []
  );
  const label = done ? t('Link copied', 'লিংক কপি হয়েছে') : t('Copy link to this section', 'এই সেকশনের লিংক কপি করুন');
  const onClick = async () => {
    const { origin, pathname, search } = window.location;
    const ok = await copyText(`${origin}${pathname}${search}#${id}`);
    if (!ok) return;
    setDone(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setDone(false), 1800);
  };
  return (
    <>
      <button type="button" className="anchorbtn" aria-label={label} title={label} onClick={onClick}>
        <Icon name={done ? 'check' : 'link'} />
      </button>
      <span className="live" role="status" aria-live="polite">
        {done ? label : ''}
      </span>
    </>
  );
}
