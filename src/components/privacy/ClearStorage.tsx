'use client';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Status } from '@/components/ui/Status';
import { LOCALE_COOKIE, STORAGE_KEYS } from '@/data/site';
import { useI18n } from '@/i18n/LocaleProvider';
import { writeStorage } from '@/lib/storage';

/** Removes everything this site keeps in the browser: its localStorage keys and the language cookie. */
export function ClearStorage() {
  const { t } = useI18n();
  const [done, setDone] = useState(false);
  const clear = () => {
    for (const key of Object.values(STORAGE_KEYS)) writeStorage(key, null);
    try {
      document.cookie = `${LOCALE_COOKIE}=; path=/; max-age=0; SameSite=Lax`;
    } catch {
      /* cookies blocked: nothing to remove */
    }
    setDone(true);
  };
  return (
    <div className="stack stack--sm">
      <div>
        <Button icon="trash" onClick={clear}>
          {t('Clear data stored by this site', 'এই সাইটের সংরক্ষিত ডেটা মুছুন')}
        </Button>
      </div>
      {done ? (
        <Status kind="success">{t('Done. Favorites, recent items, the theme and the language choice were removed from this browser.', 'সম্পন্ন। এই ব্রাউজার থেকে ফেভারিট, সাম্প্রতিক আইটেম, থিম ও ভাষার পছন্দ মুছে ফেলা হয়েছে।')}</Status>
      ) : null}
    </div>
  );
}
