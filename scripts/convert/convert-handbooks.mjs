// Moves both earlier handbooks into AI Guide lessons, without losing anything:
//   node scripts/convert/convert-handbooks.mjs "C:\path\to\Claude AI System Guide"
//
// For every chapter it writes src/content/lessons/<slug>/en.mdx, ru.mdx and blocks.json.
//  - Prose (paragraphs, lists, simple tables, callouts, do/don't, steps, code) becomes Markdown + lesson components.
//  - Players, figures and anything Markdown can't express (nested tables, cards, charts…) become markup trees in
//    blocks.json, shared by both languages, rendered by <Player>, <Figure>, <Html>.
//  - Handbook 1's "Python edition / JS edition" blocks become <OnlyCode>, its paired code becomes <CodeTabs>, and its
//    Russian code comments get their English edition from the handbook's own dictionary (source/build.cjs).
// The old files are only read. scripts/convert/inventory.mjs then checks that every piece of text arrived.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import GithubSlugger from "github-slugger";
import { attr, parseHtml, playerSpec, toTree } from "./html-tree.mjs";
import { AGENT_PAGES, AGENT_SLUGS, G1_CHAPTERS, G1_PARTS, commentsEn, g1Html as g1Editions, mapHref } from "./sources.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const LESSONS = join(ROOT, "src", "content", "lessons");
const OLD = process.argv[2];
if (!OLD) throw new Error('usage: node scripts/convert/convert-handbooks.mjs "<folder of Claude AI System Guide>"');
const COMMENTS_EN = commentsEn(OLD);
const g1Html = (html) => g1Editions(html, COMMENTS_EN);

function mapTree(node, src) {
  if (!node || typeof node === "string") return node;
  if (node.a) for (const k of ["href", "xlink:href"]) if (node.a[k]) node.a[k] = mapHref(node.a[k], src);
  for (const c of node.c || []) mapTree(c, src);
  return node;
}

// ---------- small helpers ----------
const cls = (n) => String(attr(n, "class") || "").split(/\s+/).filter(Boolean);
const kids = (n) => (n.tagName === "template" ? n.content.childNodes : n.childNodes || []);
const langOk = (n, L) => !attr(n, "lang") || attr(n, "lang") === L;
const BLOCK_TAGS = new Set(["p", "ul", "ol", "pre", "table", "figure", "h2", "h3", "h4", "blockquote", "div", "section", "article", "details", "svg", "only-code-block"]);

function textOf(n, L, { pre = false } = {}) {
  if (n.nodeName === "#text") return pre ? n.value : n.value;
  if (!n.tagName || !langOk(n, L)) return "";
  if (n.tagName === "wbr") return "";
  if (n.tagName === "br") return pre ? "\n" : " ";
  return kids(n).map((c) => textOf(c, L, { pre })).join("");
}

// MDX/Markdown text escaping: backslash before ASCII punctuation that Markdown or MDX would read as syntax
const esc = (s) => s.replace(/[\\`*_{}[\]<>|~&#]/g, "\\$&");
const collapse = (s) => s.replace(/\s+/g, " ");
const jsx = (s) => JSON.stringify(s); // an attribute value as a JS string expression: title={"…"}

function codeSpan(text, inTable) {
  let t = collapse(text);
  if (inTable) t = t.replace(/\|/g, "\\|");
  const run = Math.max(0, ...[...t.matchAll(/`+/g)].map((m) => m[0].length));
  const fence = "`".repeat(run + 1);
  // CommonMark strips one space from each side when both are present, and a backtick at an edge needs a space
  const pad = t.startsWith("`") || t.endsWith("`") || (t.startsWith(" ") && t.endsWith(" ") && t.trim()) ? " " : "";
  return `${fence}${pad}${t}${pad}${fence}`;
}

const ALNUM = /[\p{L}\p{N}]/u;
function emph(marker, tag, inner) {
  const lead = inner.match(/^\s*/)[0];
  const trail = inner.match(/\s*$/)[0];
  const core = inner.slice(lead.length, inner.length - trail.length);
  if (!core) return inner;
  // Markdown emphasis only when it can't misparse: core starts and ends with a letter or digit, no asterisks inside
  const safe = ALNUM.test(core[0]) && ALNUM.test(core[core.length - 1]) && !core.includes("*") && !core.includes("<");
  return lead + (safe ? `${marker}${core}${marker}` : `<${tag}>${core}</${tag}>`) + trail;
}

// ---------- the converter for one lesson ----------
class Lesson {
  constructor(slug, src, file) {
    this.slug = slug;
    this.src = src; // "g1" | "g2"
    this.file = file;
    this.store = {}; // block key → markup tree or player spec (blocks.json)
    this.keys = new Map(); // parse5 node → block key (the same for both languages)
    this.counters = {};
    this.entry = "intro";
    this.ids = new Map(); // entry node → section id
  }

  key(n, kind, make) {
    if (!this.keys.has(n)) {
      const base = `${this.entry}:${kind}`;
      this.counters[base] = (this.counters[base] || 0) + 1;
      const k = `${base}${this.counters[base]}`;
      this.keys.set(n, k);
      this.store[k] = make();
    }
    return jsx(this.keys.get(n));
  }
  tree(n) {
    return mapTree(toTree(n), this.src);
  }

  // inline content → one line of Markdown/MDX
  inline(nodes, L, ctx = {}) {
    let out = "";
    for (const n of nodes) {
      if (n.nodeName === "#text") {
        out += esc(collapse(n.value));
        continue;
      }
      if (!n.tagName || !langOk(n, L)) continue;
      const t = n.tagName;
      const c = cls(n);
      const inner = () => this.inline(kids(n), L, ctx);
      if (t === "code") out += codeSpan(textOf(n, L), ctx.table);
      else if (t === "b" || t === "strong") out += emph("**", "b", inner());
      else if (t === "em" || (t === "i" && !c.length && kids(n).length)) out += emph("*", "em", inner());
      else if (t === "a") {
        const href = mapHref(attr(n, "href"), this.src);
        const text = inner().trim();
        out += href ? `[${text}](${href.replace(/[()\s]/g, encodeURIComponent)})` : text;
      } else if (t === "span" && c.includes("pill")) {
        const kind = ["cc", "gen", "cob"].find((k) => c.includes(k));
        out += kind ? `<Pill kind="${kind}">${inner().trim()}</Pill>` : `<Pill>${inner().trim()}</Pill>`;
      } else if (t === "span" && (!c.length || c.every((x) => x === "tag"))) out += inner();
      else if (t === "br") out += "<br />";
      else if (t === "wbr") out += "";
      else if (t === "only-code") out += `<OnlyCode code="${attr(n, "data-code")}">${inner()}</OnlyCode>`;
      else if (["kbd", "sup", "sub", "small", "mark", "s", "u", "abbr"].includes(t)) out += `<${t}>${inner()}</${t}>`;
      else {
        // anything else inline (a styled span, an empty legend square): keep it as JSX with its class
        const className = c.length ? ` className=${jsx(c.join(" "))}` : "";
        const body = inner();
        out += body ? `<${t}${className}>${body}</${t}>` : `<${t}${className} />`;
      }
    }
    return out;
  }

  para(md) {
    let s = md.trim();
    if (!s) return null;
    s = s.replace(/^(\d+)([.)])(\s)/, "$1\\$2$3").replace(/^([-+])(\s)/, "\\$1$2");
    return s;
  }

  // code: a .code box (one or more <pre>) or a loose <pre>
  preText(pre, L) {
    const walk = (n) => {
      if (n.nodeName === "#text") return n.value;
      if (!n.tagName || !langOk(n, L)) return "";
      if (n.tagName === "br") return "\n";
      if (["span", "b", "i", "code", "a", "em", "strong", "mark", "u", "s", "small"].includes(n.tagName)) return kids(n).map(walk).join("");
      // an unescaped tag in the old page (e.g. <document> in caching.html): it was code, write it back as text
      const a = (n.attrs || []).map((x) => ` ${x.name}="${x.value}"`).join("");
      return `<${n.tagName}${a}>${kids(n).map(walk).join("")}</${n.tagName}>`;
    };
    return kids(pre).map(walk).join("").replace(/\n$/, "");
  }
  fence({ code, file, text }) {
    const ext = String(file || "").split(/\s/)[0].split(".").pop().toLowerCase();
    const BY_EXT = { py: "python", ipynb: "python", mjs: "javascript", js: "javascript", cjs: "javascript", json: "json", md: "markdown", sh: "bash", ps1: "powershell", yaml: "yaml", yml: "yaml", toml: "toml", html: "html", css: "css", sql: "sql" };
    let syntax = code === "py" ? "python" : code === "js" ? "javascript" : BY_EXT[ext] || "text";
    if (!code && /^PowerShell/i.test(file || "")) syntax = "powershell";
    const run = Math.max(0, ...[...text.matchAll(/`{3,}/g)].map((m) => m[0].length));
    const ticks = "`".repeat(Math.max(3, run + 1));
    const meta = [file ? `file=${jsx(file)}` : "", code ? "" : "notab"].filter(Boolean).join(" ");
    return `${ticks}${syntax}${meta ? ` ${meta}` : ""}\n${text}\n${ticks}`;
  }
  codeBox(n, L) {
    const pres = [];
    const find = (x) => {
      for (const c of kids(x)) {
        if (c.tagName === "pre") pres.push(c);
        else if (c.tagName && !c.attrs?.some((a) => a.name === "lang" && a.value !== L)) find(c);
      }
    };
    if (n.tagName === "pre") pres.push(n);
    else find(n);
    const boxFile = attr(n, "data-file");
    const items = pres.map((pre) => {
      const code = attr(pre, "data-code");
      let file = attr(pre, "data-file") || boxFile;
      if (this.src === "g1" && boxFile && code && !attr(pre, "data-file")) file = boxFile + (code === "py" ? ".ipynb" : ".js");
      return { code, file, text: this.preText(pre, L) };
    });
    const variants = items.some((i) => i.code === "py") && items.some((i) => i.code === "js");
    const fences = items.map((i) => this.fence(variants ? i : { ...i, code: i.code && variants ? i.code : undefined }));
    // what the box holds besides code (a note under it) follows the code
    const hasPre = (x) => x.tagName === "pre" || kids(x).some((c) => c.tagName && hasPre(c));
    const extras = n.tagName === "pre" ? [] : kids(n).filter((c) => c.tagName && !hasPre(c));
    const after = this.blocks(extras, L);
    const code = variants ? `<CodeTabs>\n\n${fences.join("\n\n")}\n\n</CodeTabs>` : fences.join("\n\n");
    return after ? `${code}\n\n${after}` : code;
  }

  // a table: GFM when every cell is inline, otherwise a markup tree
  table(n, L) {
    const table = n.tagName === "table" ? n : kids(n).find((c) => c.tagName === "table");
    if (!table || cls(table).includes("stack") || kids(n).some((c) => c.tagName && c.tagName !== "table")) return null;
    const rows = [];
    const walkRows = (x) => {
      for (const c of kids(x)) {
        if (c.tagName === "tr") rows.push(c);
        else if (["thead", "tbody", "tfoot"].includes(c.tagName)) walkRows(c);
        else if (c.tagName) return false;
      }
      return true;
    };
    if (!walkRows(table) || !rows.length) return null;
    const cells = rows.map((r) => kids(r).filter((c) => c.tagName === "td" || c.tagName === "th"));
    const width = cells[0].length;
    for (const row of cells) {
      if (row.length !== width) return null;
      for (const cell of row) {
        if (attr(cell, "colspan") || attr(cell, "rowspan")) return null;
        const hasBlock = (x) => kids(x).some((c) => c.tagName && (BLOCK_TAGS.has(c.tagName) || hasBlock(c)) && c.tagName !== "only-code");
        if (hasBlock(cell)) return null;
      }
    }
    const head = cells[0];
    if (!head.every((c) => c.tagName === "th")) return null;
    const right = head.map((_, i) => cells.slice(1).length > 0 && cells.slice(1).every((r) => cls(r[i]).includes("n")) || cls(head[i]).includes("n"));
    const line = (row) => `| ${row.map((c) => this.inline(kids(c), L, { table: true }).trim().replace(/\n/g, " ") || " ").join(" | ")} |`;
    return [line(head), `| ${right.map((r) => (r ? "---:" : "---")).join(" | ")} |`, ...cells.slice(1).map(line)].join("\n");
  }

  list(n, L) {
    const ordered = n.tagName === "ol";
    const items = kids(n).filter((c) => c.tagName === "li" && langOk(c, L));
    const out = items.map((li, i) => {
      const marker = ordered ? `${i + 1}. ` : "- ";
      const chunks = this.flow(kids(li), L);
      const [first = "", ...rest] = chunks;
      const pad = " ".repeat(marker.length);
      const body = [first, ...rest.map((ch) => ch.split("\n").map((l) => (l ? pad + l : l)).join("\n"))].join("\n\n");
      return marker + body;
    });
    const loose = out.some((x) => x.includes("\n\n"));
    const md = out.join(loose ? "\n\n" : "\n");
    return cls(n).includes("steps") ? `<Steps>\n\n${md}\n\n</Steps>` : md;
  }

  // mixed content (a list item, a callout): runs of inline content become paragraphs, block children convert
  flow(nodes, L) {
    const chunks = [];
    let run = [];
    const flush = () => {
      const p = this.para(this.inline(run, L));
      if (p) chunks.push(p);
      run = [];
    };
    for (const n of nodes) {
      if (n.nodeName === "#comment" && n.data.trim() === "roadmap") {
        // handbook 2 built its chapter cards here from build.cjs; the site draws them from src/features/lessons/model/data/tracks.js
        flush();
        chunks.push("<LessonMap />");
        continue;
      }
      const isBlock = n.tagName && (BLOCK_TAGS.has(n.tagName) || (n.tagName === "only-code" && kids(n).some((c) => c.tagName && BLOCK_TAGS.has(c.tagName))));
      if (!isBlock) {
        run.push(n);
        continue;
      }
      flush();
      if (n.tagName === "div" && !cls(n).length && !attr(n, "lang")) chunks.push(...this.flow(kids(n), L));
      else {
        const b = this.block(n, L);
        if (b) chunks.push(b);
      }
    }
    flush();
    return chunks;
  }

  blocks(nodes, L) {
    return this.flow(nodes, L).join("\n\n");
  }

  wrap(tag, inner, attrs = "") {
    return inner.trim() ? `<${tag}${attrs}>\n\n${inner}\n\n</${tag}>` : null;
  }

  doDont(n, L) {
    const parts = kids(n).filter((c) => c.tagName === "div" && langOk(c, L)).map((col) => {
      const kind = cls(col).includes("dont") ? "Dont" : "Do";
      const h4 = kids(col).find((c) => c.tagName === "h4");
      const title = h4 ? collapse(textOf(h4, L)).trim() : "";
      const body = this.blocks(kids(col).filter((c) => c !== h4), L);
      return `<${kind}${title ? ` title={${jsx(title)}}` : ""}>\n\n${body}\n\n</${kind}>`;
    });
    return `<DoDont>\n${parts.join("\n")}\n</DoDont>`;
  }

  block(n, L) {
    if (this.skip?.has(n)) return null;
    if (n.nodeName === "#text") return this.para(esc(collapse(n.value)));
    if (!n.tagName || !langOk(n, L)) return null;
    const t = n.tagName;
    const c = cls(n);
    if (t === "only-code") return this.wrap("OnlyCode", this.blocks(kids(n), L), ` code="${attr(n, "data-code")}"`);
    if (attr(n, "data-imgcalc") !== undefined) return "<ImageCalc />";
    if (attr(n, "data-cachecalc") !== undefined) return "<CacheCalc />";
    if (attr(n, "data-rot") !== undefined) return "<AttentionWidget />";
    if (attr(n, "data-player") !== undefined) {
      return `<Player spec={B[${this.key(n, "player", () => {
        const spec = playerSpec(n);
        spec.stage.forEach((x) => mapTree(x, this.src));
        spec.caps.forEach((cap) => cap.forEach((x) => mapTree(x, this.src)));
        return spec;
      })}]} />`;
    }
    if (t === "figure" || t === "svg" || c.includes("fig") || c.includes("fig-wide")) return `<Figure tree={B[${this.key(n, "figure", () => [this.tree(n)])}]} />`;
    if (c.includes("code") || t === "pre") return this.codeBox(n, L);
    if (c.includes("callout")) return this.wrap("Callout", this.blocks(kids(n), L));
    if (c.includes("dd")) return this.doDont(n, L);
    if (c.includes("qa")) return this.blocks(kids(n), L);
    if (c.includes("empty")) return this.wrap("Note", this.blocks(kids(n), L));
    if (t === "p") {
      const p = this.para(this.inline(kids(n), L));
      if (!p) return null;
      return c.includes("note") || c.includes("src") ? `<Note>\n\n${p}\n\n</Note>` : p;
    }
    if (t === "ul" || t === "ol") return this.list(n, L);
    if (t === "h2" || t === "h3" || t === "h4") {
      const level = t === "h4" ? "####" : "###";
      const id = attr(n, "id");
      return `${level} ${this.inline(kids(n), L).trim()}${id ? ` [#${id}]` : ""}`;
    }
    if (t === "table" || c.includes("tbl")) {
      const md = this.table(n, L);
      if (md) return md;
    }
    if (t === "div" && (!c.length || c.includes("grid2")) && !attr(n, "id")) return this.blocks(kids(n), L);
    if (t === "blockquote") return this.blocks(kids(n), L).split("\n").map((l) => `> ${l}`).join("\n");
    if (t === "br" || t === "hr") return null;
    // anything else (cards, charts, message stacks, nested tables, details): a markup tree, both languages
    return `<Html tree={B[${this.key(n, "html", () => [this.tree(n)])}]} />`;
  }

  // ---------- page structure ----------
  intro(title, leadNodes, pills, L) {
    const lead = this.blocks(leadNodes, L);
    const pillLine = pills.length ? pills.map((p) => this.inline([p], L).trim()).join(" ") : "";
    const body = [lead, pillLine].filter(Boolean).join("\n\n");
    return `<Intro title={${jsx(title)}}>\n\n${body}\n\n</Intro>`;
  }

  section(entry, L) {
    this.entry = this.ids.get(entry);
    const heading = (function first(x) {
      for (const c of kids(x)) {
        if (c.tagName === "h3") return c;
        if (c.tagName && c.tagName !== "pre") {
          const h = first(c);
          if (h) return h;
        }
      }
      return null;
    })(entry);
    this.skip = new Set(heading ? [heading] : []);
    let title = heading ? this.inline(kids(heading), L).trim() : this.entry;
    const oc = heading?.parentNode?.tagName === "only-code" ? heading.parentNode : null;
    if (oc) {
      // handbook 1 gives this entry a heading per edition ("Python SDK" / "JavaScript SDK"): the title switches with them
      const pair = [oc];
      const siblings = kids(oc.parentNode).filter((c) => c.tagName);
      const next = siblings[siblings.indexOf(oc) + 1];
      if (next?.tagName === "only-code" && attr(next, "data-code") !== attr(oc, "data-code")) pair.push(next);
      title = pair.map((x) => {
        const h = kids(x).find((c) => c.tagName === "h3");
        if (!h) return "";
        this.skip.add(h);
        return `<OnlyCode code="${attr(x, "data-code")}">${this.inline(kids(h), L).trim()}</OnlyCode>`;
      }).join("");
    }
    // an entry is columns (plain <div>s) plus blocks placed straight in it (a player, a sources list): keep both, in order
    const plain = (x) => x.tagName === "div" && !(x.attrs || []).length;
    const bodyNodes = kids(entry).flatMap((x) => (plain(x) ? kids(x) : [x])).filter((x) => x !== heading);
    const body = this.blocks(bodyNodes, L);
    return `## ${title} [#${this.entry}]${body ? `\n\n${body}` : ""}`;
  }

  // section ids: the handbook's own (handbook 2), or one slug from the English heading for both languages (handbook 1)
  assignIds(entries) {
    const slugger = new GithubSlugger();
    for (const e of entries) {
      let id = attr(e, "id");
      if (!id) {
        const h = (function first(x) {
          for (const c of kids(x)) {
            if (c.tagName === "h3") return c;
            if (c.tagName) {
              const r = first(c);
              if (r) return r;
            }
          }
          return null;
        })(e);
        id = slugger.slug(collapse(textOf(h, "en")).trim() || "section");
      }
      this.ids.set(e, id);
    }
  }

  write(parts, title) {
    const dir = join(LESSONS, this.slug);
    mkdirSync(dir, { recursive: true });
    const usesBlocks = Object.keys(this.store).length > 0;
    for (const L of ["en", "ru"]) {
      const head = `---\ntitle: ${jsx(title[L])}\nsource: ${jsx(this.file)}\n---\n\n${usesBlocks ? 'import B from "./blocks.json";\n\n' : ""}`;
      writeFileSync(join(dir, `${L}.mdx`), `${head}${parts[L].filter(Boolean).join("\n\n")}\n`);
    }
    writeFileSync(join(dir, "blocks.json"), `${JSON.stringify(this.store, null, 1)}\n`);
  }
}

const { LESSONS: REGISTRY } = await import(pathToFileURL(join(ROOT, "src", "content", "tracks.js")).href);
const TITLES = Object.fromEntries(REGISTRY.map((l) => [l.slug, l.title]));
const report = [];

// ---------- handbook 2 (agents) ----------
for (const page of AGENT_PAGES) {
  const rel = `agents/source/pages/${page}.html`;
  const nodes = parseHtml(readFileSync(join(OLD, rel), "utf8"));
  const lesson = new Lesson(AGENT_SLUGS[page], "g2", `Claude AI System Guide/${rel}`);
  const all = [];
  const collect = (xs) => { for (const x of xs) { if (x.tagName === "article") all.push(x); else if (x.tagName) collect(kids(x)); } };
  collect(nodes);
  const hero = all.find((a) => cls(a).includes("hero"));
  const entries = all.filter((a) => a !== hero);
  lesson.assignIds(entries);
  const parts = {};
  for (const L of ["en", "ru"]) {
    lesson.entry = "intro";
    const h1 = kids(hero).find((c) => c.tagName === "h1");
    const leads = kids(hero).filter((c) => c.tagName === "p" && cls(c).includes("lead"));
    const meta = kids(hero).find((c) => cls(c).includes("meta"));
    const pills = meta ? kids(meta).filter((c) => c.tagName) : [];
    // the kicker ("Chapter 10 · …") is the old numbering: the site shows the track and lesson instead
    const other = kids(hero).filter((c) => c.tagName && c !== h1 && c !== meta && !leads.includes(c) && !cls(c).includes("kicker"));
    const out = [lesson.intro(collapse(textOf(h1, L)).trim(), leads, pills, L), lesson.blocks(other, L)];
    for (const e of entries) out.push(lesson.section(e, L));
    parts[L] = out;
  }
  lesson.write(parts, TITLES[lesson.slug]);
  report.push(`${lesson.slug}: ${entries.length} sections, ${Object.keys(lesson.store).length} blocks`);
}

// ---------- handbook 1 (course parts 1–5): chapters ----------
for (const [file, chapter] of G1_PARTS) {
  const rel = `source/${file}.html`;
  const nodes = parseHtml(g1Html(readFileSync(join(OLD, rel), "utf8")));
  const lesson = new Lesson(G1_CHAPTERS[chapter], "g1", `Claude AI System Guide/${rel}`);
  const section = (function find(xs) { for (const x of xs) { if (x.tagName === "section") return x; const r = x.tagName && find(kids(x)); if (r) return r; } return null; })(nodes);
  const wrap = kids(section).find((c) => cls(c).includes("wrap")) || section;
  const items = kids(wrap).filter((c) => c.tagName);
  const head = items.find((c) => cls(c).includes("ch-head"));
  const isEntry = (x) => cls(x).includes("entry");
  const entries = [];
  for (const x of items) {
    if (isEntry(x)) entries.push(x);
    else if (x.tagName === "only-code") entries.push(...kids(x).filter((c) => c.tagName && isEntry(c)));
  }
  lesson.assignIds(entries);
  const parts = {};
  for (const L of ["en", "ru"]) {
    lesson.entry = "intro";
    const h2 = kids(head).find((c) => c.tagName === "h2");
    const lead = kids(head).filter((c) => cls(c).includes("ch-lead"));
    // ch-num is the old chapter number: the site shows the track and lesson instead
    const other = kids(head).filter((c) => c.tagName && c !== h2 && !lead.includes(c) && !cls(c).includes("ch-num"));
    const out = [lesson.intro(collapse(textOf(h2, L)).trim(), lead, [], L), lesson.blocks(other, L)];
    for (const x of items) {
      if (x === head) continue;
      if (isEntry(x)) out.push(lesson.section(x, L));
      else if (x.tagName === "only-code") {
        const inner = kids(x).filter((c) => c.tagName).map((c) => (isEntry(c) ? lesson.section(c, L) : lesson.block(c, L)));
        out.push(lesson.wrap("OnlyCode", inner.filter(Boolean).join("\n\n"), ` code="${attr(x, "data-code")}"`));
      } else out.push(lesson.block(x, L));
    }
    parts[L] = out;
  }
  lesson.write(parts, TITLES[lesson.slug]);
  report.push(`${lesson.slug}: ${entries.length} sections, ${Object.keys(lesson.store).length} blocks`);
}

// ---------- handbook 1: the course map (hero of g01) and the footer (g11) → lesson api-map ----------
{
  const head = parseHtml(g1Html(readFileSync(join(OLD, "source", "g01_head.html"), "utf8")));
  const foot = parseHtml(g1Html(readFileSync(join(OLD, "source", "g11_foot.html"), "utf8")));
  const lesson = new Lesson("api-map", "g1", "Claude AI System Guide/source/g01_head.html + g11_foot.html");
  const hero = (function find(xs) { for (const x of xs) { if (x.tagName === "section" && attr(x, "id") === "map") return x; const r = x.tagName && find(kids(x)); if (r) return r; } return null; })(head);
  const wrap = kids(hero).find((c) => cls(c).includes("wrap"));
  const footer = (function find(xs) { for (const x of xs) { if (x.tagName === "footer") return x; const r = x.tagName && find(kids(x)); if (r) return r; } return null; })(foot);
  const footWrap = kids(footer).find((c) => cls(c).includes("wrap"));
  const ABOUT = { en: "About this part of the guide", ru: "Об этой части справочника" };
  const parts = {};
  for (const L of ["en", "ru"]) {
    lesson.entry = "intro";
    const h1 = kids(wrap).find((c) => c.tagName === "h1");
    const leads = kids(wrap).filter((c) => c.tagName === "p" && cls(c).includes("lead"));
    const rest = kids(wrap).filter((c) => c.tagName && c !== h1 && !leads.includes(c));
    const out = [lesson.intro(collapse(textOf(h1, L)).trim(), leads, [], L), lesson.blocks(rest, L)];
    lesson.entry = "about";
    out.push(`## ${ABOUT[L]} [#about]\n\n${lesson.blocks(kids(footWrap), L)}`);
    parts[L] = out;
  }
  lesson.write(parts, TITLES[lesson.slug]);
  report.push(`api-map: hero + footer, ${Object.keys(lesson.store).length} blocks`);
}

console.log(report.join("\n"));
