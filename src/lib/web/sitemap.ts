/**
 * XML sitemaps and sitemap index files, following the sitemaps.org protocol (0.9).
 *
 * Limits from the protocol: at most 50,000 URLs and 50 MB (52,428,800 bytes) uncompressed per file,
 * every <loc> shorter than 2,048 characters, every URL on the same host and protocol as the sitemap,
 * and the five XML characters escaped. <lastmod> uses the W3C Datetime format.
 */
import { clip, hasErrors, type Problem } from './problems';

export const SITEMAP_NS = 'http://www.sitemaps.org/schemas/sitemap/0.9';
export const MAX_SITEMAP_URLS = 50_000;
export const MAX_SITEMAP_BYTES = 52_428_800;
/** The protocol says "less than 2,048 characters". */
export const MAX_LOC_LENGTH = 2047;

export const CHANGE_FREQUENCIES = ['always', 'hourly', 'daily', 'weekly', 'monthly', 'yearly', 'never'] as const;
export type ChangeFreq = (typeof CHANGE_FREQUENCIES)[number];

export function escapeXml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}

const daysIn = (year: number, month: number) => (month === 2 ? (year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) ? 29 : 28) : [4, 6, 9, 11].includes(month) ? 30 : 31);

/** W3C Datetime as the sitemap protocol uses it: YYYY, YYYY-MM, YYYY-MM-DD, or a date with a time and time-zone designator. */
export function isW3cDate(value: string): boolean {
  const m = /^(\d{4})(?:-(\d{2})(?:-(\d{2})(?:T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?(Z|[+-]\d{2}:\d{2}))?)?)?$/.exec(value);
  if (!m) return false;
  const year = Number(m[1]);
  if (m[2] !== undefined) {
    const month = Number(m[2]);
    if (month < 1 || month > 12) return false;
    if (m[3] !== undefined) {
      const day = Number(m[3]);
      if (day < 1 || day > daysIn(year, month)) return false;
    }
  }
  if (m[4] !== undefined) {
    if (Number(m[4]) > 23 || Number(m[5]) > 59) return false;
    if (m[6] !== undefined && Number(m[6]) > 59) return false;
    const zone = m[7] as string;
    if (zone !== 'Z') {
      const [h, mm] = zone.slice(1).split(':').map(Number) as [number, number];
      if (h > 23 || mm > 59) return false;
    }
  }
  return true;
}

/** Today's date in the computer's time zone, as YYYY-MM-DD. */
export function isoDate(date: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`;
}

export interface Entry {
  loc: string;
  lastmod?: string;
  line: number;
}

export interface ParseResult {
  entries: Entry[];
  problems: Problem[];
  duplicates: number;
}

/**
 * Reads one address per line. A line may be a full address or a path that starts with "/" (joined to `base`),
 * optionally followed by a space and a last-modified date. Lines that start with # are comments.
 */
export function parseEntries(text: string, base: string, today?: string): ParseResult {
  const problems: Problem[] = [];
  const entries: Entry[] = [];
  const seen = new Set<string>();
  let duplicates = 0;
  let origin: string | null = null;

  const baseText = base.trim();
  if (baseText !== '') {
    try {
      const u = new URL(baseText);
      if ((u.protocol !== 'http:' && u.protocol !== 'https:') || u.hostname === '') throw new Error('scheme');
      origin = u.origin;
      if (u.pathname !== '/' || u.search !== '') problems.push({ level: 'info', message: 'Only the scheme and host of the site address are used to complete paths; the rest is ignored.' });
    } catch {
      problems.push({ level: 'error', message: `The site address “${clip(baseText, 50)}” is not valid. Use something like https://example.com.` });
    }
  }

  let tooMany = false;
  text.split(/\r\n|\n|\r/).forEach((raw, index) => {
    const lineNo = index + 1;
    const line = raw.trim();
    if (line === '' || line.startsWith('#')) return;
    const parts = line.split(/\s+/);
    const [first = '', second, ...extra] = parts;
    if (extra.length > 0) {
      problems.push({ level: 'error', line: lineNo, message: 'Use one address per line, optionally followed by one date. Addresses cannot contain spaces; write a space as %20.' });
      return;
    }

    let url: URL;
    try {
      if (first.startsWith('//')) throw new Error('scheme-relative');
      if (first.startsWith('/')) {
        if (origin === null) {
          problems.push({ level: 'error', line: lineNo, message: `“${clip(first, 40)}” is a path. Fill in the site address (for example https://example.com) so it can be completed.` });
          return;
        }
        url = new URL(first, origin);
      } else {
        url = new URL(first);
      }
    } catch {
      problems.push({ level: 'error', line: lineNo, message: `“${clip(first, 50)}” is not a valid address. Write a full address such as https://example.com/page, or a path that starts with a single “/”.` });
      return;
    }
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      problems.push({ level: 'error', line: lineNo, message: 'Only http:// and https:// addresses can be listed.' });
      return;
    }
    if (url.hostname === '') {
      problems.push({ level: 'error', line: lineNo, message: 'This address has no host name.' });
      return;
    }
    if (url.username !== '' || url.password !== '') {
      problems.push({ level: 'error', line: lineNo, message: 'Addresses with a user name or password cannot be listed in a sitemap.' });
      return;
    }
    if (url.hash !== '') {
      problems.push({ level: 'warning', line: lineNo, message: 'Crawlers ignore everything after “#”, so it was removed.' });
      url.hash = '';
    }
    const loc = url.href;
    if (loc.length > MAX_LOC_LENGTH) {
      problems.push({ level: 'error', line: lineNo, message: `This address is ${loc.length} characters long. The protocol requires fewer than 2,048.` });
      return;
    }

    let lastmod: string | undefined;
    if (second !== undefined) {
      if (!isW3cDate(second)) {
        problems.push({ level: 'error', line: lineNo, message: `“${clip(second, 40)}” is not a valid date. Use YYYY-MM-DD (for example 2026-12-31) or a full date and time such as 2026-12-31T08:30:00+06:00.` });
        return;
      }
      lastmod = second;
      if (today !== undefined && second.slice(0, 10) > today) {
        problems.push({ level: 'warning', line: lineNo, message: `The date ${second} is in the future.` });
      }
    }

    if (seen.has(loc)) {
      duplicates += 1;
      return;
    }
    if (entries.length >= MAX_SITEMAP_URLS) {
      if (!tooMany) {
        tooMany = true;
        problems.push({ level: 'error', line: lineNo, message: `A sitemap can list at most ${MAX_SITEMAP_URLS.toLocaleString('en-US')} addresses. Split the list and publish a sitemap index that points to the parts.` });
      }
      return;
    }
    seen.add(loc);
    entries.push(lastmod === undefined ? { loc, line: lineNo } : { loc, lastmod, line: lineNo });
  });

  if (duplicates > 0) problems.push({ level: 'info', message: `${duplicates} repeated ${duplicates === 1 ? 'address was' : 'addresses were'} listed once.` });

  const origins = [...new Set(entries.map((e) => new URL(e.loc).origin))];
  if (origins.length > 1) {
    problems.push({
      level: 'warning',
      message: `These addresses use ${origins.length} different hosts or protocols (${origins.slice(0, 3).join(', ')}${origins.length > 3 ? ', …' : ''}). A sitemap may only list addresses on the same host and protocol as the sitemap file itself.`,
    });
  }
  return { entries, problems, duplicates };
}


export interface UrlsetOptions {
  /** Used for entries that carry no date of their own; empty for none. */
  lastmod: string;
  changefreq: ChangeFreq | '';
  /** 0.0 to 1.0 as text; empty for none. */
  priority: string;
}

export interface BuildResult {
  xml: string;
  bytes: number;
  problems: Problem[];
  ok: boolean;
}

const PRIORITY = /^(?:0(?:\.\d{1,2})?|1(?:\.0{1,2})?)$/;

function finish(lines: string[], problems: Problem[]): BuildResult {
  const xml = `${lines.join('\n')}\n`;
  const bytes = new TextEncoder().encode(xml).length;
  if (bytes > MAX_SITEMAP_BYTES) problems.push({ level: 'error', message: `The file would be ${(bytes / 1_048_576).toFixed(1)} MB. The limit is 50 MB uncompressed; split it into several sitemaps.` });
  const ok = !hasErrors(problems);
  return { xml: ok ? xml : '', bytes: ok ? bytes : 0, problems, ok };
}

export function buildUrlset(entries: readonly Entry[], options: UrlsetOptions): BuildResult {
  const problems: Problem[] = [];
  const lastmodDefault = options.lastmod.trim();
  const priority = options.priority.trim();
  if (entries.length === 0) problems.push({ level: 'error', message: 'Add at least one address.' });
  if (lastmodDefault !== '' && !isW3cDate(lastmodDefault)) problems.push({ level: 'error', message: `The default date “${clip(lastmodDefault, 30)}” is not valid. Use YYYY-MM-DD.` });
  if (priority !== '' && !PRIORITY.test(priority)) problems.push({ level: 'error', message: `Priority must be a number from 0.0 to 1.0 (you typed “${clip(priority, 20)}”).` });
  if (options.changefreq !== '' && !CHANGE_FREQUENCIES.includes(options.changefreq)) problems.push({ level: 'error', message: 'Choose one of the change frequencies in the list.' });
  if (entries.length > MAX_SITEMAP_URLS) problems.push({ level: 'error', message: `A sitemap can list at most ${MAX_SITEMAP_URLS.toLocaleString('en-US')} addresses.` });
  if (hasErrors(problems)) return { xml: '', bytes: 0, problems, ok: false };

  const lines = ['<?xml version="1.0" encoding="UTF-8"?>', `<urlset xmlns="${SITEMAP_NS}">`];
  for (const e of entries) {
    lines.push('  <url>', `    <loc>${escapeXml(e.loc)}</loc>`);
    const lastmod = e.lastmod ?? lastmodDefault;
    if (lastmod !== '') lines.push(`    <lastmod>${lastmod}</lastmod>`);
    if (options.changefreq !== '') lines.push(`    <changefreq>${options.changefreq}</changefreq>`);
    if (priority !== '') lines.push(`    <priority>${priority}</priority>`);
    lines.push('  </url>');
  }
  lines.push('</urlset>');
  return finish(lines, problems);
}

export function buildIndex(entries: readonly Entry[], options: { lastmod: string }): BuildResult {
  const problems: Problem[] = [];
  const lastmodDefault = options.lastmod.trim();
  if (entries.length === 0) problems.push({ level: 'error', message: 'Add at least one sitemap address.' });
  if (lastmodDefault !== '' && !isW3cDate(lastmodDefault)) problems.push({ level: 'error', message: `The default date “${clip(lastmodDefault, 30)}” is not valid. Use YYYY-MM-DD.` });
  if (entries.length > MAX_SITEMAP_URLS) problems.push({ level: 'error', message: `A sitemap index can list at most ${MAX_SITEMAP_URLS.toLocaleString('en-US')} sitemaps.` });
  if (hasErrors(problems)) return { xml: '', bytes: 0, problems, ok: false };

  const lines = ['<?xml version="1.0" encoding="UTF-8"?>', `<sitemapindex xmlns="${SITEMAP_NS}">`];
  for (const e of entries) {
    lines.push('  <sitemap>', `    <loc>${escapeXml(e.loc)}</loc>`);
    const lastmod = e.lastmod ?? lastmodDefault;
    if (lastmod !== '') lines.push(`    <lastmod>${lastmod}</lastmod>`);
    lines.push('  </sitemap>');
  }
  lines.push('</sitemapindex>');
  return finish(lines, problems);
}
