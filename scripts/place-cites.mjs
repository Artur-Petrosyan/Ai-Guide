// Puts source markers into lessons from scripts/cite-map.txt.
//   node scripts/place-cites.mjs          apply (removes the markers it placed before, then places them again)
//   node scripts/place-cites.mjs --check  report only
// For each mapped section: all of its ids after the first paragraph, and its first id after up to two more paragraphs
// with numbers. The Russian lesson gets the markers on the same paragraphs, matched by their order in the section.
// Markers it places are self-closing (<Cite id="…" />); hand-written cites with a note inside are never touched.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const LESSONS = join(ROOT, "src", "content", "lessons");
const CHECK = process.argv.includes("--check");
const { SOURCES } = await import(pathToFileURL(join(ROOT, "src", "content", "sources.js")).href);

const map = new Map(); // lesson → Map(section → ids)
for (const raw of readFileSync(join(ROOT, "scripts", "cite-map.txt"), "utf8").split(/\r?\n/)) {
  const m = raw.match(/^([a-z0-9-]+) ([A-Za-z0-9_-]+): (.+)$/);
  if (!m) continue;
  const ids = m[3].split(",").map((s) => s.trim()).filter(Boolean);
  for (const id of ids) if (!SOURCES[id]) throw new Error(`unknown source ${id} (${m[1]} ${m[2]})`);
  if (!map.has(m[1])) map.set(m[1], new Map());
  map.get(m[1]).set(m[2], ids);
}

const PLACED = / <Cite id="[^"]+" \/>/g;
const isTagLine = (s) => /^<\/?[A-Z][A-Za-z]*(\s[^>]*)?\/?>$/.test(s) || /^<(Html|Figure|Player|ImageCalc|CacheCalc|AttentionWidget|LessonMap)\b/.test(s);

// prose blocks of a lesson: { section → [line index, …] }
function blocks(lines) {
  const out = new Map();
  let fence = null;
  let section = null;
  lines.forEach((line, i) => {
    const t = line.trim();
    const f = t.match(/^(`{3,})/);
    if (fence) {
      if (f && t === fence) fence = null;
      return;
    }
    if (f) {
      fence = f[1];
      return;
    }
    const h = t.match(/^## .*\[#([A-Za-z0-9_-]+)\]$/);
    if (h) {
      section = h[1];
      out.set(section, []);
      return;
    }
    if (!section || !t || t.startsWith("#") || t.startsWith("|") || t.startsWith("import ") || t === "---" || isTagLine(t)) return;
    if (/^part\\?_\d/.test(t)) return; // a pointer to course files ("part\_5 · report.md"), not a claim
    out.get(section).push(i);
  });
  return out;
}

const marker = (ids) => ids.map((id) => ` <Cite id="${id}" />`).join("");
const report = [];
let placed = 0;
for (const [lesson, sections] of map) {
  const files = { en: join(LESSONS, lesson, "en.mdx"), ru: join(LESSONS, lesson, "ru.mdx") };
  if (!existsSync(files.en)) throw new Error(`no lesson ${lesson}`);
  const lines = { en: readFileSync(files.en, "utf8").replace(PLACED, "").split("\n"), ru: readFileSync(files.ru, "utf8").replace(PLACED, "").split("\n") };
  const b = { en: blocks(lines.en), ru: blocks(lines.ru) };
  for (const [section, ids] of sections) {
    const en = b.en.get(section);
    const ru = b.ru.get(section);
    if (!en) { report.push(`${lesson}#${section}: no such section`); continue; }
    if (!ru || ru.length !== en.length) report.push(`${lesson}#${section}: EN has ${en.length} paragraphs, RU ${ru ? ru.length : "no section"} — RU matched by order where possible`);
    const picks = [[0, ids]];
    for (let k = 1; k < en.length && picks.length < 3; k++) if (/\d/.test(lines.en[en[k]].replace(/<[^>]+>|`[^`]*`|\[[^\]]*\]\([^)]*\)/g, ""))) picks.push([k, [ids[0]]]);
    for (const [k, use] of picks) {
      if (en.length === 0) break;
      const fresh = use.filter((id) => !lines.en[en[k]].includes(`<Cite id="${id}"`));
      if (!fresh.length) continue;
      lines.en[en[k]] = lines.en[en[k]].replace(/\s*$/, "") + marker(fresh);
      if (ru && ru[k] !== undefined) lines.ru[ru[k]] = lines.ru[ru[k]].replace(/\s*$/, "") + marker(fresh);
      placed++;
    }
  }
  if (!CHECK) {
    writeFileSync(files.en, lines.en.join("\n"));
    writeFileSync(files.ru, lines.ru.join("\n"));
  }
}
console.log(`${CHECK ? "would place" : "placed"} ${placed} markers in ${map.size} lessons`);
for (const r of report) console.log(`  ${r}`);
