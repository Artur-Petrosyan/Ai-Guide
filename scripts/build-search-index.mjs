// Builds src/generated/search-index.json: one entry per lesson section (## heading) per language,
// plus one entry per lesson title (including lessons not on the site yet), for full-text search with MiniSearch.
// A lesson with an OpenCode version (en.opencode.mdx), or with parts for one agent (<OnlyAgent>), is indexed twice, its
// entries marked agent "claude" and "opencode"; the search shows the reader's agent and the entries with no agent
// (lessons the same for both).
// Runs from vite.config.js at startup and whenever a lesson file changes; can also run alone:
//   node scripts/build-search-index.mjs
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { agentView, lessonSections as sections } from "../src/features/search/model/utils/searchSections.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const LESSONS = join(ROOT, "src", "content", "lessons");
const OUT = join(ROOT, "src", "generated", "search-index.json");

// How a lesson is cut into sections and turned into text: src/features/search/model/utils/searchSections.js (shared with the site,
// which cuts the lessons by authors the same way).

export async function buildSearchIndex() {
  const { LESSONS: REGISTRY } = await import(`${pathToFileURL(join(ROOT, "src", "features", "lessons", "model", "data", "tracks.js")).href}?t=${Date.now()}`);
  const docs = [];
  for (const lesson of REGISTRY) {
    const twoVersions = existsSync(join(LESSONS, lesson.slug, "en.opencode.mdx"));
    const en = join(LESSONS, lesson.slug, "en.mdx");
    const hasParts = !twoVersions && existsSync(en) && readFileSync(en, "utf8").includes("<OnlyAgent ");
    const versions = twoVersions ? [["claude", ""], ["opencode", ".opencode"]] : hasParts ? [["claude", ""], ["opencode", ""]] : [[null, ""]];
    for (const [agent, suffix] of versions) {
      for (const lang of ["en", "ru"]) {
        const lessonTitle = (agent === "opencode" && lesson.opencode?.title?.[lang]) || lesson.title[lang];
        const pre = `${lesson.slug}:${agent ? `${agent}:` : ""}${lang}:`;
        const tag = agent ? { agent } : {};
        docs.push({ id: pre, slug: lesson.slug, lang, ...tag, anchor: "", lesson: lessonTitle, title: lessonTitle, text: "", status: lesson.status });
        const file = join(LESSONS, lesson.slug, `${lang}${suffix}.mdx`);
        if (lesson.status !== "ready" || !existsSync(file)) continue;
        for (const s of sections(agentView(readFileSync(file, "utf8"), agent || "claude"))) {
          if (!s.title) {
            docs[docs.length - 1].text = s.text; // the intro belongs to the lesson entry
            continue;
          }
          docs.push({ id: `${pre}${s.anchor}`, slug: lesson.slug, lang, ...tag, anchor: s.anchor, lesson: lessonTitle, title: s.title, text: s.text, status: lesson.status });
        }
      }
    }
  }
  mkdirSync(dirname(OUT), { recursive: true });
  const json = JSON.stringify(docs);
  const old = existsSync(OUT) ? readFileSync(OUT, "utf8") : "";
  if (old !== json) writeFileSync(OUT, json);
  return docs.length;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const n = await buildSearchIndex();
  console.log(`search index: ${n} entries → ${OUT}`);
}

