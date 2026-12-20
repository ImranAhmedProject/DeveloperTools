# Building a tool (contract and checklist)

Every tool is **four small pieces**. The JSON tools are the reference implementation — read them first:

| Piece | Reference |
|---|---|
| 1. Logic (pure TypeScript + unit tests) | `src/lib/json/{parse,print,repair}.ts`, `src/lib/json/json.test.ts` |
| 2. UI component (client component, default export, **no props**) | `src/tools/text-data/json/JsonWorkbench.tsx`, `JsonFormatter.tsx` |
| 3. Metadata (bilingual title/description, keywords, usage guide, related) | `src/data/tools/text-data-json.ts` |
| 4. Loader line (`slug → () => import('./Name')`) | `src/tools/text-data/json/loaders.ts` |

## 1 · Logic: `src/lib/<domain>/`

* Pure functions, no React, no DOM, no `window`. Unit tests (`*.test.ts` beside the code) run in **Node** (Vitest, node environment):
  `TextEncoder`, `URL`, `Blob`, `crypto.subtle`, `crypto.getRandomValues` exist; `document`, `DOMParser`, `window` do not.
* Test with **real sample input and exact expected output**: typical cases, edge cases (empty, unicode, very large) and every error path.
  Use known-answer vectors where they exist (e.g. SHA-256 of `abc`). A test that only checks "does not throw" is not a test.
* Errors are values, not exceptions: return `{ ok: false, error: { message, hint?, line?, column? } }` with a message a beginner understands
  and, where possible, a hint on how to fix it. Never show raw stack traces or `[object Object]`.
* No fake results: if a tool cannot compute something exactly, say so in the UI (and in the guide's `limits`) instead of guessing.
* Name the folder after the domain (`src/lib/csv`, `src/lib/color`, …) and keep each file focused.

## 2 · UI: `src/tools/<group>/…/<Name>.tsx`

```tsx
'use client';
import { useI18n } from '@/i18n/LocaleProvider';
export default function MyTool() { const { m, t } = useI18n(); … }
```

* **No props. Default export.** Do not render an `<h1>`/page title/description/breadcrumbs — the tool page already shows them.
  Use the UI kit (`@/components/ui/*`): `Panel`, `EditorPanel`/`ResultPanel` (Copy/Download built in), `Button`, `TextField`, `NumberField`,
  `SelectField`, `CheckField`, `RangeField`, `SegmentedControl`, `Tabs`, `Status`, `Stat`, `Badge`, `EmptyState`, `FileButton`, `CodeEditor`,
  `CodeOutput`, `CopyButton`, `DownloadButton`, `Icon`. Shared helpers: `@/lib/{clipboard,download,format,highlight,storage,cx}`.
  Do **not edit** shared files (`src/components/ui`, `src/styles`, `src/i18n`, `src/lib/*.ts`, `src/data/tools/{index,types,slugs,categories}.ts`).
  If something is missing, build a small local component inside your tool folder.
* **Every tool must have, where it makes sense:** sample data (a button whose name contains **“Sample”** — the automated test clicks it),
  **Clear**, **Reset**, **Copy**, **Download** for text output, validation with specific error messages, an empty state, and keyboard access.
  No decorative buttons: every control does something real.
* **Bilingual labels**: every visible string goes through `t('English', 'বাংলা')` or a shared `m.common.*` key. Keep technical terms
  (JSON, URL, Base64, CSS, regex, UUID …), code, file names and parser error messages in English. Bangla must be natural and correct —
  if unsure of a Bangla word, keep the English technical term inside a short Bangla sentence. Glossary: Input ইনপুট · Output আউটপুট ·
  Copy কপি · Copied কপি হয়েছে · Download ডাউনলোড · Clear মুছুন · Reset রিসেট · Sample নমুনা · Generate তৈরি করুন · Convert রূপান্তর ·
  Validate যাচাই · Format ফরম্যাট · Minify মিনিফাই · Encode এনকোড · Decode ডিকোড · Error ত্রুটি · Options অপশন · Result ফলাফল ·
  Preview প্রিভিউ · Upload আপলোড · File ফাইল · Text টেক্সট · Length দৈর্ঘ্য · Invalid বৈধ নয় · Valid বৈধ.
* **Styling**: use the shared classes (`stack`, `row`, `split`, `grid grid--2`, `grid--opts`, `panel`, `dim`, `mono`, `small`, `xsmall`, `tnum`,
  `break`, `table-wrap table`, `badge`, `chip`, `kbd`, `swatch`). Tool-specific CSS goes in a **CSS Module next to the component**
  (`Name.module.css`) using the design tokens (`var(--surface)`, `var(--border)`, `var(--accent)`, `var(--text-dim)`, `var(--radius-m)`,
  `var(--space-3)`, `var(--font-mono)` …, see `src/styles/tokens.css`). Never hard-code colors that break in light or dark mode. Layouts must work from
  **320 px to 1440 px without horizontal page scroll**. The tool sits in the page's main column next to a sidebar, so size multi-column layouts with a *container* query on the main column, `@container page (min-width: 40rem) { … }`, never with a viewport `@media (min-width)` query (the shared `.split` class already does this) (wide tables go in `.table-wrap`; long code uses the scrolling code views).
* **Accessibility**: every control has a visible label or `aria-label`; errors use `Status kind="error"` (role="alert"); results that change
  while the user types are announced with `aria-live="polite"`; never rely on color alone; focus order follows visual order; custom widgets are
  keyboard-operable. Respect `prefers-reduced-motion` (the global CSS already disables animation; do not add any that carries meaning).
* **React 19 / lint rules that will fail the build**: no `setState` inside `useEffect` bodies (derive with `useMemo`, update in handlers, use a
  lazy initialiser `useState(() => initial())` — impure calls such as `Math.random()` / `crypto.randomUUID()` are fine inside it);
  no reading or writing `ref.current` during render; no components created inside components; no `any`; no unused variables; no
  `<img>` restrictions apply inside `src/tools` (previews of blob/data URLs need plain `<img>`).
* **Performance**: derive results with `useMemo`; use `useDeferredValue` for large text inputs; import heavy libraries lazily with `await import()`
  inside the handler (never at module top level); cap pathological inputs (say so in the UI). Never block the UI for more than a few hundred ms —
  use a Web Worker for potentially slow work (regex, big diffs).
* **Privacy & security (non-negotiable)**: never send user input anywhere; never store sensitive input (passwords, tokens, keys, JWTs) in
  `localStorage`/cookies/URL; never `eval`/`new Function` on this origin; never `innerHTML`/`dangerouslySetInnerHTML` with user data unless it went
  through DOMPurify (`await import('dompurify')`); render user SVG/HTML only via `<img src=blob:|data:>` or the sandbox iframe; use `URL.createObjectURL`
  and revoke it; use `crypto.getRandomValues` (never `Math.random`) for anything security-related.

### 2b · Text in, text out: `TextTool` (`src/tools/shared/TextTool.tsx`)

Most formatters, converters and minifiers need the same screen: an input editor (with **Sample**, **Paste**, **Upload**, **Clear**), an options panel,
a result with **Copy** / **Download** / **Use as input**, statistics, notes and a specific error with line, column and excerpt. Do not rebuild it:
write a *runner* and hand `TextTool` a config.

```tsx
const config: AsyncTextToolConfig = {          // or TextToolConfig when the work is synchronous and fast
  inputLabel: { en: 'CSS', bn: 'CSS' }, outputLabel: { en: 'Minified CSS', bn: 'মিনিফাই করা CSS' },
  placeholder: { en: 'Paste CSS here…', bn: 'এখানে CSS পেস্ট করুন…' },
  samples: [{ text: SAMPLE }, { label: { en: 'Invalid sample', bn: 'ভুল নমুনা' }, text: INVALID }],   // a sample may carry `options`
  options: [check('restructure', 'Merge rules', 'রুল মার্জ', false)],   // segmented | select | check | number | text; `visible(values)` hides one
  runAsync: runCssMinify,                      // (input, options) => Promise<RunResult>;  sync tools use `run` instead
  filename: 'styles.min.css', mime: 'text/css', accept: '.css', swappable: true, maxChars: 1_000_000, wrapOutput: true
};
export default function CssMinifier() { return <TextTool config={config} />; }
```

* A runner returns `{ ok: true, output, stats?, notes? }` or `{ ok: false, error: { message, hint?, line?, column?, frame? } }`. Never throw.
* **Heavy libraries (Prettier, Terser, csso, svgo …) go behind `runAsync` and a dynamic `import()`** inside the library function, so the
  tool page ships without them and the browser downloads them only when the first result is needed. While the answer is pending the result
  panel says "Working…" and an out-of-date answer is never shown or copied.
* Keep the sample texts in a `samples.ts` next to the component and test every one of them (`runners.test.ts`): the valid ones must succeed,
  the invalid ones must fail with the line you promise in the guide.
* Test hints for browsers: Playwright's `fill()` on a very large textarea is quadratic in Chromium (it uses `execCommand('insertText')`),
  so paste big inputs in tests by setting the value with the native setter and dispatching an `input` event, as a real paste does.

## 3 · Metadata: `src/data/tools/<your-file>.ts`

```ts
{
  slug: 'json-formatter',                // must exist in TOOL_SLUGS
  category: 'text-data',                 // text-data | encoding | frontend | generators | validation | api-web
  alsoIn: ['generators'],                // optional: listed in more categories
  title: { en: 'JSON Formatter', bn: 'JSON ফরম্যাটার' },
  description: { en: '1–2 sentences, what it does and the key benefit.', bn: 'বাংলায় ১–২ বাক্য…' },
  keywords: ['json pretty print', 'beautify json'],   // English synonyms people search for (5–8)
  icon: 'braces',                        // one of the registered icon names (run `node scripts/list-icons.mjs`)
  related: ['json-validator'],           // 2–4 valid slugs
  network: undefined,                    // only 'user-url' (REST tester) or 'this-site' (header inspector)
  guide: { en: { how: [...3–5 numbered steps], tips: [...], limits: [...], faq: [{q, a}], learnMore: [{label, url, kind}] } }
}
```

* The guide is **English** (`guide.bn` is optional and only for guides a Bangla speaker has reviewed). Inline markup allowed in every string:
  `` `code` ``, `**bold**`, `[label](https://…)`.
* `how`: concrete steps naming the real buttons. `limits`: honest caveats (accuracy, size, browser support, what the tool does *not* do).
* `learnMore`: only real, stable official URLs (spec, MDN, vendor docs). **If you are not certain a URL exists, leave it out.**
  `kind` must be honest: `official` (maintainer's own docs), `spec` (RFC/W3C/WHATWG/ECMA), `reference` (MDN and similar).
* Do not invent features in the description that the tool does not have.

## 4 · Loader: `src/tools/<group>/…/loaders.ts`

Add `'slug': () => import('./Name'),` to the loader map of your folder. A test (`tests/registry.test.ts`) fails if a slug has metadata
but no loader, or the reverse.

## Checking your work (do NOT run `next build` or `next dev`)

```bash
# types — filter to your own files (other authors' unfinished files may have errors)
npx tsc --noEmit --incremental --tsBuildInfoFile .tsbuild/<you>.tsbuildinfo 2>&1 | grep -E "src/(lib/<domain>|tools/<group>|data/tools/<file>)"
npx eslint src/lib/<domain> src/tools/<group> src/data/tools/<file>.ts          # lint (React 19 rules!)
npx vitest run src/lib/<domain>                                                  # unit tests
node scripts/harness.mjs src/tools/<group>/<Name>.tsx --click=Sample --text       # real-browser render + console errors + screenshot
```

The harness bundles one component with esbuild and opens it in Chromium. Options: `--lang=bn`, `--theme=light`, `--width=390`,
`--click="Label"` (repeatable), `--fill="Label=text"` (repeatable), `--script=file.mjs`, `--shot=path.png`, `--full`, `--text`. It prints
console errors and page errors and exits 1 when there are any. **Look at the screenshots** (open the PNG with the Read tool) at desktop
(1280), tablet (768) and mobile (390 and 320) widths, in dark and light themes, and in Bangla — fix overflow, cramped or ugly layouts.

Never run `cat > file` without a heredoc (it hangs waiting for stdin). Do not run `npm install` — all libraries you may need are already
installed: `@cfworker/json-schema`, `diff`, `dompurify`, `highlight.js`, `lucide-react`, `marked`, `prettier` (+ standalone plugins),
`qrcode`, `svgo`, `terser`, `yaml`. If you believe another package is required, implement the logic yourself and mention it in your report.

## Definition of done (per tool)

- [ ] Logic in `src/lib/<domain>` with meaningful unit tests (all pass).
- [ ] Component works in the harness: sample loads, results correct, errors readable, Clear/Reset/Copy/Download behave, no console errors.
- [ ] 320 / 390 / 768 / 1280 px: no horizontal overflow, nothing clipped; dark and light themes both readable; Bangla labels fit.
- [ ] Metadata complete and honest; related slugs valid; loader registered.
- [ ] `tsc` and `eslint` clean for your files.
