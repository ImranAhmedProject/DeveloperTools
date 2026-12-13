import { describe, expect, it } from 'vitest';
import { documentTitle, guessLanguage, markdownToHtml, standalonePage } from './markdown';

describe('markdownToHtml', () => {
  it('renders CommonMark and GFM basics', () => {
    const html = markdownToHtml('# Title\n\nSome **bold**, *italic* and ~~gone~~ text with `code`.\n\n- [x] done\n- [ ] todo\n\n| a | b |\n| --- | ---: |\n| 1 | 2 |\n');
    expect(html).toContain('<h1>Title</h1>');
    expect(html).toContain('<strong>bold</strong>');
    expect(html).toContain('<em>italic</em>');
    expect(html).toContain('<del>gone</del>');
    expect(html).toContain('<code>code</code>');
    expect(html).toMatch(/<input[^>]*checked[^>]*type="checkbox"|<input[^>]*type="checkbox"[^>]*checked/);
    expect(html).toContain('<table>');
    expect(html).toContain('align="right"');
  });

  it('keeps line breaks together unless "breaks" is on', () => {
    expect(markdownToHtml('a\nb')).not.toContain('<br');
    expect(markdownToHtml('a\nb', { breaks: true })).toContain('<br');
  });

  it('highlights fenced code in known languages and escapes everything else', () => {
    const js = markdownToHtml('```js\nconst x = "<b>";\n```');
    expect(js).toContain('<pre><code class="hljs language-js">');
    expect(js).toContain('hljs-keyword');
    expect(js).not.toContain('<b>');
    const unknown = markdownToHtml('```weird lang\n<script>alert(1)</script>\n```');
    expect(unknown).toContain('language-weird');
    expect(unknown).toContain('&lt;script&gt;');
    expect(unknown).not.toContain('<script>');
    expect(markdownToHtml('```\nplain & simple\n```')).toContain('plain &amp; simple');
  });

  it('never lets a language name break out of the class attribute', () => {
    const html = markdownToHtml('```js"onmouseover="alert(1)\ncode\n```');
    expect(html).not.toContain('onmouseover="');
  });

  it('handles empty, huge and odd input without throwing', () => {
    expect(markdownToHtml('')).toBe('');
    expect(() => markdownToHtml('*'.repeat(50_000))).not.toThrow();
    expect(() => markdownToHtml('[a](' + '('.repeat(5000) + ')')).not.toThrow();
    expect(() => markdownToHtml('| a |\n|---|\n'.repeat(2000))).not.toThrow();
  });
});

describe('documentTitle', () => {
  it('prefers the first level-1 heading and strips inline markup', () => {
    expect(documentTitle('intro\n\n# My **great** [doc](https://example.com) #\n\n## Next')).toBe('My great doc');
  });
  it('falls back to the first non-empty line, then to the given fallback', () => {
    expect(documentTitle('\n\n## Section only\ntext')).toBe('Section only');
    expect(documentTitle('plain first line\nsecond')).toBe('plain first line');
    expect(documentTitle('   \n  ', 'Untitled')).toBe('Untitled');
  });
});

describe('guessLanguage and standalonePage', () => {
  it('picks bn when most letters are Bengali', () => {
    expect(guessLanguage('আমি বাংলায় লিখি, a few words')).toBe('bn');
    expect(guessLanguage('Hello বাংলা world and more English')).toBe('en');
    expect(guessLanguage('')).toBe('en');
  });

  it('wraps body HTML in a complete page and escapes the title', () => {
    const page = standalonePage('<p>Hi</p>', 'A <b>&</b> title', 'bn');
    expect(page.startsWith('<!doctype html>')).toBe(true);
    expect(page).toContain('<html lang="bn">');
    expect(page).toContain('<meta charset="utf-8">');
    expect(page).toContain('<title>A &lt;b&gt;&amp;&lt;/b&gt; title</title>');
    expect(page).toContain('<body>\n<p>Hi</p>\n</body>');
  });
});
