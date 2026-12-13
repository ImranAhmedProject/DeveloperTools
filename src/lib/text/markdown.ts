import { Marked, type Tokens } from 'marked';
import { escapeHtml, highlightCode, resolveLanguage } from '@/lib/highlight';

/**
 * Markdown → HTML with marked (CommonMark + GitHub Flavored Markdown: tables, task lists, strikethrough, autolinks).
 *
 * The output is NOT safe to inject yet: Markdown may contain raw HTML. Always pass it through
 * `sanitizeMarkdownHtml` (markdown-sanitize.ts) before it reaches the page.
 */

export interface MarkdownOptions {
  /** Treat a single line break as <br> (like GitHub comments). Off by default, like README files. */
  breaks?: boolean;
}

const cache = new Map<boolean, Marked>();

function engine(breaks: boolean): Marked {
  const cached = cache.get(breaks);
  if (cached) return cached;
  const marked = new Marked({ gfm: true, breaks });
  marked.use({
    renderer: {
      // Fenced code is highlighted with the same highlight.js build the rest of the site uses; unknown languages stay plain.
      code({ text, lang }: Tokens.Code): string {
        const language = (lang ?? '').trim().split(/\s+/)[0] ?? '';
        const safeName = language.replace(/[^\w+#.-]/g, '');
        const body = resolveLanguage(language) ? highlightCode(text, language) : escapeHtml(text);
        const classes = ['hljs', safeName ? `language-${safeName}` : ''].filter(Boolean).join(' ');
        return `<pre><code class="${classes}">${body}${body.endsWith('\n') ? '' : '\n'}</code></pre>\n`;
      }
    }
  });
  cache.set(breaks, marked);
  return marked;
}

/** Converts Markdown to (unsanitised) HTML. Throws only on internal parser failures. */
export function markdownToHtml(source: string, { breaks = false }: MarkdownOptions = {}): string {
  return engine(breaks).parse(source, { async: false });
}

/** Title for an exported page: the text of the first level-1 heading, else the first non-empty line, else a fallback. */
export function documentTitle(source: string, fallback = 'Document'): string {
  const clean = (s: string) =>
    s
      .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/[`*_~]/g, '')
      .replace(/\s+#+\s*$/, '')
      .trim();
  const h1 = /^\s{0,3}#\s+(.+)$/m.exec(source);
  if (h1?.[1]) return clean(h1[1]) || fallback;
  const first = source.split('\n').find((l) => l.trim() !== '');
  return first ? clean(first.replace(/^\s{0,3}#{1,6}\s+/, '')).slice(0, 80) || fallback : fallback;
}

/** `bn` when most letters are Bengali script, otherwise `en`: the language attribute of an exported page. */
export function guessLanguage(source: string): 'bn' | 'en' {
  const bengali = source.match(/[\u0980-\u09FF]/g)?.length ?? 0;
  const latin = source.match(/[A-Za-z]/g)?.length ?? 0;
  return bengali > latin ? 'bn' : 'en';
}

const EXPORT_CSS = [
  'body{font:16px/1.65 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;max-width:46rem;margin:2rem auto;padding:0 1rem;color:#1f2328}',
  'h1,h2,h3,h4{line-height:1.3}h2{border-bottom:1px solid #d0d7de;padding-bottom:.3em}',
  'pre{overflow:auto;background:#f6f8fa;padding:1rem;border-radius:6px}code{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:.9em}',
  ':not(pre)>code{background:#eff1f3;padding:.1em .35em;border-radius:4px}',
  'blockquote{margin-left:0;padding:0 1em;color:#59636e;border-left:.25em solid #d0d7de}',
  'table{border-collapse:collapse;display:block;overflow:auto}th,td{border:1px solid #d0d7de;padding:.4rem .7rem}th{background:#f6f8fa}',
  'img{max-width:100%;height:auto}hr{border:0;border-top:1px solid #d0d7de}'
].join('\n');

/** A complete, standalone HTML page around already-sanitised body HTML. */
export function standalonePage(bodyHtml: string, title: string, lang = 'en'): string {
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<style>
${EXPORT_CSS}
</style>
</head>
<body>
${bodyHtml}
</body>
</html>
`;
}
