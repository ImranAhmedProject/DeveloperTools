import hljs from 'highlight.js/lib/core';
import bash from 'highlight.js/lib/languages/bash';
import css from 'highlight.js/lib/languages/css';
import diff from 'highlight.js/lib/languages/diff';
import dockerfile from 'highlight.js/lib/languages/dockerfile';
import http from 'highlight.js/lib/languages/http';
import ini from 'highlight.js/lib/languages/ini';
import javascript from 'highlight.js/lib/languages/javascript';
import json from 'highlight.js/lib/languages/json';
import markdown from 'highlight.js/lib/languages/markdown';
import nginx from 'highlight.js/lib/languages/nginx';
import php from 'highlight.js/lib/languages/php';
import python from 'highlight.js/lib/languages/python';
import sql from 'highlight.js/lib/languages/sql';
import typescript from 'highlight.js/lib/languages/typescript';
import xml from 'highlight.js/lib/languages/xml';
import yaml from 'highlight.js/lib/languages/yaml';

hljs.registerLanguage('bash', bash);
hljs.registerLanguage('css', css);
hljs.registerLanguage('diff', diff);
hljs.registerLanguage('dockerfile', dockerfile);
hljs.registerLanguage('http', http);
hljs.registerLanguage('ini', ini);
hljs.registerLanguage('javascript', javascript);
hljs.registerLanguage('json', json);
hljs.registerLanguage('markdown', markdown);
hljs.registerLanguage('nginx', nginx);
hljs.registerLanguage('php', php);
hljs.registerLanguage('python', python);
hljs.registerLanguage('sql', sql);
hljs.registerLanguage('typescript', typescript);
hljs.registerLanguage('xml', xml);
hljs.registerLanguage('yaml', yaml);

/** Names accepted by <CodeBlock lang> / <CodeOutput language>. Anything else renders as plain text. */
const ALIASES: Record<string, string> = {
  html: 'xml', xml: 'xml', svg: 'xml', xhtml: 'xml', vue: 'xml', rss: 'xml', sitemap: 'xml',
  js: 'javascript', javascript: 'javascript', jsx: 'javascript', mjs: 'javascript', cjs: 'javascript', node: 'javascript', nodejs: 'javascript', react: 'javascript',
  ts: 'typescript', typescript: 'typescript', tsx: 'typescript',
  json: 'json', jsonc: 'json', json5: 'json', webmanifest: 'json',
  css: 'css', scss: 'css', less: 'css',
  yaml: 'yaml', yml: 'yaml',
  sh: 'bash', bash: 'bash', shell: 'bash', zsh: 'bash', terminal: 'bash', console: 'bash',
  sql: 'sql', mysql: 'sql', postgresql: 'sql', postgres: 'sql', sqlite: 'sql',
  php: 'php', blade: 'php',
  py: 'python', python: 'python',
  md: 'markdown', markdown: 'markdown',
  diff: 'diff', patch: 'diff',
  dockerfile: 'dockerfile', docker: 'dockerfile',
  http: 'http',
  ini: 'ini', toml: 'ini', env: 'ini', conf: 'ini', properties: 'ini',
  nginx: 'nginx'
};

export function resolveLanguage(lang: string | undefined): string | null {
  if (!lang) return null;
  return ALIASES[lang.toLowerCase()] ?? null;
}

export function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

/** Above this size highlighting is skipped: it would freeze the page and add nothing for the reader. */
export const MAX_HIGHLIGHT_CHARS = 150_000;

/** Returns HTML for `code` with highlight.js token spans. Always safe to inject: all text is escaped. */
export function highlightCode(code: string, lang?: string): string {
  const resolved = resolveLanguage(lang);
  if (!resolved || code.length > MAX_HIGHLIGHT_CHARS) return escapeHtml(code);
  try {
    return hljs.highlight(code, { language: resolved, ignoreIllegals: true }).value;
  } catch {
    return escapeHtml(code);
  }
}
