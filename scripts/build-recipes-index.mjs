// Builds src/generated/recipes.json: every <Recipe> block of every lesson, both languages, with the lesson and the
// section it sits in — for the "All recipes for Claude" page (<RecipeIndex />).
// Runs from vite.config.js together with the search index; can also run alone: node scripts/build-recipes-index.mjs
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const LESSONS = join(ROOT, "src", "content", "lessons");
const OUT = join(ROOT, "src", "generated", "recipes.json");
const SKIP = new Set(["authoring", "recipes"]); // authoring shows a demo recipe; recipes is this page itself

function recipesOf(src) {
  const out = [];
  let section = { title: "", anchor: "" };
  let inFence = false;
  const lines = src.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^\s*```/.test(line)) inFence = !inFence;
    if (inFence) continue;
    const h = line.match(/^##\s+(.*?)\s*\[#([A-Za-z0-9_-]+)\]\s*$/);
    if (h) section = { title: h[1].replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim(), anchor: h[2] };
    if (/^<Recipe[\s>]/.test(line)) {
      // the first fence inside the block is the prompt
      let j = i + 1;
      while (j < lines.length && !/^\s*```/.test(lines[j]) && !/^<\/Recipe>/.test(lines[j])) j++;
      if (j >= lines.length || !/^\s*```/.test(lines[j])) continue;
      const meta = lines[j];
      const file = (meta.match(/file="([^"]*)"/) || [])[1] || "prompt";
      const body = [];
      for (j = j + 1; j < lines.length && !/^\s*```\s*$/.test(lines[j]); j++) body.push(lines[j]);
      const text = body.join("\n");
      // a fingerprint of the text: a check in recipeChecks.js holds the one it was run on
      out.push({ ...section, file, text, hash: createHash("sha256").update(text).digest("hex").slice(0, 12) });
      i = j;
    }
  }
  return out;
}

export function buildRecipesIndex() {
  const items = [];
  for (const slug of readdirSync(LESSONS).sort()) {
    if (SKIP.has(slug)) continue;
    for (const lang of ["en", "ru"]) {
      const file = join(LESSONS, slug, `${lang}.mdx`);
      if (!existsSync(file)) continue;
      const src = readFileSync(file, "utf8");
      const lesson = (src.match(/^title:\s*"(.*)"\s*$/m) || [])[1] || slug;
      for (const r of recipesOf(src)) items.push({ slug, lang, lesson, ...r });
    }
  }
  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, JSON.stringify(items, null, 1) + "\n");
  return items.length;
}

if (import.meta.url === pathToFileURL(process.argv[1] || "").href) {
  console.log(`${buildRecipesIndex()} recipes → ${OUT}`);
}
