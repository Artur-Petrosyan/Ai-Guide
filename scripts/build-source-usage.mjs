// Builds src/generated/source-usage.json: for every source id, the lessons that use it — through a <Cite id="…">,
// a <SourceList ids={[…]}> or a link in the lesson's Sources section. For the "All sources" page (<SourceIndex />).
// Runs from vite.config.js with the other indexes; can also run alone: node scripts/build-source-usage.mjs
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const LESSONS = join(ROOT, "src", "content", "lessons");
const OUT = join(ROOT, "src", "generated", "source-usage.json");

export async function buildSourceUsage() {
  const { SOURCES } = await import(`${pathToFileURL(join(ROOT, "src", "features", "lessons", "model", "data", "sources.js")).href}?t=${Date.now()}`);
  const byUrl = new Map(Object.entries(SOURCES).map(([id, s]) => [s.url.split("#")[0].replace(/\/$/, ""), id]));
  const usage = {};
  const add = (id, slug) => {
    if (!SOURCES[id] || slug === "sources") return;
    (usage[id] ||= new Set()).add(slug);
  };
  // both versions of a lesson count: en.mdx and, where there is one, the OpenCode version en.opencode.mdx
  for (const [slug, file] of readdirSync(LESSONS).flatMap((slug) => ["en.mdx", "en.opencode.mdx"].map((f) => [slug, join(LESSONS, slug, f)]))) {
    if (!existsSync(file)) continue;
    const src = readFileSync(file, "utf8");
    for (const m of src.matchAll(/<Cite id="([^"]+)"/g)) add(m[1], slug);
    for (const m of src.matchAll(/<SourceList ids=\{\[([^\]]*)\]\}/g)) for (const id of m[1].match(/[a-z0-9-]+/g) || []) add(id, slug);
    const sources = src.indexOf("[#sources]");
    if (sources >= 0) for (const m of src.slice(sources).matchAll(/\]\((https?:\/\/[^)\s]+)\)/g)) {
      const id = byUrl.get(m[1].split("#")[0].replace(/\/$/, ""));
      if (id) add(id, slug);
    }
  }
  const out = Object.fromEntries(Object.entries(usage).map(([id, set]) => [id, [...set].sort()]));
  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, JSON.stringify(out, null, 1) + "\n");
  return { sources: Object.keys(SOURCES).length, used: Object.keys(out).length };
}

if (import.meta.url === pathToFileURL(process.argv[1] || "").href) {
  const r = await buildSourceUsage();
  console.log(`${r.used} of ${r.sources} sources used by lessons → ${OUT}`);
}
