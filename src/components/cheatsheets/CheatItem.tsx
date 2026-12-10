import { CopyButton } from '@/components/ui/CopyButton';
import { CodeBlock } from '@/components/ui/CodeBlock';
import { RichText } from '@/components/ui/RichText';
import type { CheatItem as CheatItemData } from '@/data/cheatsheets';
import { getMessages } from '@/i18n';
import { highlightCode } from '@/lib/highlight';
import type { Locale } from '@/types';

/** One entry of a cheatsheet: the copyable code (highlighted on the server), what it does, and an optional longer example. */
export function CheatItem({ item, lang, locale }: { item: CheatItemData; lang: string; locale: Locale }) {
  const m = getMessages(locale);
  const code = item.code.replace(/\n+$/, '');
  const first = (code.split('\n')[0] ?? '').slice(0, 40);
  return (
    <div className="cheat">
      <div className="cheat__code">
        <pre tabIndex={0}>
          <code className="hljs" dangerouslySetInnerHTML={{ __html: highlightCode(code, item.lang ?? lang) }} />
        </pre>
        <CopyButton text={code} iconOnly variant="ghost" size="sm" label={`${m.common.copy}: ${first}`} />
      </div>
      <div className="cheat__desc">
        <p>
          <RichText text={item.desc} locale={locale} />
        </p>
        {item.example ? <CodeBlock code={item.example} lang={item.lang ?? lang} /> : null}
      </div>
    </div>
  );
}
