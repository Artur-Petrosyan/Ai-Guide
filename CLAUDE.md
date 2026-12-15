# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

AI Handbook is a learning site about Claude, agents and Claude Code. It is built with React 19, Vite 8, antd 6 and MDX, in
JavaScript (no TypeScript). Lessons are in English first, with Russian after. An optional plain-Node server in
`server/` adds sign-in and lessons written by authors. `PLAN.md` (in Russian) holds the decisions, the stages and a
dated journal (**Журнал**): read it before larger work, and add an entry to the journal when you finish one. It exists
only on the owner's computer: git ignores it, because the repository is public. Never commit it.
`README.md` covers setup in more detail.

## Commands

| Task | Command | Notes |
| --- | --- | --- |
| Dev server | `npm run dev` | http://127.0.0.1:5180; `/api` is proxied to 5182 |
| Build | `npm run build` | |
| Preview the build | `npm run preview` | port 5181 |
| API server | `npm run server` | port 5182; with `AG_SERVE_DIST=1` it also serves `dist/` with a strict CSP |
| Accounts | `npm run admin -- create <login>` | also `reset <login>` and `list`; prints a temporary password |
| Server tests | `npm run test:server` | `node --test server/test/` |
| One test file | `node --test server/test/images.test.js` | |
| One test by name | `node --test --test-name-pattern="images" server/test/` | |
| Search tests | `npm run test:search` | `node --test scripts/qa/`: the search's section ids match the page's heading ids |
| Search quality | `node scripts/qa/search-check.mjs` | 36 sample queries against `src/generated/search-index.json` |
| Layer rules | `npm run check:layers` | every file of `src/` in its MVC layer, no import against the rules |
| Ignored files | `npm run check:tracked` | `.gitignore` hides no file of `src/`, `server/` or `scripts/` except `src/generated/` |
| Recipe checks | `npm run check:recipes` | every recipe has a lab check run on its current text (`recipeChecks.js`); a changed recipe fails until it is run again |
| Page fingerprints | `npm run check:pages -- --out before.json`, then `--compare before.json` after a change | see below |
| External links | `scripts/qa/links.sh` | |
| Mock API | `node examples/mock-api/server.cjs [port]` | port 8787 by default |

There is no linter: `npm run build` and the checks above are the gate.

**Page fingerprints.** `check:pages` (`scripts/qa/page-snapshot.mjs`) drives a headless Chrome or Edge over the
DevTools protocol, with no packages. It needs the dev server running. It hashes every page in EN and RU, so a refactor
can be shown to change nothing.
- Account pages need a test admin on the local server: set `AG_QA_LOGIN` and `AG_QA_PASSWORD`.
- In Git Bash, set `MSYS_NO_PATHCONV=1` when passing `--extra "/community/x"`. Otherwise Git Bash turns the paths into
  Windows paths.

**Mock API.** To run the examples against it, set `ANTHROPIC_BASE_URL=http://127.0.0.1:8787` and any
`ANTHROPIC_API_KEY`.

## src/: MVC by feature

`src/features/<feature>/` holds one part of the site; `src/shared/` holds what several features use. Each has the same
three layers, and `npm run check:layers` enforces their rules:

- **`model/`**
  - `hooks/` (`useXxx.js`): state, effects, loading. Hooks return plain data, ready-made texts and callbacks.
  - `utils/`: plain functions.
  - `data/`: registries.
  - `*Context.js`: React contexts.
  - Files are `.js` with no JSX, and import nothing from `ui/` or `controller/`.
- **`ui/`**
  - Views (`XxxView.jsx`) that draw only from their props.
  - Logic-free blocks used as they are (`Callout`, `Note`, `Pill`…).
  - Import nothing from `model/` or `controller/`.
  - Strings arrive translated (`t`, `ta`, `labels`). Nested controllers arrive as element props (slots such as
    `search`, `page`, `body`, `previews`).
- **`controller/`**
  - Joins a hook with its view:
    `const SiteSearch = () => { const props = useSiteSearch(); return <SiteSearchView {...props} />; }; export default SiteSearch;`
  - Providers, the router and the MDX component map also live here.
  - A component with no logic gets no controller.

**Naming and exports**
- Components and hooks use one default export per file. Utils and data use named exports.
- Imports are relative with explicit extensions.

**Where things are wired**
- **`features/app/controller/router.jsx`**: every route. The account, studio, admin and community pages are lazy and
  bring react-markdown along.
- **`features/blocks/controller/mdxComponents.jsx`**: the names lessons use without importing (`<Player>`, `<Cite>`,
  `<CodeTabs>`…) and the Markdown element overrides.
- **Settings and auth contexts**
  - `features/settings` holds the reader's language, code language and theme, kept in localStorage.
  - `useTexts()` gives `t`, `ta` and `errorText` bound to the current language. The string tables are in
    `shared/model/data/`.
  - `features/auth` (`useAuth`) gives `available`, which is `false` when no server answers.
- **`src/main.jsx`** imports `global.css`, `blocks.css` and `layout.css` after `App`, on purpose: component CSS (for
  example `code.css`) must come first. The built CSS hash is a quick check that the order did not change.

## Lessons

**Files**
- A lesson is `src/content/lessons/<slug>/en.mdx` and `ru.mdx`.
- `blocks.json` beside them holds its players and figures as markup trees, rendered by `features/blocks/ui/MarkupView.jsx`.
- New lessons' trees are generated by `scripts/lessons/<lesson>-blocks.mjs`.
- To publish a lesson, register it in `src/features/lessons/model/data/tracks.js` with `status: "ready"`. Add `wide: true`
  for a lesson built around a large demo: it then has no "On this page" column and uses the whole width.

**Two agents** (the header switch "Claude Code | OpenCode", setting `ag.agent`; `?agent=opencode` in a link)
- A lesson about a coding agent's own mechanics has an OpenCode version beside it: `en.opencode.mdx` and
  `ru.opencode.mdx`. Every other lesson is one file for both agents; a part for one agent goes inside
  `<OnlyAgent agent="claude">…</OnlyAgent>` (or `"opencode"`), around a whole section or inside a line.
- In OpenCode mode a page doesn't talk about Claude Code. What OpenCode itself does with Claude files stays (the
  `CLAUDE.md` fallback, `.claude/skills`); comparisons of the two agents belong in the lesson `other-agents`.
- In `tracks.js`, `opencode: { title, summary }` gives its OpenCode title; `claudeOnly: true` marks a lesson about a
  product only Claude has (it shows a note in OpenCode mode).
- Keep the section ids of the Claude version where a section has a counterpart, and always the ids other pages link to.
- `<Recipe agent="opencode">` (or `"claude"`) shows only with that agent; a recipe with no agent shows with both. The
  recipes index keys OpenCode recipes `opencode-<slug>-<section>`; their checks run OpenCode against a local stand-in
  for the model (`recipe-lab`), so how a real model follows them goes under `limits`.
- OpenCode facts come from the V2 docs (`opencode.ai/docs/`, never `/v1/docs/`) and a run of OpenCode itself.

**MDX syntax** (plugins in `scripts/mdx-plugins.js`)
- Headings are `## Title [#id]`, with the same id in both languages, so links to a section work in either.
- Code fences take meta:
  - `file="name"`: the file name shown above the code;
  - `code=py` or `code=js`: any fence follows the Python/JS switch;
  - `notab`: always shown.
  - Python and JS fences inside `<CodeTabs>` become tabs.
- `${…}` or `{…}` outside backticks is a JavaScript expression in MDX. The build passes, but the page crashes when it
  runs. `scripts/lessons/insert-examples.mjs` refuses such lines.
- The reference for every block, with its source, is `docs/authoring/en.mdx` (not a page of the site).

**The lessons stand on their own.** Never mention the course the owner studied, its files (`part_N`, notebooks), the
earlier handbooks or how the site is made. Sample code belongs to the sample project `docs-server` (introduced in
`claude-code`, section `[#project]`) or to `examples/`.

**Required parts**
- Topic lessons start with `<InShort>` right after `</Intro>`.
- Then comes `## Examples: how to and how not to [#examples]`, with 5–7 `<DoDont>` pairs, each with a source.
- Reference pages need neither.

**Sources**
- Every claim gets `<Cite id="…">` from the registry `features/lessons/model/data/sources.js`. Entries written by
  hand go in `MANUAL_SOURCES`.
- `sources-lessons.js` is generated from each lesson's Sources section by `scripts/build-source-registry.mjs`.
- `scripts/cite-map.txt` with `scripts/place-cites.mjs` places the markers in older lessons.

**Generated files** (`src/generated/`, not in git)
- The Vite plugin in `vite.config.js` rebuilds the search index, the recipes and the source usage at start and
  whenever a lesson or `tracks.js` changes.
- `scripts/examples-plugin.js` builds the examples index and serves `examples/` at `/examples-raw/`.
- `features/search/model/utils/searchSections.js` cuts lessons into sections, both at build time and in the browser
  for lessons by authors.

**Never rerun `scripts/convert/`.** It was the one-time move from the earlier handbooks, and it would overwrite
lessons that have been edited since.

## Examples

**Layout.** `examples/NN-name/` holds a `.py` and a `.mjs` version of each example; `examples/README.md` lists them.

**The mock**
- Every example must run against the mock: `server.cjs`, which dispatches to `parallel.cjs`, `patterns.cjs`,
  `search.cjs`, `managed-agents.cjs` and `agent-sdk.cjs`.
- The mock reproduces the real API's refusals. For example, Opus 5.5, Sonnet 5.5, Fable 5.1/5.2 and Mythos 5.1/5.2
  answer a forced `tool_choice` with a 400. Use structured outputs (`output_config.format`) for those models instead.

## Server (`server/`)

**Runtime and storage**
- Plain Node 24.7 or later, with no npm dependencies: `node:http`, `node:sqlite`, and `crypto.argon2` for passwords.
- The database is `data/ai-guide.db`. It is not in git; back it up.
- Settings are environment variables, read in `server/config.js`: `AG_PORT`, `AG_HOST`, `AG_DB`, `AG_ORIGINS`,
  `AG_SERVE_DIST` and `AG_SECURE_COOKIES`.

**Security model**
- Sessions are an HttpOnly cookie; the database stores only the token's hash.
- Every changing request needs an allowed Origin and a JSON body. The exception is image uploads: their body is the
  image, sent with an `image/*` type.
- Roles are `admin` and `author`. An author's edit to a published lesson sends it back to review.

**Images** (`server/images.js`)
- Only PNG, JPEG, WebP and GIF, recognised by their bytes.
- Metadata is stripped and pixels are never re-encoded.
- Readers see an image only while its lesson is published and an admin has seen the image.

**Lessons by authors**
- They are Markdown, never MDX: `features/community/ui/MarkdownBodyView.jsx` renders them with react-markdown and
  rehype-sanitize.
- Only `/api/images/<id>` images are shown.

**Without the server**
- The dev proxy answers `/api/auth/me` with `serverDown`, so `available` is false and the site still works.
- `VITE_ACCOUNTS=off npm run build` makes a static build with no requests to `/api`.

**Tests** use an in-memory database: `server/test/fixtures.js` builds test images byte by byte.

## Build notes

- **Chunk splitting.** `codeSplitting` in `vite.config.js` keeps react-markdown with its parser, `github-slugger`,
  and antd's form, table and tabs out of the always-loaded `vendor` and `antd` chunks. Add a new dependency that only
  the account pages use to that exclusion regex.
- **antd 6 renamed props.** Use:
  - Alert `title`, not `message`;
  - Space `orientation`;
  - Modal `destroyOnHidden` and `mask.closable`;
  - Card `variant`.
  - `List` is deprecated: use plain markup.

## Project rules

- **Sources.** Use only official sources: Claude and Claude Code docs, anthropic.com, MCP, agentskills.io, Anthropic's
  GitHub and Academy. For other tools, use their own docs. Open the page before stating a fact; never rely on memory.
  Each source records the date it was checked.
- **Code.** Example code follows the SDK documentation, and every example runs against the mock before it goes into a
  lesson.
- **Languages.** English comes first, then Russian. Russian lessons keep code identical to the English ones (the same
  as the example files); only the captions are translated.
- **Privacy.** No personal data, and no paths like `C:\Users\<name>`, in the site.
- **Commits.** Commit only when asked. The course's own files, outside this repository, are never changed.
