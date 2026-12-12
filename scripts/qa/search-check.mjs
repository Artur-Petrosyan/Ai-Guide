// Sample queries against the search index with the site's own matching (src/features/search/model/utils/searchTerms.js).
// Run from the project root after a dev start or build (the index is generated): node scripts/qa/search-check.mjs
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
const MiniSearch = createRequire(`${process.cwd()}/package.json`)("minisearch");
const { processTerm, buildQuery } = await import(pathToFileURL(`${process.cwd()}/src/features/search/model/utils/searchTerms.js`).href);
const docs = JSON.parse(readFileSync("src/generated/search-index.json", "utf8"));
const ms = new MiniSearch({
  fields: ["title", "lesson", "text"], storeFields: ["slug", "lang", "agent", "anchor"], processTerm,
  searchOptions: { boost: { title: 3, lesson: 2 }, prefix: true, fuzzy: 0.2, combineWith: "AND" },
});
ms.addAll(docs);
const tokenize = MiniSearch.getDefault("tokenize");
const QUERIES = [
  ["en", "prompt caching", "caching"], ["en", "cache_control", "caching"], ["en", "subagent", "subagents"],
  ["en", "tool_result", "tool-use"], ["en", "SKILL.md", "skills"], ["en", "adaptive thinking", "thinking"],
  ["en", "embeddings", "rag"], ["en", "temperature", "messages-api"], ["en", "MCP server", "mcp"],
  ["en", "CLAUDE.md", "memory"], ["en", "stop_reason", "agent-loop"], ["en", "citations", "vision-pdf"],
  ["ru", "кеширование", "caching"], ["ru", "субагенты", "subagents"], ["ru", "контекстное окно", "context-window"],
  ["ru", "инструменты", "tool-use"], ["ru", "эмбеддинги", "rag"], ["ru", "памяти", "memory"],
  ["ru", "температура", "messages-api"], ["ru", "цитаты", "vision-pdf"], ["ru", "кэш", "caching"], ["ru", "хуки", "hooks"],
  ["en", "evaluator-optimizer", "patterns"], ["en", "search_result", "rag-for-agents"], ["en", "output style", "choosing"],
  ["en", "system reminder", "glossary"], ["en", "prefill", "my-questions"], ["ru", "паттерны", "patterns"], ["ru", "глоссарий", "glossary"],
  ["en", "all recipes", "recipes"], ["en", "runnable examples", "examples"], ["en", "all sources", "sources"],
  ["ru", "рецепты", "recipes"], ["ru", "источники", "sources"],
  ["en", "set up a new project", "choosing"], ["ru", "настроить новый проект", "choosing"],
];
// The same search with the OpenCode switch on: [lang, query, lesson]. Lessons with no OpenCode version still count.
const OPENCODE_QUERIES = [
  ["en", "AGENTS.md", "memory"], ["en", "Code Mode MCP", "mcp"], ["en", "permission.evaluate", "hooks"], ["en", "background-result", "subagents"],
  ["en", "skill tool", "skills"], ["en", "Plugin.define", "plugins"], ["en", "compaction checkpoint", "context-window"], ["en", "worktree", "parallel-agents"],
  ["en", "opencode run", "claude-code"], ["ru", "плагин", "plugins"], ["ru", "сжатие", "context-window"], ["ru", "субагенты", "subagents"],
  ["en", "prompt caching", "caching"], ["ru", "кеширование", "caching"],
];
let bad = 0;
const ALL = [...QUERIES.map((q) => ["claude", ...q]), ...OPENCODE_QUERIES.map((q) => ["opencode", ...q])];
for (const [agent, lang, q, want] of ALL) {
  const hits = ms.search(buildQuery(q, tokenize), { filter: (r) => r.lang === lang && (!r.agent || r.agent === agent) }).slice(0, 5);
  const ok = hits.some((h) => h.slug === want);
  if (!ok) bad++;
  console.log(`${ok ? "ok  " : "MISS"} ${agent === "opencode" ? "opencode " : ""}${lang} ${JSON.stringify(q)} → ${hits.slice(0, 3).map((h) => `${h.slug}#${h.anchor}`).join(", ") || "nothing"}`);
}
console.log(`${ALL.length - bad}/${ALL.length} find the expected lesson in the top 5`);
process.exitCode = bad ? 1 : 0;
