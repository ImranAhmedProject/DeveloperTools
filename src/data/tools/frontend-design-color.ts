import type { ToolMeta } from './types';

/** Tool metadata: px↔rem and color converters / picker. One object per tool; see docs/ADDING-TOOLS.md. */

const CSS_COLOR_4 = { label: 'CSS Color Module Level 4 (W3C)', url: 'https://www.w3.org/TR/css-color-4/', kind: 'spec' } as const;
const MDN_COLOR_VALUES = { label: 'MDN — CSS color values', url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_colors/Color_values', kind: 'reference' } as const;
const MDN_LENGTH = { label: 'MDN — CSS length units (px, rem, em …)', url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/length', kind: 'reference' } as const;
const WCAG_RESIZE = { label: 'WCAG 2.2 — Understanding Resize Text (1.4.4)', url: 'https://www.w3.org/WAI/WCAG22/Understanding/resize-text.html', kind: 'spec' } as const;
const WCAG_CONTRAST = { label: 'WCAG 2.2 — Understanding Contrast (Minimum) (1.4.3)', url: 'https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html', kind: 'spec' } as const;

export const frontendDesignColorTools: ToolMeta[] = [
  {
    slug: 'px-to-rem',
    category: 'frontend',
    title: { en: 'PX to REM Converter', bn: 'PX থেকে REM কনভার্টার' },
    description: {
      en: 'Convert px to rem for a list of values or a whole stylesheet, using your own root font size. Selectors, comments, strings and url() are never touched, and thin 1px lines can stay in px.',
      bn: 'মানের তালিকা বা পুরো স্টাইলশিটে নিজের রুট ফন্ট সাইজ ধরে px-কে rem-এ রূপান্তর করুন। সিলেক্টর, কমেন্ট, স্ট্রিং ও url() কখনো বদলায় না; 1px-এর সরু রেখা px-ই থাকতে পারে।'
    },
    keywords: ['px to rem', 'pixels to rem', 'rem calculator', 'css units', 'root font size', 'convert css px', 'rem converter', 'responsive typography'],
    icon: 'ruler',
    related: ['rem-to-px', 'css-clamp-calculator', 'css-formatter', 'color-picker'],
    guide: {
      en: {
        how: [
          'Choose **A list of values** and type one list per line: `16`, `24px` or `12px 20px`. A bare number counts as px. Or choose **CSS code** and paste a stylesheet.',
          'Set the **Root font size** to what 1rem is on your site. Browsers start at 16px. A page that sets `html { font-size: 62.5% }` has 1rem = 10px.',
          'Pick the decimal places. Four places keep `0.0625rem` exact; fewer places give tidier numbers.',
          'In CSS mode, lengths up to **Keep px up to** (1px by default) stay in px, because borders and hairlines should not grow with the text. Set it to 0 to convert everything.',
          'Copy or download the result. Turn on **Show each input beside its result** to see which value became which.'
        ],
        tips: [
          'Open **Quick reference** under the panels for common sizes at your root font size.',
          'Use rem for font sizes and spacing that should grow when a visitor raises the default text size in their browser. Use px for borders, shadows and hairlines.',
          'Unitless numbers such as `line-height: 1.5` are never converted.'
        ],
        limits: [
          'The tool cannot see your real root font size. If your page sets `html { font-size }` to something else, enter that value here, or the rem numbers will be wrong.',
          'Only declaration values and `@media` / `@container` conditions are rewritten. Lengths in selectors, comments, strings and `url()` stay as they are, and so do `em`, `%`, `vw` and the other units.',
          'Conditions inside `@media` are converted with 1rem = 16px whatever root size you enter, because browsers evaluate rem there against their own default font size, not against `html { font-size }`.',
          'The CSS is scanned, not fully parsed. Unusual syntax may be skipped, so review the result before you ship it.'
        ],
        faq: [
          { q: 'Is rem better than px?', a: 'For text and spacing, usually: rem follows the text size a visitor chose in their browser settings and px does not, which matters for accessibility ([WCAG 1.4.4](https://www.w3.org/WAI/WCAG22/Understanding/resize-text.html) asks that text can be resized). Use px for things that must stay thin or exact, such as borders.' },
          { q: 'What is the difference between rem and em?', a: '`rem` is always relative to the root (`html`) font size. `em` is relative to the font size of the element itself (to the parent’s for the `font-size` property), so nested elements can compound. This tool converts only px and rem.' },
          { q: 'Why is 1px left alone in my CSS?', a: 'In CSS mode lengths up to the **Keep px up to** value stay in px so hairline borders do not become fractions of a pixel. Set the value to 0 to convert them too.' }
        ],
        learnMore: [MDN_LENGTH, WCAG_RESIZE]
      }
    }
  },
  {
    slug: 'rem-to-px',
    category: 'frontend',
    title: { en: 'REM to PX Converter', bn: 'REM থেকে PX কনভার্টার' },
    description: {
      en: 'Convert rem to px for a list of values or a whole stylesheet, using your own root font size. Handy for checking what a rem-based design measures on screen. Selectors, comments, strings and url() are left alone.',
      bn: 'মানের তালিকা বা পুরো স্টাইলশিটে নিজের রুট ফন্ট সাইজ ধরে rem-কে px-এ রূপান্তর করুন। rem-ভিত্তিক ডিজাইন স্ক্রিনে কত বড় হয় তা দেখতে কাজে লাগে। সিলেক্টর, কমেন্ট, স্ট্রিং ও url() বদলায় না।'
    },
    keywords: ['rem to px', 'rem to pixels', 'rem calculator', 'css units', 'root font size', 'convert rem', 'px converter', 'rem size in pixels'],
    icon: 'ruler',
    related: ['px-to-rem', 'css-clamp-calculator', 'css-formatter', 'color-picker'],
    guide: {
      en: {
        how: [
          'Choose **A list of values** and type one list per line: `1.5`, `2rem` or `0.5rem 1rem`. A bare number counts as rem. Or choose **CSS code** and paste a stylesheet.',
          'Set the **Root font size** to what 1rem is on your site. Browsers start at 16px, so 1.5rem is 24px. A page that sets `html { font-size: 62.5% }` has 1rem = 10px, so 1.5rem is 15px.',
          'Pick the decimal places (2 is enough for most designs).',
          'Copy or download the result. Turn on **Show each input beside its result** to see which value became which.'
        ],
        tips: [
          'Open **Quick reference** under the panels for common rem sizes at your root font size.',
          'To check what a design measures on screen, convert a whole stylesheet and read the px values.'
        ],
        limits: [
          'The tool cannot see your real root font size. Enter the value your page uses, or the px numbers will be wrong.',
          'The px result is what 1rem measures before a visitor changes their text size. A visitor who raised the default text size in their browser will see larger values.',
          'Only declaration values and `@media` / `@container` conditions are rewritten. Selectors, comments, strings and `url()` stay as they are, and so do `em`, `%`, `vw` and the other units.',
          'Conditions inside `@media` are converted with 1rem = 16px whatever root size you enter, because browsers evaluate rem there against their own default font size.',
          'The CSS is scanned, not fully parsed. Unusual syntax may be skipped, so review the result.'
        ],
        faq: [
          { q: 'How many pixels is 1rem?', a: '1rem is the font size of the `html` element. Browsers start at 16px, so 1rem is 16px unless the page or the visitor changed it.' },
          { q: 'Why do I get decimals such as 5.333px?', a: 'rem values that do not divide evenly produce fractions. Raise the decimal places to see them, or lower them to round. Browsers handle fractional pixels fine.' }
        ],
        learnMore: [MDN_LENGTH, WCAG_RESIZE]
      }
    }
  },
  {
    slug: 'color-picker',
    category: 'frontend',
    title: { en: 'Color Picker', bn: 'কালার পিকার' },
    description: {
      en: 'Pick a color with sliders, a hex or CSS value, or the screen eyedropper where your browser allows it. Copy it as HEX, RGB, HSL, HWB or OKLCH, check text contrast against WCAG, and browse tints and shades.',
      bn: 'স্লাইডার, হেক্স/CSS মান বা (ব্রাউজারে থাকলে) স্ক্রিন আইড্রপার দিয়ে রঙ বাছুন। HEX, RGB, HSL, HWB বা OKLCH-এ কপি করুন, WCAG অনুযায়ী লেখার কনট্রাস্ট যাচাই করুন এবং টিন্ট ও শেড দেখুন।'
    },
    keywords: ['color picker', 'colour picker', 'hex color', 'contrast checker', 'wcag contrast', 'eyedropper', 'tints and shades', 'oklch', 'hsl picker', 'color palette'],
    icon: 'pipette',
    related: ['hex-to-rgb', 'rgb-to-hex', 'hsl-color-converter', 'css-gradient-generator'],
    guide: {
      en: {
        how: [
          'Choose a color: press the colored box to open your system picker, move the **Hue**, **Saturation**, **Lightness** and **Opacity** sliders, or type a value such as `#3b82f6`, `rgb(59 130 246)`, `hsl(217 91% 60%)`, `hwb(217 23% 4%)` or `oklch(0.62 0.19 260)`.',
          'Copy the color from the **Formats** list in the notation you need. Every row has its own copy button.',
          'Open **Contrast checker**. The color above is the text color; enter or pick the background it sits on. The table shows which WCAG levels the pair meets.',
          'Press **Swap** to try the pair the other way round.',
          'Browse **Tints and shades**: lighter mixes with white and darker mixes with black. Press one to make it the current color.',
          'If your browser has the EyeDropper API (Chrome and Edge do), a **Pick from screen** button lets you take a color from anywhere on your screen.'
        ],
        tips: [
          'Gray has no hue of its own. The tool keeps your hue slider where it was when the color becomes gray, so it does not jump.',
          'WCAG asks for 4.5 : 1 for normal text and 3 : 1 for large text and for interface parts such as icons and input borders (level AA).',
          'OKLCH is handy for palettes: equal lightness steps look equally light, which HSL does not guarantee.'
        ],
        limits: [
          'A passing contrast ratio does not guarantee that text is easy to read. Font size, weight, spacing and the visitor’s eyes matter too.',
          'The ratio uses the WCAG 2.x formula, which is the one the guidelines require. It is known to be unreliable for some color pairs, for example light text on a saturated background, so test with real content as well.',
          'Everything is calculated in sRGB. OKLCH values for colors a screen cannot show are clipped to the nearest displayable color.',
          'Color names such as `tomato` are not supported yet: use hex, rgb(), hsl(), hwb() or oklch().',
          'The screen eyedropper depends on the browser (it is not available in Firefox or Safari at the time of writing) and may ask for permission.'
        ],
        faq: [
          { q: 'What do AA and AAA mean?', a: 'They are conformance levels of the Web Content Accessibility Guidelines. AA is the usual legal and policy target (4.5 : 1 for normal text, 3 : 1 for large text). AAA is stricter (7 : 1 and 4.5 : 1).' },
          { q: 'What counts as large text?', a: 'WCAG defines it as at least 18 points (24px) or 14 points (about 18.66px) in bold.' },
          { q: 'Does the color I pick leave my browser?', a: 'No. Everything runs on this page and nothing is saved or sent. The eyedropper, if you use it, only hands the page the one color you click.' },
          { q: 'Why does the ratio show 4.49 and fail, while another tool shows 4.5?', a: 'The WCAG rule is a threshold on the exact value, and values are not rounded up to pass. This tool shows the ratio rounded to two decimals, but never rounds a failing value up to the pass mark.' }
        ],
        learnMore: [WCAG_CONTRAST, { label: 'WebAIM — Contrast and Color Accessibility', url: 'https://webaim.org/articles/contrast/', kind: 'reference' }, CSS_COLOR_4, MDN_COLOR_VALUES, { label: 'MDN — oklch()', url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/color_value/oklch', kind: 'reference' }, { label: 'MDN — EyeDropper API', url: 'https://developer.mozilla.org/en-US/docs/Web/API/EyeDropper_API', kind: 'reference' }]
      }
    }
  },
  {
    slug: 'hex-to-rgb',
    category: 'frontend',
    title: { en: 'HEX to RGB Converter', bn: 'HEX থেকে RGB কনভার্টার' },
    description: {
      en: 'Convert hex colors (#ff5733, #f53, #ff573380) to rgb() or rgba(), one per line or inside a stylesheet. See a swatch for each color, or get every format at once: RGB, HSL, HWB and OKLCH.',
      bn: 'হেক্স রঙ (#ff5733, #f53, #ff573380) প্রতি লাইনে বা স্টাইলশিটের ভেতরেই rgb() / rgba()-তে রূপান্তর করুন। প্রতিটি রঙের সোয়াচ দেখুন, অথবা একসাথে সব ফরম্যাট পান: RGB, HSL, HWB ও OKLCH।'
    },
    keywords: ['hex to rgb', 'hex to rgba', 'color converter', 'hex color', 'css colors', 'convert hex', 'hex code', 'rgb color'],
    icon: 'hash',
    related: ['rgb-to-hex', 'hsl-color-converter', 'color-picker', 'css-gradient-generator'],
    guide: {
      en: {
        how: [
          'Type or paste hex colors, one per line: `#ff5733`, the short `#f53`, with transparency `#ff573380` or `#f538`, or without the # (`ff5733`).',
          'Choose how to **write** the result: `rgb(255, 87, 51)`, the modern `rgb(255 87 51)`, or just the numbers `255, 87, 51`.',
          'The swatches above the result show what each readable color looks like. A line the tool cannot read is marked ⚠ in the result, with the reason below it.',
          'Choose **Every format** to get RGB, HSL, HWB and OKLCH for each color in one block.',
          'To convert a stylesheet, choose **CSS code** and paste it. Only hex colors inside declarations change. Selectors such as `#header`, comments, strings and `url()` are left alone.'
        ],
        tips: [
          'Line N of the result belongs to line N of the input, so you can copy the result back next to your list. Turn on **Show each color beside its result** to see both.',
          'Hex with transparency has 4 or 8 digits. The result becomes `rgba(…)` (or `/ alpha` in the modern style).'
        ],
        limits: [
          'Only hex colors are accepted here. For rgb(), hsl(), hwb() or oklch() input use the HSL Color Converter.',
          'Color names such as `tomato` are not supported yet.',
          'Transparency in hex has 256 steps, so `#00000080` is 50.2% opaque (`0.502`), not exactly 0.5.'
        ],
        faq: [
          { q: 'Why does #00000080 become rgba(0, 0, 0, 0.502)?', a: 'Hex stores transparency as a number from 0 to 255. `80` in hex is 128, and 128 ÷ 255 is 0.502. Browsers treat both writings as the same color. Writing alpha 0.5 and converting back gives `#00000080` again.' },
          { q: 'What do 3-digit and 4-digit hex colors mean?', a: 'Each digit is doubled: `#f53` is `#ff5533` and `#f538` is `#ff553388`.' }
        ],
        learnMore: [{ label: 'CSS Color Module Level 4 — hex notation', url: 'https://www.w3.org/TR/css-color-4/#hex-notation', kind: 'spec' }, MDN_COLOR_VALUES]
      }
    }
  },
  {
    slug: 'rgb-to-hex',
    category: 'frontend',
    title: { en: 'RGB to HEX Converter', bn: 'RGB থেকে HEX কনভার্টার' },
    description: {
      en: 'Convert rgb() and rgba() colors, or plain channel numbers like 255, 87, 51, to hex. Choose uppercase, short form and transparency, or rewrite every rgb() in a stylesheet in one go.',
      bn: 'rgb() ও rgba() রঙ, অথবা 255, 87, 51-এর মতো সাধারণ চ্যানেল সংখ্যাকে হেক্সে রূপান্তর করুন। বড় হাতের অক্ষর, সংক্ষিপ্ত রূপ ও স্বচ্ছতা বেছে নিন, অথবা স্টাইলশিটের সব rgb() একবারে বদলান।'
    },
    keywords: ['rgb to hex', 'rgba to hex', 'color converter', 'hex color', 'css colors', 'convert rgb', 'hex code', 'rgb color'],
    icon: 'palette',
    related: ['hex-to-rgb', 'hsl-color-converter', 'color-picker', 'css-gradient-generator'],
    guide: {
      en: {
        how: [
          'Type or paste RGB colors, one per line: `rgb(255, 87, 51)`, `rgb(255 87 51 / 50%)`, `rgba(0, 0, 0, 0.5)`, or only the numbers `255, 87, 51`. Percentages such as `rgb(100% 50% 0%)` work too.',
          'Tick **Uppercase letters** or **Short form when possible** (`#ffffff` becomes `#fff`) if you need them.',
          'Choose the **Transparency**: Auto adds two digits only when the color is not fully opaque, Always adds them to every color, Never drops the alpha value.',
          'The swatches above the result show what each readable color looks like. A line the tool cannot read is marked ⚠ in the result, with the reason below it.',
          'To convert a stylesheet, choose **CSS code** and paste it. Every `rgb()` and `rgba()` with plain numbers inside a declaration becomes hex; selectors, comments, strings and `url()` are left alone.'
        ],
        tips: [
          'Channel values above 255 or below 0 are clamped, as browsers do, and the tool tells you when that happened.',
          'The short form only applies when every pair of digits repeats, so `#ff8800` becomes `#f80` and `#ff8801` stays as it is.'
        ],
        limits: [
          'Only rgb() input is accepted here. For hex, hsl(), hwb() or oklch() use the HSL Color Converter or the HEX to RGB Converter.',
          'Colors written with `var()` or `calc()` inside, such as `rgb(var(--r) var(--g) var(--b))`, cannot be computed and are left as written.',
          'Hex has 256 steps of transparency, so `rgba(0, 0, 0, 0.5)` becomes `#00000080`, which is 50.2%. The difference is invisible but not zero.'
        ],
        faq: [
          { q: 'How do I convert 255, 87, 51 to hex?', a: 'Type `255, 87, 51` on a line. Each number becomes two hex digits, so the result is `#ff5733`.' },
          { q: 'Can hex colors have transparency?', a: 'Yes: 8 digits (`#ff573380`) or 4 digits (`#f538`). The last pair is the alpha value from 00 (invisible) to ff (opaque).' }
        ],
        learnMore: [{ label: 'CSS Color Module Level 4 — hex notation', url: 'https://www.w3.org/TR/css-color-4/#hex-notation', kind: 'spec' }, MDN_COLOR_VALUES]
      }
    }
  },
  {
    slug: 'hsl-color-converter',
    category: 'frontend',
    title: { en: 'HSL Color Converter', bn: 'HSL কালার কনভার্টার' },
    description: {
      en: 'Convert any color between HSL, RGB, hex, HWB and OKLCH, one per line. Accepts hex, rgb(), hsl(), hwb() and oklch() in the old comma or the new space syntax, with transparency.',
      bn: 'যেকোনো রঙ HSL, RGB, হেক্স, HWB ও OKLCH-এর মধ্যে রূপান্তর করুন, প্রতি লাইনে একটি। hex, rgb(), hsl(), hwb() ও oklch() পুরনো কমা বা নতুন স্পেস স্টাইলে, স্বচ্ছতাসহ গ্রহণ করে।'
    },
    keywords: ['hsl converter', 'hsl to rgb', 'rgb to hsl', 'hsl to hex', 'hex to hsl', 'hwb', 'oklch converter', 'color space converter', 'hsla'],
    icon: 'sliders',
    related: ['hex-to-rgb', 'rgb-to-hex', 'color-picker', 'css-gradient-generator'],
    guide: {
      en: {
        how: [
          'Type or paste colors, one per line, in any supported form: `#ff5733`, `rgb(30, 144, 255)`, `hsl(120 60% 40%)`, `hwb(200 10% 20%)`, `oklch(0.7 0.15 150)`. A hex color may be written without the #.',
          'Choose what to **Convert to**: HSL, RGB, Hex, HWB, OKLCH, or **All formats** for one block per color.',
          'Pick the **Function style**: commas (`hsl(11, 100%, 60%)`, with `hsla()` for transparency) or the modern spaces (`hsl(11 100% 60% / 0.5)`).',
          'Use **Decimals** to keep more precision. With none, HSL values are rounded to whole numbers, which can shift a color by one step when converted back.',
          'A line the tool cannot read is marked ⚠ in the result, with the reason below it.'
        ],
        tips: [
          'HSL, HWB and OKLCH are easier to adjust by hand than hex: change the lightness number to make a color lighter or darker.',
          'Angles in the hue can use `deg`, `grad`, `rad` or `turn`, for example `hsl(0.5turn 100% 50%)`.'
        ],
        limits: [
          'Color names such as `tomato`, and `lab()`, `lch()` or `color()` notations, are not supported yet.',
          'Everything is converted through sRGB. An OKLCH color that a screen cannot show is clipped to the nearest displayable color, and the tool tells you so.',
          'HSL values with no decimals are rounded. Hex is exact: converting a hex color to HSL (without decimals) and back may differ by one step in a channel.'
        ],
        faq: [
          { q: 'What is the difference between HSL and HWB?', a: 'Both use a hue angle. HSL describes saturation and lightness; HWB describes how much white and black are mixed into the pure hue, which many people find more intuitive.' },
          { q: 'What is OKLCH?', a: 'A notation from CSS Color Level 4 based on the Oklab color space. Its lightness follows how bright a color looks, so it is good for building palettes. Current versions of the major browsers support `oklch()`.' }
        ],
        learnMore: [CSS_COLOR_4, MDN_COLOR_VALUES, { label: 'MDN — oklch()', url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/color_value/oklch', kind: 'reference' }]
      }
    }
  }
];
