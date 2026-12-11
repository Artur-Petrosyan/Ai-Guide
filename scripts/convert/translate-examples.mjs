// Puts English into examples/ from scripts/convert/examples-en.txt (one-time, like the move).
//   node scripts/convert/translate-examples.mjs extract <out-dir>     write fragments.json / fragments.txt
//   node scripts/convert/translate-examples.mjs preview <out-dir> [from] [to]   show lines after replacement
//   node scripts/convert/translate-examples.mjs apply <out-dir>       write the files, then check their syntax
// A fragment is a line's text from its first to its last Cyrillic letter; the same fragment in several files
// (a comment shared by the .py and the .mjs) is translated once.
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const EX = join(ROOT, "examples");
const [cmd, outDir, from = "1", to = "99999"] = process.argv.slice(2);
const FRAG = /[А-Яа-яЁё][\s\S]*[А-Яа-яЁё]|[А-Яа-яЁё]/;
const ORDER = ["01", "02", "03", "04", "05", "06", "07", "08", "09", "10", "11", "12", "mock", "README"];

function files() {
  const out = [];
  const walk = (d) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, e.name);
      if (e.isDirectory()) { if (!["node_modules", "__pycache__", "out"].includes(e.name)) walk(p); }
      else if (/\.(py|mjs|cjs|md|json|csv|txt)$/.test(e.name)) out.push(relative(EX, p).split(sep).join("/"));
    }
  };
  walk(EX);
  const rank = (f) => ORDER.findIndex((o) => f.startsWith(o));
  return out.sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
}

function extract() {
  const list = [];
  const seen = new Map();
  for (const f of files()) {
    for (const line of readFileSync(join(EX, f), "utf8").split("\n")) {
      const m = line.match(FRAG);
      if (!m || seen.has(m[0])) continue;
      seen.set(m[0], list.length + 1);
      list.push({ id: list.length + 1, file: f, frag: m[0], before: line.slice(0, m.index).trimStart(), after: line.slice(m.index + m[0].length).trimEnd() });
    }
  }
  return list;
}

function readEnglish() {
  const en = new Map();
  for (const raw of readFileSync(join(ROOT, "scripts", "convert", "examples-en.txt"), "utf8").split(/\r?\n/)) {
    // "id> text" replaces the fragment; "id>| text" replaces the fragment and the rest of its line
    const m = raw.match(/^(\d+)>(\|?) (.*)$/);
    if (m) en.set(Number(m[1]), { text: m[3], toEnd: m[2] === "|" });
  }
  return en;
}

// One line after replacement. The English drops what it repeats of the text around the fragment ("[thinking, "
// before it, ")." after it); a hyphenated word glued to the fragment ("thinking-блоки") goes when the English
// starts with that word.
function replaceLine(line, m, e) {
  // Russian quotes around the fragment become English ones
  let before = line.slice(0, m.index).replace(/«$/, "“");
  const after = e.toEnd ? "" : line.slice(m.index + m[0].length).replace(/^»/, "”");
  const glued = before.match(/([A-Za-z_]+)-$/);
  if (glued && e.text.toLowerCase().startsWith(glued[1].toLowerCase())) before = before.slice(0, -glued[0].length);
  return before + fit(before.trimStart(), e.text, after.trimEnd()) + after;
}

function fit(before, text, after) {
  let t = text;
  for (let n = Math.min(t.length, before.length, 24); n > 0; n--) {
    const piece = before.slice(-n);
    if (t.startsWith(piece) && (n >= 4 || !/[\p{L}\p{N}]/u.test(piece))) { t = t.slice(n); break; }
  }
  for (let n = Math.min(t.length, after.length, 24); n > 0; n--) {
    const piece = after.slice(0, n);
    if (t.endsWith(piece) && (n >= 4 || !/[\p{L}\p{N}]/u.test(piece))) { t = t.slice(0, -n); break; }
  }
  return t;
}

const list = cmd === "extract" ? extract() : JSON.parse(readFileSync(join(outDir, "fragments.json"), "utf8"));
if (cmd === "extract") {
  writeFileSync(join(outDir, "fragments.json"), JSON.stringify(list, null, 1));
  let txt = "";
  let cur = "";
  for (const x of list) {
    if (x.file !== cur) { cur = x.file; txt += `### ${cur}\n`; }
    txt += `${x.id} | ${x.before}⟦${x.frag}⟧${x.after}\n`;
  }
  writeFileSync(join(outDir, "fragments.txt"), txt);
  console.log(`${list.length} fragments`);
  process.exit(0);
}

const en = readEnglish();
const byFrag = new Map(list.map((x) => [x.frag, x]));
if (cmd === "preview") {
  for (const x of list) {
    if (x.id < Number(from) || x.id > Number(to)) continue;
    const e = en.get(x.id);
    if (e == null) { console.log(`${x.id} MISSING ⟦${x.frag}⟧`); continue; }
    const line = `${x.before}${x.frag}${x.after}`;
    console.log(`${x.id} ${replaceLine(line, { index: x.before.length, 0: x.frag }, e)}`);
  }
  process.exit(0);
}

if (cmd === "apply") {
  // README.md was rewritten in English as a whole: its fragments need no pairs
  const missing = list.filter((x) => !en.has(x.id) && x.file !== "README.md").map((x) => x.id);
  if (missing.length) throw new Error(`no English for ${missing.length} fragments: ${missing.slice(0, 20).join(", ")}…`);
  const changed = [];
  for (const f of files()) {
    const path = join(EX, f);
    const text = readFileSync(path, "utf8");
    const out = text.split("\n").map((line) => {
      const m = line.match(FRAG);
      if (!m) return line;
      const x = byFrag.get(m[0]);
      return replaceLine(line, m, en.get(x.id));
    }).join("\n");
    if (out !== text) { writeFileSync(path, out); changed.push(f); }
  }
  console.log(`changed ${changed.length} files`);
  // syntax: every changed script must still parse
  const py = process.env.PYTHON || "python";
  for (const f of changed) {
    const p = join(EX, f);
    try {
      if (/\.(mjs|cjs|js)$/.test(f)) execFileSync(process.execPath, ["--check", p], { stdio: "pipe" });
      if (f.endsWith(".py")) execFileSync(py, ["-c", "import ast,sys; ast.parse(open(sys.argv[1],encoding='utf-8').read())", p], { stdio: "pipe" });
      if (f.endsWith(".json")) JSON.parse(readFileSync(p, "utf8"));
    } catch (e) {
      console.log(`SYNTAX ${f}: ${String(e.stderr || e.message).split("\n").slice(0, 6).join(" | ")}`);
    }
  }
}
