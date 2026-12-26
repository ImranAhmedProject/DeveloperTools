import type { ToolMeta } from './types';

/** Tool metadata: CSS snippet, robots.txt, sitemap, HTML / CSS reset / JS boilerplate. One object per tool; see docs/ADDING-TOOLS.md. */

const RFC_9309 = { label: 'RFC 9309 — Robots Exclusion Protocol', url: 'https://datatracker.ietf.org/doc/html/rfc9309', kind: 'spec' } as const;
const GOOGLE_ROBOTS = { label: 'Google — How Google interprets the robots.txt specification', url: 'https://developers.google.com/crawling/docs/robots-txt/robots-txt-spec', kind: 'official' } as const;
const GOOGLE_CRAWLERS = { label: 'Google — Common crawlers and their robots.txt tokens (including Google-Extended)', url: 'https://developers.google.com/crawling/docs/crawlers-fetchers/google-common-crawlers', kind: 'official' } as const;
const OPENAI_BOTS = { label: 'OpenAI — Overview of OpenAI crawlers (GPTBot, OAI-SearchBot, ChatGPT-User)', url: 'https://developers.openai.com/api/docs/bots', kind: 'official' } as const;
const ANTHROPIC_CRAWLER = { label: 'Anthropic — Does Anthropic crawl data from the web, and how can site owners block the crawler?', url: 'https://support.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler', kind: 'official' } as const;
const COMMON_CRAWL = { label: 'Common Crawl — CCBot', url: 'https://commoncrawl.org/ccbot', kind: 'official' } as const;
const SITEMAPS_PROTOCOL = { label: 'sitemaps.org — Sitemaps XML format', url: 'https://www.sitemaps.org/protocol.php', kind: 'spec' } as const;
const GOOGLE_BUILD_SITEMAP = { label: 'Google — Build and submit a sitemap', url: 'https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap', kind: 'official' } as const;
const GOOGLE_LARGE_SITEMAPS = { label: 'Google — Manage your sitemaps with a sitemap index file', url: 'https://developers.google.com/search/docs/crawling-indexing/sitemaps/large-sitemaps', kind: 'official' } as const;

const MDN_BOX_SIZING = { label: 'MDN — box-sizing', url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/box-sizing', kind: 'reference' } as const;
const MDN_LAYER = { label: 'MDN — @layer', url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/%40layer', kind: 'reference' } as const;
const MDN_TEXT_WRAP = { label: 'MDN — text-wrap', url: 'https://developer.mozilla.org/docs/Web/CSS/text-wrap', kind: 'reference' } as const;
const MDN_TEXT_SIZE_ADJUST = { label: 'MDN — text-size-adjust', url: 'https://developer.mozilla.org/en-US/docs/web/css/text-size-adjust', kind: 'reference' } as const;
const MDN_REDUCED_MOTION = { label: 'MDN — prefers-reduced-motion', url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion', kind: 'reference' } as const;
const ANDY_BELL_RESET = { label: 'Andy Bell — A (more) Modern CSS Reset (a personal reset, with the reasoning behind each rule)', url: 'https://piccalil.li/blog/a-modern-css-reset', kind: 'reference' } as const;
const OHARA_LISTS = { label: 'Scott O’Hara — Lists and Safari (why list-style: none can remove list semantics)', url: 'https://www.scottohara.me/blog/2019/01/12/lists-and-safari.html', kind: 'reference' } as const;
const WEBKIT_LIST_BUG = { label: 'WebKit bug 226918 — CSS list-style influences role/semantics (closed as intended behaviour)', url: 'https://bugs.webkit.org/show_bug.cgi?id=226918', kind: 'reference' } as const;
const SIZE_ADJUST_SPEC = { label: 'CSS Mobile Text Size Adjustment Module Level 1 (draft)', url: 'https://drafts.csswg.org/css-size-adjust/', kind: 'spec' } as const;

const MDN_LANG = { label: 'MDN — the lang global attribute', url: 'https://developer.mozilla.org/docs/Web/HTML/Reference/Global_attributes/lang', kind: 'reference' } as const;
const RFC_5646 = { label: 'RFC 5646 (BCP 47) — Tags for Identifying Languages', url: 'https://datatracker.ietf.org/doc/html/rfc5646', kind: 'spec' } as const;
const W3C_LANGUAGE_TAGS = { label: 'W3C Internationalization — Language tags in HTML and XML', url: 'https://www.w3.org/international/articles/language-tags', kind: 'official' } as const;
const W3C_RTL = { label: 'W3C Internationalization — Structural markup and right-to-left text in HTML', url: 'https://www.w3.org/International/questions/qa-html-dir.en.html', kind: 'official' } as const;
const MDN_VIEWPORT = { label: 'MDN — Viewport meta element', url: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Guides/Viewport_meta_element', kind: 'reference' } as const;
const MDN_THEME_COLOR = { label: 'MDN — <meta name="theme-color"> (limited availability)', url: 'https://developer.mozilla.org/docs/Web/HTML/Element/meta/name/theme-color', kind: 'reference' } as const;
const MDN_SCRIPT = { label: 'MDN — the script element (async, defer and modules)', url: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/script', kind: 'reference' } as const;
const MDN_QUIRKS = { label: 'MDN — Quirks mode and standards mode (why the doctype comes first)', url: 'https://developer.mozilla.org/docs/Web/HTML/Quirks_Mode_and_Standards_Mode', kind: 'reference' } as const;
const WEBAIM_SKIP = { label: 'WebAIM — Skip navigation links', url: 'https://webaim.org/techniques/skipnav/', kind: 'reference' } as const;
const HTML_SCRIPTING = { label: 'HTML Standard — Scripting (script element)', url: 'https://html.spec.whatwg.org/multipage/scripting.html', kind: 'spec' } as const;

const MDN_CUSTOM_ELEMENTS = { label: 'MDN — Using custom elements', url: 'https://developer.mozilla.org/en-US/docs/Web/API/Web_components/Using_custom_elements', kind: 'reference' } as const;
const MDN_SHADOW_DOM = { label: 'MDN — Using shadow DOM', url: 'https://developer.mozilla.org/en-US/docs/Web/API/Web_components/Using_shadow_DOM', kind: 'reference' } as const;
const MDN_USING_FETCH = { label: 'MDN — Using the Fetch API (a 404 or 500 answer does not reject the promise)', url: 'https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API/Using_Fetch', kind: 'reference' } as const;
const MDN_ABORT_TIMEOUT = { label: 'MDN — AbortSignal.timeout()', url: 'https://developer.mozilla.org/en-US/docs/Web/API/AbortSignal/timeout_static', kind: 'reference' } as const;
const MDN_DOMCONTENTLOADED = { label: 'MDN — The DOMContentLoaded event (and why to check readyState first)', url: 'https://developer.mozilla.org/en-US/docs/Web/API/Document/DOMContentLoaded_event', kind: 'reference' } as const;
const MDN_JS_MODULES = { label: 'MDN — JavaScript modules', url: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Modules', kind: 'reference' } as const;
const MDN_STRICT_MODE = { label: 'MDN — Strict mode', url: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Strict_mode', kind: 'reference' } as const;
const NODE_PARSE_ARGS = { label: 'Node.js — util.parseArgs()', url: 'https://nodejs.org/api/util.html', kind: 'official' } as const;
const NODE_TEST = { label: 'Node.js — Test runner (node:test)', url: 'https://nodejs.org/api/test.html', kind: 'official' } as const;
const NODE_HTTP = { label: 'Node.js — HTTP (server.close and closeIdleConnections)', url: 'https://nodejs.org/api/http.html', kind: 'official' } as const;
const NODE_PACKAGES = { label: 'Node.js — Packages (how Node decides between ES modules and CommonJS)', url: 'https://nodejs.org/api/packages.html', kind: 'official' } as const;
const TS_CHECK_JS = { label: 'TypeScript — Type checking JavaScript files', url: 'https://www.typescriptlang.org/docs/handbook/type-checking-javascript-files.html', kind: 'official' } as const;
const RFC_9110 = { label: 'RFC 9110 — HTTP Semantics (section 9.2: safe and idempotent methods)', url: 'https://www.rfc-editor.org/info/rfc9110/', kind: 'spec' } as const;

const A11Y_HIDE_CONTENT = { label: 'The A11Y Project — How to hide content (the visually hidden pattern)', url: 'https://www.a11yproject.com/posts/how-to-hide-content/', kind: 'reference' } as const;
const A11Y_OUTLINES = { label: 'The A11Y Project — Never remove CSS outlines', url: 'https://www.a11yproject.com/posts/never-remove-css-outlines/', kind: 'reference' } as const;
const MDN_FOCUS_VISIBLE = { label: 'MDN — :focus-visible', url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Selectors/:focus-visible', kind: 'reference' } as const;
const WCAG_FOCUS_VISIBLE = { label: 'W3C — Understanding Success Criterion 2.4.7: Focus Visible', url: 'https://www.w3.org/WAI/WCAG22/Understanding/focus-visible.html', kind: 'official' } as const;
const WCAG_NON_TEXT_CONTRAST = { label: 'W3C — Understanding Success Criterion 1.4.11: Non-text Contrast', url: 'https://www.w3.org/WAI/WCAG21/Understanding/non-text-contrast.html', kind: 'official' } as const;
const MDN_COLOR_SCHEME = { label: 'MDN — color-scheme (it changes the browser’s own parts: canvas, scrollbars, form controls)', url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/color-scheme', kind: 'reference' } as const;
const MDN_PREFERS_COLOR_SCHEME = { label: 'MDN — prefers-color-scheme', url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-color-scheme', kind: 'reference' } as const;
const MDN_ASPECT_RATIO = { label: 'MDN — aspect-ratio', url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/aspect-ratio', kind: 'reference' } as const;
const MDN_SCROLL_PADDING = { label: 'MDN — scroll-padding', url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/scroll-padding', kind: 'reference' } as const;
const MDN_SCROLL_BEHAVIOR = { label: 'MDN — scroll-behavior', url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/scroll-behavior', kind: 'reference' } as const;
const MDN_LINE_CLAMP = { label: 'MDN — line-clamp (the standard version of -webkit-line-clamp)', url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/line-clamp', kind: 'reference' } as const;
const MDN_BREAK_INSIDE = { label: 'MDN — break-inside', url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/break-inside', kind: 'reference' } as const;
const MDN_LOGICAL = { label: 'MDN — Basic concepts of logical properties and values (inline-size, margin-inline)', url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Logical_properties_and_values/Basic_concepts', kind: 'reference' } as const;

export const generatorsFilesTools: ToolMeta[] = [
  {
    slug: 'robots-txt-generator',
    category: 'generators',
    title: { en: 'Robots.txt Generator', bn: 'Robots.txt Generator' },
    description: {
      en: 'Build a robots.txt file with allow and disallow rules, crawler groups, sitemaps and a checklist of AI crawlers to block. Then test any address against the rules to see which one decides.',
      bn: 'allow ও disallow নিয়ম, ক্রলার গ্রুপ, সাইটম্যাপ এবং বন্ধ করার মতো এআই ক্রলারের তালিকা দিয়ে robots.txt ফাইল বানান। তারপর যেকোনো ঠিকানা পরীক্ষা করে দেখুন কোন নিয়ম সিদ্ধান্ত নিচ্ছে।'
    },
    keywords: ['robots.txt generator', 'robots txt', 'robots.txt', 'disallow', 'block crawlers', 'block ai crawlers', 'gptbot', 'claudebot', 'crawl delay', 'user-agent', 'search engine crawlers', 'robots exclusion protocol', 'robots.txt tester'],
    icon: 'shield-check',
    related: ['sitemap-generator', 'url-parser', 'http-status-codes', 'meta-tag-generator'],
    guide: {
      en: {
        how: [
          'Start from a preset such as **Allow everything**, or type the paths crawlers should stay out of under **Disallow** (one per line, each starting with `/`). Add exceptions under **Allow**.',
          'Tick the **AI crawlers** you want to keep out. Each one gets `Disallow: /`. Add a **crawler group** if one crawler, for example `Googlebot-Image`, needs different rules.',
          'Add your **Sitemap** addresses. Anything shown under **Fix this first** has to be corrected before the file appears.',
          'Press **Copy** or **Download**, save the file as `robots.txt` and upload it to the root of your site, so that it opens at `https://your-domain/robots.txt`.',
          'Use **Try a URL** to check addresses. It reads the generated file the way a crawler does and shows which rule decides.'
        ],
        tips: [
          'The most specific rule wins, meaning the longest matching path. When an Allow and a Disallow are equally specific, Allow wins. The order of the lines does not change the result. The tool writes Allow lines first because that is also the safest order for older crawlers that read from the top.',
          '`*` matches any run of characters and `$` at the end means “exactly this address”. `/*.pdf$` blocks every PDF; `/*?sessionid=` blocks addresses that carry that query parameter. Paths are case-sensitive.',
          'A crawler that has its own group ignores the `User-agent: *` group completely. If you give `Googlebot` its own group, repeat any rule you still want for it.',
          'Leave **Disallow** empty to allow everything. The tool then writes `Allow: /`, which says the same thing more clearly than an empty `Disallow:` line.'
        ],
        limits: [
          'robots.txt is a request. Crawlers that follow the standard obey it; others do not. It is also public, so never list addresses you want to keep secret. Use a login or other access control for that.',
          'Blocking crawling does not remove a page from search results. A blocked address can still be listed if other sites link to it. To keep a page out of search results, let crawlers fetch it and mark it `noindex`, or protect it with a login.',
          'Crawl-delay is not part of the standard. Google ignores it, and Anthropic documents support for it. For other crawlers, check their own documentation.',
          'The AI crawler names and descriptions come from each company’s documentation as checked in December 2026. Companies add and rename crawlers, and some requests made on a person’s behalf, such as ChatGPT-User, may not follow robots.txt at all according to OpenAI. Check the linked pages before relying on the list.',
          'Crawlers are only required to read the first 500 KiB of the file, and changes can take time to be noticed; OpenAI says its search systems can take about 24 hours to adjust after an update.',
          'The tool writes the standard fields (`User-agent`, `Allow`, `Disallow`, `Sitemap`) plus the optional `Crawl-delay`. It does not write extensions such as `Host` or `Clean-param`. Everything runs in your browser.'
        ],
        faq: [
          { q: 'Where do I put the robots.txt file?', a: 'At the root of the host, so that it opens at `https://example.com/robots.txt`. Each host, including every subdomain, needs its own file. A file inside a folder, such as `/blog/robots.txt`, is not used.' },
          { q: 'Should I block my CSS and JavaScript files?', a: 'Usually not. Crawlers that render pages need those files to see the page the way visitors do. The tool warns you when a rule looks like it blocks assets.' },
          { q: 'Why does the crawler ignore the rules I wrote for all crawlers?', a: 'Because it has its own group. A crawler follows the group that names it and ignores the `User-agent: *` group entirely. Groups that name the same crawler are combined. Use **Try a URL** with that crawler’s name to see the result.' },
          { q: 'What does an empty Disallow line mean?', a: 'It means nothing is disallowed, so everything is allowed. It is easy to misread, which is why this tool writes `Allow: /` instead.' },
          { q: 'Does robots.txt stop AI companies from using my content?', a: 'It asks the crawlers named in the file not to crawl your site. It only works for crawlers that honour it, and it does not remove anything already collected. Each company documents which of its crawlers obey robots.txt; the links below lead to those pages.' },
          { q: 'How do I block one kind of file or one query parameter?', a: 'Use the wildcard characters. `Disallow: /*.pdf$` blocks addresses that end in .pdf, and `Disallow: /*?sessionid=` blocks addresses that contain that parameter. Test your pattern with **Try a URL**.' }
        ],
        learnMore: [RFC_9309, GOOGLE_ROBOTS, OPENAI_BOTS, ANTHROPIC_CRAWLER, GOOGLE_CRAWLERS, COMMON_CRAWL]
      }
    }
  },
  {
    slug: 'sitemap-generator',
    category: 'generators',
    title: { en: 'XML Sitemap Generator', bn: 'XML Sitemap Generator' },
    description: {
      en: 'Turn a list of addresses or paths into a valid XML sitemap or sitemap index. Dates, change frequency and priority are optional; addresses are escaped, de-duplicated and checked against the protocol limits.',
      bn: 'ঠিকানা বা পাথের তালিকা থেকে বৈধ XML sitemap বা sitemap index বানান। তারিখ, পরিবর্তনের হার ও অগ্রাধিকার ঐচ্ছিক; ঠিকানা escape, ডুপ্লিকেট বাদ এবং প্রোটোকলের সীমার সঙ্গে মিলিয়ে দেখা হয়।'
    },
    keywords: ['sitemap generator', 'xml sitemap', 'sitemap.xml', 'sitemap index', 'sitemap maker', 'lastmod', 'changefreq', 'priority', 'submit sitemap', 'seo sitemap', 'sitemaps.org'],
    icon: 'map',
    related: ['robots-txt-generator', 'xml-formatter', 'url-parser', 'meta-tag-generator'],
    guide: {
      en: {
        how: [
          'Choose **Sitemap** to list pages, or **Sitemap index** to list several sitemap files.',
          'Type your **Site address** (for example `https://example.com`). Then list one address per line, either complete or as a path such as `/about`, which is joined to the site address.',
          'Optionally add a date after an address, separated by a space, for example `/blog/post 2026-12-01`. Dates must be real: `YYYY-MM-DD`, or a full date and time such as `2026-12-01T08:30:00+06:00`. Lines starting with `#` are comments.',
          'Set a **Default date** for lines without one, and choose a change frequency or priority only if you want them in the file. Fix anything under **Fix this first**.',
          'Press **Copy** or **Download**, save the file as `sitemap.xml`, upload it to your site and add `Sitemap: https://your-domain/sitemap.xml` to your robots.txt.'
        ],
        tips: [
          'Google says it ignores `changefreq` and `priority`, and uses `lastmod` only if it is consistently and verifiably accurate. Leave the first two off, and give `lastmod` only the date a page really last changed in a meaningful way.',
          'Put the file at the root of your site. Unless you submit it through Search Console, a sitemap only affects addresses below the folder it sits in.',
          'Addresses are written as a browser would write them: lower-case host, no default port, spaces and non-Latin characters percent-encoded, and `#` fragments removed.',
          'More than 50,000 addresses, or a file over 50 MB? Split the list into several sitemaps and list them in a **Sitemap index**.'
        ],
        limits: [
          'A sitemap can list at most 50,000 addresses and be at most 50 MB (52,428,800 bytes) uncompressed. Each address must be shorter than 2,048 characters. A sitemap index can list at most 50,000 sitemaps.',
          'Every address must use the same host and protocol as the sitemap file itself; the tool warns when your list mixes hosts or http and https.',
          'This tool writes the basic format only. It does not write image, video, news or alternate-language extensions, and it does not compress the file. Search engines accept a gzip-compressed sitemap if you compress it yourself.',
          'A sitemap is a hint to search engines. Listing a page does not guarantee that it is crawled or indexed.',
          'Everything runs in your browser; your list is not sent anywhere.'
        ],
        faq: [
          { q: 'What is the difference between a sitemap and a sitemap index?', a: 'A sitemap lists pages. A sitemap index lists sitemap files, so a very large site can be split into several files and still be submitted through one address.' },
          { q: 'Do I need lastmod, changefreq and priority?', a: 'No. Only the address is required. Google ignores changefreq and priority. Add lastmod only if you can keep it accurate.' },
          { q: 'Why was part of my address removed?', a: 'Everything after `#` is a fragment that crawlers ignore, so it is removed and the tool says so. Two addresses that differ only by the fragment count as one.' },
          { q: 'Why does it say a path needs a site address?', a: 'A line such as `/about` is not a complete address. Fill in the **Site address** so the tool can complete it, or write the full address on that line.' }
        ],
        learnMore: [SITEMAPS_PROTOCOL, GOOGLE_BUILD_SITEMAP, GOOGLE_LARGE_SITEMAPS]
      }
    }
  },
  {
    slug: 'css-reset-generator',
    category: 'generators',
    title: { en: 'CSS Reset Generator', bn: 'CSS Reset Generator' },
    description: {
      en: 'Build a CSS reset from presets and switches: box-sizing, margins, lists, media, form fonts, the hidden attribute, reduced motion. Optional @layer, comments and minify, with a before-and-after preview.',
      bn: 'প্রিসেট ও সুইচ থেকে CSS reset বানান: box-sizing, মার্জিন, তালিকা, মিডিয়া, ফর্মের ফন্ট, hidden অ্যাট্রিবিউট, কম নড়াচড়া। চাইলে @layer, মন্তব্য ও মিনিফাই, সঙ্গে আগে-পরে প্রিভিউ।'
    },
    keywords: ['css reset', 'css reset generator', 'modern css reset', 'reset.css', 'normalize css', 'box-sizing border-box', 'remove margins', 'css layer', '@layer', 'prefers-reduced-motion', 'default browser styles', 'minify css'],
    icon: 'eraser',
    related: ['css-snippet-generator', 'css-formatter', 'css-minifier', 'html-boilerplate-generator'],
    guide: {
      en: {
        how: [
          'Pick a preset, **Modern**, **Minimal** or **Classic**, or switch single parts on and off. Under each switch the tool says in one sentence what the rule does, and warns you when a rule has a price.',
          'Look at the **Preview**. The left frame shows a sample page with the browser’s own styles, the right frame the same page with your reset. Watch the blue box (it fits its container only with border-box sizing), the long word, the lists, the wide image and the red dashed box that should disappear.',
          'Under **Output** choose whether to wrap the reset in a cascade layer, keep the explaining comments, or minify it.',
          'Press **Copy** or **Download** to get `reset.css`.',
          'Load it **before** your own style sheets: `<link rel="stylesheet" href="reset.css">` above your other `<link>` elements, or paste it at the top of your main CSS file.'
        ],
        tips: [
          'A reset does not design anything. After **Remove default margins**, paragraphs, headings and lists touch each other until you add spacing of your own, and after **Plain headings** every heading looks like body text.',
          'The cascade layer makes your own CSS win without specificity tricks: anything outside a layer beats anything inside one. If you use several layers, list their order once at the top of your CSS, for example `@layer reset, base, components;`.',
          '“Only lists marked role="list"” removes bullets from the lists that you mark and leaves ordinary lists in articles alone. Mark navigation menus and other bullet-free lists with `role="list"`.',
          'Fewer rules is better. If you only want predictable sizing and no default margins, the **Minimal** preset is two rules.'
        ],
        limits: [
          'A reset removes browser defaults so that you start blank. It does not fix browser bugs, and today’s browsers agree on most defaults anyway.',
          '**Remove default margins** uses `* { margin: 0 }`, which also reaches elements you did not think of, such as `hr`, `pre`, `dialog` and the inside of third-party widgets that are not in an iframe.',
          '`text-wrap: balance` works in current Chrome, Edge, Firefox and Safari. `text-wrap: pretty` is not supported in every browser: caniuse showed Chromium browsers and Safari 26 but not Firefox when this guide was written. Browsers that do not know a value ignore the line.',
          '`text-size-adjust` is not part of the common baseline of browsers (MDN lists it as limited availability), and the two macOS font-smoothing properties are not standard. Browsers that do not know them ignore them.',
          'The reduced-motion rule only changes CSS animations and transitions. Animations started by JavaScript, and animations that carry meaning (such as a progress indicator), need their own check. The hidden rule uses `!important` on purpose.',
          'The preview is one ordinary sample page, shown in a sandboxed frame. Always look at your own pages as well.'
        ],
        faq: [
          { q: 'What is the difference between a reset and normalize.css?', a: 'A reset strips the browser’s default styles so that you start from a blank page. A normalize style sheet keeps the useful defaults and only evens out the differences between browsers. This tool writes a reset, and you decide which parts it contains.' },
          { q: 'Why does the list rule only touch lists marked role="list"?', a: 'WebKit decides that a list with `list-style: none` is probably not a real list, and Safari with VoiceOver then stops announcing it as one. WebKit treats this as intended behaviour. Adding `role="list"` to the lists you style that way keeps the semantics. The tool also offers to reset every list, with a note about this.' },
          { q: 'Why wrap the reset in @layer?', a: 'Styles inside a layer lose against every style outside a layer, whatever their specificity. That means you never have to write a stronger selector to override the reset. The price is that browsers older than 2022 skip the whole block.' },
          { q: 'Do I need this with Tailwind CSS or Bootstrap?', a: 'Usually not. Such frameworks ship their own base styles (Tailwind calls them Preflight, Bootstrap calls them Reboot), and a second reset on top can undo choices the framework made.' }
        ],
        learnMore: [MDN_BOX_SIZING, MDN_LAYER, MDN_TEXT_WRAP, MDN_TEXT_SIZE_ADJUST, SIZE_ADJUST_SPEC, MDN_REDUCED_MOTION, ANDY_BELL_RESET, OHARA_LISTS, WEBKIT_LIST_BUG]
      }
    }
  },
  {
    slug: 'html-boilerplate-generator',
    category: 'generators',
    title: { en: 'HTML Boilerplate Generator', bn: 'HTML Boilerplate Generator' },
    description: {
      en: 'Generate a clean HTML5 starter page: doctype, language and text direction, viewport, title, description, favicon, style sheet and script links, and an optional semantic layout with a skip link.',
      bn: 'একটি পরিষ্কার HTML5 স্টার্টার পাতা বানান: doctype, ভাষা ও লেখার দিক, viewport, শিরোনাম, বিবরণ, favicon, স্টাইল-শিট ও স্ক্রিপ্টের লিংক, আর চাইলে স্কিপ লিংকসহ অর্থবহ গড়ন।'
    },
    keywords: ['html boilerplate', 'html5 boilerplate', 'html template', 'html starter', 'html skeleton', 'index.html generator', 'doctype', 'lang attribute', 'viewport meta tag', 'rtl html', 'dir rtl', 'semantic html', 'skip link'],
    icon: 'file-code',
    related: ['css-reset-generator', 'css-snippet-generator', 'meta-tag-generator', 'open-graph-generator', 'favicon-generator', 'html-formatter'],
    guide: {
      en: {
        how: [
          'Type the page **Title** and choose the **Language** of the text. Start typing a code such as `en`, `bn` or `ar`, or pick one from the list. The tool shows the language’s name under the box, so you can see that the code means what you meant.',
          'Set the **Text direction**. **Automatic** adds `dir="rtl"` for languages that are written right to left, such as Arabic, Hebrew, Persian and Urdu, and nothing for the others.',
          'Under **What the page links to**, switch on the favicon, the style sheet and the script you need, and write each address the way the page will find the file, for example `styles.css` or `/assets/app.js`. Leave the viewport tag on.',
          'Pick a **Page structure**. **Semantic** adds a skip link, a header with navigation, a `main` area and a footer. **Minimal** is only a heading.',
          'Fix anything under **Fix this first**, then press **Copy** or **Download**. Save the file as `index.html` next to the files it links to, and replace the placeholder text in the header and footer.'
        ],
        tips: [
          'Keep language tags short. `en` is usually enough; add a region such as `en-GB` or `bn-BD` only when spelling, vocabulary or the voice a screen reader uses should follow it. The W3C calls this the golden rule of language tags.',
          'If part of a page is in another language, put `lang` on the element around that part, for example `<span lang="fr">`. Screen readers then switch to the right pronunciation, and WCAG success criterion 3.1.2 asks for exactly that.',
          'For a right-to-left page, put `dir="rtl"` on the `html` element, which this tool does in Automatic mode. The W3C advises against setting the base direction with CSS.',
          'The script is written with `defer`, so the page can be read and shown while the script downloads. A script with none of `defer`, `async` or `type="module"` stops the page from being read until it has run.',
          'Do not add `user-scalable=no` or a low `maximum-scale` to the viewport tag. It stops people from zooming, which many people with low vision rely on.',
          'The title is used for the first heading as well. Replace it if the two should differ. Most pages have a single `h1` that says what the page is about.'
        ],
        limits: [
          'This is a starting point, not a framework. It writes no analytics, no social-sharing tags, no web app manifest and no Content-Security-Policy. The Meta Tag Generator and the Open Graph Generator write the sharing tags.',
          'The text in the header, navigation and footer (“Site name”, “Home”, “Footer”) is a placeholder for you to replace. The skip link comes without styling, so it stays visible until your CSS hides it and shows it again when it receives keyboard focus.',
          'The language is checked for its form and against the languages your browser knows. A tag can be well formed and still not be the language you meant, and the tool does not check the full IANA registry of language subtags.',
          '`theme-color` is not understood by every browser: MDN marks it as limited availability. Browsers that do not know it ignore the line.',
          'Addresses may be relative paths or http or https addresses. Anything else, such as `data:` or `javascript:`, is refused, and an `http://` address is accepted with a warning because pages served over https block it.',
          'Everything runs in your browser. What you type is escaped before it goes into the file, so a title containing `<` or `"` cannot break the markup.'
        ],
        faq: [
          { q: 'Why does the page need a lang attribute?', a: 'Screen readers use it to choose the voice and pronunciation, browsers use it for hyphenation, quotation marks and fonts, and translation tools use it to tell which language the page is in. Without it the language is unknown. WCAG success criterion 3.1.1 requires that the page language can be determined by software.' },
          { q: 'Why does the file start with a doctype line?', a: 'The line `<!DOCTYPE html>` makes browsers use standards mode (the HTML standard calls it no-quirks mode). Without it, or with anything before it, browsers can fall back to quirks mode, which imitates very old browsers and lays out some things differently.' },
          { q: 'Do I need the meta charset line?', a: 'Yes. It tells the browser how to read the bytes of the file, and it must be within the first 1,024 bytes, which is why the tool writes it first in the head. Make sure your editor saves the file as UTF-8, too.' },
          { q: 'Should I use defer, async or a module?', a: 'Use `defer` for a script that needs the finished page. A module script is always deferred, and `defer` has no effect on it. Use `async` for an independent script, such as analytics, that can run as soon as it arrives and in any order.' },
          { q: 'What does the skip link do?', a: 'It is the first link on the page. Keyboard and screen-reader users can follow it to jump over the header and navigation straight to the main content, instead of tabbing through every menu link on every page. It has to become visible when it receives focus.' },
          { q: 'What language code do I use for a Bangla page?', a: '`bn` for Bangla in general, `bn-BD` for Bangladesh and `bn-IN` for India. Bangla is written left to right, so the page needs no `dir` attribute.' }
        ],
        learnMore: [MDN_LANG, RFC_5646, W3C_LANGUAGE_TAGS, W3C_RTL, MDN_VIEWPORT, MDN_THEME_COLOR, MDN_SCRIPT, HTML_SCRIPTING, MDN_QUIRKS, WEBAIM_SKIP]
      }
    }
  },
  {
    slug: 'javascript-boilerplate-generator',
    category: 'generators',
    title: { en: 'JavaScript Boilerplate Generator', bn: 'JavaScript Boilerplate Generator' },
    description: {
      en: 'Generate a working JavaScript starter: a page script, custom element, fetch JSON helper, debounce and throttle, Node command-line tool, HTTP server or test file. Pick ES modules or CommonJS and your code style.',
      bn: 'কাজ করে এমন JavaScript স্টার্টার ফাইল বানান: পাতার স্ক্রিপ্ট, কাস্টম এলিমেন্ট, JSON fetch সহায়ক, debounce ও throttle, Node কমান্ড-লাইন টুল, HTTP সার্ভার বা টেস্ট ফাইল। ES মডিউল বা CommonJS আর নিজের কোডের ধরন বেছে নিন।'
    },
    keywords: ['javascript boilerplate', 'js boilerplate', 'javascript template', 'javascript starter', 'custom element', 'web component', 'fetch json', 'fetch timeout retry', 'debounce', 'throttle', 'node cli', 'node http server', 'node test runner', 'esm commonjs', 'parseargs'],
    icon: 'braces',
    related: ['html-boilerplate-generator', 'css-snippet-generator', 'javascript-formatter', 'javascript-playground', 'regex-tester', 'code-diff-checker'],
    guide: {
      en: {
        how: [
          'Choose a **Template**. The line under the box says what you get. Browser templates are plain scripts for a page, the two helper templates work in the browser and in Node, and the Node templates run from the command line.',
          'Fill in the options that the template shows: the **CSS selector** for a page script, the **element name** for a custom element, the **time limit and retries** for the fetch helper, the **command name** for a command-line tool, or the **port** for a server. A wrong value is explained under its box and the file stays empty until it is fixed.',
          'For the templates that run in Node or are shared code, choose **ES modules** (`import` and `export`) or **CommonJS** (`require` and `module.exports`). The file name, the imports and the usage example change with it.',
          'Under **Extras and code style**, turn comments, `"use strict"` and `// @ts-check` on or off, and choose semicolons, quotes and indentation. Prettier applies your style to the finished file, so the choices cannot produce invalid code.',
          'Read the file, then press **Copy** or **Download**. The box under it, **How to use it**, shows the HTML or the commands that go with the file.'
        ],
        tips: [
          'Every template uses only what the browser or Node already has: `fetch`, custom elements, `node:util`, `node:http` and `node:test`. There is nothing to install.',
          '**ES modules** are the standard format and work in browsers and current Node. A browser needs `<script type="module">` to load one. In Node, a `.mjs` file is always an ES module and a `.cjs` file is always CommonJS, whatever `package.json` says; a `.js` file follows the `"type"` field of the nearest `package.json`.',
          'The page script and the custom element are plain scripts, not modules. Load them with `<script src="…" defer>` and they run after the page has been read. Each one is wrapped in a function, so it adds nothing to the global scope (the custom element only registers its tag), and loading the same script twice is harmless.',
          'The fetch helper throws a real error for every failure and says which kind it is: `HttpError` carries `status` and the parsed `body` for a non-2xx answer, a `TimeoutError` means the time limit passed, and a plain `Error` with a `cause` means the body was not JSON. `fetch` itself does not reject for a 404 or 500, which is why the helper checks the status.',
          'If you only need a time limit, `AbortSignal.timeout(ms)` is a built-in shortcut. The template uses an `AbortController` and a timer instead, so one signal can carry both the time limit and the caller’s own cancellation, and the timer is cleared as soon as the exchange ends.',
          '**Debounce** waits until calls stop, which suits search-as-you-type and saving a draft. **Throttle** lets a call through at most once per interval, which suits scroll and resize handlers. Both return a function with `cancel()`, and debounce also has `flush()`.',
          'The command-line tool returns an exit code instead of calling `process.exit()`, so output that is still being written is not cut off. It uses `0` for success, `2` when the command was used wrongly and `1` for an unexpected error.',
          'Turn `// @ts-check` on and editors such as VS Code underline type mistakes in the file, using the JSDoc comments the template already has. It needs no TypeScript setup, and it does not change how the file runs.'
        ],
        limits: [
          'These are starting points. The click counter, the greeting command, the `/health` route and the `add` function are examples for you to replace. Read the file before you rely on it.',
          'The code runs in the browser or Node, and the tool never runs it. It makes no network request when you generate a file, and what you type never leaves the page.',
          'The command-line template needs a Node release that has `util.parseArgs` with default values (18.11 or newer), the server needs `closeIdleConnections()` (18.2 or newer), and the test runner has been stable since Node 20. Use a Node release that is still supported.',
          'The server is a minimal example: no HTTPS, no request body handling, no authentication, no rate limiting and no logging beyond the start-up line. Do not expose it to the internet as it is. “All network interfaces” lets anyone who can reach the machine reach the server.',
          'The fetch helper retries only GET and HEAD requests, and only after a network error, a time-out or a 5xx answer. It does not honour a `Retry-After` header, add random jitter to the pauses or cache anything.',
          'The CSS selector is checked with your own browser, so a selector that your browser does not understand is refused even if another browser would accept it. The custom element name must follow the HTML rules: lower case, with a hyphen, and not one of the names the standard reserves.'
        ],
        faq: [
          { q: 'Should I choose ES modules or CommonJS?', a: 'Choose ES modules for anything new: they are the language standard, they work in browsers and in Node, and bundlers understand them. Choose CommonJS only when your project already uses `require`, or when you must support a Node release or tool that cannot load ES modules.' },
          { q: 'Why does the page script wait for the page to be read?', a: 'A script that runs before the page has been parsed cannot find the elements further down. The template runs at once if the page is already past the loading stage, and otherwise waits for the `DOMContentLoaded` event. Checking `document.readyState` first matters: when the script is loaded late, the event has already fired and a listener added then would never run.' },
          { q: 'Why does a custom element name need a hyphen?', a: 'The hyphen is what lets the browser tell a custom element from a built-in element, and it guarantees that the HTML standard will never add a built-in element with that name. The template also checks that the name is in lower case, starts with a letter and is not one of the few hyphenated names that the standard keeps for itself.' },
          { q: 'Why are only GET and HEAD requests retried?', a: 'They are safe methods: they only read. A POST that changes something could be applied twice if the first attempt reached the server and only the answer was lost. RFC 9110 defines PUT and DELETE as idempotent too, but whether repeating them is harmless depends on your server, so the template leaves them out. Add them to the retry rule when you know they are safe.' },
          { q: 'What is the difference between debounce and throttle?', a: 'Debounce runs the function once, after the calls have stopped for the waiting time. Throttle runs it at the start and then at most once per waiting time while calls keep coming, with the latest arguments for the last one. Typing in a search box suits debounce; dragging or scrolling suits throttle.' },
          { q: 'Why does the server listen on 127.0.0.1 by default?', a: 'Address 127.0.0.1 can only be reached from the same computer, so a server you are still developing is not open to your network. Choose all network interfaces (0.0.0.0) only inside a container or behind a firewall, because then anyone who can reach the machine can reach the server.' }
        ],
        learnMore: [MDN_CUSTOM_ELEMENTS, MDN_SHADOW_DOM, MDN_USING_FETCH, MDN_ABORT_TIMEOUT, MDN_DOMCONTENTLOADED, MDN_JS_MODULES, MDN_STRICT_MODE, NODE_PACKAGES, NODE_PARSE_ARGS, NODE_HTTP, NODE_TEST, TS_CHECK_JS, RFC_9110]
      }
    }
  },
  {
    slug: 'css-snippet-generator',
    category: 'generators',
    title: { en: 'CSS Snippet Generator', bn: 'CSS Snippet Generator' },
    description: {
      en: 'Pick from 19 tested CSS snippets: skip link, focus ring, centred container, card grid, sticky footer, dark mode, print styles, button and more. Change names, colours and sizes, and get the matching HTML too.',
      bn: '১৯টি পরীক্ষিত CSS স্নিপেট থেকে বেছে নিন: স্কিপ লিংক, ফোকাস রিং, মাঝখানের কন্টেইনার, কার্ড-গ্রিড, নিচে থাকা ফুটার, ডার্ক মোড, প্রিন্টের স্টাইল, বোতাম ও আরও। নাম, রং ও মাপ বদলান, সঙ্গে মিলিয়ে HTML-ও পান।'
    },
    keywords: ['css snippet generator', 'css snippets', 'skip link css', 'visually hidden css', 'sr-only', 'focus-visible', 'focus ring', 'css container', 'auto-fit grid', 'sticky footer', 'dark mode css', 'prefers-color-scheme', 'print stylesheet', 'line clamp', 'aspect-ratio', 'css utilities', 'css button', 'css card'],
    icon: 'component',
    related: ['css-reset-generator', 'html-boilerplate-generator', 'css-grid-playground', 'css-flexbox-playground', 'css-clamp-calculator', 'color-picker', 'css-playground'],
    guide: {
      en: {
        how: [
          'Start with a **preset**: **Accessibility**, **Layout**, **Starter kit**, **Everything** or **None**. Or tick single snippets in any group. Every snippet stands on its own, so you can take only the ones you need.',
          'Under each ticked snippet, change what it lets you change: the **class name**, colours, lengths, numbers, or a choice from a list. A value that cannot be used is explained under its box, and the CSS stays empty until it is fixed.',
          'Under **Output**, choose whether each snippet gets a comment, whether everything goes into a cascade **layer** (and what it is called), and whether to **minify**.',
          'Read **snippets.css**, then press **Copy** or **Download** and paste it into your style sheet or into a `<style>` element.',
          'Use **HTML to go with it** to see what each snippet expects from your page. The skip link, for example, needs a main element with a matching `id` and `tabindex="-1"`. Warnings above the CSS point out colour pairs that do not have enough contrast.'
        ],
        tips: [
          'Each snippet is written by hand and kept in the tool: nothing is fetched and nothing is built by a template engine. Every declaration of every snippet, with each of its options, was checked against the CSS grammar, and each snippet was run in a real browser (Chromium) to confirm that it does what it says. Try the result in the browsers you support.',
          'The **skip link** waits above the top of the page and slides into view when it gets keyboard focus. Put it first inside `body`. Because it is moved and not removed, screen readers still find it. The target has no focus ring of its own, because a person cannot operate it; the link itself gets a clear one.',
          '**Visually hidden** text is for what only a screen reader needs: the name of an icon-only button, or context such as “opens in a new tab”. Do not use `display: none` or `visibility: hidden` for that, because they hide the text from screen readers too. The “until it has focus” option is for links that should appear when someone tabs to them.',
          'The **focus ring** uses `:focus-visible`: the browser shows it when it decides that focus came from the keyboard, so mouse clicks on buttons stay clean and keyboard users always see where they are. Do not remove outlines without putting something at least as visible in their place.',
          'The tool compares text and background colours and warns below **4.5:1**, the WCAG level AA minimum for normal text. It compares a focus ring with its background at **3:1**, the WCAG minimum for non-text contrast. A colour with transparency is checked as if it sat on white.',
          'The **container** uses `min(100% - 2rem, 72rem)`: the width of the screen minus a gutter on each side, but never more than the maximum. `margin-inline: auto` centres it. With a gutter of 0 the subtraction is left out.',
          'In the **card grid**, `auto-fit` stretches the items to fill the row when there are only a few. `auto-fill` keeps the empty columns, so a single item stays one column wide. `min(100%, 16rem)` stops a column from overflowing a container that is narrower than its minimum width.',
          'The **vertical spacing** rule puts space above every child except the first, so the last child has no extra margin. To change it for one container, set the custom property named after the class, for example `style="--stack-space: 2rem"`.',
          '`color-scheme: light dark` makes the browser draw its own parts, such as scrollbars, form controls and the default page colour, to match the visitor’s setting. It does not change your colours: the variables and the `prefers-color-scheme` rule do that. With the `data-theme` option, `data-theme="light"` or `data-theme="dark"` on the `html` element overrides the system setting, and removing the attribute goes back to following it.',
          'Print styles apply only when printing or saving as PDF. Use your browser’s print preview to see them.'
        ],
        limits: [
          'These are starting points, not a design system. Colours, spacing and sizes are examples for you to change. The tool cannot see your own HTML or CSS, so it cannot know whether a class name is already used on your site; it only warns when two snippets you picked share one.',
          'The snippets use modern CSS: logical properties such as `inline-size` and `margin-inline`, `min()`, `:focus-visible`, `aspect-ratio`, and `@layer` if you turn the layer on. They work in current versions of the major browsers; a browser from before about 2022 may ignore some of them. `text-wrap: balance` and `pretty` are newer still, and browsers that do not know them ignore those rules.',
          'Several-line truncation uses the prefixed `-webkit-line-clamp` together with `display: -webkit-box`, the form that browsers support today. The standard `line-clamp` property is still being rolled out, so the tool does not write it yet.',
          'Contrast can only be checked for colours the tool can calculate: hex, `rgb()`, `hsl()`, `hwb()` and `oklch()`. Colour names and values such as `var(--brand)` are accepted when your browser understands them, but their contrast is not checked. Treat the warnings as a first filter, not as a full accessibility test.',
          'Colour names are checked with your own browser, so a name your browser does not know is refused even if another browser would accept it. Keywords such as `inherit` are refused as colours because they would break the shorthand rule they are written into.',
          'Print rules cannot be previewed here. `break-inside: avoid` is a request, not a command: a block taller than a page still has to be split, and browsers differ in how well they keep to it.',
          'Class names, ids and custom property names may only use letters, digits, hyphens and underscores, and must start with a letter. Anything else is refused. That is also why a typed value cannot add rules of its own.'
        ],
        faq: [
          { q: 'Where does the skip link go, and what does it need?', a: 'It goes right after the opening `body` tag, before the header. Its target, for example `<main id="main" tabindex="-1">`, must have the same id as the link, or the link goes nowhere. The `tabindex` lets focus move into the main content when the link is used, so the next press of Tab continues from there.' },
          { q: 'Why not hide text for screen readers with display none?', a: '`display: none` and `visibility: hidden` take an element out of what assistive technology reads, so the text is hidden from everyone. The visually hidden rule keeps the element in the page at a size of one pixel and clips it, so it stays available to screen readers while nobody sees it.' },
          { q: 'What is the difference between :focus and :focus-visible?', a: '`:focus` matches whenever an element has focus, including after a mouse click. `:focus-visible` matches only when the browser decides the focus should be shown, which is typically keyboard use. The focus ring uses `:focus-visible`. The skip link uses `:focus`, because it should always appear when it has focus.' },
          { q: 'Can I use several snippets together?', a: 'Yes. Each snippet only touches its own class or element, so you can mix them freely, and the tool always writes them in the same order. Give each snippet a different class name: the tool warns you when two share one.' },
          { q: 'How do I switch between light and dark myself?', a: 'Choose “System setting, or data-theme on the html element”, then set the attribute from your own script, for example `document.documentElement.dataset.theme = "dark"`. Remove the attribute to follow the system setting again. Remember the visitor’s choice yourself, for example in `localStorage`.' },
          { q: 'Why does the reduced-motion value use 0.01ms and not 0?', a: 'A transition that lasts exactly 0 never starts, so its `transitionend` event is never sent, and code that waits for that event would wait forever. 0.01ms is far too short to see, but the transition still runs and ends normally. That was checked in Chromium.' }
        ],
        learnMore: [A11Y_HIDE_CONTENT, A11Y_OUTLINES, MDN_FOCUS_VISIBLE, WCAG_FOCUS_VISIBLE, WCAG_NON_TEXT_CONTRAST, WEBAIM_SKIP, MDN_REDUCED_MOTION, MDN_COLOR_SCHEME, MDN_PREFERS_COLOR_SCHEME, MDN_ASPECT_RATIO, MDN_SCROLL_PADDING, MDN_SCROLL_BEHAVIOR, MDN_LINE_CLAMP, MDN_BREAK_INSIDE, MDN_LOGICAL, MDN_TEXT_WRAP, MDN_LAYER]
      }
    }
  }
];
