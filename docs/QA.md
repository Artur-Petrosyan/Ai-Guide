# QA after the move (stage 3)

Checked on 2026-12-10, on the dev server and on the production build, after all 22 lessons were moved from the two
earlier handbooks (see `INVENTORY.md` for the text-by-text check of the move itself).

Result: **everything green** after the fixes listed at the end. One known gap remains for stage 4: Russian inside code
in the English edition (below).

## What was checked

| Check | How | Result |
| --- | --- | --- |
| Animations | Every step of every animation, English and Russian: visible text, highlighted and dimmed parts, bar widths, the caption — fingerprinted on the old handbook pages and on the site | 14 animations, 162 steps (81 per language): **all identical** |
| Text of the move | `scripts/convert/inventory.mjs` | 8964 pieces, 0 missing (`INVENTORY.md`) |
| Internal links | The inventory: every `/learn/…` link points to a lesson that exists, every `#anchor` to a section that exists | 98 anchored links, all resolve |
| External links | `scripts/qa/links.sh`: every link in lessons and in `src/content/sources.js` | 94 links: all HTTP 200; both `#fragments` exist; 4 moved pages updated to their new address (below). Rerun after the update: 93 links (two now share one address), all 200, only the six undated MCP links redirect |
| Search | `scripts/qa/search-check.mjs` (22 queries, EN and RU) and by hand in the browser | 22/22 find the expected lesson; Enter opens the first result and scrolls to its section |
| Phone, 375 px | `agQa.mobile()`: anything in a lesson wider than the screen, outside a scrolling box | 24 lessons × 2 languages: **nothing**. Wide drawings scroll sideways inside their frame, as in the handbook (they keep 700 px so labels stay readable) |
| Contrast | `agQa.contrast()`: every visible text in light and dark theme; for labels in drawings, the colour really painted under the label | 20 438 texts: **0 below** 4.5:1 (text) / 3:1 (labels in drawings) after the fixes |
| Language and code switches | `agQa.switches()`: 22 lessons × EN/RU × Python/JS | 88 pages: code tabs always follow the switch |
| Console | All of the above pages | No errors or warnings (checked that errors from the frames do reach the log) |
| Examples | Regression of all examples against the mock API, copied to `examples/` | 134/134 |
| Build | `npm run build`, `npm audit`; preview with direct links to lessons and examples | Builds without warnings; 0 vulnerabilities; direct links open |

## Fixed during the check

- **Russian search** found nothing for words in a different form or for terms the lessons keep in English
  ("кеширование", "субагенты", "температура"). `src/layout/searchTerms.js` now drops Russian endings (a light stemmer)
  and adds the English term for a few words. All 22 sample queries pass.
- **Enter in the search** did nothing: no result was highlighted. The first result is highlighted now.
- **Contrast**, all from colours carried over from the handbooks:
  - white text on the purple bar in *Thinking* (dark theme, 2.7:1) — the text now takes the page colour, readable on the bar in both themes;
  - the current step number in animations (dark, 3.0:1) and the "next lesson" button (dark, 3.4:1);
  - amber and teal block text and the green tag in the light theme (2.9–4.5:1) — the light shades are darker now; the dark theme is unchanged.
- **Moved pages**: four links went through a redirect; they now point to the final address:
  `code.claude.com/docs/en/plugins/overview`, `platform.claude.com/docs/en/models/overview`, and two Anthropic articles
  now under `anthropic.com/research/`. The six MCP documentation links redirect to a dated version of the docs
  (`/docs/2026-07-28/…`); they stay undated on purpose, so they always open the current version.

## Known gap for stage 4

The agents part of the earlier handbook had Russian code comments, strings and code-block labels in **both** language
editions. In the English edition of the site this is 361 lines of code and 71 code-block labels in 11 lessons
(agent-loop 24, context-window 4, thinking 38, vision-pdf 15, caching 35, code-execution 35, mcp 97, claude-code 25,
memory 22, skills 30, subagents 35). The examples in `examples/` have Russian comments too. The English edition
should get English code; this is the first task of stage 4.

## Run the checks again

```powershell
node scripts/convert/inventory.mjs "<folder of Claude AI System Guide>"   # only meaningful right after the move
node scripts/qa/search-check.mjs
bash scripts/qa/links.sh
```

In the browser on the dev server: paste `scripts/qa/browser-checks.js` into the console, then
`await agQa.mobile()`, `await agQa.contrast()`, `await agQa.switches()`, `await agQa.players()`.
The animation fingerprints were compared with the old handbook served at `http://127.0.0.1:8803/agents/`
(`agQa.fingerprint(document, window, ".player[data-player]")` on each old page, with `data-lang` set on `<html>`).
