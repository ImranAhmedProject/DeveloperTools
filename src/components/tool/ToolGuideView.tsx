import { Badge } from '@/components/ui/Misc';
import { Icon } from '@/components/ui/Icon';
import { RichText } from '@/components/ui/RichText';
import type { ToolGuide } from '@/data/tools';
import { getMessages } from '@/i18n';
import type { Locale } from '@/types';

/** The usage guide shown under every tool: how to use, tips, limits, FAQ and official references. Server-rendered (good for search engines, no JavaScript). */
export function ToolGuideView({ guide, locale }: { guide: ToolGuide; locale: Locale }) {
  const m = getMessages(locale);
  const kind = { official: m.docs.sourceOfficial, spec: m.docs.sourceSpec, reference: m.docs.sourceReference } as const;
  const tone = { official: 'success', spec: 'info', reference: undefined } as const;
  return (
    <div className="toolguide prose">
      <section aria-labelledby="tg-how">
        <h2 id="tg-how">{m.tools.howToUse}</h2>
        <ol>
          {guide.how.map((s, i) => (
            <li key={i}>
              <RichText text={s} locale={locale} />
            </li>
          ))}
        </ol>
      </section>
      {guide.tips && guide.tips.length > 0 ? (
        <section aria-labelledby="tg-tips">
          <h2 id="tg-tips">{m.tools.tips}</h2>
          <ul>
            {guide.tips.map((s, i) => (
              <li key={i}>
                <RichText text={s} locale={locale} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {guide.limits && guide.limits.length > 0 ? (
        <section aria-labelledby="tg-limits">
          <h2 id="tg-limits">{m.tools.limits}</h2>
          <ul>
            {guide.limits.map((s, i) => (
              <li key={i}>
                <RichText text={s} locale={locale} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {guide.faq && guide.faq.length > 0 ? (
        <section aria-labelledby="tg-faq">
          <h2 id="tg-faq">{m.tools.faq}</h2>
          <div className="faq">
            {guide.faq.map((f, i) => (
              <details key={i} className="faq__item">
                <summary>
                  <RichText text={f.q} locale={locale} />
                  <Icon name="chevron-down" />
                </summary>
                <p>
                  <RichText text={f.a} locale={locale} />
                </p>
              </details>
            ))}
          </div>
        </section>
      ) : null}
      {guide.learnMore && guide.learnMore.length > 0 ? (
        <section aria-labelledby="tg-more">
          <h2 id="tg-more">{m.tools.learnMore}</h2>
          <ul className="linklist">
            {guide.learnMore.map((l) => (
              <li key={l.url}>
                <a href={l.url} target="_blank" rel="noopener noreferrer">
                  <span>
                    {l.label}
                    <span className="sr-only"> {m.a11y.external}</span>
                  </span>
                  <Icon name="arrow-up-right" />
                </a>
                <Badge tone={tone[l.kind]}>{kind[l.kind]}</Badge>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
