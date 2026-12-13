import type { ToolMeta } from './types';

/** Tool metadata: Base64 / URL / HTML entity / SHA-256. One object per tool; see docs/ADDING-TOOLS.md. */
export const encodingCodecTools: ToolMeta[] = [
  {
    slug: 'base64-encoder',
    category: 'encoding',
    title: { en: 'Base64 Encoder', bn: 'Base64 এনকোডার' },
    description: {
      en: 'Encode text or any file to Base64 in your browser. Choose the standard or URL-safe alphabet, padding and line length, or output a ready-to-use data: URI for images.',
      bn: 'ব্রাউজারেই টেক্সট বা যেকোনো ফাইল Base64-এ এনকোড করুন। standard বা URL-safe অ্যালফাবেট, প্যাডিং ও লাইনের দৈর্ঘ্য বেছে নিন, অথবা ছবির জন্য তৈরি data: URI পান।'
    },
    keywords: ['base64 encode', 'text to base64', 'image to base64', 'file to base64', 'data uri', 'btoa', 'base64url'],
    icon: 'binary',
    related: ['base64-decoder', 'url-encoder', 'hex-converter', 'jwt-decoder'],
    guide: {
      en: {
        how: [
          'Type or paste text into the **Input** box, or press **Sample**. For a file or an image, open the **File or image** tab and choose the file.',
          'Pick the **Alphabet**: “Standard” (`+` and `/`) is what most tools expect; “URL-safe” (`-` and `_`) is used in URLs, file names and JWTs.',
          'Choose whether to add `=` padding and whether to break the output into lines (64 characters for PEM, 76 for MIME e-mail).',
          'Use **Copy** or **Download**. For images, **Copy as <img>** and **Copy as CSS** give ready-to-paste code that contains a `data:` URI.'
        ],
        tips: [
          'Text is converted to UTF-8 bytes first, so accented letters, Bangla and emoji work. (Plain `btoa()` in JavaScript fails on them.)',
          'Base64 output is about 33% larger than the input: 4 characters for every 3 bytes.',
          'Data URIs suit tiny icons. Larger images are better served as separate files, so browsers can cache them.'
        ],
        limits: [
          '**Base64 is an encoding, not encryption.** Anyone can decode it, so never use it to hide passwords or secrets.',
          'Files up to 3 MB are accepted here to keep the page responsive. For larger files use a command-line tool such as `base64`.',
          'A line break at the end of your text is encoded too. It is the most common reason for output that differs from another tool.'
        ],
        faq: [
          { q: 'What is the difference between standard and URL-safe Base64?', a: 'Standard Base64 uses `+` and `/`, which have special meanings in URLs. The URL-safe form (RFC 4648 §5) uses `-` and `_` instead and is often written without `=` padding.' },
          { q: 'Why does my result differ from another tool?', a: 'Usually because of a line break at the end of the text, a different character encoding (this tool always uses UTF-8) or line wrapping. Check these three first.' }
        ],
        learnMore: [
          { label: 'RFC 4648 — The Base16, Base32, and Base64 Data Encodings', url: 'https://www.rfc-editor.org/rfc/rfc4648.html', kind: 'spec' },
          { label: 'MDN — Base64 (glossary)', url: 'https://developer.mozilla.org/en-US/docs/Glossary/Base64', kind: 'reference' }
        ]
      }
    }
  },
  {
    slug: 'base64-decoder',
    category: 'encoding',
    title: { en: 'Base64 Decoder', bn: 'Base64 ডিকোডার' },
    description: {
      en: 'Decode Base64 or a data: URI back to text, an image or a file. Accepts standard and URL-safe alphabets, line breaks and missing padding, and shows the exact position of any error.',
      bn: 'Base64 বা data: URI ডিকোড করে টেক্সট, ছবি বা ফাইল পান। standard ও URL-safe অ্যালফাবেট, লাইন ব্রেক এবং বাদ পড়া প্যাডিং চলে, আর ত্রুটির সঠিক অবস্থান দেখানো হয়।'
    },
    keywords: ['base64 decode', 'decode base64 to text', 'base64 to image', 'base64 to file', 'data uri decoder', 'atob', 'base64url decode'],
    icon: 'binary',
    related: ['base64-encoder', 'jwt-decoder', 'hex-converter', 'url-decoder'],
    guide: {
      en: {
        how: [
          'Paste the Base64 text, or a full `data:…;base64,…` URI, into the input. You can also press **Sample**, **Image sample** or **URL-safe sample**.',
          'The tool detects the alphabet and ignores spaces and line breaks. Missing `=` padding is accepted.',
          'If the bytes are UTF-8 text you see the text. If they are an image (PNG, JPEG, GIF or WebP) you see a preview with its dimensions. Anything else is shown as a hex preview that you can download as a file.',
          'If the input is invalid, the error shows the position of the first bad character, a hint and the surrounding text.'
        ],
        tips: [
          'Decoded text that is itself Base64 (double encoding) can be decoded again with **Use as input**.',
          'JWT segments are Base64URL: paste one segment here to read the JSON inside it. Reading a token does not prove it is genuine; see the JWT Decoder for that difference.'
        ],
        limits: [
          'Valid Base64 can decode to bytes that are not text. Those are shown as binary (hex) because the tool cannot know what the data was meant to be.',
          'Only PNG, JPEG, GIF and WebP are previewed as images. Other formats appear as text (for example SVG) or as binary data.',
          'The input is limited to about 6 million characters to keep the page responsive.'
        ],
        faq: [
          { q: 'Why do I get “Invalid Base64 character”?', a: 'Base64 contains only letters, digits, `+` and `/` (or `-` and `_`), with `=` at the very end. Quotes, commas, a mistyped `data:` prefix or text in another encoding are the usual causes.' },
          { q: 'Why does the decoded text show � characters?', a: 'The bytes are not valid UTF-8, so the data was probably not text, or it used another charset. Leave the option off to see the bytes as hex instead.' }
        ],
        learnMore: [
          { label: 'RFC 4648 — The Base16, Base32, and Base64 Data Encodings', url: 'https://www.rfc-editor.org/rfc/rfc4648.html', kind: 'spec' },
          { label: 'RFC 2397 — The “data” URL scheme', url: 'https://www.rfc-editor.org/rfc/rfc2397.html', kind: 'spec' }
        ]
      }
    }
  },
  {
    slug: 'url-encoder',
    category: 'encoding',
    title: { en: 'URL Encoder', bn: 'URL এনকোডার' },
    description: {
      en: 'Percent-encode text for URLs: a single value (like encodeURIComponent), a whole address (like encodeURI) or form data. Shows which characters changed and warns if you encode a full URL by mistake.',
      bn: 'URL-এর জন্য টেক্সট percent-encode করুন: একটি মান (encodeURIComponent-এর মতো), পুরো ঠিকানা (encodeURI-এর মতো) বা ফর্ম ডেটা। কোন অক্ষর বদলেছে তা দেখায়, আর ভুল করে পুরো URL এনকোড করলে সতর্ক করে।'
    },
    keywords: ['percent encoding', 'encodeuricomponent', 'encodeuri', 'urlencode', 'query string encode', 'escape url', 'rfc 3986'],
    icon: 'link',
    related: ['url-decoder', 'url-parser', 'query-string-parser', 'base64-encoder'],
    guide: {
      en: {
        how: [
          'Type or paste the text, or press **Sample** or **Full URL**.',
          'Choose the mode. **Component** is for one value such as a query parameter or a path segment. **Full URI** encodes a complete address and keeps `: / ? # & =` working. **Form** is for `application/x-www-form-urlencoded` data, where a space becomes `+`.',
          'Tick **Strict RFC 3986** to also encode `! \' ( ) *`, or **Process each line separately** to encode a list of values.',
          'Copy or download the result. The note under the panels lists exactly which characters were changed.'
        ],
        tips: [
          'Non-ASCII characters are first converted to UTF-8 bytes and each byte is written as `%XX`: `é` becomes `%C3%A9`.',
          'Encode each value on its own, then join the pieces with `=` and `&`. Encoding a finished query string would also encode those separators.'
        ],
        limits: [
          'Component and Full URI modes behave exactly like JavaScript’s `encodeURIComponent` and `encodeURI`. That means Full URI also encodes `[` and `]`, so it is not suited to IPv6 hosts such as `http://[::1]/`.',
          'Text with an unpaired surrogate (a broken emoji) has no UTF-8 form; the tool reports its position instead of guessing.',
          'Percent-encoding makes text safe to place in a URL. It is not a security filter: always validate input and escape output in the context where it is used.'
        ],
        faq: [
          { q: 'When do I use Component and when Full URI?', a: 'Use Component for a piece that goes inside a URL: a query value or a path segment. Use Full URI only for a complete, correctly structured address that merely contains unsafe characters such as spaces or non-ASCII letters.' },
          { q: 'Why is a space `%20` in one place and `+` in another?', a: '`%20` is the general percent-encoding of a space. `+` is valid for a space only in form data and query strings (`application/x-www-form-urlencoded`), which is the Form mode.' }
        ],
        learnMore: [
          { label: 'RFC 3986 — Uniform Resource Identifier (URI): Generic Syntax', url: 'https://www.rfc-editor.org/rfc/rfc3986.html', kind: 'spec' },
          { label: 'WHATWG URL Standard', url: 'https://url.spec.whatwg.org/', kind: 'spec' },
          { label: 'MDN — encodeURIComponent()', url: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/encodeURIComponent', kind: 'reference' }
        ]
      }
    }
  },
  {
    slug: 'url-decoder',
    category: 'encoding',
    title: { en: 'URL Decoder', bn: 'URL ডিকোডার' },
    description: {
      en: 'Decode percent-encoded text (%20, %C3%A9, %E2%9C%93) back to readable characters. Handles UTF-8 and form data where + means a space, and reports malformed sequences with their position.',
      bn: 'percent-encoded টেক্সট (%20, %C3%A9, %E2%9C%93) পড়ার উপযোগী অক্ষরে ফিরিয়ে আনুন। UTF-8 এবং + কে স্পেস ধরা ফর্ম ডেটা সামলায়, আর ভুল sequence-এর অবস্থান জানায়।'
    },
    keywords: ['urldecode', 'percent decoding', 'decodeuricomponent', 'decode url', 'unescape url', '%20 to space'],
    icon: 'link',
    related: ['url-encoder', 'url-parser', 'query-string-parser', 'base64-decoder'],
    guide: {
      en: {
        how: [
          'Paste the encoded text, or press **Sample**, **Query string** or **Invalid sample**.',
          'Tick **Treat + as space** if the text comes from a query string or an HTML form (`application/x-www-form-urlencoded`).',
          'Read the result on the right. If a `%` is not followed by two hexadecimal digits, or the bytes are not valid UTF-8, the error shows the position and what to do.',
          'If the result still contains `%XX` sequences the text was encoded twice. Press **Use as input** to decode it again.'
        ],
        tips: [
          'A `+` in a URL path is a literal plus sign. Only in query strings and form data does it mean a space.',
          'Use **Process each line separately** to decode a list of values in one go.'
        ],
        limits: [
          'Bytes that are not UTF-8 (for example Latin-1 `%E9`) are reported as an error, not guessed. Decode those with the charset they were written in.',
          'Decoding does not make data safe. Never put decoded user input into HTML, SQL or a shell command without escaping it for that context.'
        ],
        faq: [{ q: 'Why does “100%” fail?', a: 'A `%` must be followed by two hexadecimal digits. A literal percent sign is written `%25` when encoded, so text like `100% sure` is not valid percent-encoding.' }],
        learnMore: [
          { label: 'RFC 3986 §2.1 — Percent-Encoding', url: 'https://www.rfc-editor.org/rfc/rfc3986.html#section-2.1', kind: 'spec' },
          { label: 'MDN — decodeURIComponent()', url: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/decodeURIComponent', kind: 'reference' }
        ]
      }
    }
  },
  {
    slug: 'html-entity-encoder',
    category: 'encoding',
    title: { en: 'HTML Entity Encoder', bn: 'HTML Entity এনকোডার' },
    description: {
      en: 'Escape text for HTML: replace & < > " \' with entities, or convert non-ASCII characters to named, decimal or hex references. Shows how many references were created.',
      bn: 'HTML-এর জন্য টেক্সট এস্কেপ করুন: & < > " \' কে entity দিয়ে বদলান, অথবা non-ASCII অক্ষর named, decimal বা hex reference-এ রূপান্তর করুন। কয়টি reference তৈরি হলো তা দেখায়।'
    },
    keywords: ['html escape', 'escape html', 'html entities', 'special characters', 'character reference', 'htmlspecialchars', '&amp;'],
    icon: 'code-xml',
    related: ['html-entity-decoder', 'html-formatter', 'unicode-converter', 'url-encoder'],
    guide: {
      en: {
        how: [
          'Type or paste the text or HTML snippet, or press **Sample**.',
          'Choose the **Reference style**. **Basic** replaces only `& < > " \'`, which is what you need to show text safely in HTML text and in quoted attributes. **Named**, **Decimal** and **Hex** also convert every non-ASCII character: `é` becomes `&eacute;`, `&#233;` or `&#xE9;`.',
          'Tick **Also encode ASCII letters and digits** to convert every character (it has no effect in Basic).',
          'Copy or download the result.'
        ],
        tips: [
          'In **Named** mode, characters without a classic HTML name (such as emoji) automatically become decimal references.',
          'For normal pages use UTF-8 (`<meta charset="utf-8">`) and Basic mode. Numeric references are mainly useful for pure-ASCII e-mail or legacy systems.'
        ],
        limits: [
          '**Escaping depends on context.** Basic mode is right for HTML text and quoted attribute values. It does not make text safe inside `<script>`, `<style>`, URLs or inline event handlers; those need their own escaping (see the OWASP XSS Prevention Cheat Sheet).',
          'Named mode uses the classic HTML 4 names. HTML5 defines about 2,000 more, which browsers understand but this tool does not generate.',
          'The control characters U+0080–U+009F are left as they are, because HTML reads `&#x80;` as a different character (the euro sign).'
        ],
        faq: [{ q: 'Why `&#39;` and not `&apos;`?', a: '`&apos;` is not part of HTML 4, so some older browsers and e-mail clients do not understand it. `&#39;` works everywhere.' }],
        learnMore: [
          { label: 'HTML Standard — Named character references', url: 'https://html.spec.whatwg.org/multipage/named-characters.html', kind: 'spec' },
          { label: 'OWASP — Cross Site Scripting Prevention Cheat Sheet', url: 'https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html', kind: 'reference' }
        ]
      }
    }
  },
  {
    slug: 'html-entity-decoder',
    category: 'encoding',
    title: { en: 'HTML Entity Decoder', bn: 'HTML Entity ডিকোডার' },
    description: {
      en: 'Convert HTML entities (&amp; &lt; &eacute; &#169; &#x1F600;) back into characters. Follows the HTML rules for numeric references and reports unknown or invalid ones.',
      bn: 'HTML entity (&amp; &lt; &eacute; &#169; &#x1F600;) আবার অক্ষরে রূপান্তর করুন। সংখ্যাসূচক reference-এর জন্য HTML-এর নিয়ম মানে এবং অজানা বা অবৈধ reference জানায়।'
    },
    keywords: ['decode html entities', 'unescape html', 'html entity decode', 'amp to ampersand', 'htmlspecialchars_decode', 'character reference decode'],
    icon: 'code-xml',
    related: ['html-entity-encoder', 'html-previewer', 'unicode-converter', 'url-decoder'],
    guide: {
      en: {
        how: [
          'Paste the escaped text, or press **Sample** or **With problems**.',
          'Named (`&copy;`), decimal (`&#169;`) and hexadecimal (`&#xA9;`) references are decoded in a single pass.',
          'Unknown names such as `&foo;` stay unchanged and are listed in a warning. Invalid numbers (0, surrogates, above U+10FFFF) become U+FFFD (�) as in browsers, and `&#128;`–`&#159;` follow the Windows-1252 rule (`&#128;` becomes the euro sign).',
          'Press **Use as input** to decode text that was escaped twice (`&amp;lt;`).'
        ],
        tips: ['Decoding happens once: `&amp;lt;` becomes `&lt;`, not `<`. Decode again if you need the next level.'],
        limits: [
          'Only complete references that end with `;` are decoded. Browsers also accept a few legacy forms without it (such as `&amp`), but guessing would change text that merely contains an ampersand. The tool tells you when it finds such forms.',
          'The tool knows the 253 classic HTML 4 names. HTML5 added about 2,000 more (for example `&check;`); these are listed as unknown and left untouched.',
          'Decoded text must never be inserted into a web page as HTML without sanitising it first.'
        ],
        learnMore: [
          { label: 'HTML Standard — Named character references', url: 'https://html.spec.whatwg.org/multipage/named-characters.html', kind: 'spec' },
          { label: 'HTML Standard — Numeric character reference end state', url: 'https://html.spec.whatwg.org/multipage/parsing.html#numeric-character-reference-end-state', kind: 'spec' }
        ]
      }
    }
  },
  {
    slug: 'sha256-generator',
    category: 'encoding',
    title: { en: 'SHA-256 Generator', bn: 'SHA-256 জেনারেটর' },
    description: {
      en: 'Compute the SHA-256 hash of text or a file (even gigabytes) in your browser, with optional HMAC-SHA-256. Output as hex or Base64 and compare with a known checksum.',
      bn: 'ব্রাউজারেই টেক্সট বা ফাইলের (গিগাবাইট আকারেরও) SHA-256 হ্যাশ বের করুন, ঐচ্ছিক HMAC-SHA-256 সহ। hex বা Base64-এ আউটপুট নিন এবং পরিচিত চেকসামের সাথে মেলান।'
    },
    keywords: ['sha256', 'sha-256 hash', 'checksum', 'file hash', 'hmac sha256', 'sha256sum', 'verify download', 'digest'],
    icon: 'hash',
    related: ['uuid-generator', 'hex-converter', 'password-generator', 'base64-encoder'],
    guide: {
      en: {
        how: [
          'Type or paste text (it is hashed as UTF-8), or open the **File** tab and choose a file.',
          'The 64-character hexadecimal digest appears at once, together with the Base64 and URL-safe Base64 forms.',
          'To verify a download, paste the checksum published by its vendor into **Compare with a known hash**. You get a clear match or no-match result.',
          'For a keyed hash (HMAC-SHA-256), enter a key in the text tab. The result is the HMAC-SHA-256 of your text under that key.'
        ],
        tips: [
          'Changing even one character produces a completely different hash.',
          'A line break at the end of text is part of the input: `echo abc | sha256sum` hashes `abc` plus a newline, while `printf abc | sha256sum` does not.'
        ],
        limits: [
          '**SHA-256 is a one-way function, not encryption.** It cannot be “decrypted”, and by itself it is not suitable for storing passwords because it is very fast to brute-force. Use Argon2id, scrypt, bcrypt or PBKDF2.',
          'HMAC is available for text only. The key is typed as UTF-8 text and is never stored or sent, but avoid pasting production secrets into any web page you do not fully trust.',
          'Very large files take longer than with a native tool such as `sha256sum`, because the hash runs as JavaScript in your browser. A progress bar shows how far it is and you can cancel at any time.'
        ],
        faq: [
          { q: 'Is my file uploaded?', a: 'No. The file is read in your browser in 4 MB pieces and hashed locally. Nothing leaves your device.' },
          { q: 'How do I verify a download?', a: 'Hash the downloaded file, then paste the checksum from the publisher’s page into the compare box. If it says “Match”, the file is identical to the one the publisher hashed.' }
        ],
        learnMore: [
          { label: 'NIST FIPS 180-4 — Secure Hash Standard', url: 'https://csrc.nist.gov/pubs/fips/180-4/upd1/final', kind: 'spec' },
          { label: 'RFC 4231 — HMAC-SHA-2 test vectors', url: 'https://www.rfc-editor.org/rfc/rfc4231.html', kind: 'spec' },
          { label: 'OWASP — Password Storage Cheat Sheet', url: 'https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html', kind: 'reference' }
        ]
      }
    }
  }
];
