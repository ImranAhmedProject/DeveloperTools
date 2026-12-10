'use client';
import { Button } from '@/components/ui/Button';
import { useI18n } from '@/i18n/LocaleProvider';

/** Opens the browser's print dialog (the page has a print stylesheet: code stays visible, navigation is hidden). */
export function PrintButton() {
  const { t } = useI18n();
  return (
    <Button icon="printer" size="sm" onClick={() => window.print()}>
      {t('Print', 'প্রিন্ট')}
    </Button>
  );
}
