# Architecture

ImranTech Developer Resources is a standalone Next.js (App Router) + React + strict TypeScript application. It has **no database, no
accounts and no paid APIs**. Everything a tool does happens in the visitor's browser; the server only serves static pages, one tiny
header-echo endpoint and the sandbox runner.

## Folder map

```
src/
  app/[locale]/…          pages (server components, statically generated for en + bn)
  app/api/request-headers route handler used only by the "Request Header Inspector" tool
  components/ui/          the UI kit (Button, Field, Panel, CodeEditor, CodeOutput, Status, Tabs, Icon …) — READ ONLY for tool authors
  components/layout/      header, sidebar, drawer, footer, theme and language controls
  components/{home,docs,tool,search}/   page-specific components
  data/                   typed manifests: tools, docs topics, cheatsheets, snippets, resources, guides
  content/                the long-form content (docs articles, cheatsheet bodies, snippets, guides, resources)
  i18n/                   en/bn dictionaries (type-checked for parity), locale helpers, LocaleProvider
  lib/                    framework-free logic (json, search, seo, storage, clipboard, …) with unit tests next to the code
  tools/<group>/…         tool UI components + loaders.ts (slug → lazy import)
  styles/                 design tokens and shared component CSS (plain CSS, no Tailwind)
public/                   self-hosted fonts, sandbox runner, icons
scripts/                  harness (single-tool browser check), link checker, e2e smoke test
docs/                     this documentation
```

## Language (English default, Bangla under `/bn`)

* English URLs have no prefix (`/tools/json-formatter`); Bangla pages live under `/bn` (`/bn/tools/json-formatter`).
* `src/proxy.ts` redirects `/en/*` to the unprefixed URL, rewrites unprefixed URLs to the `en` segment and sends visitors who chose Bangla
  (cookie `NEXT_LOCALE=bn`) to `/bn…`.
* Interface strings live in `src/i18n/messages/{en,bn}.ts`. `bn` is typed as `Messages`, so a missing key is a compile error.
* Client components call `useI18n()` → `{ locale, m, t, href }`. `t('English', 'বাংলা')` is for strings that belong to one tool only.
* Technical terms, code and error messages produced by parsers stay in English. Long technical articles are English-only (with a
  notice on Bangla pages); titles, summaries and all interface text are translated by hand — never machine-translated.

## Tools

* `src/data/tools/slugs.ts` is the fixed list of 82 slugs. A tool that is not in the list cannot be registered.
* Metadata (title, description, keywords, usage guide, related tools) is plain data in `src/data/tools/*.ts` and is rendered on the
  server — it never ships in a client bundle.
* The interactive UI is a client component loaded lazily through `src/tools/**/loaders.ts`. The tool page renders it client-side only
  (no server rendering, no hydration mismatch) and wraps it in an error boundary.
* Heavy libraries (Prettier, Terser, SVGO, QR, DOMPurify, marked …) are imported **inside the tool that needs them** with `await import()`
  so that the homepage and the other tools never download them.

## Search

A static index is built from the registries (tools, docs, cheatsheets, snippets, resources, guides) at build time and served as JSON per
language; the command palette (Ctrl/⌘+K) and the `/search` page load it on demand and rank results in the browser
(`src/lib/search`). Recent searches, favorites and recently used tools are kept in `localStorage` (keys in `src/data/site.ts`).

## Security model

* No tool sends what you type to a server. Exceptions are explicit: the REST API tester talks to the address *you* enter; the request
  header inspector asks this site's `/api/request-headers` endpoint (response is `no-store`, cookies and credentials are redacted).
* Headers (`next.config.ts`): strict CSP, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `frame-ancestors 'none'`.
* User-provided HTML/JS/CSS is only ever executed inside `public/sandbox/runner.html`, embedded as
  `<iframe sandbox="allow-scripts">` (opaque origin, no cookies, no storage, no access to this site) with its own CSP.
  There is no server-side execution anywhere.
* Markdown is rendered with `marked` and sanitised with DOMPurify; SVG uploads are previewed through `<img>` (scripts never run).
* Passwords are generated with `crypto.getRandomValues` (rejection sampling) and are never stored, logged or transmitted.
* JWT decoding is clearly separated from signature verification; the tool says that decoding proves nothing.
* External links use `rel="noopener noreferrer"`.

## Quality gates

`npm run check` = TypeScript (strict) + ESLint + Vitest. `npm run build` is the production build. `npm run e2e` drives every route and
every tool in a real browser. See `docs/TESTING.md`.
