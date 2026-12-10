'use client';
import Link from 'next/link';
import { buttonClass } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { Status } from '@/components/ui/Status';
import { useI18n } from '@/i18n/LocaleProvider';

/** Last-resort error view. The error text is only logged to the browser console; nothing is sent anywhere. */
export default function ErrorView({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const { m, href } = useI18n();
  if (typeof window !== 'undefined') console.error(error);
  return (
    <div className="container page">
      <Status kind="error" title={m.errors.somethingWrong}>
        <p>{m.errors.somethingWrongText}</p>
        <div className="row" style={{ marginTop: '0.75rem' }}>
          <button type="button" className={buttonClass('primary', 'sm')} onClick={reset}>
            <Icon name="refresh" />
            {m.errors.tryAgain}
          </button>
          <Link href={href('/')} className={buttonClass('outline', 'sm')}>
            {m.errors.goHome}
          </Link>
        </div>
      </Status>
    </div>
  );
}
