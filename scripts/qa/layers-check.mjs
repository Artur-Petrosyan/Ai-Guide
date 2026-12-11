// Checks the MVC layers of src/ (see CLAUDE.md): node scripts/qa/layers-check.mjs
//   model/      — hooks, utils, data, contexts: .js files, no JSX; imports no ui/ and no controller/
//   ui/         — components that draw only from their props; import no model/ and no controller/
//   controller/ — joins a hook from model/ with a view from ui/; may import any layer of any feature
// Every file of src/ (except main.jsx, content/ and generated/) must sit in one of these layers.
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const SRC = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "src");
const layerOf = (file) => (relative(SRC, file).split(/[\\/]/).find((part) => ["model", "ui", "controller"].includes(part)) || null);
const files = [];
const walk = (dir) => {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) {
      if (!["content", "generated"].includes(e.name) || dir !== SRC) walk(p);
    } else if (/\.(js|jsx)$/.test(e.name) && p !== join(SRC, "main.jsx")) files.push(p);
  }
};
walk(SRC);

const problems = [];
for (const file of files) {
  const name = relative(SRC, file).replace(/\\/g, "/");
  const layer = layerOf(file);
  if (!layer) {
    problems.push(`${name}: not in a model/, ui/ or controller/ folder`);
    continue;
  }
  const text = readFileSync(file, "utf8");
  if (layer === "model" && file.endsWith(".jsx")) problems.push(`${name}: model files are .js (no JSX)`);
  for (const [, spec] of text.matchAll(/^\s*import\s+(?:[^"']+\s+from\s+)?["']([^"']+)["']/gm)) {
    if (!spec.startsWith(".")) continue;
    const target = layerOf(resolve(dirname(file), spec));
    if (layer === "ui" && (target === "model" || target === "controller")) problems.push(`${name}: a view imports ${target}/ (${spec})`);
    if (layer === "model" && (target === "ui" || target === "controller")) problems.push(`${name}: the model imports ${target}/ (${spec})`);
  }
}

for (const p of problems) console.log(p);
console.log(problems.length ? `${problems.length} problems in ${files.length} files` : `${files.length} files: every one in its layer, no import against the rules`);
process.exitCode = problems.length ? 1 : 0;
