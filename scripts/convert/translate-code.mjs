// Puts English into the code of the English lessons, from scripts/convert/code-en.txt (one-time, like the move).
//   node scripts/convert/translate-code.mjs          apply
//   node scripts/convert/translate-code.mjs --check  only report what is left
// Only lines inside code fences of en.mdx and the file="…" labels of those fences change; ru.mdx stays as it is.
import { readFileSync, readdirSync, existsSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const LESSONS = join(ROOT, "src", "content", "lessons");
const CHECK = process.argv.includes("--check");
const CYR = /[А-Яа-яЁё]/;

export function readPairs(file) {
  const lines = new Map();
  const labels = new Map();
  let key = null;
  let kind = null;
  for (const raw of readFileSync(file, "utf8").split(/\r?\n/)) {
    const tag = raw.slice(0, 2);
    if (tag === "< " || tag === "@ ") {
      key = raw.slice(2);
      kind = tag;
    } else if ((tag === "> " && kind === "< ") || (tag === "= " && kind === "@ ")) {
      (kind === "< " ? lines : labels).set(key, raw.slice(2));
      key = kind = null;
    }
  }
  return { lines, labels };
}

const { lines, labels } = readPairs(join(ROOT, "scripts", "convert", "code-en.txt"));
const used = new Set();
const left = [];
let changed = 0;

for (const slug of readdirSync(LESSONS)) {
  const file = join(LESSONS, slug, "en.mdx");
  if (!existsSync(file) || slug === "authoring") continue; // authoring shows a bilingual tree on purpose
  const text = readFileSync(file, "utf8");
  const out = text.replace(/^(`{3,})(\S*)([^\n]*)\n([\s\S]*?)\n\1$/gm, (all, ticks, lang, meta, body) => {
    const newMeta = meta.replace(/file="((?:[^"\\]|\\.)*)"/, (m, label) => {
      if (!CYR.test(label)) return m;
      if (labels.has(label)) {
        used.add(`@${label}`);
        changed++;
        return `file="${labels.get(label)}"`;
      }
      left.push(`${slug} label: ${label}`);
      return m;
    });
    const newBody = body.split("\n").map((line) => {
      if (!CYR.test(line)) return line;
      const key = line.trim();
      if (lines.has(key)) {
        used.add(`<${key}`);
        changed++;
        return line.slice(0, line.indexOf(key)) + lines.get(key);
      }
      left.push(`${slug}: ${key}`);
      return line;
    }).join("\n");
    return `${ticks}${lang}${newMeta}\n${newBody}\n${ticks}`;
  });
  if (!CHECK && out !== text) writeFileSync(file, out);
}

const unused = [...[...lines.keys()].map((k) => `<${k}`), ...[...labels.keys()].map((k) => `@${k}`)].filter((k) => !used.has(k));
console.log(`${CHECK ? "would change" : "changed"} ${changed} lines/labels; Russian left: ${left.length}; unused pairs: ${unused.length}`);
for (const l of left.slice(0, 40)) console.log(`  left  ${l}`);
for (const u of unused.slice(0, 20)) console.log(`  unused ${u}`);
