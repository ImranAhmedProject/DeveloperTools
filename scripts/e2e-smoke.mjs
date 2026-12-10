#!/usr/bin/env node
/**
 * Browser smoke test. Opens every page of /sitemap.xml (English and Bangla) in headless Chromium and checks:
 *   - HTTP 200, exactly one <h1> and one <main>, a non-empty <title>, the right <html lang>
 *   - no console errors/warnings, no uncaught exceptions, no failed or 4xx/5xx requests
 *   - no horizontal page overflow at 320, 390, 768 and 1280 px (the viewport is resized, the page is not reloaded)
 *   - tool pages: the tool actually mounts; the "Sample" button (when present) is clicked and must not raise errors
 * It also visits a few URLs that must answer 404 and checks the 404 page renders.
 *
 *   npm run build && npm run start      # terminal 1
 *   npm run e2e                         # terminal 2   (needs: npm i -D playwright && npx playwright install chromium)
 *   npm run e2e -- --base=http://localhost:3000 --widths=320,1280 --themes=dark,light --only=/tools
 */
const args = process.argv.slice(2);
const opt = (name, fallback) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;

const BASE = opt('base', process.env.BASE_URL ?? 'http://localhost:3000').replace(/\/$/, '');
const WIDTHS = opt('widths', '320,390,768,1280').split(',').map(Number);
const THEMES = opt('themes', 'dark').split(',');
const ONLY = opt('only', '');
const CONCURRENCY = Number(opt('concurrency', '3'));

let chromium;
try {
  ({ chromium } = await import('playwright'));
} catch {
  try {
    // also finds a globally installed Playwright (NODE_PATH), which ES module imports do not
    const { createRequire } = await import('node:module');
    ({ chromium } = createRequire(import.meta.url)('playwright'));
  } catch {
    console.error('This script needs Playwright:  npm i -D playwright && npx playwright install chromium');
    process.exit(2);
  }
}

const sitemapRes = await fetch(`${BASE}/sitemap.xml`).catch(() => null);
if (!sitemapRes || sitemapRes.status !== 200) {
  console.error(`Cannot read ${BASE}/sitemap.xml. Start the site first: npm run build && npm run start`);
  process.exit(2);
}
const xml = await sitemapRes.text();
const paths = [...new Set([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1].replace(/&amp;/g, '&')).pathname))].filter((p) => p.includes(ONLY));
console.log(`${paths.length} pages × ${WIDTHS.length} widths × ${THEMES.length} theme(s) against ${BASE}`);

const problems = [];
const report = (where, what) => problems.push(`${where}: ${what}`);

async function checkPage(context, path, theme) {
  const url = `${BASE}${path}`;
  const where = `${path} [${theme}]`;
  const page = await context.newPage();
  const isTool = /\/tools\/(?!category\/)[a-z0-9-]+$/.test(path);
  page.on('console', (m) => {
    if (['error', 'warning'].includes(m.type())) report(where, `console ${m.type()}: ${m.text().slice(0, 180)}`);
  });
  page.on('pageerror', (e) => report(where, `uncaught exception: ${e.message.slice(0, 180)}`));
  page.on('requestfailed', (r) => report(where, `request failed: ${r.url().replace(BASE, '')} ${r.failure()?.errorText ?? ''}`));
  page.on('response', (r) => {
    if (r.status() >= 400 && r.url() !== url) report(where, `HTTP ${r.status()} for ${r.url().replace(BASE, '')}`);
  });
  try {
    const res = await page.goto(url, { waitUntil: 'load', timeout: 45000 });
    await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
    if (!res || res.status() !== 200) report(where, `status ${res?.status()}`);
    const info = await page.evaluate(() => ({
      h1: document.querySelectorAll('h1').length,
      main: document.querySelectorAll('main').length,
      title: document.title.trim(),
      lang: document.documentElement.lang,
      theme: document.documentElement.dataset.theme
    }));
    if (info.h1 !== 1) report(where, `${info.h1} <h1> elements`);
    if (info.main !== 1) report(where, `${info.main} <main> landmarks`);
    if (!info.title) report(where, 'empty <title>');
    if (info.lang !== (path === '/bn' || path.startsWith('/bn/') ? 'bn' : 'en')) report(where, `html lang="${info.lang}"`);
    if (info.theme !== theme) report(where, `data-theme="${info.theme}" (expected ${theme})`);

    if (isTool) {
      const mounted = await page.waitForFunction(() => !document.querySelector('[aria-busy="true"]') && document.querySelectorAll('main textarea, main input, main button').length > 3, null, { timeout: 15000 }).then(() => true, () => false);
      if (!mounted) report(where, 'the tool did not mount within 15 s');
      const sample = page.locator('main').getByRole('button', { name: /sample|example|নমুনা/i }).first();
      if (mounted && (await sample.count()) > 0) {
        await sample.click({ timeout: 5000 }).catch((e) => report(where, `could not click Sample: ${String(e.message).split('\n')[0]}`));
        await page.waitForTimeout(400);
      }
    }
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 800 });
      await page.waitForTimeout(60);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (overflow > 0) report(where, `horizontal overflow of ${overflow}px at ${width}px`);
    }
  } catch (error) {
    report(where, `exception: ${String(error.message).split('\n')[0]}`);
  } finally {
    await page.close();
  }
}

const browser = await chromium.launch();
const started = Date.now();
let done = 0;
for (const theme of THEMES) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await context.addInitScript((t) => {
    try {
      localStorage.setItem('idr-theme', t);
    } catch {
      /* storage can be unavailable */
    }
  }, theme);
  const queue = [...paths];
  await Promise.all(
    Array.from({ length: CONCURRENCY }, async () => {
      while (queue.length > 0) {
        await checkPage(context, queue.shift(), theme);
        if (++done % 25 === 0) console.log(`  …${done}/${paths.length * THEMES.length}`);
      }
    })
  );
  await context.close();
}

// 404 handling
const ctx404 = await browser.newContext();
for (const path of ['/this-page-does-not-exist', '/bn/this-page-does-not-exist', '/tools/not-a-tool']) {
  const page = await ctx404.newPage();
  const res = await page.goto(`${BASE}${path}`, { waitUntil: 'load' }).catch(() => null);
  await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
  if (!res || res.status() !== 404) report(`${path}`, `expected 404, got ${res?.status()}`);
  const text = await page.locator('main').innerText().catch(() => '');
  if (!/404|not found|পাওয়া যায়নি/i.test(text)) report(`${path}`, 'the 404 page did not render its message');
  await page.close();
}
await ctx404.close();
await browser.close();

const unique = [...new Set(problems)];
console.log(`\nChecked ${paths.length} pages in ${Math.round((Date.now() - started) / 1000)} s — ${unique.length === 0 ? 'no problems found.' : `${unique.length} problem(s):`}`);
for (const p of unique.slice(0, 100)) console.log(`  ✗ ${p}`);
if (unique.length > 100) console.log(`  … and ${unique.length - 100} more`);
process.exit(unique.length === 0 ? 0 : 1);
