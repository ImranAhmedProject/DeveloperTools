#!/usr/bin/env node
/**
 * Link checker. Crawls every URL in /sitemap.xml of a running site and verifies the links on those pages.
 *
 *   npm run build && npm run start            # in one terminal
 *   npm run check:links                       # internal links only (fast, offline)
 *   npm run check:links -- --external         # also request every external URL once (needs internet; ~1–3 minutes)
 *   npm run check:links -- --base=https://developer.imrantech.cyou --external
 *
 * Internal links must answer 200 (redirects are followed and reported). External links must answer 2xx/3xx; some sites refuse
 * automated requests (401/403/429/999): those are listed as "unverified" instead of "broken" because they need a manual look.
 * Exit code 1 when an internal link is broken or an external link answers 404/410/5xx or does not resolve.
 */
const args = process.argv.slice(2);
const flag = (name) => args.some((a) => a === `--${name}`);
const opt = (name, fallback) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;

const BASE = opt('base', process.env.BASE_URL ?? 'http://localhost:3000').replace(/\/$/, '');
const CHECK_EXTERNAL = flag('external');
const CONCURRENCY = Number(opt('concurrency', '8'));
const UA = 'Mozilla/5.0 (compatible; ImranTechLinkChecker/1.0; +https://developer.imrantech.cyou/)';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function pool(items, limit, worker) {
  const queue = [...items];
  const results = [];
  await Promise.all(
    Array.from({ length: Math.min(limit, queue.length) }, async () => {
      while (queue.length > 0) {
        const item = queue.shift();
        results.push(await worker(item));
      }
    })
  );
  return results;
}

async function request(url, { method = 'GET', timeout = 15000, redirect = 'manual' } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    return await fetch(url, { method, redirect, signal: controller.signal, headers: { 'user-agent': UA, accept: 'text/html,application/xhtml+xml,*/*;q=0.8' } });
  } finally {
    clearTimeout(timer);
  }
}

/** Follows up to 6 redirects by hand so that the chain can be reported. */
async function resolve(url, attempts = 2) {
  let current = url;
  const chain = [];
  for (let hop = 0; hop < 7; hop++) {
    let res;
    for (let a = 0; a < attempts; a++) {
      try {
        res = await request(current);
        break;
      } catch (error) {
        if (a === attempts - 1) return { ok: false, status: 0, error: String(error?.cause?.code ?? error?.name ?? error), chain };
        await sleep(600);
      }
    }
    if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
      chain.push(res.status);
      current = new URL(res.headers.get('location'), current).href;
      continue;
    }
    return { ok: res.status < 400, status: res.status, finalUrl: current, chain };
  }
  return { ok: false, status: 0, error: 'too many redirects', chain };
}

function extractLinks(html, pageUrl) {
  const links = new Set();
  for (const m of html.matchAll(/<a\b[^>]*?\shref=("([^"]*)"|'([^']*)')/gi)) {
    const raw = (m[2] ?? m[3] ?? '').replace(/&amp;/g, '&').trim();
    if (raw === '' || raw.startsWith('#') || /^(mailto|tel|javascript|data):/i.test(raw)) continue;
    try {
      const url = new URL(raw, pageUrl);
      url.hash = '';
      links.add(url.href);
    } catch {
      /* ignore unparsable hrefs */
    }
  }
  return links;
}

async function main() {
  const sitemapRes = await request(`${BASE}/sitemap.xml`).catch(() => null);
  if (!sitemapRes || sitemapRes.status !== 200) {
    console.error(`Cannot read ${BASE}/sitemap.xml (status ${sitemapRes?.status ?? 'no connection'}). Is the site running? Start it with: npm run build && npm run start`);
    process.exit(2);
  }
  const xml = await sitemapRes.text();
  const pages = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].replace(/&amp;/g, '&'));
  // The sitemap lists production URLs; map them onto the site under test.
  const toLocal = (u) => {
    const url = new URL(u);
    return `${BASE}${url.pathname}${url.search}`;
  };
  const pageUrls = [...new Set(pages.map(toLocal))];
  console.log(`Sitemap: ${pageUrls.length} pages. Checking internal and ${CHECK_EXTERNAL ? 'external' : '(external skipped — pass --external)'} links…`);

  const internal = new Map(); // url -> pages that link to it
  const external = new Map();
  const origin = new URL(BASE).origin;
  const productionOrigins = new Set([...pages.map((p) => new URL(p).origin), origin]);

  await pool(pageUrls, CONCURRENCY, async (pageUrl) => {
    const res = await request(pageUrl, { redirect: 'follow' }).catch(() => null);
    if (!res || res.status !== 200) {
      const set = internal.get(pageUrl) ?? new Set();
      set.add('(sitemap)');
      internal.set(pageUrl, set);
      return;
    }
    const html = await res.text();
    for (const link of extractLinks(html, pageUrl)) {
      const url = new URL(link);
      if (productionOrigins.has(url.origin)) {
        const local = `${BASE}${url.pathname}${url.search}`;
        const set = internal.get(local) ?? new Set();
        set.add(new URL(pageUrl).pathname);
        internal.set(local, set);
      } else if (/^https?:$/.test(url.protocol)) {
        const set = external.get(link) ?? new Set();
        set.add(new URL(pageUrl).pathname);
        external.set(link, set);
      }
    }
  });

  const broken = [];
  const redirects = [];
  await pool([...internal.keys()], CONCURRENCY, async (url) => {
    const r = await resolve(url);
    if (!r.ok) broken.push(`${url}  →  ${r.status || r.error}   (linked from ${[...internal.get(url)].slice(0, 3).join(', ')})`);
    else if (r.chain.length > 0) redirects.push(`${new URL(url).pathname} → ${new URL(r.finalUrl).pathname} (${r.chain.join(',')})`);
  });

  const externalBroken = [];
  const unverified = [];
  if (CHECK_EXTERNAL) {
    await pool([...external.keys()], Math.min(CONCURRENCY, 6), async (url) => {
      const r = await resolve(url, 2);
      if (r.ok) return;
      const where = `(on ${[...external.get(url)].slice(0, 2).join(', ')})`;
      if ([401, 403, 405, 406, 418, 429, 451, 999].includes(r.status)) unverified.push(`${url}  →  ${r.status}  ${where}`);
      else externalBroken.push(`${url}  →  ${r.status || r.error}  ${where}`);
    });
  }

  console.log(`\nInternal URLs checked: ${internal.size}   External URLs found: ${external.size}${CHECK_EXTERNAL ? '' : ' (not requested)'}`);
  if (redirects.length > 0) console.log(`\nInternal redirects (informational):\n  ${redirects.slice(0, 20).join('\n  ')}`);
  if (broken.length > 0) console.log(`\nBROKEN internal links (${broken.length}):\n  ${broken.join('\n  ')}`);
  if (externalBroken.length > 0) console.log(`\nBROKEN external links (${externalBroken.length}):\n  ${externalBroken.join('\n  ')}`);
  if (unverified.length > 0) console.log(`\nExternal links that refused an automated request — open them by hand (${unverified.length}):\n  ${unverified.join('\n  ')}`);
  if (broken.length === 0 && externalBroken.length === 0) console.log('\nNo broken links found.');
  process.exit(broken.length > 0 || externalBroken.length > 0 ? 1 : 0);
}

main().catch((error) => {
  console.error(error);
  process.exit(2);
});
