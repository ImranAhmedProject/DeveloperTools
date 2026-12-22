import type { ToolMeta } from './types';

/** Tool metadata: random number / string / password / QR code / lorem ipsum. One object per tool; see docs/ADDING-TOOLS.md. */

const MDN_GET_RANDOM_VALUES = { label: 'MDN — Crypto: getRandomValues()', url: 'https://developer.mozilla.org/en-US/docs/Web/API/Crypto/getRandomValues', kind: 'reference' } as const;
const FISHER_YATES = { label: 'Wikipedia — Fisher–Yates shuffle', url: 'https://en.wikipedia.org/wiki/Fisher%E2%80%93Yates_shuffle', kind: 'reference' } as const;
const RFC_4648 = { label: 'RFC 4648 — The Base16, Base32, and Base64 Data Encodings', url: 'https://datatracker.ietf.org/doc/html/rfc4648', kind: 'spec' } as const;
const NIST_63B = { label: 'NIST SP 800-63B — Digital Identity Guidelines: Authentication and Authenticator Management', url: 'https://pages.nist.gov/800-63-4/sp800-63b.html', kind: 'official' } as const;
const OWASP_AUTH = { label: 'OWASP Cheat Sheet Series — Authentication', url: 'https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html', kind: 'reference' } as const;
const QR_ERROR_CORRECTION = { label: 'DENSO WAVE — QR Code error correction feature', url: 'https://www.qrcode.com/en/about/error_correction.html', kind: 'official' } as const;
const QR_VERSIONS = { label: 'DENSO WAVE — Information capacity and versions of QR Code', url: 'https://www.qrcode.com/en/about/version.html', kind: 'official' } as const;
const QR_WIKIPEDIA = { label: 'Wikipedia — QR code (storage capacity table)', url: 'https://en.wikipedia.org/wiki/QR_code', kind: 'reference' } as const;
const ZXING_CONTENTS = { label: 'ZXing wiki — Barcode Contents (Wi-Fi, SMS, geo and other formats)', url: 'https://github.com/zxing/zxing/wiki/Barcode-Contents', kind: 'reference' } as const;
const RFC_6068 = { label: 'RFC 6068 — The mailto URI scheme', url: 'https://www.rfc-editor.org/rfc/rfc6068.html', kind: 'spec' } as const;
const RFC_5724 = { label: 'RFC 5724 — URI scheme for SMS', url: 'https://datatracker.ietf.org/doc/html/rfc5724', kind: 'spec' } as const;
const RFC_3966 = { label: 'RFC 3966 — The tel URI for telephone numbers', url: 'https://datatracker.ietf.org/doc/html/rfc3966', kind: 'spec' } as const;
const RFC_5870 = { label: 'RFC 5870 — The geo URI', url: 'https://www.rfc-editor.org/rfc/rfc5870.html', kind: 'spec' } as const;
const RFC_2426 = { label: 'RFC 2426 — vCard 3.0', url: 'https://datatracker.ietf.org/doc/html/rfc2426', kind: 'spec' } as const;
const LOREM_WIKIPEDIA = { label: 'Wikipedia — Lorem ipsum', url: 'https://en.wikipedia.org/wiki/Lorem_ipsum', kind: 'reference' } as const;

export const generatorsRandomTools: ToolMeta[] = [
  {
    slug: 'random-number-generator',
    category: 'generators',
    title: { en: 'Random Number Generator', bn: 'Random Number Generator' },
    description: {
      en: 'Draw random numbers in any range with exact decimals, no repeats and sorting. Uses your browser’s secure random generator and avoids rounding bias. Presets for dice, percentages, coins and lottery draws.',
      bn: 'যেকোনো রেঞ্জে random সংখ্যা তৈরি করুন: নির্দিষ্ট দশমিক, পুনরাবৃত্তি ছাড়া ও সাজানো সহ। ব্রাউজারের secure random generator ব্যবহার করে এবং রাউন্ডিংয়ের পক্ষপাত এড়ায়। ডাইস, শতাংশ, মুদ্রা ও লটারির প্রিসেট আছে।'
    },
    keywords: ['random number generator', 'random number', 'rng', 'dice roller', 'roll a die', 'lottery numbers', 'pick a number', 'random integer', 'random decimal', 'coin flip', 'number between'],
    icon: 'dices',
    related: ['random-string-generator', 'uuid-generator', 'password-generator', 'lorem-ipsum-generator'],
    guide: {
      en: {
        how: [
          'Type the **Smallest number** and the **Largest number**. Both ends are included. Negative numbers and decimals are fine.',
          'Set **How many** numbers you want (up to 10,000) and the **Decimal places**. Zero decimal places gives whole numbers.',
          'Turn on **No repeats** if every number must be different, and choose an **Order** if you want the numbers sorted. The result changes as soon as you change a setting; press **Generate again** for a new set with the same settings.',
          'Press **Copy** or **Download**. The quick setups at the top fill in the settings for a die, a percentage, a coin or a lottery draw (6 of 49).'
        ],
        tips: [
          'Choose **Comma-separated** or **JSON array** under **Output** to paste the numbers straight into code or a spreadsheet.',
          'With decimals the range is cut into equal steps. From 0 to 1 with 2 decimal places the tool picks one of 101 values (0.00, 0.01 up to 1.00), and each one is equally likely.',
          'To roll two dice, set 1 to 6 and ask for 2 numbers. Numbers can repeat unless **No repeats** is on.',
          '**No repeats** over a whole range, such as 6 numbers from 1 to 6, gives a random shuffle of that range.'
        ],
        limits: [
          'Written without the decimal point, the numbers must stay within 9,007,199,254,740,991, the largest whole number a browser stores exactly. A batch holds at most 10,000 numbers, with at most 10 decimal places.',
          'There is no seed, so a draw cannot be repeated or replayed. If you need the same sequence again, for example in a test, use a seeded generator in your own code.',
          'The numbers have no memory: **Generate again** can produce a number that appeared in an earlier set.',
          'Everything runs in your browser. Nothing you enter or draw is sent or stored.'
        ],
        faq: [
          { q: 'Is it random enough for a raffle or giveaway?', a: 'Each number in the range has exactly the same chance, and nobody can predict the next one, because the numbers come from the secure random generator built into your browser. Whether a draw is fair also depends on how you run it, for example fixing the list of entries before you draw. For a regulated prize draw, follow the rules that apply to you.' },
          { q: 'What is modulo bias, and does this tool have it?', a: 'A simple way to get a number from 1 to 6 is to take a large random number and keep the remainder after dividing by 6. The large range does not divide evenly by 6, so some remainders come up slightly more often. This tool throws away the leftover values and draws again, so every outcome has the same chance.' },
          { q: 'Why does it say there is no number at that precision?', a: 'Because with the decimal places you chose, no value fits between your smallest and largest number. From 0.11 to 0.19 with 1 decimal place there is nothing (0.1 and 0.2 are both outside). Allow more decimal places or widen the range.' },
          { q: 'Why can I not ask for more numbers than the range holds?', a: 'With **No repeats** on, every number must be different, so you cannot ask for 7 different numbers from 1 to 6. Turn off **No repeats**, ask for fewer numbers, or widen the range.' }
        ],
        learnMore: [MDN_GET_RANDOM_VALUES, FISHER_YATES]
      }
    }
  },
  {
    slug: 'random-string-generator',
    category: 'generators',
    title: { en: 'Random String Generator', bn: 'Random String Generator' },
    description: {
      en: 'Make random strings from letters, digits, hex, Base32, URL-safe Base64, symbols or your own characters. Add a prefix or suffix, leave out look-alikes and see how many bits of randomness each string has.',
      bn: 'অক্ষর, অঙ্ক, hex, Base32, URL-safe Base64, চিহ্ন বা নিজের অক্ষর থেকে random স্ট্রিং বানান। আগে-পরে লেখা যোগ করা, একরকম দেখতে অক্ষর বাদ দেওয়া যায়, আর প্রতিটি স্ট্রিংয়ে কত বিট randomness আছে তাও দেখা যায়।'
    },
    keywords: ['random string generator', 'random string', 'random token', 'api key generator', 'random id', 'random hex', 'base32 string', 'base64url string', 'random characters', 'alphanumeric string', 'secret generator'],
    icon: 'shuffle',
    related: ['password-generator', 'uuid-generator', 'random-number-generator', 'base64-encoder'],
    guide: {
      en: {
        how: [
          'Choose the **Characters** to draw from, such as letters and digits, hexadecimal or URL-safe Base64. Choose **Your own characters…** to type exactly the characters you want.',
          'Set the **Length** of each string and **How many** strings you want.',
          'Optionally add **Text before** and **Text after** (for example `id_`), leave out look-alike characters (`i l 1 L o 0 O`), or forbid a character appearing twice in one string.',
          'Read **Randomness per string**. It is in bits: how many different strings are possible, written as a power of two. Press **Copy** or **Download** to keep the result.'
        ],
        tips: [
          'For a token nobody can guess, 128 bits or more is a common target. 32 hexadecimal characters give 128 bits and 22 URL-safe Base64 characters give 132 bits.',
          'URL-safe Base64 uses `A–Z a–z 0–9 - _`, which is safe in links and file names. Hexadecimal is easy to read aloud and compare.',
          'A prefix such as `sk_` or `id_` makes it easy to tell what kind of value a string is when you see it in a log.',
          'Choose **JSON array** to paste a batch straight into code or a test fixture.'
        ],
        limits: [
          'The strings in one batch are not compared with each other. With short strings or a small set of characters, two can be the same by chance. Use enough bits, or check for duplicates where you store them.',
          'These are random alphabets, not encodings. This tool does not convert data to Base64 or hexadecimal: use the Base64 Encoder or Hex Converter for that.',
          'For passwords use the Password Generator. It guarantees the types of characters you choose and rates the strength.',
          'A string can be at most 4,096 characters long and a batch at most 1,000 strings. Characters you type yourself count as one each (emoji too), but a database or another system may store them as several bytes.'
        ],
        faq: [
          { q: 'Is the randomness good enough for API keys and tokens?', a: 'The randomness is the secure kind used for keys and tokens: it comes from your browser’s cryptographic generator, with no bias towards any character. Handle the result like any secret. Do not paste it into chats or tickets, and store it in a secrets manager. If your organization requires secrets to be created on a particular system, follow that rule.' },
          { q: 'What do bits of randomness mean?', a: 'They count how many different strings these settings can make, as a power of two. 62 characters and length 16 give 62 to the power of 16 possible strings, about 95 bits. Each extra bit doubles the number, so 128 bits is vastly more than 95.' },
          { q: 'What happens when I type the same character twice in my own set?', a: 'It is used once. Otherwise that character would be more likely than the others. The tool tells you how many repeats it ignored.' },
          { q: 'Which characters are in Base32?', a: 'The Base32 alphabet of RFC 4648 is the letters `A–Z` and the digits `2–7`, so 32 characters in all.' }
        ],
        learnMore: [MDN_GET_RANDOM_VALUES, RFC_4648]
      }
    }
  },
  {
    slug: 'password-generator',
    category: 'generators',
    title: { en: 'Password Generator', bn: 'Password Generator' },
    description: {
      en: 'Make strong random passwords in your browser: choose length and character types, leave out look-alike or awkward characters and see the strength in bits. Passwords are never sent or stored.',
      bn: 'ব্রাউজারেই শক্তিশালী random পাসওয়ার্ড বানান: দৈর্ঘ্য ও অক্ষরের ধরন বাছুন, একরকম দেখতে বা ঝামেলার অক্ষর বাদ দিন এবং বিটে শক্তি দেখুন। পাসওয়ার্ড কোথাও পাঠানো বা সংরক্ষণ করা হয় না।'
    },
    keywords: ['password generator', 'strong password generator', 'random password', 'secure password', 'generate password', 'password maker', 'passphrase', 'password length', 'password entropy', 'password bits'],
    icon: 'key',
    related: ['password-strength-analyzer', 'random-string-generator', 'sha256-generator', 'uuid-generator'],
    guide: {
      en: {
        how: [
          'Drag the **Length** slider, or type a number from 4 to 128. The default of 20 characters is a good starting point.',
          'Choose the **types of characters** to include: lowercase, uppercase, digits and symbols. Open **Symbols to use** to remove symbols that a website does not accept.',
          'Optionally leave out look-alikes (`i l 1 L o 0 O`), leave out awkward symbols, or forbid repeated characters. **Every chosen type at least once** helps with sites that insist on a mix.',
          'Press **Copy** beside a password and save it in your password manager straight away. Use **Hide** when someone can see your screen, and **Clear** to remove the passwords from the page.'
        ],
        tips: [
          'Length does most of the work. With all four types and the default symbols there are 89 characters to choose from, so each extra character multiplies the number of possible passwords by 89.',
          'Use a different password for every account and let a password manager remember them. Turn on two-step verification where a site offers it.',
          'Current NIST guidance asks sites to accept passwords of at least 64 characters and not to force composition rules or regular changes. Many sites still do, which is why the type options are here.',
          'If a site rejects a symbol, delete it from **Symbols to use** and generate again. If a password will be typed by hand, leave out look-alikes.'
        ],
        limits: [
          'The strength figure describes the settings, not a password you invented. It counts how many different passwords the settings can make, assuming each is equally likely, which is only true for generated passwords. Use the Password Strength Analyzer for a password you chose yourself.',
          'The strength bands (under 28 bits very weak, under 50 weak, under 70 fair, under 100 strong, 100 or more very strong) are this tool’s own rule of thumb. There is no official scale.',
          'A password is only as safe as where you keep it. Anyone who can see your screen, your clipboard or your password manager can read it, and a copied password can stay on the clipboard until you copy something else.',
          'Some sites cut off long passwords or refuse some symbols. If a site rejects a password, shorten it or change the symbol list instead of choosing something simple.',
          'There is no passphrase (word list) mode. It would need a word list from a source this tool can vouch for.',
          'Nothing is remembered. There is no history, and passwords are gone when you reload or close the page.'
        ],
        faq: [
          { q: 'Are my passwords sent to a server or saved anywhere?', a: 'No. They are created in this page with your browser’s secure random number generator and kept only in the page’s memory. They are not sent, and they are not written to cookies, browser storage or the address bar. You can open your browser’s developer tools, watch the Network tab and see that generating a password makes no request.' },
          { q: 'Does “Every chosen type at least once” make passwords weaker?', a: 'Slightly in theory, because it rules out passwords that lack a type. The tool counts the passwords that remain exactly and includes that in the bits shown. At 20 characters the difference is a small fraction of a bit.' },
          { q: 'What are awkward symbols?', a: 'Symbols that cause trouble when pasted into a command line, a URL, a CSV or JSON file, or an HTML page: `( ) [ ] { } / \\ \' " ~ , ; : . < >`. Leaving them out makes the set smaller, so add a few characters to the length.' },
          { q: 'Why 20 characters by default?', a: 'With all four types, 20 characters give about 128 bits of randomness, which is far more than any practical guessing attack can search. Shorter passwords are fine for accounts with two-step verification and rate limits; use the length your own risk calls for.' }
        ],
        learnMore: [NIST_63B, OWASP_AUTH, MDN_GET_RANDOM_VALUES]
      }
    }
  },
  {
    slug: 'qr-code-generator',
    category: 'generators',
    title: { en: 'QR Code Generator', bn: 'QR Code Generator' },
    description: {
      en: 'Create QR codes for links, text, Wi-Fi, email, phone, SMS, map locations and contact cards. Choose error correction, size and colors, then download PNG or SVG. Drawn in your browser; nothing is uploaded.',
      bn: 'লিংক, লেখা, Wi-Fi, ইমেইল, ফোন, SMS, মানচিত্রের স্থান ও কন্টাক্ট কার্ডের QR কোড বানান। ত্রুটি সংশোধন, সাইজ ও রঙ বাছুন, তারপর PNG বা SVG ডাউনলোড করুন। ব্রাউজারেই আঁকা হয়, কিছু আপলোড হয় না।'
    },
    keywords: ['qr code generator', 'qr code', 'qr maker', 'wifi qr code', 'vcard qr code', 'link to qr code', 'url qr code', 'qr code svg', 'qr code png', 'mailto qr code', 'sms qr code', 'free qr code'],
    icon: 'qr-code',
    related: ['url-encoder', 'url-validator', 'meta-tag-generator', 'random-string-generator'],
    guide: {
      en: {
        how: [
          'Under **What should the code do?** choose text or a link, a Wi-Fi network, an email, a phone call, an SMS, a map location or a contact card, and fill in the fields. The code changes as you type.',
          'Under **Options** choose the **Error correction** level, the **Image size**, the **Quiet zone** and the colors. Keep dark modules on a light background.',
          'Check **Text inside the code**. That is exactly what a scanner will read, and what appears if a phone shows it as plain text.',
          'Press **PNG** or **SVG** to download, or **Copy SVG** to paste the vector code. Scan the result with your own phone before you print or publish it.'
        ],
        tips: [
          'Level **M** (about 15% of the code can be lost) suits most uses. Choose **Q** or **H** for stickers that may get scratched or dirty, and **L** when you want the smallest code.',
          'SVG stays sharp at any size, so use it for print. The PNG uses a whole number of pixels per module so its edges stay crisp; choose a size a little larger than you need instead of enlarging a small PNG.',
          'Less data makes a simpler code that is easier to scan. A short link scans more easily than a long one.',
          'A link should start with `https://`. Without it many scanners show the text instead of opening it.'
        ],
        limits: [
          'A QR code holds at most 2,953 bytes of ordinary text at level L, 2,331 at M, 1,663 at Q and 1,273 at H. Text made only of digits or capital letters holds more. The tool tells you when the content does not fit.',
          'The Wi-Fi code uses the `WIFI:` format described by the ZXing project. It is widely read by phone cameras but is not part of the QR standard, so some readers ignore it. It has no separate value for WPA3, so the code says WPA. Names or passwords made only of the digits 0–9 and letters a–f can be mistaken for hexadecimal by some older readers; this tool writes them as typed.',
          'What a phone does with an email, SMS or location code depends on the scanner app. Some ignore the message text, so test with the phones your readers use.',
          'A Wi-Fi code contains the password in plain form. Anyone who sees the code can read it.',
          'No logo or picture is added to the middle of the code. A logo covers modules and relies on error correction to make up for them.',
          'The code holds your content itself. It does not expire, and nothing about scans is counted. To change where a code leads later, make it point to a link you control.'
        ],
        faq: [
          { q: 'Is the text I type sent anywhere?', a: 'No. The code is calculated and drawn in your browser. Nothing is uploaded, and there is no account.' },
          { q: 'What is error correction?', a: 'The code carries extra data so a scanner can rebuild the content when part of the code is dirty, damaged or covered. Level L restores about 7%, M about 15%, Q about 25% and H about 30%. Higher levels need more modules, so the code is denser.' },
          { q: 'What is the quiet zone?', a: 'The empty border around the code. Scanners use it to find the edges. The usual minimum is 4 modules, which is why the tool warns about less.' },
          { q: 'Why is my code so dense?', a: 'The amount of content decides it. The tool picks the smallest version (21 × 21 modules up to 177 × 177) that holds your content at the chosen error-correction level. Shorten the text or lower the level to make it simpler.' },
          { q: 'Can I scan a light code on a dark background?', a: 'Many scanners cannot read it. The tool warns you. Use dark modules on a light background with strong contrast.' }
        ],
        learnMore: [QR_ERROR_CORRECTION, QR_VERSIONS, QR_WIKIPEDIA, ZXING_CONTENTS, RFC_6068, RFC_5724, RFC_3966, RFC_5870, RFC_2426]
      }
    }
  },
  {
    slug: 'lorem-ipsum-generator',
    category: 'generators',
    title: { en: 'Lorem Ipsum Generator', bn: 'Lorem Ipsum Generator' },
    description: {
      en: 'Generate Lorem ipsum placeholder text as paragraphs, sentences or words, in plain text or HTML. Choose whether it starts with the classic opening line, then copy or download it.',
      bn: 'অনুচ্ছেদ, বাক্য বা শব্দ হিসেবে Lorem ipsum প্লেসহোল্ডার লেখা তৈরি করুন, সাধারণ লেখা বা HTML-এ। ক্লাসিক শুরুর লাইন দিয়ে শুরু হবে কি না বাছুন, তারপর কপি বা ডাউনলোড করুন।'
    },
    keywords: ['lorem ipsum generator', 'lorem ipsum', 'placeholder text', 'dummy text', 'filler text', 'sample text', 'lipsum', 'fake paragraphs', 'random text'],
    icon: 'pilcrow',
    related: ['word-counter', 'random-string-generator', 'html-formatter', 'text-case-converter'],
    guide: {
      en: {
        how: [
          'Choose **Paragraphs**, **Sentences** or **Words** and how many you want.',
          'Choose **Plain text**, or **HTML paragraphs** to get each paragraph wrapped in a `<p>` tag.',
          'Keep **Start with “Lorem ipsum dolor sit amet…”** on for the traditional opening, or turn it off for a fully random start.',
          'Press **Copy** or **Download**. Press **Generate again** for different text with the same settings.'
        ],
        tips: [
          'Use **Words** for exact lengths, for example 8 to 12 words for a headline or button label.',
          'Switch off the classic opening when several samples sit next to each other, so they do not all begin the same way.',
          'Search your page for “lorem” before it goes live to be sure no placeholder text is left.'
        ],
        limits: [
          'The text is not real Latin and has no meaning. It is assembled at random from about 140 Latin-like words. Sentence lengths and commas are random too.',
          'Latin placeholder text does not show how real content will behave. Word lengths, line breaking and line height differ in other languages, Bangla included, so test layouts with real content in every language you support.',
          'One request makes at most 200 paragraphs, 1,000 sentences or 10,000 words.',
          'Everything is made in your browser. Nothing is sent or stored.'
        ],
        faq: [
          { q: 'Where does Lorem ipsum come from?', a: 'It is derived from sections 1.10.32 and 1.10.33 of Cicero’s De finibus bonorum et malorum, written in 45 BC. The passage was altered, with words added, removed and changed, until it stopped making sense in Latin. The first two words are a cut-off form of dolorem ipsum, which means pain itself.' },
          { q: 'Why use meaningless text?', a: 'Readers who see real sentences start to read them, and then judge the wording instead of the layout. Placeholder text looks like text without asking to be read.' },
          { q: 'Is the output always the same?', a: 'No. Every press of **Generate again** assembles new sentences. Only the classic opening, when it is switched on, repeats.' }
        ],
        learnMore: [LOREM_WIKIPEDIA]
      }
    }
  }
];
