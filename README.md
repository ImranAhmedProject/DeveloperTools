# ImranTech Developer Resources

A standalone developer platform for **https://developer.imrantech.cyou** — working developer tools, technical documentation, cheatsheets, a
code-snippet library and a curated resource directory, in English (default) and Bangla. It is a separate project from the main portfolio
(`https://www.imrantech.cyou/`), linked both ways.

* **Next.js 16 (App Router) · React 19 · strict TypeScript** — no database, no accounts, no paid APIs, no Firebase.
* **Everything runs in the visitor's browser.** Nothing a visitor types into a tool is sent to a server or stored.
* Plain-CSS design system with a light and a dark theme, self-hosted fonts, no background video, no heavy animation.
* Responsive from 320 px to wide desktops, keyboard accessible, `prefers-reduced-motion` respected.

## Project status (read this first)

This archive is a **work in progress release**. The platform itself is finished and verified; the content libraries are being filled in.

| Area | State |
|---|---|
| Platform shell: header, collapsible sidebar, mobile drawer, footer, theme (light / dark / system), language switch (English / Bangla), breadcrumbs, 404 and error pages | **Done**, verified in a real browser (see `docs/TESTING.md`) |
| Global search: Ctrl/⌘ + K palette, `/search` page, suggestions, fuzzy matching, category filter, recent searches | **Done** |
| Pages: home (9 sections), tools list + categories, tool page, docs, cheatsheets, snippets, resources, guides, About, Privacy | **Done** (content-driven pages show an empty state until their content exists) |
| SEO: per-page metadata, canonical URLs, Open Graph / Twitter cards, JSON-LD, sitemap, robots.txt, web manifest, icons | **Done** |
| Security headers (CSP, HSTS, frame-ancestors, nosniff, referrer and permissions policy) | **Done** |
| Developer tools — 82 planned | **58 of 82 finished and registered.** Text and data: JSON Formatter / Validator / Minifier · XML Formatter / Validator · YAML Formatter · JSON ⇄ YAML · CSV ⇄ JSON · Markdown Editor · Case Converter · Word Counter · Whitespace Cleaner · Text Diff · Line-by-line Compare. Encoding: Base64, URL and HTML-entity encoders and decoders · JWT Decoder (decoding kept separate from optional signature verification) · Unicode, Binary and Hex converters · SHA-256 · UUID · Unix Timestamp. Generators: Random Number, Random String, Password (never stored or sent anywhere), QR Code (text, Wi-Fi, e-mail, phone, SMS, location, vCard), Lorem Ipsum, robots.txt, XML Sitemap, CSS Reset, HTML Boilerplate, JavaScript Boilerplate and CSS Snippet generators. HTML, CSS and frontend: HTML / CSS / JavaScript Formatters and Minifiers · CSS Gradient, Box Shadow, Border Radius, Flexbox, Grid and Clamp tools · PX ⇄ REM · Color Picker · HEX ⇄ RGB · HSL. The other 24 (SVG, meta-tag and favicon tools, validators and playgrounds, and the API and web tools) are specified in `src/data/tools/slugs.ts` and are being added group by group |
| Documentation (64 topics), cheatsheets (20), code snippets, guides (13), resource directory (14 categories) | **Registries and pages are ready; the written content is still to come** |

`docs/ADDING-TOOLS.md` and `docs/ADDING-CONTENT.md` describe exactly how each remaining piece is added; the registry and content tests
(`tests/registry.test.ts`, `tests/content.test.ts`) fail if a tool or article is incomplete, so nothing half-finished can ship.

## Quick start

Requires **Node.js 22** (see `.nvmrc`; 20.9+ works) and npm.

```bash
npm ci               # install exactly what package-lock.json says
npm run dev          # http://localhost:3000 (Turbopack)
```

| Command | What it does |
|---|---|
| `npm run dev` | development server with hot reload |
| `npm run build` / `npm run start` | production build and server |
| `npm run typecheck` | TypeScript in strict mode |
| `npm run lint` | ESLint (Next.js + React 19 rules) |
| `npm run test` | Vitest unit tests (tool logic, routing proxy, search, SEO, registries, content) |
| `npm run check` | typecheck + lint + tests — run this before every commit |
| `npm run check:links` | crawl the running site and verify every internal link (`-- --external` also checks outbound URLs) |
| `npm run e2e` | headless-browser smoke test of every page (needs `npm i -D playwright && npx playwright install chromium`) |

Optional environment variables are listed in `.env.example`. **None are required.**

## How it is organised

```
src/app/[locale]/       pages (server components; English at /, Bangla at /bn)
src/components/         UI kit, layout (header, sidebar, drawer, footer), cards, docs, search, tool page host
src/data/               typed manifests (tools, docs topics, cheatsheets, snippets, resources, guides) + site constants
src/content/            long-form content (docs, cheatsheets, snippets, guides, resources)
src/i18n/               English + Bangla dictionaries (a missing Bangla key is a compile error)
src/lib/                framework-free logic with unit tests next to it (json, search, seo, storage, …)
src/tools/<group>/      tool UI components and their lazy loaders
src/proxy.ts            language routing (no /en prefix, /bn for Bangla, remembers the choice)
public/                 self-hosted fonts, icons, social image
docs/                   ARCHITECTURE, API (UI-kit reference), ADDING-TOOLS, ADDING-CONTENT, DEPLOYMENT, TESTING
```

Read `docs/ARCHITECTURE.md` for the design (routing, search, security model) and `docs/DEPLOYMENT.md` to put the site online.

## Privacy and security in one paragraph

Tools process input locally. Passwords and tokens are never stored or transmitted; generated passwords use `crypto.getRandomValues` and are
not kept. Only favourites, recently used tools, the theme, the sidebar state and the language choice are saved in `localStorage` / one cookie
(`NEXT_LOCALE`), and can be cleared from the Privacy page. User-supplied code is only ever run inside a sandboxed iframe with an opaque origin
(never on the server). All external links use `rel="noopener"`. See `docs/ARCHITECTURE.md` → *Security model*.

## Links

* Portfolio: https://www.imrantech.cyou/
* This platform: https://developer.imrantech.cyou/
