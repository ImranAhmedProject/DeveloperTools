import type { ToolMeta } from './types';

/** Tool metadata: HTML / CSS / JavaScript formatters and minifiers. One object per tool; see docs/ADDING-TOOLS.md. */

const PRETTIER_OPTIONS = { label: 'Prettier — Options', url: 'https://prettier.io/docs/options', kind: 'official' } as const;
const PRETTIER_RATIONALE = { label: 'Prettier — Rationale', url: 'https://prettier.io/docs/rationale', kind: 'official' } as const;
const PRETTIER_IGNORE = { label: 'Prettier — Ignoring code', url: 'https://prettier.io/docs/ignore', kind: 'official' } as const;
const PRETTIER_BROWSER = { label: 'Prettier — Browser (how it runs without a server)', url: 'https://prettier.io/docs/browser', kind: 'official' } as const;

const MDN_WHITESPACE = { label: 'MDN — How whitespace is handled by HTML, CSS, and in the DOM', url: 'https://developer.mozilla.org/en-US/docs/Web/API/Document_Object_Model/Whitespace', kind: 'reference' } as const;
const MDN_WHITE_SPACE = { label: 'MDN — white-space', url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/white-space', kind: 'reference' } as const;
const MDN_COMPRESSION = { label: 'MDN — Compression in HTTP', url: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Compression', kind: 'reference' } as const;
const MDN_CSS_NESTING = { label: 'MDN — CSS nesting', url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Nesting', kind: 'reference' } as const;
const MDN_CSS_NESTING_USING = { label: 'MDN — Using CSS nesting', url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Nesting/Using', kind: 'reference' } as const;
const MDN_VOID = { label: 'MDN — Void element (glossary)', url: 'https://developer.mozilla.org/en-US/docs/Glossary/Void_element', kind: 'reference' } as const;

const SASS_SYNTAX = { label: 'Sass — Syntax', url: 'https://sass-lang.com/documentation/syntax/structure/', kind: 'official' } as const;
const LESS_FEATURES = { label: 'Less — Features', url: 'https://lesscss.org/features/', kind: 'official' } as const;

const TERSER_OPTIONS = { label: 'Terser — Minify options', url: 'https://terser.org/docs/options/', kind: 'official' } as const;
const TERSER_API = { label: 'Terser — API reference', url: 'https://terser.org/docs/api-reference/', kind: 'official' } as const;
const CSSO = { label: 'csso — CSS minifier (README)', url: 'https://github.com/css/csso', kind: 'official' } as const;
const LIGHTHOUSE_JS = { label: 'Chrome for Developers — Minify JavaScript (Lighthouse)', url: 'https://developer.chrome.com/docs/lighthouse/performance/unminified-javascript', kind: 'reference' } as const;
const LIGHTHOUSE_CSS = { label: 'Chrome for Developers — Minify CSS (Lighthouse)', url: 'https://developer.chrome.com/docs/lighthouse/performance/unminified-css', kind: 'reference' } as const;

export const frontendCodeFormatTools: ToolMeta[] = [
  {
    slug: 'html-formatter',
    category: 'frontend',
    title: { en: 'HTML Formatter', bn: 'HTML ফরম্যাটার' },
    description: {
      en: 'Format messy HTML with Prettier: consistent indentation, line wrapping and attribute layout. Respects how browsers treat spaces, formats embedded CSS and JavaScript, and shows the line of any error.',
      bn: 'Prettier দিয়ে এলোমেলো HTML গুছিয়ে নিন: সমান ইন্ডেন্ট, লাইন ভাঙা ও অ্যাট্রিবিউট সাজানো। ব্রাউজার স্পেস যেভাবে ধরে তা মেনে চলে, ভেতরের CSS ও JavaScript-ও ফরম্যাট করে, ভুল হলে লাইন দেখায়।'
    },
    keywords: ['html formatter', 'html beautifier', 'html prettifier', 'pretty print html', 'format html online', 'indent html', 'prettier html', 'unminify html', 'html indenter'],
    icon: 'code-xml',
    related: ['html-minifier', 'css-formatter', 'javascript-formatter', 'html-previewer', 'code-diff-checker'],
    guide: {
      en: {
        how: [
          'Paste HTML into the **HTML** box, press **Upload** to open a file (`.html`, `.htm`), or press **Sample**. A file is read in your browser and is not uploaded anywhere.',
          'The result appears as you type. Under **Options** choose the **Indent** (2 spaces, 4 spaces or a tab) and the **Line width** at which long lines are broken.',
          'Choose how spaces are treated under **Whitespace**. **Respect CSS display (safe)** keeps every space that can show on the page. **Strict** keeps all of them. **Ignore** gives the tidiest result but can change the spacing between inline elements such as links and images.',
          'Read the notes under the result: a script or style block that could not be formatted is left as written and listed with its line number. Press **Copy** or **Download** to keep the result, or **Use as input** to format it again with other options.'
        ],
        tips: [
          'To keep one element exactly as written, put `<!-- prettier-ignore -->` on the line before it.',
          'Text inside `<pre>` and `<textarea>` is never re-indented, because spaces and line breaks there are part of the content.',
          'Turn off the last option to leave embedded scripts and styles exactly as they are, and format only the HTML around them.',
          'The settings use the names of Prettier\'s own options (`printWidth`, `tabWidth`, `useTabs`, `htmlWhitespaceSensitivity`, `singleAttributePerLine`, `bracketSameLine`), so you can copy your choices into a `.prettierrc` file.',
          'Paste a minified page and format it to read it. Comments and spaces that were removed when it was minified cannot come back.'
        ],
        limits: [
          'Only plain HTML is supported. Template syntax such as `{{ }}`, `{% %}`, PHP, JSX or the template languages of Vue, Angular and Svelte can be formatted wrongly or rejected.',
          'The tool checks syntax, not validity. It reports what the formatter cannot read, such as a closing tag that does not match, but not every mistake that browsers silently repair, such as a missing `</p>`.',
          'As a safety check the tool compares the words in the result with the words in your input. If any text would be lost or added it shows an error instead of the result.',
          'Formatting can change how a page looks only when spaces between inline elements matter. The default whitespace mode is built to avoid that; **Ignore** is not. Check the page afterwards if it matters.',
          'Inputs over 500,000 characters are not processed, to keep your browser responsive. Everything runs in your browser; nothing is uploaded or stored.'
        ],
        faq: [
          { q: 'Will formatting change how my page looks?', a: 'With the default whitespace setting it should not: spaces that a browser displays are kept, and only layout whitespace changes. Text inside `<pre>` is not touched. Choosing **Ignore** can change the spacing between inline elements.' },
          { q: 'Why is a closing tag reported as an error?', a: 'HTML tags must be nested correctly. In the invalid sample a closing `</div>` arrives while a `<section>` is still open. The tool shows the line and column; fix the nesting and the result appears.' },
          { q: 'What is the difference between formatting and minifying?', a: 'Formatting adds line breaks and indentation so people can read the code. Minifying removes them so the file is smaller. The **HTML Minifier** does the second.' },
          { q: 'Is my HTML sent to a server?', a: 'No. Prettier runs inside this page, in your browser.' }
        ],
        learnMore: [PRETTIER_OPTIONS, PRETTIER_RATIONALE, PRETTIER_IGNORE, PRETTIER_BROWSER, MDN_WHITESPACE]
      }
    }
  },
  {
    slug: 'css-formatter',
    category: 'frontend',
    title: { en: 'CSS Formatter', bn: 'CSS ফরম্যাটার' },
    description: {
      en: 'Format CSS, SCSS and Less with Prettier: one declaration per line, consistent indentation and spacing. Checks brackets first and shows the line and column of any error. Runs in your browser.',
      bn: 'Prettier দিয়ে CSS, SCSS ও Less ফরম্যাট করুন: প্রতি লাইনে একটি ডিক্লারেশন, সমান ইন্ডেন্ট ও স্পেসিং। আগে বন্ধনী মিলিয়ে দেখে, ভুলের লাইন ও কলাম জানায়। ব্রাউজারেই চলে।'
    },
    keywords: ['css formatter', 'css beautifier', 'css prettifier', 'scss formatter', 'less formatter', 'format css online', 'pretty print css', 'unminify css', 'css indent'],
    icon: 'braces',
    related: ['css-minifier', 'html-formatter', 'javascript-formatter', 'code-diff-checker', 'css-gradient-generator'],
    guide: {
      en: {
        how: [
          'Paste CSS into the **CSS** box, press **Upload** to open a `.css`, `.scss` or `.less` file, or press **Sample**. Use **Language** to choose CSS, SCSS or Less.',
          'The result appears as you type. Choose the **Indent**, the **Line width** and whether strings use **Single quotes**.',
          'If a bracket is missing or extra, the tool shows an error with the line and column of the bracket and no result. Fix it and the result appears.',
          'Press **Copy** or **Download**. The downloaded file ends in `.scss` or `.less` when you chose those languages. **Use as input** moves the result back to the input.'
        ],
        tips: [
          'Formatting a minified style sheet (a `.min.css` file) is the quickest way to read it. Comments that were removed when it was minified cannot come back.',
          'Each declaration and each selector in a list goes on its own line, which makes changes easy to read in version control.',
          'To keep one rule exactly as written, put `/* prettier-ignore */` on the line before it.',
          'Modern CSS such as nesting, `@layer` and `@container` is understood.'
        ],
        limits: [
          'SCSS and Less are formatted, not compiled. Nothing is turned into CSS, and variables, mixins and imports are not checked.',
          'The tool checks that brackets and parentheses match. It does not know which properties and values exist, so a misspelled property is not an error. Use a CSS linter for that.',
          'As a safety check the tool compares the words in the result with the words in your input. If any text would be lost or added it shows an error instead of the result.',
          'Inputs over 500,000 characters are not processed. Everything runs in your browser; nothing is uploaded or stored.'
        ],
        faq: [
          { q: 'Can it format SCSS or Less?', a: 'Yes. Choose SCSS or Less under **Language**. The code is formatted as written, not converted to plain CSS.' },
          { q: 'Does it handle modern CSS such as nesting and cascade layers?', a: 'Yes. Prettier reads current CSS syntax, including nesting, `@layer`, `@container` and custom properties. Formatting only changes layout, so the meaning stays the same.' },
          { q: 'What is the difference between formatting and minifying?', a: 'Formatting adds line breaks and indentation so people can read the code. Minifying removes them so the file is smaller. The **CSS Minifier** does the second.' },
          { q: 'Why does my CSS show a bracket error?', a: 'A `{`, `(` or `[` is never closed, or a closing one has no opening partner. The message names the bracket and its line. Counting brackets first stops the formatter from silently dropping the code that follows.' }
        ],
        learnMore: [PRETTIER_OPTIONS, PRETTIER_RATIONALE, PRETTIER_IGNORE, MDN_CSS_NESTING, SASS_SYNTAX, LESS_FEATURES]
      }
    }
  },
  {
    slug: 'javascript-formatter',
    category: 'frontend',
    title: { en: 'JavaScript Formatter', bn: 'JavaScript ফরম্যাটার' },
    description: {
      en: 'Format JavaScript and JSX with Prettier: indentation, quotes, semicolons, trailing commas and line width. Shows the line and column of any syntax error and never runs your code.',
      bn: 'Prettier দিয়ে JavaScript ও JSX ফরম্যাট করুন: ইন্ডেন্ট, কোটেশন, সেমিকোলন, শেষের কমা ও লাইনের প্রস্থ। সিনট্যাক্স ভুলের লাইন ও কলাম দেখায়, আপনার কোড কখনো চালায় না।'
    },
    keywords: ['javascript formatter', 'javascript beautifier', 'js beautifier', 'js formatter', 'jsx formatter', 'pretty print javascript', 'format js online', 'prettier javascript', 'unminify javascript'],
    icon: 'file-code',
    related: ['javascript-minifier', 'html-formatter', 'css-formatter', 'javascript-playground', 'code-diff-checker'],
    guide: {
      en: {
        how: [
          'Paste code into the **JavaScript** box, press **Upload** to open a `.js`, `.mjs`, `.cjs` or `.jsx` file, or press **Sample**.',
          'The result appears as you type. Under **Options** set the **Indent**, **Line width**, **Semicolons**, **Single quotes**, **Trailing commas**, **Arrow function parentheses**, spaces inside braces and how object keys are quoted.',
          'If the code has a syntax error, the tool shows the message with its line and column, a short excerpt with a marker and a hint. Fix it and the result appears.',
          'Press **Copy** or **Download**. **Use as input** moves the result back to the input so you can run it again with other options.'
        ],
        tips: [
          'Paste minified code and format it to read it. Names that a minifier shortened stay short.',
          'JSX is supported. Press the **JSX sample** to see it.',
          'To keep one statement exactly as written, put `// prettier-ignore` on the line before it. This is handy for hand-aligned tables of numbers.',
          'The option names match Prettier\'s own (`printWidth`, `tabWidth`, `useTabs`, `semi`, `singleQuote`, `trailingComma`, `arrowParens`, `bracketSpacing`, `quoteProps`), so you can copy your choices into a `.prettierrc` file.'
        ],
        limits: [
          'TypeScript and Flow syntax are not supported here. Type annotations are reported as syntax errors, with a hint when they are recognised.',
          'The code is only read and printed again, never run. Formatting is safe even for code you do not trust.',
          'Prettier aims to keep the meaning of the code the same and changes only layout: line breaks, spaces, quotes, parentheses and semicolons. As with any tool, run your tests after formatting a large file.',
          'Only the language syntax is checked. Undefined variables, wrong types and logic errors are not reported.',
          'Inputs over 500,000 characters are not processed. Everything runs in your browser; nothing is uploaded or stored.'
        ],
        faq: [
          { q: 'Does it run my code?', a: 'No. The code is parsed and printed again. Nothing in it is executed.' },
          { q: 'Why were my quotes changed?', a: 'Prettier writes strings with double quotes unless that needs more escapes. Turn on **Single quotes** if your project uses them.' },
          { q: 'Can it format TypeScript?', a: 'Not in this tool. TypeScript syntax is not supported here.' },
          { q: 'What is the difference between formatting and minifying?', a: 'Formatting adds line breaks and indentation so people can read the code. Minifying removes them and shortens names so the file is smaller. The **JavaScript Minifier** does the second.' }
        ],
        learnMore: [PRETTIER_OPTIONS, PRETTIER_RATIONALE, PRETTIER_IGNORE, PRETTIER_BROWSER]
      }
    }
  },
  {
    slug: 'html-minifier',
    category: 'frontend',
    title: { en: 'HTML Minifier', bn: 'HTML মিনিফায়ার' },
    description: {
      en: 'Shrink HTML: remove comments and extra spaces, shorten attributes and minify embedded CSS and JavaScript. Conservative: tags and text stay as written. Shows the size and gzip savings.',
      bn: 'HTML ছোট করুন: কমেন্ট ও বাড়তি স্পেস সরান, অ্যাট্রিবিউট ছোট করুন, ভেতরের CSS ও JavaScript মিনিফাই করুন। রক্ষণশীল: ট্যাগ ও লেখা যেমন আছে তেমন থাকে। সাইজ ও জিজিপ সাশ্রয় দেখায়।'
    },
    keywords: ['html minifier', 'minify html', 'html compressor', 'compress html', 'html minify online', 'remove html comments', 'remove whitespace html', 'reduce html size'],
    icon: 'scissors',
    related: ['html-formatter', 'css-minifier', 'javascript-minifier', 'html-previewer', 'meta-tag-generator'],
    guide: {
      en: {
        how: [
          'Paste HTML into the **HTML** box, press **Upload** to open a file, or press **Sample**. The result and the size figures appear as you type.',
          'Look at **Saved** and the **Gzipped** sizes. Servers usually send HTML compressed (gzip or Brotli), so the gzipped sizes are closer to what visitors download.',
          'Use the options to decide what is removed. The defaults are meant for ordinary pages: comments and extra spaces go, attributes are shortened, and embedded CSS, JavaScript and JSON are minified.',
          'Press **Copy** or **Download**. Open the result in a browser and check the page before you publish it.'
        ],
        tips: [
          'Comments are removed, except conditional comments and comments that start with `<!--!`. Turn on **Keep comments** to keep them all.',
          'Leave **Remove spaces around block elements** off unless you have tested the page. It saves a little more, but it can change the layout when your CSS makes a block element inline, for example `li { display: inline-block }`.',
          'Text inside `<pre>` and `<textarea>` and in elements with an inline `white-space: pre` style is kept exactly. If `white-space: pre` appears anywhere in your input, the tool warns you, because it cannot tell which elements a style sheet rule applies to.',
          'Minify your style sheets and scripts as well, with the **CSS Minifier** and the **JavaScript Minifier**, and let your server compress everything it sends.'
        ],
        limits: [
          'This minifier is deliberately conservative: it never omits optional tags (such as `</li>` or `</p>`), never changes the case of tags or attribute names and never decodes character references such as `&amp;`. Tools that do more can save more, at a higher risk of changing the page.',
          'It reads the page with a tokenizer, not a full browser parser. When it cannot be sure about something it keeps it as written. Template languages (PHP, Jinja, Handlebars, Liquid, JSX) are not supported, because their tags can be mistaken for HTML.',
          'A `<script>` or `<style>` block with a syntax error is kept as written and reported with its line number. Scripts of other types are kept as written, except JSON, which only loses its spaces. Inline event handlers such as `onclick` are kept as written.',
          'The gzip figures come from your browser\'s own compressor and differ slightly from what your server produces. If your browser cannot compress, they are not shown.',
          'Inputs over 500,000 characters are not processed. Everything runs in your browser; nothing is uploaded or stored.'
        ],
        faq: [
          { q: 'Is it safe to minify every page?', a: 'For ordinary pages the default options are designed to keep the structure and text the same. Still, keep your original, test the result in a browser, and be careful with pages that use `white-space` tricks, inline-block layouts or template code.' },
          { q: 'Why is the saving small?', a: 'HTML is mostly content, so the saving is usually modest, and pages produced by a framework are often compact already. Compression on the server saves far more than minifying does.' },
          { q: 'Does it remove the doctype or the html, head and body tags?', a: 'No. It never leaves out a tag that you wrote.' },
          { q: 'What does it do with whitespace inside text?', a: 'Runs of spaces, tabs and line breaks become one space, which is how browsers show them anyway. Spaces next to block elements are kept unless you turn on the block option.' }
        ],
        learnMore: [MDN_WHITESPACE, MDN_WHITE_SPACE, MDN_COMPRESSION, MDN_VOID]
      }
    }
  },
  {
    slug: 'css-minifier',
    category: 'frontend',
    title: { en: 'CSS Minifier', bn: 'CSS মিনিফায়ার' },
    description: {
      en: 'Minify CSS with csso: remove comments and spaces and shorten values. Keeps license comments, shows size and gzip savings, and switches to a whitespace-only mode for modern syntax csso cannot read.',
      bn: 'csso দিয়ে CSS মিনিফাই করুন: কমেন্ট ও স্পেস সরান, মান ছোট করুন। লাইসেন্স কমেন্ট রাখে, সাইজ ও জিজিপ সাশ্রয় দেখায়, csso যে আধুনিক সিনট্যাক্স পড়তে পারে না তার জন্য শুধু স্পেস সরানোর মোডে যায়।'
    },
    keywords: ['css minifier', 'minify css', 'css compressor', 'compress css', 'css minify online', 'css optimizer', 'reduce css size', 'csso', 'remove css comments'],
    icon: 'minus',
    related: ['css-formatter', 'html-minifier', 'javascript-minifier', 'css-gradient-generator', 'code-diff-checker'],
    guide: {
      en: {
        how: [
          'Paste CSS into the **CSS** box, press **Upload** to open a `.css` file, or press **Sample**. The result appears as you type, with the size before and after and the gzipped sizes.',
          'Under **Comments** choose whether to keep `/*! … */` comments (usually license notices), only the first one, or none.',
          '**Merge and reorder rules** lets csso restructure the style sheet for a smaller result. It is off by default because the page can behave differently if your CSS depends on the order of its rules or on browser hacks. If you turn it on, compare the page before and after.',
          'Read the notes under the result, then press **Copy** or **Download**.'
        ],
        tips: [
          'Keep your readable source and publish the minified copy, for example as `styles.min.css`. Minified code is hard to edit.',
          'Minifying also shortens colors, removes units from zero values and drops empty rules, not only comments and spaces.',
          'To read minified CSS again, paste it into the **CSS Formatter**.',
          'The gzipped sizes show what is left once your server compresses the file, which is what visitors actually download.'
        ],
        limits: [
          'The csso library does not understand some modern CSS yet: native nesting, range media queries such as `@media (width >= 600px)` and a few newer at-rules. When it meets one, the tool switches to **safe mode** for the whole input. Safe mode removes only comments and unneeded spaces and says so in a note. The result is still correct, only less short.',
          'Missing or extra brackets are reported with their line and column before anything is minified.',
          'If csso rewrites an escape such as `\\201C` as the real character, the tool warns you, because the file must then be served as UTF-8.',
          'Browser hacks (such as `*zoom` or `_height`) and CSS that relies on rule order can be affected by **Merge and reorder rules**. Leave it off if unsure.',
          'No source map is produced. Inputs over 1,000,000 characters are not processed. Everything runs in your browser; nothing is uploaded or stored.'
        ],
        faq: [
          { q: 'Is minified CSS the same as compressed CSS?', a: 'No. Minifying removes characters from the file itself. Compression (gzip or Brotli) is done by the web server when it sends the file. Use both: the gzipped sizes shown here are a good estimate of what visitors download.' },
          { q: 'Why does the output keep some comments?', a: 'Comments that start with `/*!` are treated as important, usually license notices, and are kept by default. Choose **Remove all comments** to drop them too. Check first whether a license requires the notice to stay.' },
          { q: 'Why did my nested CSS come out almost unchanged?', a: 'csso cannot read CSS nesting, so safe mode removed only comments and spaces. The result is still correct; it is just not shortened further.' },
          { q: 'Does it fix or validate my CSS?', a: 'It reports missing or extra brackets. It does not check property names or values.' }
        ],
        learnMore: [CSSO, LIGHTHOUSE_CSS, MDN_COMPRESSION, MDN_CSS_NESTING_USING]
      }
    }
  },
  {
    slug: 'javascript-minifier',
    category: 'frontend',
    title: { en: 'JavaScript Minifier', bn: 'JavaScript মিনিফায়ার' },
    description: {
      en: 'Minify JavaScript with Terser: compress, shorten local names, remove comments and optionally console calls. Supports ES modules, keeps license comments and shows size, gzip savings and syntax errors.',
      bn: 'Terser দিয়ে JavaScript মিনিফাই করুন: কম্প্রেস, লোকাল নাম ছোট করা, কমেন্ট সরানো, চাইলে console কলও সরানো। ES module চলে, লাইসেন্স কমেন্ট রাখে, সাইজ, জিজিপ সাশ্রয় ও সিনট্যাক্স ভুল দেখায়।'
    },
    keywords: ['javascript minifier', 'minify javascript', 'js minifier', 'js compressor', 'uglify javascript', 'terser', 'compress javascript', 'minify js online', 'remove console log'],
    icon: 'zap',
    related: ['javascript-formatter', 'css-minifier', 'html-minifier', 'javascript-playground', 'code-diff-checker'],
    guide: {
      en: {
        how: [
          'Paste code into the **JavaScript** box, press **Upload** to open a `.js`, `.mjs` or `.cjs` file, or press **Sample**. The result and the size figures appear as you type.',
          'Tick **ES module** if the file is loaded as a module (`<script type="module">`) or uses top-level `await`. Terser then treats it as strict code, shortens top-level names and removes unused top-level code; names you export stay the same. Leave it off for an ordinary script whose top-level names other scripts may use. The **ES module sample** shows the difference.',
          'Choose what happens: **Compress** shortens the code itself, **Mangle local names** renames variables inside functions, **Remove console calls** deletes logging. Under **Comments** keep license comments (the default), all comments or none.',
          'Read the notes under the result, then press **Copy** or **Download**. Test the minified script before you publish it.'
        ],
        tips: [
          'Names that are not local are never renamed: properties such as `user.firstName` and global names that other scripts may use stay as written. Top-level names in a plain script stay too, unless you tick **Also rename and remove top-level names**. Do that only for code that nothing else refers to.',
          '**Remove console calls** also drops the arguments of those calls, so anything with a side effect inside them is lost.',
          '**Keep function and class names** helps if your code reads `fn.name` or `constructor.name`, or if you want readable stack traces.',
          'The setting for the syntax the minifier may use limits what it adds. With ES5 it will not introduce newer syntax than ES5. It does not convert code you wrote.'
        ],
        limits: [
          'Only standard JavaScript is supported. JSX, TypeScript and Flow are reported as syntax errors; compile them to JavaScript first.',
          'The code is only read and rewritten, never run.',
          'Minifying can break code that reads its own function names or source text (`fn.name`, `fn.toString()`) or that builds code from strings with `eval`. Test the result.',
          'ES module mode turns on strict mode and renames top-level names, as Terser\'s `module` option does. Exported names stay the same.',
          'Minifying is not obfuscation or protection. Names are shortened but the logic can be recovered, for example by laying it out again with the **JavaScript Formatter**. Never put secrets in client-side code.',
          'No source map is produced, so errors in the minified file are harder to trace. Keep your readable source. Inputs over 500,000 characters are not processed. Everything runs in your browser; nothing is uploaded or stored.'
        ],
        faq: [
          { q: 'What is the difference between minifying and obfuscating?', a: 'Minifying aims for a smaller file with the same behavior. Obfuscating aims to make the code hard to read and often makes it larger. This tool minifies.' },
          { q: 'When should I tick ES module?', a: 'When the file is loaded as a module, or when it uses top-level `await`, which is an error without it. Terser reads `import` and `export` in either mode; the option decides whether top-level names may be shortened and removed. For a classic script that other scripts or inline handlers use through global names, leave it off.' },
          { q: 'Why is the result empty?', a: 'Terser removes code that has no effect. A file that only defines unused functions in a module, or only comments, can shrink to nothing. Make sure the code calls or exports something, or turn off **Compress**.' },
          { q: 'How is the gzipped size calculated?', a: 'Your browser compresses the text with its own gzip compressor. A server may produce slightly different numbers, but the comparison before and after is reliable.' }
        ],
        learnMore: [TERSER_OPTIONS, TERSER_API, LIGHTHOUSE_JS, MDN_COMPRESSION]
      }
    }
  }
];
