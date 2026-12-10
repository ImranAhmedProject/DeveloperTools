# Testing and quality assurance

## Automated checks

```bash
npm run check          # = typecheck + lint + unit tests (run before every commit)
npm run build          # production build; also type-checks every route and generates the static pages
```

| Layer | Tool | What it covers |
|---|---|---|
| Types | `tsc --noEmit` (strict, `noUncheckedIndexedAccess`) | every file, including the bilingual dictionaries (a missing Bangla key does not compile) |
| Lint | ESLint 9 + `eslint-config-next` | React 19 rules (no state set in effects, no refs in render, no components created in render), accessibility rules |
| Unit tests | Vitest (`*.test.ts` beside the code, plus `tests/`) | tool logic with exact expected output and every error path, language routing (`src/proxy.ts`), search ranking, SEO metadata, sitemap/robots/manifest, registries and content completeness |
| Registry | `tests/registry.test.ts` | every tool has metadata **and** a loader, bilingual fields, honest guide (steps + limits), valid related tools and HTTPS-only links |
| Content | `tests/content.test.ts` | every article / cheatsheet / snippet / guide / resource is complete and uses HTTPS URLs without link shorteners |

## Browser checks (need a running production server)

```bash
npm run build && npm run start                    # terminal 1  → http://localhost:3000
npm i -D playwright && npx playwright install chromium    # once
npm run e2e                                       # terminal 2
npm run check:links                               # internal links; add -- --external for outbound URLs
```

`npm run e2e` opens **every page in the sitemap, in English and Bangla**, and fails on: a non-200 status, a missing or duplicated `<h1>` /
`<main>`, a wrong `lang`, any console error or warning, any failed request, horizontal overflow at 320 / 390 / 768 / 1280 px, and — on tool
pages — a tool that does not mount or throws when "Sample" is clicked. Useful options: `--themes=dark,light`, `--widths=320,1280`,
`--only=/tools`.

## Manual checklist before a release

Responsive: 320, 375, 390, 768, 1024, 1440 px — no horizontal scroll, nothing clipped, sidebar collapses to the drawer below 1024 px.
Navigation: header links, breadcrumbs, sidebar groups, mobile drawer (Esc closes, focus returns to the menu button), skip link, 404 page.
Tools: sample loads, results correct, invalid input shows a specific error, Copy / Download / Clear / Reset work, nothing is stored.
Search: Ctrl/⌘ + K, results for a typo ("jsno"), empty state, keyboard navigation, `/search?q=` page.
Theme and language: light / dark / system survive a reload without a flash; language switch keeps the page, query and hash; Bangla text fits.
Clipboard and downloads: copy buttons put the exact output on the clipboard; downloaded files have the documented names.
SEO: view-source of a few pages (title, description, canonical, Open Graph, JSON-LD), `/sitemap.xml`, `/robots.txt`.
Security: response headers on `/` (CSP, HSTS, `X-Content-Type-Options`, `frame-ancestors 'none'`).

## What these checks cannot prove

They run against a local build. Real Vercel deployment, DNS and SSL, real devices and screen readers, and the current availability of
third-party URLs must be checked by a person (see `docs/DEPLOYMENT.md` → *After the first production deploy*).
