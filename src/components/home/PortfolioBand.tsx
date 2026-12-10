import { Icon } from '@/components/ui/Icon';
import { buttonClass } from '@/components/ui/Button';
import { PORTFOLIO_URL } from '@/data/site';
import { getMessages } from '@/i18n';
import type { Locale } from '@/types';

/** "Back to Portfolio": same tab, plain link to the main site. */
export function PortfolioBand({ locale, title, text }: { locale: Locale; title?: string; text?: string }) {
  const m = getMessages(locale);
  return (
    <aside className="band" aria-labelledby="band-title">
      <div className="band__text">
        <h2 id="band-title" className="band__title">
          {title ?? m.home.portfolioTitle}
        </h2>
        <p>{text ?? m.home.portfolioText}</p>
      </div>
      <a href={PORTFOLIO_URL} rel="noopener" className={buttonClass('primary', 'lg')}>
        <Icon name="arrow-left" />
        {m.controls.backToPortfolio}
      </a>
    </aside>
  );
}
