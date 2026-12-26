/**
 * robots.txt: parse, build and test, following RFC 9309 (Robots Exclusion Protocol).
 *
 * - Field names are case-insensitive; paths and crawler tokens are matched as the RFC says
 *   (tokens case-insensitively, paths case-sensitively).
 * - A group is one or more `User-agent` lines followed by rules; groups that name the same crawler are combined.
 * - The most specific rule (the longest pattern) wins; on a tie, `Allow` wins.
 * - `*` matches any run of characters and a trailing `$` anchors the end of the URL.
 */
import { clip, hasErrors, type Problem } from './problems';

export const MAX_ROBOTS_BYTES = 500 * 1024;
export const MAX_PATH_LENGTH = 2000;
export const MAX_TARGET_LENGTH = 8192;

export type RuleKind = 'allow' | 'disallow';

export interface RobotsRule {
  kind: RuleKind;
  path: string;
  line: number;
}

export interface RobotsGroup {
  agents: string[];
  rules: RobotsRule[];
  crawlDelay: string | null;
  line: number;
}

export interface ParsedRobots {
  groups: RobotsGroup[];
  sitemaps: string[];
  problems: Problem[];
  bytes: number;
}

const KNOWN_FIELDS = ['user-agent', 'allow', 'disallow', 'sitemap', 'crawl-delay'] as const;
/** Fields some crawlers understand but that are not part of RFC 9309. */
const OTHER_FIELDS = new Set(['host', 'clean-param', 'request-rate', 'visit-time', 'noindex', 'nofollow', 'cache-delay']);

function editDistance(a: string, b: string): number {
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let diagonal = prev[0] ?? 0;
    prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const above = prev[j] ?? 0;
      prev[j] = Math.min(above + 1, (prev[j - 1] ?? 0) + 1, diagonal + (a[i - 1] === b[j - 1] ? 0 : 1));
      diagonal = above;
    }
  }
  return prev[b.length] ?? 0;
}

function suggestField(key: string): string | null {
  let best: string | null = null;
  let bestDistance = 3;
  for (const known of KNOWN_FIELDS) {
    const d = editDistance(key.replace(/\s+/g, '-'), known);
    if (d < bestDistance) {
      best = known;
      bestDistance = d;
    }
  }
  return best;
}

export function isAbsoluteHttpUrl(value: string): boolean {
  if (/\s/.test(value)) return false;
  try {
    const u = new URL(value);
    return (u.protocol === 'http:' || u.protocol === 'https:') && u.hostname !== '';
  } catch {
    return false;
  }
}

/** Parses robots.txt text. Never throws; anything odd is reported in `problems`. */
export function parseRobots(text: string): ParsedRobots {
  const problems: Problem[] = [];
  const bytes = new TextEncoder().encode(text).length;
  if (bytes > MAX_ROBOTS_BYTES) {
    problems.push({ level: 'warning', message: `The file is ${Math.ceil(bytes / 1024)} KiB. Crawlers are only required to read the first 500 KiB, so rules after that point may be ignored.` });
  }
  const groups: RobotsGroup[] = [];
  const sitemaps: string[] = [];
  let current: RobotsGroup | null = null;
  let lastWasAgent = false;

  text.replace(/^\uFEFF/, '').split(/\r\n|\n|\r/).forEach((raw, index) => {
    const lineNo = index + 1;
    const line = raw.replace(/#.*$/, '').trim();
    if (line === '') return;
    const colon = line.indexOf(':');
    if (colon < 0) {
      problems.push({ level: 'warning', line: lineNo, message: `This line has no colon, so crawlers ignore it: “${clip(line)}”.` });
      return;
    }
    const key = line.slice(0, colon).trim().toLowerCase();
    const value = line.slice(colon + 1).trim();

    if (key === 'user-agent') {
      if (value === '') {
        problems.push({ level: 'warning', line: lineNo, message: 'A User-agent line has no crawler name, so it is ignored.' });
        return;
      }
      if (!current || !lastWasAgent) {
        current = { agents: [], rules: [], crawlDelay: null, line: lineNo };
        groups.push(current);
      }
      current.agents.push(value);
      lastWasAgent = true;
    } else if (key === 'allow' || key === 'disallow') {
      if (!current) {
        problems.push({ level: 'warning', line: lineNo, message: `“${key === 'allow' ? 'Allow' : 'Disallow'}” comes before any User-agent line, so crawlers ignore it.` });
        return;
      }
      lastWasAgent = false;
      if (value !== '' && !value.startsWith('/') && !value.startsWith('*')) {
        problems.push({ level: 'warning', line: lineNo, message: `The path “${clip(value)}” does not start with “/”, so crawlers may ignore this rule.` });
      }
      current.rules.push({ kind: key, path: value, line: lineNo });
    } else if (key === 'crawl-delay') {
      if (!current) {
        problems.push({ level: 'warning', line: lineNo, message: 'Crawl-delay comes before any User-agent line, so it is ignored.' });
        return;
      }
      lastWasAgent = false;
      if (!/^\d+(\.\d+)?$/.test(value)) {
        problems.push({ level: 'warning', line: lineNo, message: `Crawl-delay should be a number of seconds, not “${clip(value)}”.` });
      }
      current.crawlDelay = value;
    } else if (key === 'sitemap') {
      if (!isAbsoluteHttpUrl(value)) {
        problems.push({ level: 'warning', line: lineNo, message: `A Sitemap line needs a full address that starts with http:// or https://, not “${clip(value)}”.` });
      }
      sitemaps.push(value);
    } else if (OTHER_FIELDS.has(key)) {
      problems.push({ level: 'info', line: lineNo, message: `“${key}” is not part of the robots.txt standard (RFC 9309); many crawlers ignore it.` });
    } else {
      const hint = suggestField(key);
      problems.push({ level: 'warning', line: lineNo, message: `Unknown field “${clip(key, 30)}”.${hint ? ` Did you mean “${hint}”?` : ''}` });
    }
  });

  return { groups, sitemaps, problems, bytes };
}

/* ------------------------------------------------------------------ matching */

const RESERVED = new Set([...":/?#[]@!$&'()*+,;="].map((c) => c.charCodeAt(0)));

function isUnreservedByte(b: number): boolean {
  return (b >= 0x41 && b <= 0x5a) || (b >= 0x61 && b <= 0x7a) || (b >= 0x30 && b <= 0x39) || b === 0x2d || b === 0x2e || b === 0x5f || b === 0x7e;
}

function isHexByte(b: number | undefined): b is number {
  return b !== undefined && ((b >= 0x30 && b <= 0x39) || (b >= 0x41 && b <= 0x46) || (b >= 0x61 && b <= 0x66));
}

const pct = (b: number) => `%${b.toString(16).toUpperCase().padStart(2, '0')}`;

/**
 * Puts a path (or a robots.txt pattern) into one canonical form so the two can be compared:
 * non-ASCII text becomes UTF-8 percent-escapes, escapes of unreserved characters are decoded,
 * every other escape is kept with upper-case hex digits. `*` and `$` written literally stay literal.
 */
export function normalizeForMatch(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    const b = bytes[i] as number;
    if (b === 0x25) {
      const h1 = bytes[i + 1];
      const h2 = bytes[i + 2];
      if (isHexByte(h1) && isHexByte(h2)) {
        const v = Number.parseInt(String.fromCharCode(h1, h2), 16);
        out += isUnreservedByte(v) ? String.fromCharCode(v) : pct(v);
        i += 2;
      } else {
        out += '%25';
      }
    } else if (isUnreservedByte(b) || RESERVED.has(b)) {
      out += String.fromCharCode(b);
    } else {
      out += pct(b);
    }
  }
  return out;
}

/** Does `pattern` (already normalised; `*` wildcard, optional trailing `$`) match the start of `target`? */
export function patternMatches(pattern: string, target: string): boolean {
  let body = pattern;
  let anchored = false;
  if (body.endsWith('$')) {
    anchored = true;
    body = body.slice(0, -1);
  }
  body = body.replace(/\*+/g, '*');
  const n = target.length;
  let positions: number[] = [0];
  for (const ch of body) {
    if (ch === '*') {
      const first = positions[0] as number;
      positions = Array.from({ length: n - first + 1 }, (_, i) => first + i);
    } else {
      const next: number[] = [];
      for (const p of positions) if (p < n && target[p] === ch) next.push(p + 1);
      positions = next;
    }
    if (positions.length === 0) return false;
  }
  return anchored ? positions.includes(n) : true;
}

/** Turns a full URL or a path into the "path + query" string that robots.txt rules are matched against. */
export function targetOf(input: string): { ok: true; value: string } | { ok: false; error: string } {
  const s = input.trim();
  if (s === '') return { ok: false, error: 'Type a URL or a path, for example /blog/post?id=1.' };
  if (s.length > MAX_TARGET_LENGTH) return { ok: false, error: `That address is longer than ${MAX_TARGET_LENGTH} characters.` };
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(s)) {
    try {
      const url = new URL(s);
      if (url.protocol !== 'http:' && url.protocol !== 'https:') return { ok: false, error: 'Only http:// and https:// addresses can be tested.' };
      return { ok: true, value: url.pathname + url.search };
    } catch {
      return { ok: false, error: 'That is not a valid web address.' };
    }
  }
  if (s.startsWith('/')) return { ok: true, value: s.split('#')[0] as string };
  return { ok: false, error: 'Start a path with “/”, or give a full address such as https://example.com/page.' };
}

export interface RuleMatch {
  rule: RobotsRule;
  /** Length of the normalised pattern: the larger it is, the more specific the rule. */
  length: number;
}

export interface CheckOk {
  ok: true;
  allowed: boolean;
  basis: 'rule' | 'no-matching-rule' | 'no-group';
  decidedBy: RuleMatch | null;
  /** Every rule that matched, most specific first (Allow before Disallow when equally specific). */
  matches: RuleMatch[];
  /** Which groups were used: those naming the crawler, those for `*`, or none. */
  group: 'agent' | 'wildcard' | 'none';
  groupAgents: string[];
  /** The path and query that were tested. */
  target: string;
}

export type CheckResult = CheckOk | { ok: false; error: string };

const TOKEN = /^[A-Za-z0-9._-]+$/;

/** Is `userAgent` (a crawler's name, or `*`) allowed to fetch `url` (a full address or a path)? */
export function checkUrl(parsed: ParsedRobots, userAgent: string, url: string): CheckResult {
  const ua = userAgent.trim();
  if (ua !== '*' && !TOKEN.test(ua)) {
    return { ok: false, error: 'Type only the crawler’s name, for example Googlebot, or * for any crawler. Do not paste a full User-Agent string.' };
  }
  const t = targetOf(url);
  if (!t.ok) return t;
  const target = normalizeForMatch(t.value);

  const wanted = ua.toLowerCase();
  let used = parsed.groups.filter((g) => ua !== '*' && g.agents.some((a) => a.toLowerCase() === wanted));
  let group: CheckOk['group'] = 'agent';
  if (used.length === 0) {
    used = parsed.groups.filter((g) => g.agents.some((a) => a === '*'));
    group = 'wildcard';
  }
  if (used.length === 0) {
    return { ok: true, allowed: true, basis: 'no-group', decidedBy: null, matches: [], group: 'none', groupAgents: [], target: t.value };
  }

  const matches: RuleMatch[] = [];
  for (const g of used) {
    for (const rule of g.rules) {
      if (rule.path === '' || (!rule.path.startsWith('/') && !rule.path.startsWith('*'))) continue;
      const pattern = normalizeForMatch(rule.path);
      if (patternMatches(pattern, target)) matches.push({ rule, length: pattern.length });
    }
  }
  matches.sort((a, b) => b.length - a.length || (a.rule.kind === b.rule.kind ? 0 : a.rule.kind === 'allow' ? -1 : 1));
  const decidedBy = matches[0] ?? null;
  return {
    ok: true,
    allowed: decidedBy ? decidedBy.rule.kind === 'allow' : true,
    basis: decidedBy ? 'rule' : 'no-matching-rule',
    decidedBy,
    matches,
    group,
    groupAgents: used.flatMap((g) => g.agents),
    target: t.value,
  };
}

/* ------------------------------------------------------------------ building */

export interface GroupConfig {
  /** Name used for this group in messages; defaults to “Group N”. */
  label?: string;
  /** Crawler names (`*` for all crawlers). */
  agents: string[];
  allow: string[];
  disallow: string[];
  /** Seconds, as typed; empty for none. */
  crawlDelay: string;
}

export interface RobotsConfig {
  groups: GroupConfig[];
  sitemaps: string[];
  /** One line of text for a comment at the top; empty for none. */
  comment: string;
}

export interface BuildResult {
  /** The robots.txt text; empty when there are errors. */
  text: string;
  problems: Problem[];
  ok: boolean;
}

const ASSET_HINT = /(^|\/)(css|js|assets?|static|_next|wp-content|wp-includes|dist|build|scripts|styles)(\/|$|\*)|\.(css|js)(\$|\*|$)/i;

/**
 * Splits "a, b" or one-per-line text into a clean list. Only commas and line breaks separate names: a space inside a name
 * (for example "Googlebot Image") is kept so that it is reported as invalid, instead of silently becoming two different crawlers.
 */
export function splitList(text: string): string[] {
  return text.split(/[\r\n,]+/).map((s) => s.trim()).filter(Boolean);
}

/** One entry per non-empty line. */
export function splitLines(text: string): string[] {
  return text.split(/\r\n|\n|\r/).map((s) => s.trim()).filter(Boolean);
}

export function buildRobots(config: RobotsConfig): BuildResult {
  const problems: Problem[] = [];
  const blocks: string[] = [];
  const seenAgents = new Map<string, { name: string; count: number }>();

  config.groups.forEach((g, index) => {
    const label = g.label ?? `Group ${index + 1}`;
    const agents = g.agents.map((a) => a.trim()).filter(Boolean);
    const allow = g.allow.map((p) => p.trim()).filter(Boolean);
    const disallow = g.disallow.map((p) => p.trim()).filter(Boolean);
    const delay = g.crawlDelay.trim();

    if (agents.length === 0 && allow.length === 0 && disallow.length === 0 && delay === '') return;
    if (agents.length === 0) {
      problems.push({ level: 'error', message: `${label} has rules but no crawler name. Add a name such as Googlebot, or * for all crawlers.` });
      return;
    }

    const lines: string[] = [];
    for (const agent of [...new Set(agents)]) {
      if (agent !== '*' && !TOKEN.test(agent)) {
        problems.push({
          level: 'error',
          message: /\s/.test(agent) && TOKEN.test(agent.replace(/\s+/g, '-'))
            ? `${label}: “${clip(agent, 40)}” contains a space, and a crawler name cannot. Separate several names with commas, and write a name such as Googlebot-Image with a hyphen.`
            : `${label}: “${clip(agent, 40)}” is not a valid crawler name. Use only letters, digits, dots, hyphens and underscores (for example Googlebot), or * for all crawlers.`,
        });
        continue;
      }
      const key = agent.toLowerCase();
      seenAgents.set(key, { name: seenAgents.get(key)?.name ?? agent, count: (seenAgents.get(key)?.count ?? 0) + 1 });
      lines.push(`User-agent: ${agent}`);
    }

    const checkPath = (kind: 'Allow' | 'Disallow', path: string): boolean => {
      if (!path.startsWith('/')) {
        problems.push({ level: 'error', message: `${label}: the ${kind} path “${clip(path, 40)}” must start with “/”${path.startsWith('*') ? `, for example /${path}` : ''}.` });
        return false;
      }
      if (/\s/.test(path)) {
        problems.push({ level: 'error', message: `${label}: the ${kind} path “${clip(path, 40)}” contains a space. Write a space as %20.` });
        return false;
      }
      if (path.includes('#')) {
        problems.push({ level: 'error', message: `${label}: the ${kind} path “${clip(path, 40)}” contains “#”, which starts a comment in robots.txt. Write it as %23.` });
        return false;
      }
      if (path.length > MAX_PATH_LENGTH) {
        problems.push({ level: 'error', message: `${label}: a ${kind} path is longer than ${MAX_PATH_LENGTH} characters.` });
        return false;
      }
      if (path.slice(0, -1).includes('$')) {
        problems.push({ level: 'warning', message: `${label}: “$” only means “end of the address” when it is the last character of a path. In “${clip(path, 40)}” it is treated as a plain character.` });
      }
      return true;
    };

    const allowOk = [...new Set(allow)].filter((p) => checkPath('Allow', p));
    const disallowOk = [...new Set(disallow)].filter((p) => checkPath('Disallow', p));
    if (allow.length !== new Set(allow).size || disallow.length !== new Set(disallow).size) {
      problems.push({ level: 'info', message: `${label}: repeated paths were written once.` });
    }
    for (const p of allowOk) {
      if (disallowOk.includes(p)) {
        problems.push({ level: 'warning', message: `${label}: “${clip(p, 40)}” is in both Allow and Disallow. When two rules are equally specific, crawlers follow Allow.` });
      }
    }
    for (const p of disallowOk) {
      if (p === '/' || p === '/*') {
        const everyone = agents.includes('*');
        problems.push({
          level: 'warning',
          message: everyone
            ? `${label}: “Disallow: ${p}” asks every crawler without its own group to stay out of the whole site. Use this only for a site that should not be crawled, such as a staging copy.`
            : `${label}: “Disallow: ${p}” asks ${agents.join(', ')} to stay out of the whole site.`,
        });
      } else if (ASSET_HINT.test(p)) {
        problems.push({ level: 'warning', message: `${label}: “Disallow: ${clip(p, 40)}” may block CSS, JavaScript or other files that crawlers which render pages need to see them the way visitors do.` });
      }
    }

    if (delay !== '') {
      if (!/^\d+(\.\d+)?$/.test(delay)) {
        problems.push({ level: 'error', message: `${label}: Crawl-delay must be a number of seconds, such as 10 (you typed “${clip(delay, 20)}”).` });
      } else {
        if (Number(delay) > 120) problems.push({ level: 'warning', message: `${label}: a Crawl-delay of ${delay} seconds is very long; crawlers that obey it will fetch very few pages per day.` });
        problems.push({ level: 'info', message: `${label}: Crawl-delay is not part of the robots.txt standard. Google ignores it; check each crawler’s documentation before relying on it.` });
      }
    }

    // An agent-only group would merge with the group that follows it, so always write at least one rule.
    const out = [...lines];
    if (allowOk.length === 0 && disallowOk.length === 0 && allow.length === 0 && disallow.length === 0) out.push('Allow: /');
    for (const p of allowOk) out.push(`Allow: ${p}`);
    for (const p of disallowOk) out.push(`Disallow: ${p}`);
    if (delay !== '' && /^\d+(\.\d+)?$/.test(delay)) out.push(`Crawl-delay: ${delay}`);
    if (lines.length > 0) blocks.push(out.join('\n'));
  });

  for (const { name, count } of seenAgents.values()) {
    if (count > 1) problems.push({ level: 'warning', message: `The crawler “${name}” is named in ${count} groups. Crawlers combine groups that name them, so check the combined result with “Try a URL”.` });
  }

  const sitemapLines: string[] = [];
  config.sitemaps.map((s) => s.trim()).filter(Boolean).forEach((s) => {
    if (!isAbsoluteHttpUrl(s)) {
      problems.push({ level: 'error', message: `Sitemap “${clip(s, 50)}” must be a full address that starts with http:// or https://.` });
    } else if (s.length >= 2048) {
      problems.push({ level: 'error', message: 'A sitemap address is 2,048 characters or longer.' });
    } else if (!sitemapLines.includes(`Sitemap: ${s}`)) {
      sitemapLines.push(`Sitemap: ${s}`);
    }
  });
  if (sitemapLines.length > 0) blocks.push(sitemapLines.join('\n'));

  const comment = config.comment.replace(/\s+/g, ' ').trim();
  if (comment) blocks.unshift(`# ${comment}`);

  if (blocks.length === 0) problems.push({ level: 'error', message: 'There is nothing to write yet. Add a rule, a crawler or a sitemap.' });

  const ok = !hasErrors(problems);
  return { text: ok ? `${blocks.join('\n\n')}\n` : '', problems, ok };
}

/* ------------------------------------------------------------------ data */

export interface CrawlerInfo {
  token: string;
  vendor: string;
  kind: 'training' | 'search' | 'user' | 'control' | 'archive';
  /** Where the vendor documents the token. */
  url: string;
}

/** AI-related crawlers, with the vendor page that documents each token (checked when this list was written). */
export const AI_CRAWLERS: readonly CrawlerInfo[] = [
  { token: 'GPTBot', vendor: 'OpenAI', kind: 'training', url: 'https://developers.openai.com/api/docs/bots' },
  { token: 'OAI-SearchBot', vendor: 'OpenAI', kind: 'search', url: 'https://developers.openai.com/api/docs/bots' },
  { token: 'ChatGPT-User', vendor: 'OpenAI', kind: 'user', url: 'https://developers.openai.com/api/docs/bots' },
  { token: 'ClaudeBot', vendor: 'Anthropic', kind: 'training', url: 'https://support.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler' },
  { token: 'Claude-SearchBot', vendor: 'Anthropic', kind: 'search', url: 'https://support.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler' },
  { token: 'Claude-User', vendor: 'Anthropic', kind: 'user', url: 'https://support.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler' },
  { token: 'Google-Extended', vendor: 'Google', kind: 'control', url: 'https://developers.google.com/crawling/docs/crawlers-fetchers/google-common-crawlers' },
  { token: 'CCBot', vendor: 'Common Crawl', kind: 'archive', url: 'https://commoncrawl.org/ccbot' },
];

export interface RobotsPreset {
  id: 'allow-all' | 'block-all' | 'wordpress' | 'private-areas';
  config: GroupConfig;
}

export const ROBOTS_PRESETS: readonly RobotsPreset[] = [
  { id: 'allow-all', config: { agents: ['*'], allow: ['/'], disallow: [], crawlDelay: '' } },
  { id: 'block-all', config: { agents: ['*'], allow: [], disallow: ['/'], crawlDelay: '' } },
  { id: 'wordpress', config: { agents: ['*'], allow: ['/wp-admin/admin-ajax.php'], disallow: ['/wp-admin/'], crawlDelay: '' } },
  { id: 'private-areas', config: { agents: ['*'], allow: [], disallow: ['/admin/', '/account/', '/cart', '/checkout', '/login'], crawlDelay: '' } },
];
