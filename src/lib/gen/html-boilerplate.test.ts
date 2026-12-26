import { parse } from 'parse5';
import { describe, expect, it } from 'vitest';
import { addressProblem, buildHtml, COMMON_LANGUAGES, DEFAULT_HTML, describeLanguage, themeColorProblem, type HtmlConfig } from './html-boilerplate';

type Node = { nodeName: string; tagName?: string; childNodes?: Node[]; attrs?: Array<{ name: string; value: string }>; value?: string; content?: Node };
const walk = (n: Node, visit: (n: Node) => void): void => {
  visit(n);
  for (const c of n.childNodes ?? []) walk(c, visit);
};
const all = (root: Node, name: string): Node[] => {
  const out: Node[] = [];
  walk(root, (n) => {
    if (n.nodeName === name) out.push(n);
  });
  return out;
};
const attrOf = (n: Node | undefined, name: string): string | undefined => n?.attrs?.find((a) => a.name === name)?.value;
const textOf = (n: Node): string => (n.childNodes ?? []).map((c) => c.value ?? '').join('');
const read = (html: string): { doc: Node; errors: string[] } => {
  const errors: string[] = [];
  const doc = parse(html, { onParseError: (e) => errors.push(e.code) }) as unknown as Node;
  return { doc, errors };
};
const cfg = (patch: Partial<HtmlConfig> = {}): HtmlConfig => ({ ...DEFAULT_HTML, ...patch });
const good = (patch: Partial<HtmlConfig> = {}) => {
  const r = buildHtml(cfg(patch));
  expect(r.problems.filter((p) => p.level === 'error'), JSON.stringify(patch)).toEqual([]);
  expect(r.ok).toBe(true);
  return r;
};

describe('the default page', () => {
  it('is exactly this text', () => {
    expect(good().html).toBe(`<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>My new page</title>
    <meta name="description" content="A short description of this page.">
    <link rel="icon" href="/favicon.ico">
    <link rel="stylesheet" href="styles.css">
    <script src="main.js" defer></script>
  </head>
  <body>
    <a class="skip-link" href="#main">Skip to main content</a>
    <header>
      <p>Site name</p>
      <nav aria-label="Main">
        <ul>
          <li><a href="/">Home</a></li>
        </ul>
      </nav>
    </header>
    <main id="main">
      <h1>My new page</h1>
    </main>
    <footer>
      <p>Footer</p>
    </footer>
  </body>
</html>
`);
  });

  it('is read by an HTML parser without a single error and has the right shape', () => {
    const { doc, errors } = read(good().html);
    expect(errors).toEqual([]);
    const html = all(doc, 'html')[0];
    expect(attrOf(html, 'lang')).toBe('en');
    const head = all(doc, 'head')[0] as Node;
    const firstChild = (head.childNodes ?? []).find((c) => c.nodeName !== '#text');
    // the character set must be declared within the first 1024 bytes, so it comes first
    expect(firstChild?.nodeName).toBe('meta');
    expect(attrOf(firstChild, 'charset')).toBe('utf-8');
    expect(textOf(all(doc, 'title')[0] as Node)).toBe('My new page');
    expect(all(doc, 'h1')).toHaveLength(1);
    expect(all(doc, 'main')).toHaveLength(1);
    expect(attrOf(all(doc, 'main')[0], 'id')).toBe('main');
    expect(attrOf(all(doc, 'a')[0], 'href')).toBe('#main');
  });
});

describe('options', () => {
  it('leaves out what is switched off', () => {
    const html = good({ viewport: false, description: '', favicon: false, stylesheet: false, script: false, structure: 'minimal' }).html;
    expect(html).toBe(`<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <title>My new page</title>
  </head>
  <body>
    <h1>My new page</h1>
  </body>
</html>
`);
  });

  it('writes a module script without defer, and a classic script with it', () => {
    expect(good({ scriptKind: 'module' }).html).toContain('<script type="module" src="main.js"></script>');
    expect(good({ scriptKind: 'classic' }).html).toContain('<script src="main.js" defer></script>');
  });

  it('adds the type of an icon that is an SVG or a PNG', () => {
    expect(good({ faviconPath: '/icon.svg' }).html).toContain('<link rel="icon" href="/icon.svg" type="image/svg+xml">');
    expect(good({ faviconPath: '/icon.PNG?v=2' }).html).toContain('<link rel="icon" href="/icon.PNG?v=2" type="image/png">');
    expect(good({ faviconPath: '/favicon.ico' }).html).toContain('<link rel="icon" href="/favicon.ico">');
  });

  it('writes a theme colour when there is one', () => {
    expect(good({ themeColor: '#0f172a' }).html).toContain('<meta name="theme-color" content="#0f172a">');
    expect(good({ themeColor: '' }).html).not.toContain('theme-color');
  });

  it('indents with 4 spaces or tabs', () => {
    const four = good({ indent: '4' }).html.split('\n');
    expect(four[1]).toBe('<html lang="en">');
    expect(four[2]).toBe('    <head>');
    expect(four[3]).toBe('        <meta charset="utf-8">');
    const tabs = good({ indent: 'tab' }).html.split('\n');
    expect(tabs[2]).toBe('\t<head>');
    expect(tabs[3]).toBe('\t\t<meta charset="utf-8">');
    expect(good({ indent: 'tab' }).html).not.toMatch(/^ +\S/m);
  });

  it('ends with exactly one line break and has no carriage returns or trailing spaces', () => {
    const h = good().html;
    expect(h.endsWith('</html>\n')).toBe(true);
    expect(h.endsWith('\n\n')).toBe(false);
    expect(h).not.toMatch(/\r| +\n/);
  });

  it('warns without the viewport tag', () => {
    expect(buildHtml(cfg({ viewport: false })).problems.some((p) => p.level === 'warning' && /shrunken desktop page/.test(p.message))).toBe(true);
  });

  it('warns about an http address and about a long title, and normalises line breaks', () => {
    expect(buildHtml(cfg({ stylesheetPath: 'http://example.com/a.css' })).problems.some((p) => p.level === 'warning' && /blocked on pages that are served over https/.test(p.message))).toBe(true);
    expect(buildHtml(cfg({ title: 'x'.repeat(71) })).problems.some((p) => /long title/.test(p.message))).toBe(true);
    const r = buildHtml(cfg({ title: '  A\n  B  \t C ', description: 'one\ntwo' }));
    expect(r.html).toContain('<title>A B C</title>');
    expect(r.html).toContain('content="one two"');
    expect(r.problems.filter((p) => p.level === 'info').length).toBeGreaterThanOrEqual(2);
  });
});

describe('language and direction', () => {
  const rtl = ['ar', 'ar-EG', 'he', 'iw', 'fa', 'fa-IR', 'ur', 'ps', 'sd', 'ug', 'yi', 'dv', 'ckb', 'ku-Arab', 'az-Arab', 'pa-Arab', 'ks'];
  const ltr = ['en', 'en-US', 'bn', 'bn-BD', 'hi', 'es', 'zh-Hant', 'zh-Hans', 'ku', 'ja', 'ko', 'ru', 'tr', 'pa', 'az', 'de-CH', 'sr-Latn', 'uz-Latn'];
  it('knows which languages are written right to left', () => {
    for (const l of rtl) expect(describeLanguage(l).rtl, l).toBe(true);
    for (const l of ltr) expect(describeLanguage(l).rtl, l).toBe(false);
  });
  it('writes dir="rtl" for them and nothing for the others when direction is automatic', () => {
    for (const l of ['ar', 'he', 'fa', 'ur']) {
      const r = good({ lang: l });
      expect(r.dirAttribute).toBe('rtl');
      expect(r.html).toContain(`<html lang="${describeLanguage(l).tag}" dir="rtl">`);
    }
    for (const l of ['en', 'bn', 'hi']) {
      const r = good({ lang: l });
      expect(r.dirAttribute).toBeNull();
      expect(r.html).not.toContain('dir=');
    }
  });
  it('an explicit direction is always written, with a warning when it disagrees with the language', () => {
    const forced = buildHtml(cfg({ lang: 'en', dir: 'rtl' }));
    expect(forced.html).toContain('<html lang="en" dir="rtl">');
    expect(forced.problems.some((p) => p.level === 'warning' && /normally written left to right/.test(p.message))).toBe(true);
    const wrong = buildHtml(cfg({ lang: 'ar', dir: 'ltr' }));
    expect(wrong.html).toContain('dir="ltr"');
    expect(wrong.problems.some((p) => p.level === 'warning' && /normally written right to left/.test(p.message))).toBe(true);
    const same = buildHtml(cfg({ lang: 'en', dir: 'ltr' }));
    expect(same.html).toContain('dir="ltr"');
    expect(same.problems.some((p) => p.level === 'warning')).toBe(false);
  });
  it('writes the tag in canonical case and says so', () => {
    const r = buildHtml(cfg({ lang: ' en-us ' }));
    expect(r.html).toContain('<html lang="en-US">');
    expect(r.problems.some((p) => /standard form: en-US/.test(p.message))).toBe(true);
    expect(buildHtml(cfg({ lang: 'ZH-hant-tw' })).html).toContain('lang="zh-Hant-TW"');
  });
  it('names the language', () => {
    expect(describeLanguage('en').name).toBe('English');
    expect(describeLanguage('bn').name).toBe('Bangla');
    expect(describeLanguage('bn', 'bn').name).toBe('বাংলা');
    expect(describeLanguage('ar').name).toBe('Arabic');
  });
  it('explains every kind of bad tag', () => {
    expect(describeLanguage('').problem).toMatch(/Set the page language/);
    expect(describeLanguage('   ').problem).toMatch(/Set the page language/);
    expect(describeLanguage('en_US').problem).toMatch(/underscore.*en-US/);
    expect(describeLanguage('english').problem).toMatch(/is the name of a language.*here en\./);
    expect(describeLanguage('Bengali').problem).toMatch(/here bn\./);
    expect(describeLanguage('Portuguese').problem).toMatch(/here pt\./);
    expect(describeLanguage('klingon').problem).toMatch(/looks like the name of a language.*two or three letters/);
    expect(describeLanguage('klingonese').problem).toMatch(/not a valid language tag/);
    for (const bad of ['english', 'e', '1', 'en-', '-en', 'en--US', 'en US', 'en-US-', 'x-private', 'a'.repeat(20), 'en"><script>', '<b>', 'en-12345678901']) {
      const r = describeLanguage(bad);
      expect(r.tag, JSON.stringify(bad)).toBeNull();
      expect(r.problem, JSON.stringify(bad)).toBeTruthy();
    }
  });
  it('warns about a well-formed code that no language uses', () => {
    const r = buildHtml(cfg({ lang: 'zz' }));
    expect(r.ok).toBe(true);
    expect(r.problems.some((p) => p.level === 'warning' && /does not recognise “zz”/.test(p.message))).toBe(true);
  });
  it('every common choice is accepted and known', () => {
    for (const l of COMMON_LANGUAGES) {
      const info = describeLanguage(l);
      expect(info.problem, l).toBeNull();
      expect(info.name, l).toBeTruthy();
      expect(info.tag, l).toBe(l);
    }
  });
});

describe('addresses', () => {
  it('accepts relative paths and http(s) addresses', () => {
    for (const ok of ['styles.css', '/css/site.css', './a/b.js', '../x.js', 'https://cdn.example.com/a.css?v=1#x', 'http://example.com/a.css', '//cdn.example.com/a.js', 'a%20b.css', 'file-name_v2.min.css']) expect(addressProblem('x', ok), ok).toBeNull();
  });
  it('refuses everything that could leave the attribute or run code', () => {
    for (const bad of ['', '  ', 'a b.css', 'a"b.css', "a'b.css", 'a<b.css', 'a>b.css', 'a`b.css', 'a\\b.css', 'a\nb.css', 'a\tb.css', 'javascript:alert(1)', 'JaVaScRiPt:alert(1)', 'data:text/css,a{}', 'file:///etc/passwd', 'vbscript:x', 'ftp://x/y.css', '\u0000x']) {
      expect(addressProblem('Style sheet', bad), JSON.stringify(bad)).not.toBeNull();
    }
    expect(addressProblem('Style sheet', 'x'.repeat(2001))).toMatch(/longer than 2,000/);
    expect(addressProblem('Script', 'a b.js')).toMatch(/^Script: the address contains a space/);
    expect(addressProblem('Script', 'javascript:1')).toMatch(/not “javascript:”/);
  });
  it('a bad address is an error and stops the file', () => {
    const r = buildHtml(cfg({ scriptPath: 'javascript:alert(1)' }));
    expect(r.ok).toBe(false);
    expect(r.html).toBe('');
    expect(r.problems[0]?.message).toMatch(/Script/);
  });
  it('an address of a part that is switched off is not checked', () => {
    expect(buildHtml(cfg({ script: false, scriptPath: 'javascript:1' })).ok).toBe(true);
  });
  it('theme colours', () => {
    for (const ok of ['', '#fff', '#FFF', '#0f172a', '#0f172aff', '#abcd']) expect(themeColorProblem(ok), ok).toBeNull();
    for (const bad of ['red', '#12', '#12345', '0f172a', '#ggg', 'rgb(0,0,0)', '#fff;"><script>']) expect(themeColorProblem(bad), bad).not.toBeNull();
    expect(buildHtml(cfg({ themeColor: 'red' })).ok).toBe(false);
  });
});

describe('what a visitor types cannot break out of the page', () => {
  const evil = [
    '</title><script>alert(1)</script>',
    '"><script>alert(1)</script>',
    "'><img src=x onerror=alert(1)>",
    '<!-- ',
    '&amp; &lt; &#x3c;script&#x3e;',
    '"onload="alert(1)',
    '</h1><h1>second</h1>'
  ];
  it('title and description round-trip through a real parser as plain text', () => {
    for (const text of evil) {
      const r = good({ title: text, description: text });
      const { doc, errors } = read(r.html);
      expect(errors, text).toEqual([]);
      expect(all(doc, 'script').map((s) => attrOf(s, 'src')).filter(Boolean)).toEqual(['main.js']);
      expect(all(doc, 'img'), text).toHaveLength(0);
      expect(all(doc, 'h1'), text).toHaveLength(1);
      const shown = text.replace(/\s+/g, ' ').trim();
      expect(textOf(all(doc, 'title')[0] as Node), text).toBe(shown);
      expect(textOf(all(doc, 'h1')[0] as Node), text).toBe(shown);
      const description = all(doc, 'meta').find((m) => attrOf(m, 'name') === 'description');
      expect(attrOf(description, 'content'), text).toBe(shown);
    }
  });
  it('an address cannot add attributes', () => {
    for (const path of ['a.css" onload="x', "a.css' onload='x", 'a.css><script>x</script>']) {
      const r = buildHtml(cfg({ stylesheetPath: path }));
      expect(r.ok).toBe(false);
    }
  });
  it('the language cannot add attributes', () => {
    expect(buildHtml(cfg({ lang: 'en" onload="x' })).ok).toBe(false);
  });
  it('the title is required', () => {
    for (const t of ['', '   ', '\n\t']) {
      const r = buildHtml(cfg({ title: t }));
      expect(r.ok).toBe(false);
      expect(r.problems[0]?.message).toMatch(/needs a title/);
    }
  });
});

describe('every kind of output is valid', () => {
  it('parses without an error and keeps its structure, across the whole option grid', () => {
    let count = 0;
    for (const viewport of [true, false])
      for (const description of ['', 'About "this" & that'])
        for (const themeColor of ['', '#123456'])
          for (const favicon of [true, false])
            for (const stylesheet of [true, false])
              for (const script of [true, false])
                for (const scriptKind of ['classic', 'module'] as const)
                  for (const structure of ['minimal', 'semantic'] as const)
                    for (const indent of ['2', '4', 'tab'] as const)
                      for (const lang of ['en', 'ar', 'bn-BD']) {
                        const c = cfg({ viewport, description, themeColor, favicon, stylesheet, script, scriptKind, structure, indent, lang, title: 'Tom & Jerry <3 "quotes"' });
                        const r = buildHtml(c);
                        expect(r.ok).toBe(true);
                        const { doc, errors } = read(r.html);
                        expect(errors, JSON.stringify(c)).toEqual([]);
                        expect(all(doc, 'link').length).toBe((favicon ? 1 : 0) + (stylesheet ? 1 : 0));
                        expect(all(doc, 'script').length).toBe(script ? 1 : 0);
                        expect(all(doc, 'h1')).toHaveLength(1);
                        expect(textOf(all(doc, 'title')[0] as Node)).toBe('Tom & Jerry <3 "quotes"');
                        // landmarks
                        expect(all(doc, 'main').length).toBe(structure === 'semantic' ? 1 : 0);
                        // ids are unique and the skip link points at one that exists
                        const ids: string[] = [];
                        walk(doc, (n) => {
                          const id = attrOf(n, 'id');
                          if (id) ids.push(id);
                        });
                        expect(new Set(ids).size).toBe(ids.length);
                        for (const a of all(doc, 'a')) {
                          const href = attrOf(a, 'href') ?? '';
                          if (href.startsWith('#')) expect(ids).toContain(href.slice(1));
                        }
                        count++;
                      }
    expect(count).toBe(2 * 2 * 2 * 2 * 2 * 2 * 2 * 2 * 3 * 3);
  });
});
