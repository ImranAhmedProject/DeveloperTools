import { Callout } from '@/components/ui/Callout';
import { CodeBlock } from '@/components/ui/CodeBlock';
import { RichText } from '@/components/ui/RichText';
import type { DocBlock } from '@/data/content-types';
import { getMessages } from '@/i18n';
import type { Locale } from '@/types';

/** Renders documentation / guide content blocks. All text goes through RichText (safe inline markup); nothing is raw HTML. */
export function DocBlocks({ blocks, locale }: { blocks: readonly DocBlock[]; locale: Locale }) {
  const m = getMessages(locale);
  const calloutTitle = { fact: m.docs.verifiedFact, simplified: m.docs.simplified, tip: m.docs.tip, warning: m.docs.warning } as const;
  return (
    <>
      {blocks.map((b, i) => {
        switch (b.type) {
          case 'p':
            return (
              <p key={i}>
                <RichText text={b.text} locale={locale} />
              </p>
            );
          case 'list': {
            const items = b.items.map((it, k) => (
              <li key={k}>
                <RichText text={it} locale={locale} />
              </li>
            ));
            return b.ordered ? <ol key={i}>{items}</ol> : <ul key={i}>{items}</ul>;
          }
          case 'code':
            return <CodeBlock key={i} code={b.code} lang={b.lang} title={b.title} />;
          case 'callout':
            return (
              <Callout key={i} kind={b.kind} title={calloutTitle[b.kind]}>
                <p>
                  <RichText text={b.text} locale={locale} />
                </p>
              </Callout>
            );
          case 'table':
            return (
              <div key={i} className="table-wrap" tabIndex={0}>
                <table className="table">
                  <thead>
                    <tr>
                      {b.head.map((h, k) => (
                        <th key={k} scope="col">
                          <RichText text={h} locale={locale} />
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {b.rows.map((row, r) => (
                      <tr key={r}>
                        {row.map((cell, k) => (
                          <td key={k}>
                            <RichText text={cell} locale={locale} />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          default:
            return null;
        }
      })}
    </>
  );
}
