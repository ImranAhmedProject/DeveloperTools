/**
 * CSS reset builder. Every part of the reset is a small, named piece of CSS written by hand, so the output is exactly what the
 * tool says it is: nothing is generated from a template engine and nothing is fetched. Pure functions; unit-tested in css-reset.test.ts
 * and checked in a real browser (CSSStyleSheet.replaceSync + computed styles) by the interaction script of the tool.
 */
import type { Problem } from '@/lib/web/problems';
import { hasErrors } from '@/lib/web/problems';

export type ListMode = 'keep' | 'role' | 'all';

export interface ResetConfig {
  boxSizing: boolean;
  margins: boolean;
  lists: ListMode;
  body: boolean;
  lineHeight: string;
  fullHeight: boolean;
  textSizeAdjust: boolean;
  media: boolean;
  formFonts: boolean;
  textWrap: boolean;
  headings: boolean;
  tables: boolean;
  links: boolean;
  hidden: boolean;
  isolation: boolean;
  reducedMotion: boolean;
  smoothing: boolean;
  layer: boolean;
  layerName: string;
  comments: boolean;
  minify: boolean;
}

export type ToggleId = 'boxSizing' | 'margins' | 'body' | 'fullHeight' | 'textSizeAdjust' | 'media' | 'formFonts' | 'textWrap' | 'headings' | 'tables' | 'links' | 'hidden' | 'isolation' | 'reducedMotion' | 'smoothing';

export interface Bilingual {
  en: string;
  bn: string;
}

export interface ToggleInfo {
  id: ToggleId;
  title: Bilingual;
  /** One sentence on what the rule does and why it is there. */
  why: Bilingual;
  /** A caution that is shown next to the switch when it is on. */
  caution?: Bilingual;
}

/** The switches, in the order they appear in the tool and in the output. */
export const TOGGLES: readonly ToggleInfo[] = [
  {
    id: 'boxSizing',
    title: { en: 'Border-box sizing', bn: 'বর্ডার-বক্স মাপ' },
    why: { en: 'Padding and borders are counted inside an element’s width and height, so a box set to 50% stays 50%.', bn: 'প্যাডিং ও বর্ডার উপাদানের প্রস্থ-উচ্চতার ভেতরেই গোনা হয়, তাই ৫০% দেওয়া বক্স ৫০%-ই থাকে।' }
  },
  {
    id: 'margins',
    title: { en: 'Remove default margins', bn: 'ডিফল্ট মার্জিন সরান' },
    why: { en: 'Every element starts with no margin, so spacing comes only from rules you write.', bn: 'প্রতিটি উপাদান মার্জিন ছাড়াই শুরু হয়, ফাঁক আসে শুধু আপনার লেখা নিয়ম থেকে।' },
    caution: { en: 'Paragraphs, headings and lists will touch each other until you add your own spacing.', bn: 'নিজে ফাঁক না দেওয়া পর্যন্ত অনুচ্ছেদ, শিরোনাম ও তালিকা গায়ে গায়ে লেগে থাকবে।' }
  },
  {
    id: 'body',
    title: { en: 'Readable body text', bn: 'পড়ার উপযোগী মূল লেখা' },
    why: { en: 'A line height that scales with the font size, so every line of text has room to breathe.', bn: 'ফন্টের মাপের সঙ্গে বাড়ে এমন লাইন-উচ্চতা, ফলে প্রতিটি লাইন একটু জায়গা পায়।' }
  },
  {
    id: 'fullHeight',
    title: { en: 'Page at least as tall as the window', bn: 'পাতা অন্তত উইন্ডোর সমান লম্বা' },
    why: { en: 'The page body fills the window even when it has little content, which helps a footer stay at the bottom.', bn: 'কনটেন্ট কম হলেও পাতার বডি উইন্ডো ভরে রাখে, ফলে ফুটার নিচে থাকে।' },
    caution: { en: 'It uses 100vh. On phones that can be taller than the visible area while the address bar is showing, so a short page may still scroll a little.', bn: 'এটি 100vh ব্যবহার করে। ফোনে ঠিকানার বার দেখা গেলে তা দৃশ্যমান অংশের চেয়ে লম্বা হতে পারে, তাই ছোট পাতাও একটু স্ক্রল হতে পারে।' }
  },
  {
    id: 'textSizeAdjust',
    title: { en: 'Stop phones from resizing text', bn: 'ফোনে লেখার মাপ বদলানো বন্ধ' },
    why: { en: 'Some mobile browsers enlarge text on their own (for example when the phone turns sideways); this asks them not to.', bn: 'কিছু মোবাইল ব্রাউজার নিজে থেকে লেখা বড় করে (যেমন ফোন আড়াআড়ি করলে); এটি তাদের তা না করতে বলে।' },
    caution: { en: 'text-size-adjust is not supported everywhere; browsers that do not know it ignore the rule.', bn: 'text-size-adjust সব ব্রাউজারে চলে না; যারা চেনে না তারা নিয়মটি উপেক্ষা করে।' }
  },
  {
    id: 'media',
    title: { en: 'Responsive images and media', bn: 'রেসপনসিভ ছবি ও মিডিয়া' },
    why: { en: 'Images, video, canvas and SVG never grow wider than their container and no longer leave a gap under them.', bn: 'ছবি, ভিডিও, ক্যানভাস ও SVG কখনো নিজের বক্সের চেয়ে চওড়া হয় না, নিচে ফাঁকও থাকে না।' }
  },
  {
    id: 'formFonts',
    title: { en: 'Form controls use the page font', bn: 'ফর্মের ঘরে পাতার ফন্ট' },
    why: { en: 'Inputs, buttons, selects and text areas inherit the font instead of using the system’s small default.', bn: 'ইনপুট, বোতাম, সিলেক্ট ও টেক্সট এরিয়া সিস্টেমের ছোট ফন্টের বদলে পাতার ফন্ট নেয়।' }
  },
  {
    id: 'textWrap',
    title: { en: 'Better line breaks', bn: 'ভালো লাইন ভাঙা' },
    why: { en: 'Long words wrap instead of overflowing, headings are balanced and paragraphs avoid a single word on the last line.', bn: 'লম্বা শব্দ উপচে না গিয়ে ভাঙে, শিরোনাম সমান ভাগ হয়, আর অনুচ্ছেদের শেষ লাইনে একা শব্দ কমে।' },
    caution: { en: 'Browsers that do not know text-wrap simply ignore those two lines.', bn: 'যে ব্রাউজার text-wrap চেনে না সে ওই দুটি লাইন উপেক্ষা করে।' }
  },
  {
    id: 'headings',
    title: { en: 'Plain headings', bn: 'সাদামাটা শিরোনাম' },
    why: { en: 'Headings start at the size and weight of body text; you choose each size yourself.', bn: 'শিরোনাম মূল লেখার মাপ ও ওজনে শুরু হয়; প্রতিটির মাপ আপনি ঠিক করেন।' },
    caution: { en: 'Without your own heading styles, h1 to h6 will look like ordinary text.', bn: 'নিজের শিরোনাম-স্টাইল না দিলে h1 থেকে h6 সাধারণ লেখার মতো দেখাবে।' }
  },
  {
    id: 'tables',
    title: { en: 'Tidy tables', bn: 'গোছানো টেবিল' },
    why: { en: 'Cell borders collapse into one line and there is no gap between cells.', bn: 'ঘরের বর্ডার এক রেখায় মিশে যায়, ঘরের মাঝে ফাঁক থাকে না।' }
  },
  {
    id: 'links',
    title: { en: 'Links take the text colour', bn: 'লিংকে লেখার রং' },
    why: { en: 'Links inherit the colour of the text around them instead of the browser’s blue and purple.', bn: 'লিংক ব্রাউজারের নীল-বেগুনির বদলে আশপাশের লেখার রং নেয়।' },
    caution: { en: 'Style links yourself afterwards (for example with an underline) so that people can still tell them apart.', bn: 'পরে নিজে লিংকের স্টাইল দিন (যেমন আন্ডারলাইন), যাতে সহজে চেনা যায়।' }
  },
  {
    id: 'hidden',
    title: { en: 'The hidden attribute always wins', bn: 'hidden অ্যাট্রিবিউট সবসময় কাজ করে' },
    why: { en: 'An element with the hidden attribute stays hidden even when your own CSS sets display: flex or grid on it.', bn: 'hidden দেওয়া উপাদান লুকিয়েই থাকে, আপনার CSS-এ display: flex বা grid দিলেও।' }
  },
  {
    id: 'isolation',
    title: { en: 'Isolate the app root', bn: 'অ্যাপের রুট আলাদা রাখুন' },
    why: { en: 'Creates a separate stacking context for #root and #__next, so z-index values inside the app cannot fight with outside elements.', bn: '#root ও #__next-এর জন্য আলাদা স্ট্যাকিং কনটেক্সট তৈরি করে, ফলে অ্যাপের ভেতরের z-index বাইরের উপাদানের সঙ্গে ঝগড়া করে না।' }
  },
  {
    id: 'reducedMotion',
    title: { en: 'Respect “reduce motion”', bn: '“কম নড়াচড়া” সেটিং মানুন' },
    why: { en: 'When the visitor asks their device for less motion, animations and transitions are cut to almost nothing.', bn: 'দর্শক ডিভাইসে কম নড়াচড়া চাইলে অ্যানিমেশন ও ট্রানজিশন প্রায় শূন্যে নামে।' },
    caution: { en: 'This is a blunt rule that only touches CSS. Animations driven by JavaScript need their own check.', bn: 'এটি একটু স্থূল নিয়ম এবং শুধু CSS-এ কাজ করে। JavaScript-চালিত অ্যানিমেশন আলাদা করে দেখতে হবে।' }
  },
  {
    id: 'smoothing',
    title: { en: 'Smoother text on macOS', bn: 'macOS-এ মসৃণ লেখা' },
    why: { en: 'Turns on grayscale font smoothing in Safari and Firefox on macOS.', bn: 'macOS-এ Safari ও Firefox-এ গ্রেস্কেল ফন্ট স্মুদিং চালু করে।' },
    caution: { en: 'These two properties are not part of any standard and only have an effect on macOS. Light text on a dark page looks thinner with them.', bn: 'এই দুটি প্রপার্টি কোনো মানের অংশ নয় এবং শুধু macOS-এ কাজ করে। গাঢ় পাতায় হালকা লেখা এতে সরু দেখায়।' }
  }
];

export const TOGGLE_IDS: readonly ToggleId[] = TOGGLES.map((t) => t.id);

const OFF = (): ResetConfig => ({
  boxSizing: false,
  margins: false,
  lists: 'keep',
  body: false,
  lineHeight: '1.5',
  fullHeight: false,
  textSizeAdjust: false,
  media: false,
  formFonts: false,
  textWrap: false,
  headings: false,
  tables: false,
  links: false,
  hidden: false,
  isolation: false,
  reducedMotion: false,
  smoothing: false,
  layer: false,
  layerName: 'reset',
  comments: true,
  minify: false
});

export type PresetId = 'modern' | 'minimal' | 'classic';

export const PRESETS: Record<PresetId, ResetConfig> = {
  /** What most new projects want: sane sizing, no margins, responsive media, form fonts, visible hidden. */
  modern: { ...OFF(), boxSizing: true, margins: true, lists: 'role', body: true, textSizeAdjust: true, media: true, formFonts: true, textWrap: true, hidden: true },
  /** Two rules: sizing and margins. */
  minimal: { ...OFF(), boxSizing: true, margins: true },
  /** Everything except the two debatable choices (macOS font smoothing and link colour): a blank slate in the spirit of the classic resets. */
  classic: { ...OFF(), boxSizing: true, margins: true, lists: 'all', body: true, fullHeight: true, textSizeAdjust: true, media: true, formFonts: true, textWrap: true, headings: true, tables: true, hidden: true, isolation: true, reducedMotion: true }
};

export const DEFAULT_RESET: ResetConfig = PRESETS.modern;

/** Which preset a configuration equals, ignoring the output options (layer, comments, minify, line height). */
export function matchingPreset(config: ResetConfig): PresetId | null {
  for (const id of Object.keys(PRESETS) as PresetId[]) {
    const p = PRESETS[id];
    if (p.lists === config.lists && TOGGLE_IDS.every((k) => p[k] === config[k])) return id;
  }
  return null;
}

/* -------------------------------------------------------------------------------------------------------- validation */

/** CSS-wide keywords cannot be used as a layer name. */
const CSS_WIDE = new Set(['initial', 'inherit', 'unset', 'revert', 'revert-layer', 'default']);
const IDENT = /^-?[_a-zA-Z][_a-zA-Z0-9-]*$/;

export function layerNameProblem(name: string): string | null {
  const trimmed = name.trim();
  if (trimmed === '') return 'The layer name is empty. Use a name such as reset.';
  if (trimmed.length > 60) return 'The layer name is longer than 60 characters.';
  for (const part of trimmed.split('.')) {
    if (part === '') return 'The layer name has an empty part. Write names like reset or base.reset, with no leading, trailing or double dots.';
    if (!IDENT.test(part)) return `“${part}” is not a valid layer name. Use letters, digits, hyphens and underscores, and do not start with a digit.`;
    if (CSS_WIDE.has(part.toLowerCase())) return `“${part}” is a reserved CSS word and cannot be a layer name.`;
  }
  return null;
}

/** Parses a unitless line height. Returns the normalised text or null. */
export function parseLineHeight(text: string): string | null {
  const trimmed = text.trim();
  if (!/^\d+(\.\d+)?$/.test(trimmed)) return null;
  const n = Number(trimmed);
  if (!Number.isFinite(n) || n < 1 || n > 3) return null;
  return String(Math.round(n * 1000) / 1000);
}

/* ----------------------------------------------------------------------------------------------------------- output */

interface Block {
  comment: string;
  css: string;
}

function blocksFor(config: ResetConfig, lineHeight: string): Block[] {
  const out: Block[] = [];
  if (config.boxSizing) out.push({ comment: 'Padding and border are included in an element’s width and height.', css: '*,\n*::before,\n*::after {\n  box-sizing: border-box;\n}' });
  if (config.margins) out.push({ comment: 'Start without default margins.', css: '* {\n  margin: 0;\n}' });
  if (config.lists === 'role') out.push({ comment: 'Remove bullets only from lists that say role="list" (keeps list semantics in Safari with VoiceOver).', css: "ul[role='list'],\nol[role='list'] {\n  list-style: none;\n  padding: 0;\n}" });
  if (config.lists === 'all') out.push({ comment: 'Remove bullets, numbers and indentation from every list.', css: 'ul,\nol {\n  list-style: none;\n  padding: 0;\n}' });
  if (config.textSizeAdjust) out.push({ comment: 'Keep text size when a phone is rotated.', css: 'html {\n  -webkit-text-size-adjust: 100%;\n  text-size-adjust: 100%;\n}' });
  if (config.body) out.push({ comment: 'A line height that scales with the font size.', css: `body {\n  line-height: ${lineHeight};\n}` });
  if (config.fullHeight) out.push({ comment: 'The page is at least as tall as the window.', css: 'body {\n  min-height: 100vh;\n}' });
  if (config.smoothing) out.push({ comment: 'Grayscale font smoothing on macOS (not standard).', css: 'body {\n  -webkit-font-smoothing: antialiased;\n  -moz-osx-font-smoothing: grayscale;\n}' });
  if (config.headings) out.push({ comment: 'Headings start like body text.', css: 'h1,\nh2,\nh3,\nh4,\nh5,\nh6 {\n  font-size: inherit;\n  font-weight: inherit;\n}' });
  if (config.media) {
    out.push({ comment: 'Media never overflows its container and has no baseline gap.', css: 'img,\npicture,\nvideo,\ncanvas,\nsvg {\n  display: block;\n  max-width: 100%;\n}' });
    out.push({ comment: 'Keep the aspect ratio when a width limit shrinks the image.', css: 'img,\nvideo {\n  height: auto;\n}' });
  }
  if (config.formFonts) out.push({ comment: 'Form controls use the font of the page.', css: 'input,\nbutton,\ntextarea,\nselect {\n  font: inherit;\n}' });
  if (config.textWrap) {
    out.push({ comment: 'Long words wrap instead of overflowing.', css: 'p,\nh1,\nh2,\nh3,\nh4,\nh5,\nh6 {\n  overflow-wrap: break-word;\n}' });
    out.push({ comment: 'Nicer line breaks (ignored where text-wrap is not supported).', css: 'p {\n  text-wrap: pretty;\n}\n\nh1,\nh2,\nh3,\nh4,\nh5,\nh6 {\n  text-wrap: balance;\n}' });
  }
  if (config.tables) out.push({ comment: 'One line between cells, no gaps.', css: 'table {\n  border-collapse: collapse;\n  border-spacing: 0;\n}' });
  if (config.links) out.push({ comment: 'Links use the colour of the surrounding text.', css: 'a {\n  color: inherit;\n}' });
  if (config.hidden) out.push({ comment: 'The hidden attribute wins over display values set by your own CSS (hidden="until-found" is left alone).', css: '[hidden]:not([hidden="until-found" i]) {\n  display: none !important;\n}' });
  if (config.isolation) out.push({ comment: 'A separate stacking context for the app root.', css: '#root,\n#__next {\n  isolation: isolate;\n}' });
  if (config.reducedMotion)
    out.push({
      comment: 'Almost no motion for visitors who ask their device for less.',
      css: '@media (prefers-reduced-motion: reduce) {\n  *,\n  *::before,\n  *::after {\n    animation-duration: 0.01ms !important;\n    animation-iteration-count: 1 !important;\n    transition-duration: 0.01ms !important;\n    scroll-behavior: auto !important;\n  }\n}'
    });
  return out;
}

/**
 * Squeezes CSS that this file wrote itself into the fewest characters without changing what it says: comments go, runs of white
 * space become one space or nothing, the last `;` of a block goes. Text inside strings is copied untouched. It is meant for the
 * known, simple shape of the generated output (not an all-purpose minifier), and the tests compare its result with the readable
 * text through Prettier for every kind of output the tool can write.
 */
export function compactCss(css: string): string {
  let out = '';
  let space = false;
  let depth = 0;
  let paren = 0;
  const last = (): string => out[out.length - 1] ?? '';
  for (let i = 0; i < css.length; i++) {
    const ch = css[i] as string;
    if (ch === '/' && css[i + 1] === '*') {
      const end = css.indexOf('*/', i + 2);
      i = end < 0 ? css.length : end + 1;
      space = true;
      continue;
    }
    if (/\s/.test(ch)) {
      space = true;
      continue;
    }
    const glue = ch === '{' || ch === '}' || ch === ';' || ch === ',' || ch === ')' || ch === ']' || ch === '!';
    const afterGlue = out === '' || '{};,([}'.includes(last()) || (last() === ':' && (depth > 0 || paren > 0));
    if (space && !glue && !afterGlue) out += ' ';
    space = false;
    if (ch === '"' || ch === "'") {
      let j = i + 1;
      while (j < css.length && css[j] !== ch) j += css[j] === '\\' ? 2 : 1;
      out += css.slice(i, j + 1);
      i = j;
      continue;
    }
    if (ch === '}' && last() === ';') out = out.slice(0, -1);
    if (ch === '{') depth++;
    else if (ch === '}') depth = Math.max(0, depth - 1);
    else if (ch === '(' || ch === '[') paren++;
    else if (ch === ')' || ch === ']') paren = Math.max(0, paren - 1);
    out += ch;
  }
  return out;
}

const indent = (text: string, by: string): string => text.split('\n').map((l) => (l === '' ? l : by + l)).join('\n');

/** Counts the rules at the top level of a style sheet (an @media block counts once). Skips comments and strings. */
export function countTopLevelRules(css: string): number {
  let depth = 0;
  let rules = 0;
  for (let i = 0; i < css.length; i++) {
    const ch = css[i];
    if (ch === '/' && css[i + 1] === '*') {
      const end = css.indexOf('*/', i + 2);
      i = end < 0 ? css.length : end + 1;
    } else if (ch === '"' || ch === "'") {
      for (i++; i < css.length && css[i] !== ch; i++) if (css[i] === '\\') i++;
    } else if (ch === '{') {
      if (depth === 0) rules++;
      depth++;
    } else if (ch === '}') depth = Math.max(0, depth - 1);
  }
  return rules;
}

export interface ResetResult {
  css: string;
  problems: Problem[];
  ok: boolean;
  /** Number of top-level rules inside the output (not counting the @layer wrapper). */
  rules: number;
  /** The readable text, even when `minify` is on (used for the line count and the preview). */
  readable: string;
}

export function buildReset(config: ResetConfig): ResetResult {
  const problems: Problem[] = [];
  let lineHeight = '1.5';
  if (config.body) {
    const parsed = parseLineHeight(config.lineHeight);
    if (parsed === null) problems.push({ level: 'error', message: 'The line height must be a plain number between 1 and 3, for example 1.5. Do not add a unit such as px: a plain number scales with each element’s font size.' });
    else lineHeight = parsed;
  }
  if (config.layer) {
    const layerProblem = layerNameProblem(config.layerName);
    if (layerProblem) problems.push({ level: 'error', message: layerProblem });
  }

  const blocks = blocksFor(config, lineHeight);
  if (blocks.length === 0 && !hasErrors(problems)) problems.push({ level: 'error', message: 'Nothing is switched on, so there is nothing to write. Pick a preset or turn on at least one part.' });
  if (hasErrors(problems)) return { css: '', problems, ok: false, rules: 0, readable: '' };

  if (config.margins && config.lists === 'keep') {
    problems.push({ level: 'info', message: 'Margins are removed but lists keep their bullets and indentation. That is usually what you want; choose a list option above to remove them too.' });
  }
  if (config.lists === 'all') {
    problems.push({ level: 'info', message: 'Lists without bullets are announced as plain text by some screen readers (notably VoiceOver in Safari). Add role="list" to lists that are still lists, or choose “only lists marked role="list"”.' });
  }
  if (config.hidden && config.layer) {
    problems.push({ level: 'info', message: 'The hidden rule uses !important. Inside a layer, an important rule beats important rules outside it, which is what makes the hidden attribute reliable.' });
  }
  if (config.reducedMotion) {
    problems.push({ level: 'info', message: 'The reduced-motion rule changes animation and transition timing only. It does not stop animations that JavaScript runs, and an animation that the page needs to work (a progress indicator, for example) deserves a closer look.' });
  }
  if (config.links) {
    problems.push({ level: 'warning', message: 'Links will no longer look like links until you style them. Give them an underline or another clear mark.' });
  }
  if (config.headings && !config.margins) {
    problems.push({ level: 'info', message: 'Headings lose their size, but they keep their default margins. Turn on “Remove default margins” to start fully blank.' });
  }

  const body = blocks.map((b) => (config.comments ? `/* ${b.comment} */\n${b.css}` : b.css)).join('\n\n');
  let readable = body;
  if (config.layer) readable = `@layer ${config.layerName.trim()} {\n${indent(body, '  ')}\n}`;
  readable += '\n';
  const css = config.minify ? `${compactCss(readable)}\n` : readable;
  return { css, problems, ok: true, rules: countTopLevelRules(body), readable };
}
