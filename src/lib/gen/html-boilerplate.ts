/**
 * HTML5 starter page builder. Everything a visitor types is escaped for the place it lands in (text or attribute), addresses are
 * restricted to relative paths and http(s), and the language tag is checked with the browser's own locale code (Intl). Pure
 * functions; unit-tested in html-boilerplate.test.ts, including a run of every output through a spec-compliant HTML parser.
 */
import type { Problem } from '@/lib/web/problems';
import { clip, hasErrors } from '@/lib/web/problems';
import { escapeHtml } from './preview-document';

export type Structure = 'minimal' | 'semantic';
export type ScriptKind = 'classic' | 'module';
export type Indent = '2' | '4' | 'tab';
export type Direction = 'auto' | 'ltr' | 'rtl';

export interface HtmlConfig {
  title: string;
  lang: string;
  dir: Direction;
  description: string;
  viewport: boolean;
  themeColor: string;
  favicon: boolean;
  faviconPath: string;
  stylesheet: boolean;
  stylesheetPath: string;
  script: boolean;
  scriptPath: string;
  scriptKind: ScriptKind;
  structure: Structure;
  indent: Indent;
}

export const DEFAULT_HTML: HtmlConfig = {
  title: 'My new page',
  lang: 'en',
  dir: 'auto',
  description: 'A short description of this page.',
  viewport: true,
  themeColor: '',
  favicon: true,
  faviconPath: '/favicon.ico',
  stylesheet: true,
  stylesheetPath: 'styles.css',
  script: true,
  scriptPath: 'main.js',
  scriptKind: 'classic',
  structure: 'semantic',
  indent: '2'
};

/** Common choices for the language box. */
export const COMMON_LANGUAGES: readonly string[] = ['en', 'en-US', 'en-GB', 'bn', 'bn-BD', 'bn-IN', 'hi', 'ur', 'ar', 'he', 'fa', 'es', 'fr', 'de', 'it', 'pt', 'pt-BR', 'ru', 'tr', 'id', 'ms', 'ja', 'ko', 'zh-Hans', 'zh-Hant', 'nl', 'pl', 'sv', 'th', 'vi'];

/* ------------------------------------------------------------------------------------------------------- language */

export interface LanguageInfo {
  /** The tag in canonical case (en-us becomes en-US), or null when the tag is not well formed. */
  tag: string | null;
  problem: string | null;
  /** True when the language is normally written right to left. */
  rtl: boolean;
  /** The language’s name in the language of the interface, when the browser knows it. */
  name: string | null;
}

/** The names people type instead of a code. Only used to suggest the right code in an error message. */
const NAME_TO_CODE: Readonly<Record<string, string>> = {
  english: 'en', bangla: 'bn', bengali: 'bn', arabic: 'ar', hindi: 'hi', urdu: 'ur', spanish: 'es', french: 'fr', german: 'de', italian: 'it', portuguese: 'pt', russian: 'ru', turkish: 'tr',
  indonesian: 'id', malay: 'ms', japanese: 'ja', korean: 'ko', chinese: 'zh', dutch: 'nl', polish: 'pl', swedish: 'sv', thai: 'th', vietnamese: 'vi', hebrew: 'he', persian: 'fa', farsi: 'fa'
};

const RTL_SCRIPTS = new Set(['Arab', 'Hebr', 'Thaa', 'Syrc', 'Nkoo', 'Adlm', 'Rohg', 'Mand', 'Samr']);

export function describeLanguage(input: string, displayIn = 'en'): LanguageInfo {
  const raw = input.trim();
  if (raw === '') return { tag: null, problem: 'Set the page language, for example en or bn. Screen readers use it to pick a voice, and browsers use it for hyphenation, quotation marks and translation.', rtl: false, name: null };
  if (raw.includes('_')) return { tag: null, problem: `“${clip(raw, 30)}” uses an underscore. Language tags use a hyphen: ${clip(raw.replace(/_/g, '-'), 30)}.`, rtl: false, name: null };
  const named = NAME_TO_CODE[raw.toLowerCase()];
  if (named) return { tag: null, problem: `“${clip(raw, 30)}” is the name of a language. A language tag uses a short code instead, here ${named}.`, rtl: false, name: null };
  let tag: string;
  try {
    const canonical = Intl.getCanonicalLocales(raw);
    tag = canonical[0] ?? '';
  } catch {
    return { tag: null, problem: `“${clip(raw, 30)}” is not a valid language tag. Use a language code, optionally followed by a script and a region, such as en, bn-BD or zh-Hant.`, rtl: false, name: null };
  }
  if (tag === '' || /^x-/i.test(tag)) return { tag: null, problem: `“${clip(raw, 30)}” is not a language code. Use a code such as en or bn.`, rtl: false, name: null };
  // Four or more letters is a language *name* in nearly every case; no language code has more than three letters.
  const primary = (tag.split('-')[0] as string).toLowerCase();
  if (primary.length > 3) return { tag: null, problem: `“${clip(raw, 30)}” looks like the name of a language. A language tag uses a short code of two or three letters, such as en or bn.`, rtl: false, name: null };
  let script: string | undefined;
  try {
    const locale = new Intl.Locale(tag);
    script = locale.script ?? locale.maximize().script;
  } catch {
    script = undefined;
  }
  let name: string | null = null;
  try {
    name = new Intl.DisplayNames([displayIn], { type: 'language', fallback: 'none' }).of(tag) ?? null;
  } catch {
    name = null;
  }
  return { tag, problem: null, rtl: script !== undefined && RTL_SCRIPTS.has(script), name };
}

/* ------------------------------------------------------------------------------------------------------ addresses */

/** Checks an address that ends up in href or src. Returns an error text, or null. Warnings are added by the builder. */
export function addressProblem(label: string, value: string): string | null {
  const v = value.trim();
  if (v === '') return `${label}: enter the file’s address, for example styles.css.`;
  if (v.length > 2000) return `${label}: the address is longer than 2,000 characters.`;
  const bad = /[\s"'<>\\`]|[\u0000-\u001f\u007f]/.exec(v);
  if (bad) {
    const shown = bad[0] === ' ' ? 'a space' : /\s/.test(bad[0]) ? 'a line break or tab' : `the character ${JSON.stringify(bad[0])}`;
    return `${label}: the address contains ${shown}. Remove it, or write it as a percent code (a space is %20).`;
  }
  const scheme = /^([a-zA-Z][a-zA-Z0-9+.-]*):/.exec(v);
  if (scheme && !/^https?$/i.test(scheme[1] as string)) return `${label}: only relative paths and http or https addresses are accepted, not “${scheme[1]}:”.`;
  return null;
}

/** Colour for the browser’s toolbar: hex only, so that nothing but a colour can end up in the attribute. */
export function themeColorProblem(value: string): string | null {
  const v = value.trim();
  if (v === '') return null;
  return /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(v) ? null : 'The theme colour must be a hex colour such as #0f172a or #fff.';
}

/* --------------------------------------------------------------------------------------------------------- output */

export interface HtmlResult {
  html: string;
  problems: Problem[];
  ok: boolean;
  language: LanguageInfo;
  /** Whether a dir attribute was written, and which. */
  dirAttribute: 'ltr' | 'rtl' | null;
}

const oneLine = (text: string): string => text.replace(/\s+/g, ' ').trim();
const attr = (text: string): string => escapeHtml(text);

function iconType(path: string): string | null {
  const clean = path.split(/[?#]/)[0]?.toLowerCase() ?? '';
  if (clean.endsWith('.svg')) return 'image/svg+xml';
  if (clean.endsWith('.png')) return 'image/png';
  return null;
}

export function buildHtml(config: HtmlConfig, displayIn = 'en'): HtmlResult {
  const problems: Problem[] = [];
  const language = describeLanguage(config.lang, displayIn);
  if (language.problem) problems.push({ level: 'error', message: language.problem });

  const title = oneLine(config.title);
  if (title === '') problems.push({ level: 'error', message: 'The page needs a title. It names the browser tab, bookmarks and search results, and screen readers read it first.' });
  const description = oneLine(config.description);

  const paths: Array<[string, boolean, string]> = [
    ['Favicon', config.favicon, config.faviconPath],
    ['Style sheet', config.stylesheet, config.stylesheetPath],
    ['Script', config.script, config.scriptPath]
  ];
  for (const [label, on, value] of paths) {
    if (!on) continue;
    const problem = addressProblem(label, value);
    if (problem) problems.push({ level: 'error', message: problem });
    else if (/^http:\/\//i.test(value.trim())) problems.push({ level: 'warning', message: `${label}: an http:// address is blocked on pages that are served over https. Use https:// or a relative path.` });
  }
  const colorProblem = themeColorProblem(config.themeColor);
  if (colorProblem) problems.push({ level: 'error', message: colorProblem });

  if (hasErrors(problems)) return { html: '', problems, ok: false, language, dirAttribute: null };

  if (oneLine(config.title) !== config.title.trim()) problems.push({ level: 'info', message: 'Line breaks and repeated spaces in the title were replaced by single spaces.' });
  if (title.length > 70) problems.push({ level: 'info', message: 'This is a long title. Long titles are often shortened in browser tabs and search results, so put the important words first.' });
  if (config.description.trim() !== '' && oneLine(config.description) !== config.description.trim()) problems.push({ level: 'info', message: 'Line breaks in the description were replaced by spaces.' });
  if (config.lang.trim() !== language.tag) problems.push({ level: 'info', message: `The language is written in its standard form: ${language.tag}.` });
  if (!config.viewport) problems.push({ level: 'warning', message: 'Without the viewport tag, phones show the page as a shrunken desktop page.' });
  if (config.structure === 'semantic') problems.push({ level: 'info', message: 'The skip link stays visible until your CSS hides it and shows it again when it is focused. The CSS Snippet Generator has a ready-made rule for that.' });
  if (language.name === null) problems.push({ level: 'warning', message: `The browser does not recognise “${language.tag}” as a language. Check the code for a typo.` });

  const dirAttribute: 'ltr' | 'rtl' | null = config.dir === 'auto' ? (language.rtl ? 'rtl' : null) : config.dir;
  if (config.dir === 'ltr' && language.rtl) problems.push({ level: 'warning', message: `${language.tag} is normally written right to left, but the direction is set to left to right.` });
  if (config.dir === 'rtl' && !language.rtl) problems.push({ level: 'warning', message: `${language.tag} is normally written left to right, but the direction is set to right to left.` });
  if (language.rtl && config.dir === 'auto') problems.push({ level: 'info', message: `${language.tag} is written right to left, so dir="rtl" was added.` });

  const unit = config.indent === 'tab' ? '\t' : ' '.repeat(Number(config.indent));
  const lines: string[] = [];
  const add = (depth: number, text: string): void => {
    lines.push(`${unit.repeat(depth)}${text}`);
  };

  add(0, '<!DOCTYPE html>');
  add(0, `<html lang="${attr(language.tag as string)}"${dirAttribute ? ` dir="${dirAttribute}"` : ''}>`);
  add(1, '<head>');
  add(2, '<meta charset="utf-8">');
  if (config.viewport) add(2, '<meta name="viewport" content="width=device-width, initial-scale=1">');
  add(2, `<title>${escapeHtml(title)}</title>`);
  if (description !== '') add(2, `<meta name="description" content="${attr(description)}">`);
  if (config.themeColor.trim() !== '') add(2, `<meta name="theme-color" content="${attr(config.themeColor.trim())}">`);
  if (config.favicon) {
    const type = iconType(config.faviconPath);
    add(2, `<link rel="icon" href="${attr(config.faviconPath.trim())}"${type ? ` type="${type}"` : ''}>`);
  }
  if (config.stylesheet) add(2, `<link rel="stylesheet" href="${attr(config.stylesheetPath.trim())}">`);
  if (config.script) add(2, config.scriptKind === 'module' ? `<script type="module" src="${attr(config.scriptPath.trim())}"></script>` : `<script src="${attr(config.scriptPath.trim())}" defer></script>`);
  add(1, '</head>');
  add(1, '<body>');
  if (config.structure === 'semantic') {
    add(2, '<a class="skip-link" href="#main">Skip to main content</a>');
    add(2, '<header>');
    add(3, '<p>Site name</p>');
    add(3, '<nav aria-label="Main">');
    add(4, '<ul>');
    add(5, '<li><a href="/">Home</a></li>');
    add(4, '</ul>');
    add(3, '</nav>');
    add(2, '</header>');
    add(2, '<main id="main">');
    add(3, `<h1>${escapeHtml(title)}</h1>`);
    add(2, '</main>');
    add(2, '<footer>');
    add(3, '<p>Footer</p>');
    add(2, '</footer>');
  } else {
    add(2, `<h1>${escapeHtml(title)}</h1>`);
  }
  add(1, '</body>');
  add(0, '</html>');
  return { html: `${lines.join('\n')}\n`, problems, ok: true, language, dirAttribute };
}
