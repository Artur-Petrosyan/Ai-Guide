# AI Guide

A learning site about how Claude, agents and Claude Code work — step by step, with animations, runnable examples
in Python and JavaScript, recipes for Claude, and a source for every claim. English first, Russian second.

React 19 · Vite 8 · antd 6 · MDX · JavaScript (no TypeScript).

## Run

```powershell
npm install
npm run dev
```

The dev server opens at http://127.0.0.1:5180. Production build and local preview:

```powershell
npm run build
npm run preview
```

`npm run preview` serves `dist/` at http://127.0.0.1:5181.

## Accounts and community lessons (the server)

Reading needs no account. Authors and admins sign in to write lessons in Markdown; an admin publishes them at
`/community`, and the site search finds them section by section, next to the guide’s own lessons. That part needs
the AI Guide server (`server/`, plain Node — no packages): passwords hashed with Argon2id, sessions in an HttpOnly
cookie, SQLite through `node:sqlite`. Requires Node 24.7 or later (Node 26 here).

Lessons can have images: PNG, JPEG, WebP or GIF (no SVG), up to 5 MB and 30 per lesson, at most 10,000 px a side and
40 megapixels. The server recognises each one by its bytes and stores it in the database without metadata (EXIF, XMP,
IPTC, text chunks, comments; a JPEG keeps only its orientation); the pixels are not re-encoded. Readers get an image
only while its lesson is published and an admin has seen it (it was there when the lesson was published, or an admin
uploaded it); a lesson page shows only images uploaded to lessons, never one from another site.

```powershell
npm run server
```

In a second terminal, the first admin — it prints a temporary password that must be changed at the first sign-in:

```powershell
npm run admin -- create <login>
```

With `npm run dev` running, sign in at http://127.0.0.1:5180/signin (Vite sends `/api` to the server). Without the
server the site still works; it just hides signing in. Other commands: `npm run admin -- reset <login>`,
`npm run admin -- list`; `npm run test:server` runs the server tests, `npm run test:search` checks that the search
cuts a lesson by an author into the same sections, with the same ids, as its page.

**One process for the whole site** (the built site and the API):

```powershell
npm run build
$env:AG_SERVE_DIST="1"; npm run server
```

Settings are environment variables (`server/config.js`): `AG_PORT` (5182), `AG_HOST` (127.0.0.1), `AG_DB`
(`data/ai-guide.db` — keep it out of git and back it up), `AG_ORIGINS` (the addresses allowed to send changes), and
`AG_SECURE_COOKIES=1` behind HTTPS. On a public server, put it behind HTTPS (a reverse proxy) and set
`AG_SECURE_COOKIES=1` and `AG_ORIGINS=https://<your domain>`.

**A static host without the server:** `$env:VITE_ACCOUNTS="off"; npm run build` — no sign-in, no requests to `/api`.
Any static hosting works, as long as unknown paths fall back to `index.html` (the router handles `/learn/<lesson>`).

## Run the examples

`examples/` holds runnable code for the lessons, each in Python (`.py`) and JavaScript (`.mjs`). The site shows them at
`/examples`. They run against the real API, or against the mock API in `examples/mock-api` with no key and no cost:

```powershell
node examples/mock-api/server.cjs
```

Then point the SDK at it: `ANTHROPIC_BASE_URL=http://127.0.0.1:8787` and any `ANTHROPIC_API_KEY` (the port is an
optional argument). Details are in `examples/README.md`.

## Structure

```
PLAN.md                     the plan: decisions, stages, migration rules — start here
INVENTORY.md                proof that the move from the two earlier handbooks lost nothing (generated)
docs/QA.md                  what was checked after the move, what was fixed, what is left
examples/                   runnable examples for the lessons, and the mock API
server/                     the AI Guide server: API for signing in, users and community lessons; serves dist/ too
  index.js, api.js          the HTTP server and its routes; config.js (environment), db.js (SQLite schema)
  auth.js, passwords.js     sessions, sign-in limits, Argon2id; cli.js (npm run admin); static.js (dist/, CSP)
  images.js                 images in lessons: the type by the bytes, size limits, metadata removed
  test/                     node --test: sign-in, CSRF, roles, drafts and publishing, limits, path traversal, images
data/                       the server database (created on first run, not in git)
src/                        the site, in MVC layers (rules: CLAUDE.md; check: npm run check:layers)
  main.jsx                  mounts the app; site-wide styles (after the components: the order matters)
  features/<feature>/       one folder per part of the site, each with the same three layers:
    model/                    hooks/ (state, effects, loading: useXxx.js), utils/ (plain functions), data/;
                              no JSX, imports no ui/ or controller/
    ui/                       views: draw only from their props (XxxView.jsx), and logic-free components used
                              as they are (Callout, Note…); import no model/ or controller/
    controller/               const Xxx = () => { const props = useXxx(); return <XxxView {...props} />; }
  features/app/             the router (lazy account pages), the root with antd's theme and locale
  features/settings/        EN/RU, Python/JS, light/dark (localStorage); useTexts — interface strings by language
  features/auth/            who is signed in (AuthProvider, useAuth); without the server, available is false
  features/layout/          header, lesson menu, drawer on small screens, footer
  features/lessons/         home, lesson page, 404; model/data: tracks.js (tracks and lessons, their status),
                            sources.js (every cited source; sources-lessons.js is generated), lessonFiles.js
  features/blocks/          the lesson blocks: Player, Figure/Html (markup trees), Cite, SourceList, Do/Dont,
                            InShort, LessonMap, Recipe, Callout, Note, Steps, Pill, Intro, OnlyCode;
                            controller/mdxComponents.jsx — what a lesson can use without importing; ui/blocks.css
  features/code/            CodeBlock, CodeTabs, MarkdownPre: shiki highlighting, Python/JS tabs, copy
  features/widgets/         ImageCalc, CacheCalc, AttentionWidget (formulas in model/utils)
  features/reference/       RecipeIndex and SourceIndex (the pages All recipes and All sources)
  features/search/          the header search; model/utils: searchTerms.js (how words match), searchSections.js
                            (how a lesson is cut into sections, for the index and for lessons by authors)
  features/examples/        /examples/… — the runnable examples' folders and files
  features/account/         sign in, account page, account menu, RequireUser (pages for signed-in users)
  features/studio/          My lessons, the editor with preview, the images of a lesson
  features/admin/           users and all lessons
  features/community/       lessons by authors: list, lesson page, MarkdownView (sanitized Markdown, never MDX)
  shared/                   what several features use: model/utils (apiClient.js, formatNumber, formatDate),
                            model/data (uiText.js, accountText.js — interface strings), ui (StatusDotView,
                            StatusTagView, PageSpinView, PageAlertView, theme/: antd tokens and global.css)
  content/lessons/<slug>/   en.mdx and ru.mdx — a lesson; blocks.json — its players and drawings (both languages)
  generated/                search index, examples index, recipes, source usage (built automatically, not in git)
scripts/
  mdx-plugins.js            `## Title [#id]` → stable section ids; code-fence meta (file=…)
  build-search-index.mjs    full-text search index, rebuilt by Vite when lessons change
  build-recipes-index.mjs, build-source-usage.mjs  the recipes of every lesson and which lessons use each source
                            (for /learn/recipes and /learn/sources), rebuilt with the search index
  examples-plugin.js        serves examples/ to the /examples pages in dev and copies it into the build
  build-source-registry.mjs collects the Sources section of every lesson into sources-lessons.js
  cite-map.txt, place-cites.mjs  which official page backs which section; places <Cite> markers in older lessons
  lessons/                  generators of new lessons' animations: <lesson>-blocks.mjs → lessons/<lesson>/blocks.json
  qa/                       checks to rerun after editing lessons: browser-checks.js (phone width, contrast,
                            language and code switches, animation fingerprints), links.sh, search-check.mjs;
                            layers-check.mjs (npm run check:layers), page-snapshot.mjs (npm run check:pages: a
                            fingerprint of every page in a headless browser, to compare before and after a change)
  convert/                  the one-time move from the earlier handbooks: html-tree.mjs (HTML → markup trees),
                            convert-handbooks.mjs (pages → lessons), inventory.mjs (writes INVENTORY.md),
                            sources.mjs (where each old chapter went). Don't rerun the converter: lessons are
                            edited on the site now, and it would overwrite them.
```

Every block is shown live, with its source, in the lesson **How lessons are built** (`/learn/authoring`).

## Add a lesson

1. Add it to `src/features/lessons/model/data/tracks.js` with `status: "ready"`.
2. Write `src/content/lessons/<slug>/en.mdx` (and `ru.mdx`). Start with `##` headings: the page shows the title.
3. `npm run build` must pass.

Lesson rules — official sources only, every example run against the mock API — are in `PLAN.md`.
