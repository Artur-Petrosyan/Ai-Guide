// Stage 1 check: take three players and one figure from the earlier handbooks into the "How lessons are built"
// lesson, so the new <Player> and <Figure> can be compared with the originals step by step.
//   node scripts/convert/extract-demo.mjs "C:\path\to\Claude AI System Guide"
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { attr, find, hasClass, parseHtml, playerSpec, toTree } from "./html-tree.mjs";

const OLD = process.argv[2];
if (!OLD) throw new Error("usage: node scripts/convert/extract-demo.mjs <folder of Claude AI System Guide>");
const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "src", "content", "lessons", "authoring", "demo");
mkdirSync(OUT, { recursive: true });

const page = (rel) => parseHtml(readFileSync(join(OLD, rel), "utf8"));
const entry = (nodes, id) => find(nodes, (n) => n.tagName === "article" && attr(n, "id") === id);
const save = (name, data) => {
  writeFileSync(join(OUT, name), JSON.stringify(data, null, 1) + "\n");
  console.log(`${name}: ${JSON.stringify(data).length} chars`);
};

for (const [rel, id, name] of [
  ["agents/source/pages/skills.html", "flow", "player-skill-load.json"],
  ["agents/source/pages/context.html", "session", "player-context-session.json"],
  ["agents/source/pages/loop.html", "phases", "player-loop-phases.json"],
]) {
  const el = find(entry(page(rel), id), (n) => attr(n, "data-player") !== undefined);
  const spec = playerSpec(el);
  spec.source = `${rel}#${id}`;
  save(name, spec);
}

// a static figure from handbook 1: the tool-use loop drawing
const tools = page("source/g05_tools.html");
const fig = find(tools, (n) => n.tagName === "figure" || hasClass(n, "fig-wide"));
save("figure-tool-loop.json", { source: "source/g05_tools.html", tree: [toTree(fig)] });
