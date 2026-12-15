import type { ToolMeta } from './types';

/** Tool metadata: JWT / Unicode / binary / hex / UUID / Unix timestamp. One object per tool; see docs/ADDING-TOOLS.md. */
export const encodingMiscTools: ToolMeta[] = [
  {
    slug: 'binary-converter',
    category: 'encoding',
    title: { en: 'Binary Converter', bn: 'বাইনারি কনভার্টার' },
    description: {
      en: 'Convert text to binary and back (UTF-8 bytes), or convert whole numbers between binary, octal, decimal and hexadecimal at any size, with two’s complement for negative numbers.',
      bn: 'টেক্সটকে বাইনারিতে (UTF-8 বাইট) এবং উল্টোভাবে রূপান্তর করুন, অথবা যেকোনো আকারের পূর্ণসংখ্যা বাইনারি, অক্টাল, দশমিক ও হেক্সাডেসিমালের মধ্যে বদলান; ঋণাত্মক সংখ্যার জন্য two’s complement সহ।'
    },
    keywords: ['text to binary', 'binary to text', 'binary to decimal', 'decimal to binary', 'binary translator', 'twos complement', 'base converter', 'bits and bytes'],
    icon: 'binary',
    related: ['hex-converter', 'base64-encoder', 'unicode-converter', 'sha256-generator'],
    guide: {
      en: {
        how: [
          'Choose what to convert: **Text → Binary** writes the UTF-8 bytes of your text as 8-bit groups, **Binary → Text** reads such groups back, and **Numbers** converts whole numbers between binary, octal, decimal and hexadecimal.',
          'Type or paste the input, or press **Sample**, **Binary sample** or **Numbers**. Each sample also switches to the mode it is meant for. The result updates as you type.',
          'For text, pick the separator, an optional `0b` prefix and how many bytes go on a line. For numbers, pick the input base (or Auto-detect) and the output base.',
          'To see how a computer stores a negative number, choose a **two’s complement** width (8 to 64 bits). Use **Copy** or **Download**, or **Use as input** to convert the result back.'
        ],
        tips: [
          'Text is turned into UTF-8 bytes first, so `A` is one byte (`01000001`), `é` is two and an emoji is four.',
          'In **Numbers**, Auto-detect reads the prefixes `0b…`, `0o…` and `0x…`, and treats everything else as decimal. `1_000_000` with underscores is accepted. Put several numbers on separate lines to convert them all at once.',
          'Numbers are exact at any size: the tool uses arbitrary-precision integers, not the 53-bit numbers of plain JavaScript.',
          'Pick **Pad to whole bytes** and **Group digits** to line up binary values the way datasheets and debuggers show them.'
        ],
        limits: [
          'Only whole numbers are converted. Fractions, exponents and the bit patterns of floating-point numbers (IEEE 754) are not.',
          '**Binary → Text** expects UTF-8. Bytes that are not valid UTF-8, such as Latin-1 text or an image, show as � and you get a warning.',
          'A group with fewer than 8 bits is read as a byte with leading zeros (and you are told). A run of bits that is not a multiple of 8 and has no separators is rejected, because it cannot be split safely.',
          'Input that contains only spaces or line breaks counts as empty, so a lone space cannot be converted.'
        ],
        faq: [
          { q: 'Why is the letter “A” written 01000001?', a: 'The code point of A is 65. In binary that is `1000001`, and a byte has 8 bits, so a leading zero is added: `01000001`. Every ASCII character is exactly one byte in UTF-8.' },
          { q: 'Why do some characters need several 8-bit groups?', a: 'UTF-8 uses 1 to 4 bytes per character: 1 for ASCII, 2 for most Latin, Greek, Cyrillic, Hebrew and Arabic letters, 3 for most other scripts including Bangla and for many symbols, and 4 for emoji and rare characters.' },
          { q: 'What is two’s complement?', a: 'It is how computers store negative integers. For a width of 8 bits, `-1` is `11111111` and `-128` is `10000000`. The same bits mean 255 or 128 when read as an unsigned number, which is why the width matters.' }
        ],
        learnMore: [
          { label: 'RFC 3629 — UTF-8, a transformation format of ISO 10646', url: 'https://www.rfc-editor.org/rfc/rfc3629', kind: 'spec' },
          { label: 'MDN — BigInt', url: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/BigInt', kind: 'reference' },
          { label: 'MDN — Number.prototype.toString()', url: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Number/toString', kind: 'reference' }
        ]
      }
    }
  },
  {
    slug: 'hex-converter',
    category: 'encoding',
    title: { en: 'Hexadecimal Converter', bn: 'হেক্সাডেসিমাল কনভার্টার' },
    description: {
      en: 'Convert text to hex bytes and back, or whole numbers between hexadecimal, decimal, binary and octal at any size. Reads 48 65, 0x48, \\x48, 48:65 and %48 and writes the format you pick.',
      bn: 'টেক্সটকে হেক্স বাইটে এবং উল্টোভাবে রূপান্তর করুন, অথবা যেকোনো আকারের পূর্ণসংখ্যা হেক্সাডেসিমাল, দশমিক, বাইনারি ও অক্টালের মধ্যে বদলান। 48 65, 0x48, \\x48, 48:65 ও %48 পড়ে এবং আপনার বাছাই করা ফরম্যাটে লেখে।'
    },
    keywords: ['text to hex', 'hex to text', 'hex to decimal', 'decimal to hex', 'hex to ascii', 'ascii to hex', 'hex decoder', 'hex dump'],
    icon: 'hash',
    related: ['binary-converter', 'base64-encoder', 'sha256-generator', 'url-encoder'],
    guide: {
      en: {
        how: [
          'Choose what to convert: **Text → Hex** writes the UTF-8 bytes of your text as hexadecimal, **Hex → Text** reads hex bytes back into text, and **Numbers** converts whole numbers between bases.',
          'Type or paste the input, or press **Sample**, **Hex sample** or **Numbers**. Each sample also switches to the mode it is meant for.',
          'For text, pick the separator (space, comma, colon or none), the `0x` prefix, uppercase letters and the number of bytes per line. For numbers, pick the input and output base.',
          'Use **Copy** or **Download**, or **Use as input** to send the result back in and convert it the other way.'
        ],
        tips: [
          '**Hex → Text** understands `48 65 6c`, `48656c`, `0x48, 0x65`, `\\x48\\x65`, `48:65:6C` and `%48%65`, and you can mix separators and line breaks.',
          'Colons and uppercase (`DE:AD:BE:EF`) match how MAC addresses, fingerprints and certificate serial numbers are usually shown.',
          'Choose a **two’s complement** width to see negative numbers the way a CPU or a hex editor shows them: `-1` in 32 bits is `ffffffff`.',
          'Large numbers stay exact, for example 128-bit identifiers and 256-bit hashes written as numbers.'
        ],
        limits: [
          'Only whole numbers are converted: no fractions, exponents or floating-point bit patterns.',
          '**Hex → Text** expects UTF-8. Bytes that are not valid UTF-8 show as � with a warning; they may be an image, encrypted data or text in another encoding.',
          'Every byte needs two hex digits (`0a`, not `a`). A single digit is accepted only with a prefix, as in `0xA`.',
          'Hexadecimal is just another way of writing bytes. It is not encryption and hides nothing.'
        ],
        faq: [
          { q: 'What is the difference between hex and Base64?', a: 'Both write bytes as text. Hex uses two characters per byte, so the data doubles in size; Base64 uses four characters per three bytes, about 33% larger. Hex is easier to read and compare byte by byte; Base64 is more compact.' },
          { q: 'Why is a 3-digit group rejected?', a: 'A byte is exactly two hex digits. An odd number of digits usually means a digit was lost or added. The error shows the line and column of the group, so you can fix it.' }
        ],
        learnMore: [
          { label: 'RFC 4648 — The Base16, Base32, and Base64 Data Encodings (Base16 is hex)', url: 'https://www.rfc-editor.org/rfc/rfc4648.html', kind: 'spec' },
          { label: 'RFC 3629 — UTF-8, a transformation format of ISO 10646', url: 'https://www.rfc-editor.org/rfc/rfc3629', kind: 'spec' },
          { label: 'MDN — BigInt', url: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/BigInt', kind: 'reference' }
        ]
      }
    }
  },
  {
    slug: 'unicode-converter',
    category: 'encoding',
    title: { en: 'Unicode Converter', bn: 'ইউনিকোড কনভার্টার' },
    description: {
      en: 'Turn text into Unicode escapes (U+0041, \\u0041, \\u{1F600}, &#x41;, CSS, Python) and back, or inspect every character: code point, UTF-8, UTF-16, category, script and hidden characters.',
      bn: 'টেক্সটকে Unicode escape-এ (U+0041, \\u0041, \\u{1F600}, &#x41;, CSS, Python) এবং উল্টোভাবে বদলান, অথবা প্রতিটি অক্ষর পরীক্ষা করুন: code point, UTF-8, UTF-16, ক্যাটাগরি, লিপি ও লুকানো অক্ষর।'
    },
    keywords: ['unicode escape', 'unicode to text', 'text to unicode', 'code point', 'u+ notation', 'utf-16 surrogate pair', 'zero width space', 'invisible characters', 'emoji code'],
    icon: 'braces',
    related: ['html-entity-encoder', 'url-encoder', 'binary-converter', 'hex-converter'],
    guide: {
      en: {
        how: [
          'Choose **Text → Escapes**, **Escapes → Text** or **Inspect characters**.',
          'For **Text → Escapes**, type or paste text and pick a style: `\\u0041` for JavaScript and JSON, `\\u{1F600}` for ES6, `U+0041` for code points, `&#x41;` or `&#65;` for HTML, `\\41` for CSS and `\\x41 \\u0041 \\U0001F600` for Python. Keep **plain ASCII** switched on to escape only the other characters.',
          'For **Escapes → Text**, paste text that contains escapes. All forms are read at once: `\\uXXXX` (surrogate pairs are joined), `\\u{…}`, `\\UXXXXXXXX`, `\\xNN`, `U+XXXX` (a list such as `U+0048 U+0069` becomes `Hi`), `&#x…;` and `&#…;`. CSS escapes such as `\\f101` are read when you switch that option on.',
          'For **Inspect characters**, every character gets a line with its code point, UTF-8 bytes, UTF-16 code units, general category and script. Invisible characters are shown as `·` with their name, and the summary warns about them.'
        ],
        tips: [
          'Use **Inspect characters** when text “looks fine” but a comparison, a login or a URL fails: zero-width spaces, a no-break space or a different look-alike letter are common causes.',
          'Characters above U+FFFF (most emoji) are one code point but two UTF-16 code units, which is why `\\u` escapes need a surrogate pair such as `\\uD83D\\uDE00`.',
          'The **Escapes** sample contains several styles at once, and **Hidden characters** shows a zero-width space and a right-to-left override.'
        ],
        limits: [
          'The browser has no database of character names, so names are given only for control and invisible characters. Look up other characters in the [Unicode code charts](https://www.unicode.org/charts/).',
          'The category is the Unicode General Category and the script is the Script property, both as your browser knows them. A very new character may show “Unassigned” in an older browser.',
          'At most the first 2,000 characters are listed in **Inspect characters**; the summary still counts everything.',
          'An unpaired surrogate is not valid text. It is reported, and UTF-8 encoders replace it with U+FFFD.'
        ],
        faq: [
          { q: 'What is the difference between a code point and a UTF-16 code unit?', a: 'A code point is the number of a character in Unicode (U+0000 to U+10FFFF). UTF-16 stores code points above U+FFFF as two 16-bit code units (a surrogate pair). JavaScript string length counts code units, which is why `"😀".length` is 2.' },
          { q: 'What is the “Trojan Source” warning?', a: 'Bidirectional control characters (U+202A to U+202E and U+2066 to U+2069) change how text is displayed. In source code they can make the code look different from what the compiler reads. The tool warns when it finds them.' }
        ],
        learnMore: [
          { label: 'Unicode — Code Charts', url: 'https://www.unicode.org/charts/', kind: 'reference' },
          { label: 'UAX #9 — Unicode Bidirectional Algorithm', url: 'https://www.unicode.org/reports/tr9/', kind: 'spec' },
          { label: 'Trojan Source: Invisible Vulnerabilities', url: 'https://trojansource.codes/', kind: 'reference' },
          { label: 'MDN — Lexical grammar (string escape sequences)', url: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Lexical_grammar', kind: 'reference' },
          { label: 'MDN — String.prototype.codePointAt()', url: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String/codePointAt', kind: 'reference' }
        ]
      }
    }
  },
  {
    slug: 'uuid-generator',
    category: 'encoding',
    alsoIn: ['generators'],
    title: { en: 'UUID Generator', bn: 'UUID জেনারেটর' },
    description: {
      en: 'Generate UUIDs (v4, v7, v1, v5, v3, nil, max) in bulk, format them your way, and inspect any UUID to see its version, variant and creation time. Everything runs in your browser.',
      bn: 'একসাথে অনেক UUID (v4, v7, v1, v5, v3, nil, max) তৈরি করুন, পছন্দমতো ফরম্যাট করুন, আর যেকোনো UUID-এর version, variant ও তৈরির সময় দেখুন। সবকিছু আপনার ব্রাউজারেই চলে।'
    },
    keywords: ['uuid generator', 'guid generator', 'uuid v4', 'uuid v7', 'uuid v5', 'unique id', 'uuid validator', 'inspect uuid', 'uuid version', 'time ordered uuid'],
    icon: 'fingerprint',
    related: ['random-string-generator', 'password-generator', 'hex-converter', 'unix-timestamp-converter'],
    guide: {
      en: {
        how: [
          'Open **Generate**, pick a version and the number of UUIDs (1 to 1,000), then press **Generate**. Version 4 (random) is the usual choice.',
          'For **v5** or **v3**, choose a namespace (`DNS`, `URL`, `OID`, `X.500` or your own UUID) and type one name per line. The same namespace and name always give the same UUID.',
          'Use **Format** for uppercase, no hyphens, braces `{…}` or the `urn:uuid:` form, and choose one per line, a JSON array or comma-separated output. Then copy or download the result.',
          'Open **Inspect** and paste UUIDs, one per line, in any common notation. For each one you see the version, the variant and, for versions 1, 6 and 7, the time it was created (UTC).'
        ],
        tips: [
          'Use **v7** for database keys: the time comes first, so new rows land at the end of the index. Use **v4** when the ID must not reveal when it was made.',
          'Use **v5** when you need the same ID every time for the same thing, for example one ID per URL. Prefer v5 over v3; v3 is only there to match existing data.',
          'Inspect accepts `{…}` braces, `urn:uuid:` and UUIDs without hyphens, so it can check IDs copied from logs, databases and Windows tools (GUIDs).'
        ],
        limits: [
          'A UUID is an identifier, not a secret. The standard says UUIDs must not be used as security capabilities, that is, as identifiers whose mere possession grants access. Use a proper random token or API key for that.',
          'Version 4 and the random parts of versions 1 and 7 come from `crypto.getRandomValues`, your browser’s secure random number generator. Nothing is sent or stored, and reloading the page gives new values.',
          'Versions 1 and 7 carry the time from your device clock. If the clock is wrong, so are the times inside the UUIDs. Version 1 here uses a random node ID, not your network card’s address.',
          'Versions 2, 6 and 8 can be inspected but are not generated. A batch of v7 UUIDs is always in order; UUIDs made at separate times or on separate devices are ordered by their clocks only.'
        ],
        faq: [
          { q: 'Is a GUID different from a UUID?', a: 'No. GUID is the name Microsoft uses for the same 128-bit identifier. It is often written in uppercase with braces, which you can switch on under Format.' },
          { q: 'Can two random UUIDs be the same?', a: 'Version 4 has 122 random bits, so the chance of a repeat is negligible for any realistic number of IDs, provided the random source is good. This tool uses the secure generator built into your browser.' },
          { q: 'Which version should I choose?', a: 'v4 for general IDs, v7 for database primary keys and anything you want sorted by creation time, v5 for stable IDs made from a name, and v1 only to match older systems.' }
        ],
        learnMore: [
          { label: 'RFC 9562 — Universally Unique IDentifiers (UUIDs)', url: 'https://datatracker.ietf.org/doc/html/rfc9562', kind: 'spec' },
          { label: 'MDN — Crypto.getRandomValues()', url: 'https://developer.mozilla.org/en-US/docs/Web/API/Crypto/getRandomValues', kind: 'reference' }
        ]
      }
    }
  },
  {
    slug: 'unix-timestamp-converter',
    category: 'encoding',
    title: { en: 'Unix Timestamp Converter', bn: 'Unix টাইমস্ট্যাম্প কনভার্টার' },
    description: {
      en: 'Convert Unix timestamps (seconds to nanoseconds) to readable dates and back, in any time zone. Shows ISO 8601, RFC 2822, HTTP date, weekday and more, and converts many lines at once.',
      bn: 'Unix timestamp (সেকেন্ড থেকে ন্যানোসেকেন্ড) পড়ার মতো তারিখে এবং উল্টোভাবে বদলান, যেকোনো টাইম জোনে। ISO 8601, RFC 2822, HTTP date, বার ইত্যাদি দেখায় এবং একসাথে অনেক লাইন রূপান্তর করে।'
    },
    keywords: ['unix timestamp', 'epoch converter', 'epoch time', 'timestamp to date', 'date to timestamp', 'milliseconds to date', 'iso 8601', 'rfc 2822', 'time zone converter', 'unix time now'],
    icon: 'clock',
    related: ['jwt-decoder', 'uuid-generator', 'hex-converter', 'binary-converter'],
    guide: {
      en: {
        how: [
          'Type or paste a Unix timestamp or a date. A number is read as a timestamp; anything else is read as a date.',
          'Leave **Unit of numbers** on **Auto** and the number of digits decides: up to 11 digits is seconds, 12 to 14 milliseconds, 15 to 17 microseconds and 18 or more nanoseconds. Choose a unit yourself to override this. A note under the box says what was chosen.',
          'Pick a **Time zone**. It is used to show the clock time, and to read dates that are written without a zone. The default is this device’s zone.',
          'Dates can be written as ISO 8601 or RFC 3339 (`2023-11-14T22:13:20Z`, `2023-11-14 22:13`, `2023-11-14`), as RFC 2822 or an HTTP date (`Tue, 14 Nov 2023 22:13:20 GMT`), or as the word `now`.',
          'Open **Many at once** to convert one timestamp or date per line. Choose what each line becomes. Result line N belongs to input line N, and **Keep the original beside the result** gives two tab-separated columns that paste straight into a spreadsheet.'
        ],
        tips: [
          'A 13-digit number is almost always milliseconds (JavaScript `Date.now()`), a 10-digit number is seconds (most servers, `date +%s`, the `exp`, `iat` and `nbf` claims of a JWT), and a 19-digit number is nanoseconds.',
          'Write `Z` or an offset such as `+06:00` after a date to say exactly which moment you mean. Without one, the tool tells you which time zone it used.',
          'Every row has a copy button, so you can take just the ISO string, the milliseconds or the HTTP date.'
        ],
        limits: [
          'Unix time counts seconds since 1970-01-01 00:00:00 UTC and has no leap seconds: every day has exactly 86,400 seconds. A time such as 23:59:60 is rejected.',
          'The range is the one a browser date can hold, from about year −271821 to 275760. The last three days at each end are left out so that any time zone can still be shown.',
          'Time zone rules come from the IANA database built into your browser. An old browser may not know recent changes, and a government can change daylight saving rules in the future.',
          'A clock time that was skipped when clocks went forward is moved forward, and one that happened twice when clocks went back uses the first occurrence. The tool warns in both cases.',
          'Dates such as `11/14/2023` (day and month order is ambiguous) or `Nov 14, 2023` are not accepted on purpose. Use ISO 8601 or RFC 2822.',
          'The relative text (“3 years ago”) is approximate and uses your device’s clock.'
        ],
        faq: [
          { q: 'Why does my date show 1970?', a: 'A value in seconds that is read as milliseconds (or milliseconds read as microseconds) lands in January 1970. Leave **Unit of numbers** on **Auto**, or choose the right unit.' },
          { q: 'Is a Unix timestamp in UTC?', a: 'It counts time from one fixed moment, so it is the same everywhere. A time zone only matters when you turn it into a clock time or read a clock time without an offset.' },
          { q: 'What is the year 2038 problem?', a: 'Systems that keep Unix seconds in a signed 32-bit number run out at 2038-01-19T03:14:07Z, which is 2,147,483,647 seconds. Modern systems use 64 bits. This tool works with much larger values.' }
        ],
        learnMore: [
          { label: 'RFC 3339 — Date and Time on the Internet: Timestamps', url: 'https://rfc-editor.org/rfc/rfc3339.html', kind: 'spec' },
          { label: 'IANA — Time zone and daylight saving time data', url: 'https://www.iana.org/time-zones/tz-link.html', kind: 'reference' },
          { label: 'MDN — Date', url: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Date', kind: 'reference' },
          { label: 'MDN — Intl.DateTimeFormat', url: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/DateTimeFormat', kind: 'reference' }
        ]
      }
    }
  },
  {
    slug: 'jwt-decoder',
    category: 'encoding',
    title: { en: 'JWT Decoder', bn: 'JWT ডিকোডার' },
    description: {
      en: 'Read the header, claims and signature of a JSON Web Token in your browser, with expiry checks. Decoding is not verification: a separate, optional panel checks the signature against a key you provide.',
      bn: 'ব্রাউজারেই JSON Web Token-এর header, claim ও signature পড়ুন, মেয়াদের হিসাবসহ। ডিকোড করা মানে যাচাই করা নয়: আলাদা ঐচ্ছিক প্যানেলে আপনার দেওয়া key দিয়ে signature মিলিয়ে দেখা যায়।'
    },
    keywords: ['jwt decoder', 'decode jwt', 'json web token', 'jwt debugger', 'jwt verify signature', 'jws', 'jwt expiry', 'bearer token', 'jwt claims', 'jwks'],
    icon: 'key',
    related: ['unix-timestamp-converter', 'base64-decoder', 'sha256-generator', 'uuid-generator'],
    guide: {
      en: {
        how: [
          'Paste a token into the box: three parts separated by dots (`header.payload.signature`). A leading `Bearer `, an `Authorization:` header line, surrounding quotes, line breaks and a whole OAuth response in JSON are cleaned up for you.',
          'Read the **Header** (the algorithm `alg`, the key ID `kid` and the type `typ`), the **Payload** and the **Claims** list. Claims with a standard meaning are explained, and the time claims `exp`, `nbf` and `iat` are shown as dates, with a note on whether the token has expired by this device’s clock.',
          'Keep the banner in mind: it says **Decoded — not verified** until a signature has been checked. Reading a token proves nothing about who made it.',
          'To check the signature, open **Verify the signature (optional)**. Give the key the issuer signs with: the shared secret for HS256, HS384 and HS512, or the public key (a PEM key, an X.509 certificate, a JWK or a JWK Set) for the RS, PS, ES and EdDSA algorithms. Then press **Verify signature**.',
          'Press **HS256**, **RS256**, **ES256**, **Expired** or **alg: none** to load a ready-made sample, key included. The samples were made for this tool: the HS256 secret is shown in the open, and the private keys behind the RS256 and ES256 samples were thrown away after signing.'
        ],
        tips: [
          'A token signed with a public-key algorithm (RS256, ES256, EdDSA) is checked with the **public** key only. The tool refuses private keys on purpose. If you pasted a real private key into any web page, treat it as exposed.',
          'For a JWK Set (the `jwks.json` file that an identity provider publishes) paste the whole set. The key is picked by the token’s `kid`.',
          'Secrets are often stored as Base64 or hex. If the check fails for an HS256 token that you are sure about, change **Secret is written as** to match how the secret is stored.',
          'The `exp`, `nbf` and `iat` claims count seconds since 1970. The Unix Timestamp Converter reads them too, in any time zone.'
        ],
        limits: [
          'Decoding is not verifying. The header and the payload are only Base64url-encoded JSON, not encrypted, and anyone can create a token with any contents. Trust nothing in a token until your server has checked its signature with a key it trusts.',
          'A matching signature shows only that the token was signed with the key you pasted and has not been changed since. A real server must also decide the algorithm itself (never take it from the token’s header), check the issuer `iss`, the audience `aud` and the expiry, and be sure that the key belongs to the issuer.',
          'The tool never fetches a key that the token points to (the `jku`, `x5u`, `jwk` and `x5c` headers). Those are chosen by whoever made the token, so you always supply the key yourself.',
          'Verification works for HS256, HS384, HS512, RS256, RS384, RS512, PS256, PS384, PS512, ES256, ES384, ES512 and EdDSA (Ed25519). Browsers cannot verify ES256K, and `alg: none` has no signature to check.',
          'An encrypted token (JWE, five parts) cannot be read without its decryption key, so only its header is shown. Tokens with an unencoded payload (`b64: false`, RFC 7797) are not supported.',
          'Expiry is judged by this device’s clock. A wrong clock gives a wrong answer, and servers usually allow a little leeway.'
        ],
        faq: [
          { q: 'Is it safe to paste my token here?', a: 'The token is read inside your browser tab. It is not sent anywhere and not saved: it is not put in the address bar or in browser storage, and it is gone when you reload or close the page. Still, a valid token works like a password until it expires, so prefer test or expired tokens, and never paste a private key.' },
          { q: 'Why does the banner say “not verified” when the token looks right?', a: 'Because nothing in a token can show that it is genuine. A forged token can look exactly like a real one. Only a signature check with the issuer’s key can tell them apart.' },
          { q: 'Why is my HS256 check refused when I paste a public key?', a: 'Accepting a public key as an HMAC secret is the “algorithm confusion” attack that lets attackers forge tokens, so the tool refuses it. HS256 tokens are checked with a shared secret. RS256 and ES256 tokens are checked with a public key.' },
          { q: 'What does “alg none” mean?', a: 'The token claims that it needs no signature. A server must reject such tokens, otherwise anyone could invent a token that says they are an administrator. Load the **alg: none** sample to see the warning.' }
        ],
        learnMore: [
          { label: 'RFC 7519 — JSON Web Token (JWT)', url: 'https://rfc-editor.org/rfc/rfc7519.html', kind: 'spec' },
          { label: 'RFC 7515 — JSON Web Signature (JWS)', url: 'https://rfc-editor.org/rfc/rfc7515.html', kind: 'spec' },
          { label: 'RFC 8725 — JSON Web Token Best Current Practices', url: 'https://rfc-editor.org/rfc/rfc8725.html', kind: 'spec' },
          { label: 'MDN — SubtleCrypto: verify() method', url: 'https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/verify', kind: 'reference' }
        ]
      }
    }
  }
];
