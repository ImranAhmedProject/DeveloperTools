#!/usr/bin/env node
/**
 * Renders ONE tool component in a real browser (esbuild bundle + Playwright/Chromium) without starting Next.js, so a tool author can
 * look at the UI, click through it and catch runtime errors.
 *
 *   node scripts/harness.mjs src/tools/text-data/json/JsonFormatter.tsx [options]
 *
 * Options
 *   --lang=en|bn         interface language (default en)
 *   --theme=light|dark   color theme (default dark)
 *   --width=1280         viewport width in px (default 1280); --height=900
 *   --click="Sample"     click the first button/link whose accessible name matches (case-insensitive regex). Repeatable.
 *   --fill="Label=text"  type text into the control with that label / placeholder. Repeatable.
 *   --script=file.mjs    a module whose default export is `async (page) => {…}` for custom interaction (runs after --click/--fill)
 *   --shot=file.png      screenshot path (default .harness/<name>.png); --full for a full-page screenshot
 *   --text               print the visible text of the tool (first 1500 chars)
 *   --prod               bundle React in production mode (minified) to measure realistic speed; default is development mode
 *
 * Prints a JSON report: console errors/warnings, uncaught page errors, horizontal overflow and the final URL state. Exit code 1 on errors.
 */
import { build } from 'esbuild';
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { basename, extname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const require = createRequire(join(root, 'package.json'));
const { chromium } = require('playwright');

const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith('--'));
if (!file) {
  console.error('usage: node scripts/harness.mjs <path/to/Tool.tsx> [--lang=bn] [--theme=light] [--width=390] [--click="Sample"] [--shot=out.png]');
  process.exit(2);
}
const opt = (name, fallback) => {
  const hit = args.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : fallback;
};
const all = (name) => args.filter((a) => a.startsWith(`--${name}=`)).map((a) => a.slice(name.length + 3));
const lang = opt('lang', 'en');
const theme = opt('theme', 'dark');
const prod = args.includes('--prod');
const width = Number(opt('width', '1280'));
const height = Number(opt('height', '900'));
const name = basename(file, extname(file));
const out = join(root, '.harness', `${name}-${process.pid}`);
mkdirSync(out, { recursive: true });
const shot = resolve(opt('shot', join(root, '.harness', `${name}.png`)));
mkdirSync(join(shot, '..'), { recursive: true });

const entry = join(out, 'entry.tsx');
writeFileSync(
  entry,
  `import { createRoot } from 'react-dom/client';
import '@/styles/tokens.css';
import '@/styles/base.css';
import '@/styles/highlight.css';
import '@/styles/components.css';
import '@/styles/prose.css';
import { LocaleProvider } from '@/i18n/LocaleProvider';
import { getMessages } from '@/i18n';
import Tool from ${JSON.stringify(resolve(root, file))};
const lang = new URLSearchParams(location.search).get('lang') === 'bn' ? 'bn' : 'en';
document.documentElement.lang = lang;
createRoot(document.getElementById('root')!).render(<LocaleProvider locale={lang} messages={getMessages(lang)}><Tool /></LocaleProvider>);
`
);
writeFileSync(join(out, 'index.html'), `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>harness</title><script>window.process={env:{NODE_ENV:'${prod ? 'production' : 'development'}'}};document.documentElement.setAttribute('data-theme',new URLSearchParams(location.search).get('theme')||'dark')</script><link rel="stylesheet" href="/entry.css"></head><body><main id="main" class="container" style="padding-block:1rem;container:page/inline-size"><div id="root"></div></main><script type="module" src="/entry.js"></script></body></html>`);

try {
  await build({
    entryPoints: [entry],
    outdir: out,
    bundle: true,
    format: 'esm',
    splitting: true,
    platform: 'browser',
    jsx: 'automatic',
    sourcemap: prod ? false : 'inline',
    minify: prod,
    logLevel: 'error',
    alias: { '@': join(root, 'src') },
    external: ['/fonts/*'],
    loader: { '.woff2': 'file' },
    define: { 'process.env.NODE_ENV': prod ? '"production"' : '"development"' },
    nodePaths: [join(root, 'node_modules')]
  });
} catch (e) {
  console.error('BUNDLE FAILED (fix the errors above):', e.message ?? e);
  process.exit(1);
}

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json' };
const server = createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://x');
  const rel = url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname);
  for (const base of [out, join(root, 'public')]) {
    const p = join(base, rel);
    if (p.startsWith(base) && existsSync(p)) {
      res.writeHead(200, { 'content-type': MIME[extname(p)] ?? 'application/octet-stream' });
      res.end(readFileSync(p));
      return;
    }
  }
  res.writeHead(404);
  res.end('not found');
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, permissions: ['clipboard-read', 'clipboard-write'], reducedMotion: 'reduce' });
const page = await context.newPage();
const errors = [];
const warnings = [];
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text());
  else if (m.type() === 'warning') warnings.push(m.text());
});
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
page.on('requestfailed', (r) => errors.push(`requestfailed: ${r.url()} ${r.failure()?.errorText ?? ''}`));

const steps = [];
try {
  await page.goto(`http://127.0.0.1:${port}/?lang=${lang}&theme=${theme}`, { waitUntil: 'load' });
  await page.waitForSelector('#root > *', { timeout: 10000 });
  for (const label of all('click')) {
    const rx = new RegExp(label, 'i');
    const target = page.getByRole('button', { name: rx }).first();
    const alt = page.getByRole('link', { name: rx }).first();
    if (await target.count()) await target.click({ timeout: 5000 });
    else if (await alt.count()) await alt.click({ timeout: 5000 });
    else throw new Error(`no button/link matches /${label}/i`);
    steps.push(`clicked /${label}/i`);
  }
  for (const spec of all('fill')) {
    const i = spec.indexOf('=');
    const label = spec.slice(0, i);
    const text = spec.slice(i + 1);
    const rx = new RegExp(label, 'i');
    let loc = page.getByLabel(rx).first();
    if (!(await loc.count())) loc = page.getByPlaceholder(rx).first();
    await loc.fill(text, { timeout: 5000 });
    steps.push(`filled /${label}/i`);
  }
  const script = opt('script', '');
  if (script) {
    const mod = await import(pathToFileURL(resolve(script)).href);
    await mod.default(page);
    steps.push(`ran ${script}`);
  }
  await page.waitForTimeout(250);
} catch (e) {
  errors.push(`harness step failed: ${e.message}`);
}
const overflow = await page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth })).catch(() => null);
await page.screenshot({ path: shot, fullPage: args.includes('--full') }).catch((e) => errors.push(`screenshot failed: ${e.message}`));
const text = args.includes('--text') ? (await page.evaluate(() => document.getElementById('root')?.innerText ?? '')).slice(0, 1500) : undefined;
await browser.close();
server.close();
rmSync(out, { recursive: true, force: true });

const report = { tool: file, lang, theme, width, steps, consoleErrors: errors, consoleWarnings: warnings.slice(0, 5), horizontalOverflow: overflow ? overflow.scrollWidth > overflow.innerWidth + 1 : null, screenshot: shot, ...(text !== undefined ? { text } : {}) };
console.log(JSON.stringify(report, null, 2));
process.exit(errors.length ? 1 : 0);
