# Writing content (docs, cheatsheets, snippets, guides, resources)

All content is **typed data**: a mistake in a slug, a missing field or a wrong enum is a compile error, and `tests/content.test.ts`
checks completeness (every topic has an article, every cheatsheet has sections, every link is https, …).

## Rules that apply to everything

* **Accuracy first.** Write only what you are certain is correct for current stable versions (today is 2026-12-10, December 2026: Node 22/24 LTS,
  React 19, Next.js 16, TypeScript 5.9, PHP 8.4/8.5, Python 3.13/3.14, PostgreSQL 17/18, HTML Living Standard, CSS as in current browsers).
  If you are not sure a detail is right, check it in the official source (WebFetch / WebSearch) or leave it out.
* **Distinguish verified facts from simplified explanations.** Use `callout` blocks: `kind: 'fact'` for a precise, verifiable statement
  (state it exactly; it must match the spec/official docs) and `kind: 'simplified'` when you deliberately simplify (say what is skipped).
* **Never invent URLs.** Every link must be a real page you verified loads (WebFetch) and whose content matches the link text. Prefer stable
  top-level documentation URLs. `kind` must be honest: `official` = the maintainer's own documentation; `spec` = RFC/W3C/WHATWG/ECMA/TC39;
  `reference` = MDN and similar community references. Never label a third-party tutorial as official.
* **English only for article bodies.** Titles and summaries (`Bi`) are bilingual — write natural Bangla by hand and keep technical terms in
  English (e.g. `সার্ভার কম্পোনেন্ট`, `JSON`, `API`). Do not machine-translate. Code is never translated.
* **Code must work.** Run every JavaScript / Node / Python snippet you can (`node -e`, `python3`); validate SQL against SQLite or reason carefully
  about PostgreSQL/MySQL differences and say which dialect; for HTML/CSS be precise about browser support.
* **No placeholders, no filler, no marketing language, no emojis.** No unfinished sections. Beginner-friendly but not condescending.
* Inline markup in every text field: `` `code` ``, `**bold**`, `[label](https://…)`, `[label](/docs/frontend/react)` (internal links are
  localised automatically). Raw HTML is not interpreted.
* Set `reviewed: '2026-12-10'`.
* Do not touch files outside your assignment. Shared types live in `src/data/**/types.ts` and `src/data/content-types.ts` (read only).

## Docs articles — `src/content/docs/<category>.ts`

Each file exports an array of `DocArticleContent` (see `src/data/docs/types.ts`); the topic list with slugs and titles is
`src/data/docs/topics.ts` (**exactly one article per topic**, `slug` and `category` must match). Structure of an article:

1. `summary` (Bi): 1–2 sentences — meta description, search result, card.
2. `intro`: 1–3 blocks, 40–90 words: what it is and why a developer cares.
3. `sections`: 3–5 sections of explanation (80–220 words each), with highlighted code (`code` blocks with the right `lang`), tables where
   they help, and `fact` / `simplified` / `tip` / `warning` callouts.
4. `example`: one realistic, complete, copy-ready example with a short explanation.
5. `mistakes`: 3–6 specific, common mistakes (what goes wrong and why).
6. `practices`: 3–6 actionable best practices.
7. `related`: 2–5 `{type:'doc'|'tool'|'cheatsheet'|'guide', …}` references that exist (tool slugs are checked at compile time).
8. `official`: 1–3 verified links.

Target 600–1000 words per article plus code. Prefer depth on the essential 80 % over shallow coverage of everything.

## Cheatsheets — `src/content/cheatsheets/<slug>.ts`

`CheatsheetContent`: `sections[]` of `{ title, note?, items[] }`, each item `{ code, desc, example?, lang? }`. 6–12 sections, 5–14 items
each. `code` is exactly what the reader copies (one command/snippet; multi-line allowed). `desc` is one short line. Mark gotchas
(e.g. mutating array methods) in `desc` or `note`. Titles, descriptions, icons and the default language are in
`src/data/cheatsheets/manifest.ts` (read only).

## Snippets — `src/content/snippets/<lang>.ts`

`Snippet` (see `src/data/snippets/types.ts`): unique `id` (`<lang>-<what>` kebab-case, e.g. `js-debounce`), bilingual `title` and
`description`, `lang`, `category`, lowercase `tags`, complete `code` (3–40 lines), `usage`, optional `notes`. Aim for 10–14 genuinely
useful snippets per language — the ones developers look up every week, not toy examples. Each must be correct, secure (parameterised
SQL, escaped output, no `eval`) and idiomatic for current versions.

## Guides — `src/content/guides/<slug>.ts`

`GuideContent` (see `src/data/guides/types.ts`): intro, prerequisites, 5–9 steps (each with blocks and code), a checklist, next steps,
official links. A guide is task-oriented: the reader finishes with something working. 900–1400 words.

## Resources — `src/content/resources.ts`

`Resource` entries (see `src/data/resources/types.ts`): the project's **own** website, factual description, tags, `official` flag, `verified` date.
Include only sites you verified load with WebFetch and whose content matches the description. 5–10 per category (14 categories).
Never mark a tutorial platform, directory or aggregator as official; never use affiliate or shortened links; no sites you cannot verify.
