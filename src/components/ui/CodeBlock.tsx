import { cx } from '@/lib/cx';
import { highlightCode } from '@/lib/highlight';
import { CopyButton } from './CopyButton';

interface CodeBlockProps {
  code: string;
  /** js, ts, html, css, json, bash, sql, php, python, yaml, diff, … */
  lang?: string;
  title?: string;
  className?: string;
}

const LABEL: Record<string, string> = { js: 'JavaScript', javascript: 'JavaScript', ts: 'TypeScript', typescript: 'TypeScript', tsx: 'TSX', jsx: 'JSX', html: 'HTML', css: 'CSS', json: 'JSON', bash: 'Bash', sh: 'Shell', shell: 'Shell', sql: 'SQL', php: 'PHP', python: 'Python', py: 'Python', yaml: 'YAML', yml: 'YAML', diff: 'Diff', http: 'HTTP', md: 'Markdown', markdown: 'Markdown', xml: 'XML', dockerfile: 'Dockerfile', nginx: 'nginx', ini: 'INI', env: '.env', text: 'Text', txt: 'Text' };

/** Server-rendered, syntax-highlighted code block with a Copy button. Highlighting happens at build time — no client JavaScript for the colours. */
export function CodeBlock({ code, lang = 'text', title, className }: CodeBlockProps) {
  const clean = code.replace(/\n+$/, '');
  return (
    <figure className={cx('codeblock', className)}>
      <figcaption className="codeblock__head">
        <span className="codeblock__title">{title ?? LABEL[lang.toLowerCase()] ?? lang}</span>
        <span className="row" style={{ gap: '0.25rem' }}>
          {title ? <span className="codeblock__lang">{LABEL[lang.toLowerCase()] ?? lang}</span> : null}
          <CopyButton text={clean} variant="ghost" size="sm" />
        </span>
      </figcaption>
      <pre tabIndex={0}>
        <code className={cx('hljs', `language-${lang}`)} dangerouslySetInnerHTML={{ __html: highlightCode(clean, lang) }} />
      </pre>
    </figure>
  );
}
