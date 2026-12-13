import type { ToolMeta } from './types';

/** Tool metadata: Markdown editor, text utilities and diff tools. Append one entry per tool; order does not matter (the registry sorts by TOOL_SLUGS). */
export const textTools: ToolMeta[] = [
  {
    slug: 'markdown-editor',
    category: 'text-data',
    title: { en: 'Markdown Editor', bn: 'Markdown এডিটর' },
    description: {
      en: 'Write Markdown with a formatting toolbar and a live, sanitised preview. Supports GitHub-style tables, task lists and code blocks. Copy or download the Markdown, the HTML or a complete page.',
      bn: 'ফরম্যাটিং টুলবার ও লাইভ, স্যানিটাইজড প্রিভিউসহ Markdown লিখুন। GitHub-স্টাইলের টেবিল, টাস্ক তালিকা ও কোড ব্লক চলে। Markdown, HTML বা সম্পূর্ণ পেজ কপি বা ডাউনলোড করুন।'
    },
    keywords: ['markdown editor', 'markdown preview', 'markdown to html', 'readme editor', 'github flavored markdown', 'gfm', 'md viewer', 'online markdown'],
    icon: 'file-text',
    related: ['html-previewer', 'word-counter', 'text-diff-checker', 'html-entity-encoder'],
    guide: {
      en: {
        how: [
          'Type or paste Markdown into the **Markdown** box, or press **Sample** for an example. **Upload** opens a `.md`, `.markdown` or `.txt` file from your computer; it is read in your browser and never sent anywhere.',
          'Use the toolbar to add formatting, or press **Ctrl/⌘ + B** (bold) and **Ctrl/⌘ + I** (italic). With nothing selected, a button acts on the word at the cursor. Every toolbar action can be undone with **Ctrl/⌘ + Z**.',
          'Pick a **View**: **Split** (editor and preview side by side, stacked on narrow screens), **Write**, **Preview** or **HTML** (the generated markup).',
          'Press **Copy Markdown** or **Download .md** to keep your source. **Copy HTML** copies the HTML fragment; in the HTML view, **Download page** saves a complete standalone web page.'
        ],
        tips: [
          'Tick **Line breaks** if a single new line should become a `<br>` (as in GitHub comments). Without it, neighbouring lines are joined into one paragraph, as in README files.',
          'Tables use pipes and a separator row. Colons in the separator align a column: `:---` left, `:---:` centre, `---:` right.',
          'Start a line with `- [ ]` or `- [x]` for a task list. Write a language name after the opening code fence (for example `js`, `json` or `python`) to highlight the code.',
          'End a line with two spaces or a backslash to force a line break without starting a new paragraph.'
        ],
        limits: [
          'The preview and the exported HTML are **sanitised**. Scripts, styles, forms, iframes, event handlers and `javascript:` links are removed, even if your Markdown contains them as raw HTML. Harmless HTML such as `<kbd>`, `<details>` and `<br>` is kept.',
          'Links open in a new tab. Links that point inside the document (such as `#heading`) or to other pages are shown but are not clickable here, so a click can never take you away from your text.',
          'Images are loaded by your browser from their own web addresses, so the website that hosts an image can see that request. This page uploads nothing.',
          'The editor follows CommonMark plus the GitHub Flavored Markdown extensions (tables, task lists, strikethrough and autolinks). Footnotes, maths and diagrams are not supported, and other sites may render some documents differently.',
          'Your text lives only in this page. If you close or reload the tab it is gone, so download your document first. Documents over 1,000,000 characters can be edited but are not previewed.'
        ],
        faq: [
          { q: 'Is my document uploaded anywhere?', a: 'No. The conversion runs in your browser. The only network requests are the ones your browser makes to load images that your Markdown refers to.' },
          { q: 'Why does my README look different on GitHub?', a: 'GitHub builds on GitHub Flavored Markdown and adds its own features, such as @mentions, issue references and emoji shortcodes. The core syntax is the same, so headings, lists, tables and code blocks look alike.' },
          { q: 'Can I use HTML inside Markdown?', a: 'Yes. Safe elements such as `<kbd>`, `<details>` and `<br>` work. Anything that could run code is removed before the preview and the export.' }
        ],
        learnMore: [
          { label: 'CommonMark specification', url: 'https://spec.commonmark.org/spec', kind: 'spec' },
          { label: 'GitHub Flavored Markdown Spec', url: 'https://github.github.com/gfm/', kind: 'spec' },
          { label: 'marked — the Markdown parser used by this editor', url: 'https://marked.js.org/', kind: 'reference' },
          { label: 'DOMPurify — the HTML sanitiser used by this editor', url: 'https://github.com/cure53/DOMPurify', kind: 'reference' },
          { label: 'OWASP — Cross Site Scripting Prevention Cheat Sheet', url: 'https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html', kind: 'reference' }
        ]
      }
    }
  },
  {
    slug: 'text-case-converter',
    category: 'text-data',
    title: { en: 'Text Case Converter', bn: 'টেক্সট কেস কনভার্টার' },
    description: {
      en: 'Convert text to UPPER, lower, Title, Sentence, camelCase, PascalCase, snake_case, CONSTANT_CASE, kebab-case and more. Works line by line, handles accented letters and tells you what Bangla text does.',
      bn: 'টেক্সটকে UPPER, lower, Title, Sentence, camelCase, PascalCase, snake_case, CONSTANT_CASE, kebab-case সহ আরও স্টাইলে বদলান। লাইন ধরে ধরে কাজ করে, অ্যাকসেন্টযুক্ত অক্ষর চলে, আর বাংলা টেক্সটের আচরণ জানিয়ে দেয়।'
    },
    keywords: ['uppercase converter', 'lowercase converter', 'title case', 'sentence case', 'camelcase', 'pascalcase', 'snake case', 'kebab case', 'constant case', 'capitalize text', 'change case'],
    icon: 'case-sensitive',
    related: ['whitespace-cleaner', 'word-counter', 'url-encoder', 'text-diff-checker'],
    guide: {
      en: {
        how: [
          'Type or paste text into **Input**, or press **Sample** (a sentence) or **Variable names** (identifiers written in different styles).',
          'Choose a style under **Convert to**. The result updates at once; there is no Convert button to press.',
          'Press **Copy** or **Download**. **Use as input** moves the result back into the input, so you can convert it a second time.'
        ],
        tips: [
          'camelCase, PascalCase, snake_case, CONSTANT_CASE, kebab-case, Train-Case, dot.case and path/case work **line by line**: paste a list of names and every line is converted.',
          'Words are split at spaces, punctuation, underscores, hyphens and where lower case meets upper case, so `HTTPServerError` becomes `http_server_error` in snake_case.',
          'Title Case keeps short words such as a, the, of and to in lower case, except as the first or last word. **Capitalize Every Word** gives every word a capital.',
          'In Title Case and Sentence case, words that already contain capitals (NASA, iPhone) are left alone, unless the whole line or text is written in capitals; then there is no way to tell them apart.'
        ],
        limits: [
          '**Bangla has no upper or lower case**, so Bangla letters never change in the case styles. The identifier styles (snake_case, kebab-case and so on) still join Bangla words.',
          'Title Case follows a simple English rule with a short list of small words. Style guides such as AP, APA and Chicago differ in the details, so check headlines you will publish.',
          'Some letters change length in capitals: the German “ß” becomes “SS” in UPPER CASE, so the character count can differ.',
          'Letters are converted with the default (English) rules. Turkish dotted and dotless i, which need their own rules, are not handled.'
        ],
        faq: [
          { q: 'What is the difference between Title Case and Capitalize Every Word?', a: 'Title Case leaves small words (a, an, the, of, to and similar) in lower case except at the start and the end, as in “The Lord of the Rings”. Capitalize Every Word starts every word with a capital: “The Lord Of The Rings”.' },
          { q: 'Which style is used where?', a: 'camelCase is common for JavaScript variables, PascalCase for classes and React components, snake_case for Python and database columns, kebab-case for CSS classes and URLs, and CONSTANT_CASE for constants and environment variables.' }
        ],
        learnMore: [
          { label: 'MDN — String.prototype.toUpperCase()', url: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String/toUpperCase', kind: 'reference' },
          { label: 'Unicode FAQ — Character Properties, Case Mappings and Names', url: 'https://www.unicode.org/faq/casemap_charprop.html', kind: 'reference' }
        ]
      }
    }
  },
  {
    slug: 'word-counter',
    category: 'text-data',
    title: { en: 'Word Counter', bn: 'ওয়ার্ড কাউন্টার' },
    description: {
      en: 'Count words, characters, sentences, paragraphs and lines. Estimate reading and speaking time, check a character limit and see the most used words. Works with English and Bangla text.',
      bn: 'শব্দ, অক্ষর, বাক্য, অনুচ্ছেদ ও লাইন গুনুন। পড়ার ও বলার সময়ের আন্দাজ, অক্ষরের সীমা যাচাই এবং সবচেয়ে বেশি ব্যবহৃত শব্দ দেখুন। ইংরেজি ও বাংলা দুটিতেই চলে।'
    },
    keywords: ['word counter', 'character counter', 'letter count', 'sentence counter', 'reading time calculator', 'speaking time', 'word frequency', 'count characters'],
    icon: 'pilcrow',
    related: ['text-case-converter', 'whitespace-cleaner', 'markdown-editor', 'text-diff-checker'],
    guide: {
      en: {
        how: [
          'Type or paste your text into the **Text** box, press **Paste** to read it from the clipboard, or **Upload** a `.txt`, `.md`, `.csv` or `.log` file. **Sample** loads an English and Bangla example.',
          'The numbers update as you type: words, characters (with and without spaces), sentences, paragraphs, lines, reading and speaking time, unique words, average and longest word, and the size in UTF-8 bytes.',
          'Enter a **character limit** (for example the length a form field allows) to see a progress bar and how many characters are left or over.',
          'Change the **reading speed** and **speaking speed** to match your audience; the defaults are 200 and 130 words per minute. **Most frequent words** lists the ten most used words; tick **Ignore common English words** to hide words such as “the” and “and”.'
        ],
        tips: [
          'Characters are counted the way a reader sees them: an emoji, or a Bangla letter with its vowel sign (like “কি”), counts as one character.',
          'A word is a run of characters between spaces that contains at least one letter or digit, as in most word processors. Hyphenated words and numbers such as 3.14 count as one word, and a lone dash does not count.',
          'Press **Clear** to start again. The statistics are recalculated after every change and nothing is stored.'
        ],
        limits: [
          'Languages written without spaces between words (Chinese, Japanese, Thai) are not split into words, so the word count is not meaningful for them. The character count still is.',
          'Different programs count slightly differently (hyphens, slashes, numbers, stand-alone punctuation), so expect small differences from Word or Google Docs.',
          'A sentence ends at `.`, `!`, `?` or the Bangla `।` followed by a space, or at a line break. Abbreviations such as “e.g.” can add extra sentences.',
          'Reading and speaking times are estimates from the words-per-minute settings, not measurements. The “common words” list covers English only.',
          'Text over 2,000,000 characters is not analysed, to keep the page responsive.'
        ],
        faq: [
          { q: 'How many words per minute is a normal reading speed?', a: 'There is no single answer; it depends on the reader and the text. This tool starts at 200 words per minute for silent reading and 130 for speaking aloud, and lets you change both.' },
          { q: 'Why is my character count different in another tool?', a: 'This tool counts what a reader sees (grapheme clusters). Tools that count UTF-16 code units, such as JavaScript’s `string.length`, report more for emoji and some scripts. The UTF-8 size is shown separately.' }
        ],
        learnMore: [
          { label: 'MDN — Intl.Segmenter', url: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/Segmenter', kind: 'reference' },
          { label: 'Unicode Standard Annex #29 — Unicode Text Segmentation', url: 'https://www.unicode.org/reports/tr29/', kind: 'spec' }
        ]
      }
    }
  },
  {
    slug: 'whitespace-cleaner',
    category: 'text-data',
    title: { en: 'Whitespace Cleaner', bn: 'হোয়াইটস্পেস ক্লিনার' },
    description: {
      en: 'Remove extra spaces, tabs, blank lines, non-breaking spaces and invisible characters from text, and normalise line endings. Shows what was cleaned and keeps Bangla and emoji joiners safe by default.',
      bn: 'টেক্সট থেকে বাড়তি স্পেস, ট্যাব, ফাঁকা লাইন, non-breaking স্পেস ও অদৃশ্য অক্ষর সরান এবং লাইনের শেষ চিহ্ন একরকম করুন। কী পরিষ্কার হলো তা দেখায়, আর ডিফল্টে বাংলা ও ইমোজির joiner নিরাপদ রাখে।'
    },
    keywords: ['remove extra spaces', 'whitespace remover', 'trim spaces', 'remove blank lines', 'non breaking space', 'zero width space', 'line endings', 'clean text'],
    icon: 'eraser',
    related: ['text-case-converter', 'word-counter', 'text-diff-checker', 'html-entity-decoder'],
    guide: {
      en: {
        how: [
          'Paste text into **Input** (or **Upload** a file), or press **Sample** to see what the tool finds, including characters you cannot see.',
          'Tick the cleanups you want. The defaults trim trailing spaces, replace non-breaking and other Unicode spaces with a normal space, and remove zero-width characters and control characters.',
          'Read the note under the result: it counts how many of each kind of problem were fixed. Then **Copy** or **Download** the cleaned text, or use **Use as input** to clean it further.'
        ],
        tips: [
          'Text pasted from web pages, PDFs and chat apps often contains non-breaking spaces (U+00A0) and zero-width spaces (U+200B). They look like normal spaces, or like nothing at all, but they break searches, comparisons and code.',
          'Use **Collapse repeated spaces** together with **Keep indentation when collapsing** to tidy sentences without flattening code.',
          'Choose **Line endings: LF** before committing a file from Windows to a Unix-style project, or **CRLF** for tools that expect Windows line endings.',
          'Set **Blank lines** to “Keep at most one in a row” to turn large gaps between paragraphs into a single blank line.'
        ],
        limits: [
          '**ZWNJ and ZWJ (zero-width non-joiner and joiner) are kept by default.** In Bangla, Persian and many other scripts, and in emoji sequences, they control how characters join. Removing them can change how words are shaped, so use that option only for text where you know it is safe.',
          'The tool cannot know which spaces are meaningful. Removing indentation breaks Python, YAML and Markdown code blocks, and removing tabs breaks Makefiles. Check the result before you use it.',
          'Only the characters named in the options are touched. Other invisible characters, such as the soft hyphen (U+00AD) and the left-to-right mark (U+200E), are left alone.'
        ],
        faq: [
          { q: 'What is a non-breaking space?', a: 'A space character (U+00A0) that prevents a line break at that position. Word processors and websites insert it often. It looks like a normal space but is a different character, so it does not match a normal space in code, spreadsheets or searches.' },
          { q: 'How can I see invisible characters?', a: 'Press Sample, then read the note under the result: it lists how many of each kind were found and removed. A code editor with “show whitespace” turned on also helps.' }
        ],
        learnMore: [
          { label: 'MDN — Whitespace (glossary)', url: 'https://developer.mozilla.org/en-US/docs/Glossary/Whitespace', kind: 'reference' },
          { label: 'MDN — Lexical grammar (white space and line terminators)', url: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Lexical_grammar', kind: 'reference' }
        ]
      }
    }
  },
  {
    slug: 'text-diff-checker',
    category: 'text-data',
    title: { en: 'Text Diff Checker', bn: 'টেক্সট ডিফ চেকার' },
    description: {
      en: 'Compare two texts and see what was added, removed or left unchanged, by line, word or character. Unified and side-by-side views, and a downloadable .patch file. Nothing leaves your browser.',
      bn: 'দুটি টেক্সট তুলনা করে দেখুন কী যোগ হয়েছে, কী মুছেছে আর কী অপরিবর্তিত — লাইন, শব্দ বা অক্ষর ধরে। unified ও পাশাপাশি ভিউ, সাথে ডাউনলোডযোগ্য .patch ফাইল। কিছুই আপনার ব্রাউজার ছাড়ে না।'
    },
    keywords: ['text diff', 'diff checker', 'compare two texts', 'compare text online', 'find differences', 'unified diff', 'patch file', 'side by side diff'],
    icon: 'diff',
    related: ['line-by-line-compare', 'code-diff-checker', 'whitespace-cleaner', 'markdown-editor'],
    guide: {
      en: {
        how: [
          'Paste the original into the left box and the changed version into the right one, or press **Sample**. **Upload** opens a text file on either side, and **Swap** exchanges the two sides.',
          'Choose **Compare by**: **Lines** (best for documents and code), **Words** or **Characters** (best for a few edited sentences).',
          'In Lines mode, choose **Unified** (one column with + and − signs) or **Side by side**. Long runs of unchanged lines are folded; tick **Show unchanged lines** to see everything.',
          'In Lines mode, **Copy patch** and **Download .patch** give you the changes in the standard unified diff format.'
        ],
        tips: [
          'Tick **Ignore whitespace differences** to ignore changes in indentation and spacing, and **Ignore case** to treat “Name” and “name” as equal.',
          'For code that was only re-indented, Lines mode with **Ignore whitespace differences** gives the quietest result.',
          'The summary above the result counts added, removed and unchanged lines, words or characters, depending on the mode.'
        ],
        limits: [
          'The comparison is purely textual. It does not understand code or structure: a paragraph that was moved shows as one removal plus one addition.',
          'Two very different texts can take long to compare, so the tool stops after 3 seconds and tells you. Compare smaller parts, or switch to Lines mode.',
          'The two texts together must be under 2,000,000 characters.',
          'The patch always lists the exact differences; the “ignore” options only change what you see. The file names in its header are the placeholders `original.txt` and `modified.txt`.'
        ],
        faq: [
          { q: 'What do + and − mean?', a: '+ marks text that exists only in the changed version (added). − marks text that exists only in the original (removed). Unchanged lines have no sign. Screen readers announce “Added” and “Removed”.' },
          { q: 'Can I compare two files?', a: 'Yes: use **Upload** on each side, or paste their contents. Files are read in your browser and are not uploaded.' },
          { q: 'How can I apply the patch?', a: 'On a Unix-like system, run `patch yourfile.txt < changes.patch` in the folder that contains the file. Check the result with a second comparison.' }
        ],
        learnMore: [
          { label: 'GNU diffutils — Detailed Description of Unified Format', url: 'https://www.gnu.org/software/diffutils/manual/html_node/Detailed-Unified.html', kind: 'reference' },
          { label: 'jsdiff — the text differencing library used by this tool', url: 'https://github.com/kpdecker/jsdiff', kind: 'reference' }
        ]
      }
    }
  },
  {
    slug: 'line-by-line-compare',
    category: 'text-data',
    title: { en: 'Line-by-Line Compare', bn: 'লাইন-বাই-লাইন তুলনা' },
    description: {
      en: 'Compare two lists row by row, or as sets to find items that are only in one list or in both. Ignore case and surrounding spaces. Handy for e-mail addresses, IDs, URLs and configuration keys.',
      bn: 'দুটি তালিকা সারি ধরে ধরে, বা সেট হিসেবে তুলনা করুন — কোন আইটেম শুধু একটিতে আছে আর কোনটি দুটিতেই। বড়-ছোট হাতের ভেদ ও আশপাশের স্পেস উপেক্ষা করা যায়। ইমেইল, ID, URL ও কনফিগ কী-এর জন্য কাজের।'
    },
    keywords: ['compare lists', 'compare two lists', 'line by line compare', 'find common lines', 'list difference', 'set difference', 'intersection of lists', 'compare columns'],
    icon: 'git-compare',
    related: ['text-diff-checker', 'whitespace-cleaner', 'word-counter', 'code-diff-checker'],
    guide: {
      en: {
        how: [
          'Paste list A and list B with one item per line, or press **Sample**. **Swap** exchanges the lists and **Upload** opens a text file on either side.',
          'Choose **Row by row** to compare row 1 with row 1, row 2 with row 2 and so on. The table shows which rows are the same, different, or present in only one list.',
          'Choose **As lists (sets)** to ignore the order. It shows the items only in A, only in B and in both lists, and how many repeated lines were ignored.',
          'Use the options to ignore case and spaces at the start and end of lines. Each result list has its own **Copy** and **Download** buttons.'
        ],
        tips: [
          'The set comparison suits exports: e-mail addresses, user IDs, URLs from two sitemaps, or the keys of two configuration files.',
          'In Row by row mode, tick **Show only differences** to hide matching rows in long lists.',
          'Blank lines are ignored in the set comparison. Repeated lines are counted once.'
        ],
        limits: [
          'Row by row compares rows by position. If one item is inserted near the top, every row after it will differ. For that case use **As lists**, or the Text Diff Checker, which finds inserted and removed lines.',
          'Each side may be long, but the two lists together must be under 2,000,000 characters, and the table shows the first 2,000 rows.',
          'Lines are compared as plain text. “10” and “010” are different, and so are different Unicode spellings of the same accented letter.'
        ],
        faq: [
          { q: 'What is the difference between this tool and the Text Diff Checker?', a: 'This tool answers “which items are in both lists?” and “which rows differ at the same position?”. The Text Diff Checker finds the smallest set of added and removed lines between two versions of one text, the way `git diff` does.' }
        ],
        learnMore: [{ label: 'GNU Coreutils — comm: compare two sorted files line by line', url: 'https://www.gnu.org/software/coreutils/manual/html_node/comm-invocation.html', kind: 'reference' }]
      }
    }
  }
];
