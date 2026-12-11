// Checks that the move lost nothing:
//   node scripts/convert/inventory.mjs "C:\path\to\Claude AI System Guide"
//
// For every lesson and language it reads the old page the same way a reader saw it (that language; handbook 1 with
// both editions) and the new lesson (MDX + the blocks.json trees it uses), then checks:
//   1. text — every run of text between two block boundaries in the old page appears in the new lesson, in order-free
//      substring form with whitespace ignored; code is checked as whole blocks;
//   2. structure — counts of players, figures, code blocks, widgets, links, bold and inline code;
//   3. links — the same targets (old links mapped to the site's addresses), and internal links point to lessons that exist.
// Writes INVENTORY.md at the project root. Exit code 1 if anything is missing.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createProcessor } from "@mdx-js/mdx";
import remarkFrontmatter from "remark-frontmatter";
import remarkGfm from "remark-gfm";
import GithubSlugger from "github-slugger";
import { attr, parseHtml } from "./html-tree.mjs";
import { AGENT_PAGES, AGENT_SLUGS, G1_CHAPTERS, G1_PARTS, commentsEn, g1Html, mapHref } from "./sources.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const LESSONS = join(ROOT, "src", "content", "lessons");
const OLD = process.argv[2];
if (!OLD) throw new Error('usage: node scripts/convert/inventory.mjs "<folder of Claude AI System Guide>"');
const COMMENTS_EN = commentsEn(OLD);
const { LESSONS: REGISTRY } = await import(pathToFileURL(join(ROOT, "src", "content", "tracks.js")).href);
const KNOWN = new Set(REGISTRY.map((l) => l.slug));

const squash = (s) => String(s).replace(/\s+/g, "");
const cls = (n) => String(attr(n, "class") || "").split(/\s+/).filter(Boolean);
const kids = (n) => (n.tagName === "template" ? n.content.childNodes : n.childNodes || []);
const decode = (u) => { try { return decodeURIComponent(u); } catch { return u; } };

// Inline elements join text into one run; every other element is a boundary.
const INLINE = new Set(["a", "b", "strong", "i", "em", "code", "span", "kbd", "sup", "sub", "small", "mark", "s", "u", "abbr", "br", "wbr", "tspan", "only-code", "q", "cite", "time", "var", "samp", "label"]);
const ATTRS = ["title", "alt", "aria-label"];
const blank = () => ({ player: 0, figure: 0, code: 0, widget: 0, link: 0, bold: 0, inlineCode: 0 });

// ---------- the old page ----------
function oldSide(roots, L, { src, exclude = () => false }) {
  const units = [];
  const counts = blank();
  const links = [];
  const restored = [];
  let run = "";
  const flush = () => {
    if (squash(run)) units.push({ kind: "text", text: run.replace(/\s+/g, " ").trim() });
    run = "";
  };
  const preText = (pre) => {
    const walk = (n) => {
      if (n.nodeName === "#text") return n.value;
      if (!n.tagName || (attr(n, "lang") && attr(n, "lang") !== L)) return "";
      if (n.tagName === "br") return "\n";
      if (["span", "b", "i", "code", "a", "em", "strong", "mark", "u", "s", "small"].includes(n.tagName)) return kids(n).map(walk).join("");
      restored.push(n.tagName);
      const a = (n.attrs || []).map((x) => ` ${x.name}="${x.value}"`).join("");
      return `<${n.tagName}${a}>${kids(n).map(walk).join("")}</${n.tagName}>`;
    };
    return kids(pre).map(walk).join("");
  };
  const visit = (n, inSvg, inWidget) => {
    if (n.nodeName === "#text") {
      run += n.value;
      return;
    }
    if (!n.tagName || exclude(n)) return;
    if (attr(n, "lang") && attr(n, "lang") !== L) return;
    if (["script", "style"].includes(n.tagName)) return;
    const t = n.tagName;
    const c = cls(n);
    // a calculator or widget is a React component on the site: its texts are checked against the component's source
    const widget = ["data-imgcalc", "data-cachecalc", "data-rot"].some((k) => attr(n, k) !== undefined);
    if (widget) {
      flush();
      counts.widget++;
      inWidget = true;
    }
    for (const k of ATTRS) if (attr(n, k)) units.push({ kind: inWidget ? "widget" : `@${k}`, text: attr(n, k) });
    if (inWidget) {
      const before = units.length;
      for (const ch of kids(n)) visit(ch, inSvg, true);
      flush();
      for (const u of units.slice(before)) u.kind = "widget";
      return;
    }
    if (attr(n, "data-player") !== undefined) counts.player++;
    else if (!inSvg && (t === "figure" || t === "svg" || c.includes("fig") || c.includes("fig-wide"))) counts.figure++;
    if (t === "a" && attr(n, "href")) {
      counts.link++;
      links.push(mapHref(attr(n, "href"), src));
    }
    if (t === "b" || t === "strong") counts.bold++;
    if (t === "code") counts.inlineCode++;
    if (t === "pre") {
      flush();
      counts.code++;
      units.push({ kind: "code", text: preText(n) });
      if (attr(n, "data-file")) units.push({ kind: "file", text: attr(n, "data-file") });
      return;
    }
    const inline = INLINE.has(t) && !(inSvg && t === "text");
    if (!inline) flush();
    for (const ch of kids(n)) visit(ch, inSvg || t === "svg", false);
    if (!inline) flush();
  };
  for (const r of roots) visit(r, false, false);
  flush();
  return { units, counts, links, restored };
}

// ---------- the new lesson ----------
const mdx = createProcessor({ remarkPlugins: [remarkGfm, remarkFrontmatter] });
const WIDGET_DIR = join(ROOT, "src", "components", "widgets");
const WIDGETS = { ImageCalc: join(WIDGET_DIR, "ImageCalc.jsx"), CacheCalc: join(WIDGET_DIR, "CacheCalc.jsx"), AttentionWidget: join(WIDGET_DIR, "AttentionWidget.jsx") };
function newSide(slug, L) {
  const file = join(LESSONS, slug, `${L}.mdx`);
  const blocksFile = join(LESSONS, slug, "blocks.json");
  const B = existsSync(blocksFile) ? JSON.parse(readFileSync(blocksFile, "utf8")) : {};
  const parts = [];
  const widgetParts = [];
  const counts = blank();
  const links = [];
  const used = new Set();
  const tree = (nodes, inSvg = false) => {
    for (const n of [].concat(nodes || [])) {
      if (n == null) continue;
      if (typeof n === "string") {
        parts.push(n);
        continue;
      }
      const a = n.a || {};
      if (a.lang && a.lang !== L) continue;
      for (const k of ATTRS) if (a[k]) parts.push(a[k]);
      if (n.t === "a" && (a.href || a["xlink:href"])) {
        counts.link++;
        links.push(a.href || a["xlink:href"]);
      }
      if (n.t === "b" || n.t === "strong") counts.bold++;
      if (n.t === "code") counts.inlineCode++;
      if (n.t === "pre") counts.code++;
      if (n.t === "pre" && a["data-file"]) parts.push(a["data-file"]);
      if (!inSvg && (n.t === "figure" || n.t === "svg" || String(a.class || "").split(/\s+/).some((x) => x === "fig" || x === "fig-wide"))) counts.figure++;
      if (["data-imgcalc", "data-cachecalc", "data-rot"].some((k) => k in a)) counts.widget++;
      tree(n.c, inSvg || n.t === "svg");
    }
  };
  const walk = (n) => {
    if (n.type === "text") parts.push(n.value);
    else if (n.type === "inlineCode") {
      parts.push(n.value);
      counts.inlineCode++;
    } else if (n.type === "code") {
      parts.push(n.value);
      if (n.meta) parts.push(n.meta);
      counts.code++;
    } else if (n.type === "link") {
      counts.link++;
      links.push(decode(n.url));
    } else if (n.type === "strong") counts.bold++;
    else if (n.type === "mdxJsxFlowElement" || n.type === "mdxJsxTextElement") {
      if (n.name === "b" || n.name === "strong") counts.bold++;
      if (WIDGETS[n.name]) {
        counts.widget++;
        widgetParts.push(readFileSync(WIDGETS[n.name], "utf8"));
      }
      if (n.name === "LessonMap") for (const l of REGISTRY) parts.push(l.title[L] || "", l.summary?.[L] || "");
      for (const a of n.attributes || []) {
        if (a.type !== "mdxJsxAttribute") continue;
        if (typeof a.value === "string") {
          if (a.name === "title") parts.push(a.value);
          continue;
        }
        const v = String(a.value?.value || "").trim();
        const ref = v.match(/^B\[("(?:[^"\\]|\\.)*")\]$/);
        if (ref) {
          const key = JSON.parse(ref[1]);
          if (!(key in B)) throw new Error(`${slug}/${L}: ${key} is not in blocks.json`);
          used.add(key);
          if (n.name === "Player") {
            counts.player++;
            if (B[key].label) parts.push(B[key].label);
            tree(B[key].stage);
            for (const cap of B[key].caps) tree(cap);
          } else {
            if (n.name === "Figure" && !B[key].some((x) => x && (x.t === "figure" || x.t === "svg" || /\bfig(-wide)?\b/.test(x.a?.class || "")))) counts.figure++;
            tree(B[key]);
          }
        } else if (/^"/.test(v)) parts.push(JSON.parse(v));
      }
    }
    for (const c of n.children || []) walk(c);
  };
  walk(mdx.parse(readFileSync(file, "utf8")));
  return { corpus: squash(parts.join("")), widgets: squash(widgetParts.join("")), counts, links, used, keys: Object.keys(B) };
}

// ---------- the lessons to check ----------
const find = (nodes, test) => {
  for (const n of nodes) {
    if (!n.tagName) continue;
    if (test(n)) return n;
    const r = find(kids(n), test);
    if (r) return r;
  }
  return null;
};
const jobs = [];
// handbook 2's chapter plan was generated at build time from SECTIONS in agents/source/build.cjs:
// its chapter descriptions must reach the site's lesson map (src/features/lessons/model/data/tracks.js)
const AGENTS_BUILD = readFileSync(join(OLD, "agents", "source", "build.cjs"), "utf8");
const SECTIONS = Function(`"use strict"; return (${AGENTS_BUILD.match(/const SECTIONS = (\[[\s\S]*?\n\]);/)[1]});`)(); // the handbook's literal, read as data
const renamed = [];
for (const s of SECTIONS) for (const it of s.items) {
  const lesson = REGISTRY.find((l) => l.slug === AGENT_SLUGS[it.slug]);
  for (const L of ["en", "ru"]) if (lesson && lesson.title[L] !== it[L]) renamed.push(`${it[L]} → ${lesson.title[L]}`);
}
for (const page of AGENT_PAGES) {
  const html = readFileSync(join(OLD, "agents", "source", "pages", `${page}.html`), "utf8");
  const extra = page === "index" ? (L) => SECTIONS.flatMap((s) => s.items.map((it) => ({ kind: "plan", text: it.d[L] }))) : null;
  jobs.push({ slug: AGENT_SLUGS[page], from: `agents/source/pages/${page}.html`, src: "g2", roots: parseHtml(html), extra, exclude: (n) => cls(n).includes("kicker"), excluded: "the kicker line (old chapter number)" + (page === "index" ? "; the chapter plan's group names (the site has its own tracks)" : "") });
}
for (const [file, chapter] of G1_PARTS) {
  const html = g1Html(readFileSync(join(OLD, "source", `${file}.html`), "utf8"), COMMENTS_EN);
  jobs.push({ slug: G1_CHAPTERS[chapter], from: `source/${file}.html`, src: "g1", roots: parseHtml(html), exclude: (n) => cls(n).includes("ch-num"), excluded: "ch-num (old chapter number)" });
}
{
  const head = parseHtml(g1Html(readFileSync(join(OLD, "source", "g01_head.html"), "utf8"), COMMENTS_EN));
  const foot = parseHtml(g1Html(readFileSync(join(OLD, "source", "g11_foot.html"), "utf8"), COMMENTS_EN));
  const hero = find(head, (n) => n.tagName === "section" && attr(n, "id") === "map");
  const footer = find(foot, (n) => n.tagName === "footer");
  const wrap = kids(footer).find((c) => cls(c).includes("wrap"));
  jobs.push({ slug: "api-map", from: "source/g01_head.html #map + g11_foot.html footer", src: "g1", roots: [hero, wrap], excluded: "page chrome around the hero and footer (header, navigation, scripts)" });
}

// ---------- run ----------
// every id a reader can land on in a lesson: [#id] headings, ids of headings without one (as rehype-slug makes them),
// and ids inside its drawings
const anchorCache = new Map();
function anchors(slug, L) {
  const key = `${slug}:${L}`;
  if (anchorCache.has(key)) return anchorCache.get(key);
  const ids = new Set();
  const text = readFileSync(join(LESSONS, slug, `${L}.mdx`), "utf8");
  const slugger = new GithubSlugger();
  const walk = (n) => {
    if (n.type === "heading") {
      const last = n.children[n.children.length - 1];
      const own = last?.type === "text" && last.value.match(/\s*\[#([A-Za-z0-9_-]+)\]\s*$/);
      const plain = (x) => (x.value && x.type !== "mdxJsxTextElement" ? x.value : (x.children || []).map(plain).join(""));
      if (own) ids.add(own[1]);
      else ids.add(slugger.slug(plain(n)));
    }
    for (const c of n.children || []) walk(c);
  };
  walk(mdx.parse(text));
  const blocks = join(LESSONS, slug, "blocks.json");
  if (existsSync(blocks)) for (const m of readFileSync(blocks, "utf8").matchAll(/"id": "([^"]+)"/g)) ids.add(m[1]);
  anchorCache.set(key, ids);
  return ids;
}

const rows = [];
const missing = [];
const notes = [];
let checked = 0;
for (const job of jobs) {
  for (const L of ["en", "ru"]) {
    const old = oldSide(job.roots, L, job);
    if (job.extra) old.units.push(...job.extra(L));
    const neu = newSide(job.slug, L);
    let miss = 0;
    for (const u of old.units) {
      checked++;
      // a widget's labels are split across JSX (a label, then a <select>): each word must be in the component
      const found = u.kind === "widget" ? u.text.split(/\s+/).every((w) => neu.widgets.includes(squash(w))) : neu.corpus.includes(squash(u.text));
      if (!found) {
        miss++;
        missing.push(`${job.slug} (${L}) · ${u.kind}: ${u.text.length > 160 ? `${u.text.slice(0, 160)}…` : u.text}`);
      }
    }
    const diff = Object.keys(old.counts).filter((k) => old.counts[k] !== neu.counts[k]).map((k) => `${k} ${old.counts[k]}→${neu.counts[k]}`);
    const a = [...old.links].map(decode).sort();
    const b = [...neu.links].sort();
    const linkDiff = a.length !== b.length || a.some((x, i) => x !== b[i]);
    if (linkDiff) {
      const only = (x, y) => x.filter((v) => !y.includes(v));
      missing.push(`${job.slug} (${L}) · links: only old ${JSON.stringify(only(a, b))}, only new ${JSON.stringify(only(b, a))}`);
    }
    for (const href of neu.links) {
      const m = href.match(/^\/learn\/([^#?]+)/);
      if (m && !KNOWN.has(m[1])) missing.push(`${job.slug} (${L}) · link to an unknown lesson: ${href}`);
      // an anchor must exist in the lesson it points to (lessons not written yet have none to check)
      const target = href.startsWith("#") ? job.slug : m?.[1];
      const hash = href.split("#")[1];
      if (target && hash && existsSync(join(LESSONS, target, `${L}.mdx`)) && !anchors(target, L).has(hash)) {
        missing.push(`${job.slug} (${L}) · anchor not found: ${href}`);
      }
    }
    const unused = neu.keys.filter((k) => !neu.used.has(k));
    if (unused.length && L === "en") notes.push(`${job.slug}: blocks.json keys no language uses: ${unused.join(", ")}`);
    if (old.restored.length && L === "en") notes.push(`${job.slug}: restored as code text (the old page lost them as HTML tags): ${[...new Set(old.restored)].map((t) => `<${t}>`).join(", ")} ×${old.restored.length}`);
    if (diff.length) missing.push(`${job.slug} (${L}) · counts differ: ${diff.join(", ")}`);
    rows.push(`| ${job.slug} | ${L} | ${old.units.length} | ${miss} | ${Object.entries(old.counts).map(([k, v]) => `${k} ${v}`).join(", ")} | ${diff.length || linkDiff ? "differs" : "same"} |`);
  }
}

if (renamed.length) notes.push(`chapter titles renamed on the site: ${renamed.join("; ")}`);
const report = `# Inventory: the move from the two handbooks

Generated by \`node scripts/convert/inventory.mjs\`. Every lesson is checked in both languages against the old page it came from.

**${checked} pieces of text and code checked, ${missing.length} problems.**

What is checked: every run of text between block boundaries (paragraphs, list items, cells, captions, labels in drawings),
every code block whole, file names of code, \`title\`/\`alt\`/\`aria-label\` texts; the counts of players, figures, code blocks,
widgets, links, bold and inline code; the link targets (old links mapped to site addresses).

Left out on purpose:
${Object.entries(Object.groupBy(jobs, (j) => j.excluded || "nothing")).map(([why, js]) => `- ${why}: ${js.map((j) => j.from).join(", ")}`).join("\n")}

The site's own additions are not checked here: they are new, not moved.

How to run it again: \`node scripts/convert/inventory.mjs "<folder of Claude AI System Guide>"\`. Once lessons are edited
on the site (stage 4), texts change on purpose and this report stops being a gate: it records the state right after the move.

## Problems

${missing.length ? missing.map((m) => `- ${m}`).join("\n") : "None."}

## Notes

${notes.length ? notes.map((m) => `- ${m}`).join("\n") : "None."}

## Per lesson

| Lesson | Lang | Pieces | Missing | Old page has | Structure |
| --- | --- | ---: | ---: | --- | --- |
${rows.join("\n")}
`;
writeFileSync(join(ROOT, "INVENTORY.md"), report);
console.log(`${checked} checked, ${missing.length} problems`);
if (missing.length) {
  console.log(missing.slice(0, 60).join("\n"));
  process.exitCode = 1;
}
if (notes.length) console.log(`notes:\n${notes.join("\n")}`);
