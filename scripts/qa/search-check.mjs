// Sample queries against the search index with the site's own matching (src/features/search/model/utils/searchTerms.js).
// Run from the project root after a dev start or build (the index is generated): node scripts/qa/search-check.mjs
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
const MiniSearch = createRequire(`${process.cwd()}/package.json`)("minisearch");
const { processTerm, buildQuery } = await import(pathToFileURL(`${process.cwd()}/src/features/search/model/utils/searchTerms.js`).href);
const docs = JSON.parse(readFileSync("src/generated/search-index.json", "utf8"));
const ms = new MiniSearch({
  fields: ["title", "lesson", "text"], storeFields: ["slug", "lang", "anchor"], processTerm,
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
let bad = 0;
for (const [lang, q, want] of QUERIES) {
  const hits = ms.search(buildQuery(q, tokenize), { filter: (r) => r.lang === lang }).slice(0, 5);
  const ok = hits.some((h) => h.slug === want);
  if (!ok) bad++;
  console.log(`${ok ? "ok  " : "MISS"} ${lang} ${JSON.stringify(q)} → ${hits.slice(0, 3).map((h) => `${h.slug}#${h.anchor}`).join(", ") || "nothing"}`);
}
console.log(`${QUERIES.length - bad}/${QUERIES.length} find the expected lesson in the top 5`);
process.exitCode = bad ? 1 : 0;
