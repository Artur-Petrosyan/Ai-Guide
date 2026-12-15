// Splits a lesson into search entries: one per section (## heading), with plain text and the heading's id.
// Shared by scripts/build-search-index.mjs (the guide's MDX lessons, at build time) and by SiteSearch.jsx (lessons by
// authors, Markdown from the server, in the browser), so both kinds of lesson are cut and matched the same way.
import GithubSlugger from "github-slugger";

const FENCE = /^ {0,3}(`{3,}|~{3,})[\s\S]*?^ {0,3}\1[^\S\n]*$/gm;

// Replaces every code fence of an MDX lesson. As in Markdown, a fence ends at a line with at least as many backticks as
// it opened with and nothing after them, so ```! or a shorter fence inside a longer one doesn't end it.
function replaceFences(src, replace) {
  const out = [];
  let fence = null; // { ticks, lines }
  for (const line of src.split("\n")) {
    if (fence) {
      fence.lines.push(line);
      const end = line.match(/^\s*(`{3,})\s*$/);
      if (end && end[1].length >= fence.ticks) {
        out.push(replace(fence.lines.join("\n")));
        fence = null;
      }
      continue;
    }
    const start = line.match(/^\s*(`{3,})[^`]*$/);
    if (start) fence = { ticks: start[1].length, lines: [line] };
    else out.push(line);
  }
  if (fence) out.push(replace(fence.lines.join("\n"))); // never closed: code to the end of the file
  return out.join("\n");
}

// Plain text from MDX or Markdown: no frontmatter, code fences, tags or links' addresses (their text stays).
// `mdx` also drops imports and {expressions}; in Markdown braces are ordinary text.
export function plain(src, { mdx = true } = {}) {
  let s = src.replace(/^---[\s\S]*?\n---\n/, "");
  if (mdx) s = s.replace(/^(import|export)\s.*$/gm, "");
  s = mdx ? replaceFences(s, () => " ") : s.replace(/```[\s\S]*?```/g, " ");
  if (!mdx) s = s.replace(/~~~[\s\S]*?~~~/g, " ");
  s = s.replace(/<[A-Za-z][^>]*\/>/g, " ").replace(/<\/?[A-Za-z][^>]*>/g, " ");
  if (mdx) s = s.replace(/\{[^{}\n]*\}/g, " ");
  return s
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[*_`>|]/g, " ")
    .replace(/^\s*[-+]\s+/gm, "")
    .replace(/^\s*\d+\.\s+/gm, "")
    .replace(/\s+/g, " ")
    .trim();
}

// A lesson as one coding agent's reader sees it: the other agent's <OnlyAgent agent="…"> parts are dropped, the
// reader's own are unwrapped. Code fences are left alone.
export function agentView(src, agent) {
  const fences = [];
  return replaceFences(src, (m) => `\uE002${fences.push(m) - 1}\uE003`)
    .replace(/<OnlyAgent agent="(\w+)">([\s\S]*?)<\/OnlyAgent>/g, (_, a, body) => (a === agent ? body : ""))
    .replace(/\uE002(\d+)\uE003/g, (_, i) => fences[i]);
}

// The guide's lessons (MDX): sections at ##, ### text belongs to its ## section; `## Title [#id]` fixes the id,
// other ids are made the way rehype-slug makes them.
export function lessonSections(src) {
  const body = replaceFences(src.replace(/^---[\s\S]*?\n---\n/, ""), (m) => m.replace(/^#/gm, " "));
  const slugger = new GithubSlugger(); // same ids as rehype-slug for headings without [#id]
  const out = [{ title: "", anchor: "", lines: [] }];
  for (const line of body.split("\n")) {
    const m = line.match(/^(#{2,3})\s+(.*)$/);
    if (m) {
      let title = m[2].trim();
      const fixed = title.match(/\s*\[#([A-Za-z0-9_-]+)\]\s*$/);
      let anchor;
      if (fixed) {
        title = title.slice(0, fixed.index).trim();
        anchor = fixed[1];
      } else anchor = slugger.slug(plain(title));
      if (m[1] === "##") out.push({ title: plain(title), anchor, lines: [] });
      else out.at(-1).lines.push(plain(title)); // h3 text belongs to its h2 section
    } else out.at(-1).lines.push(line);
  }
  return out.map((s) => ({ ...s, text: plain(s.lines.join("\n")) })).filter((s) => s.title || s.text);
}

// The text of a Markdown heading as the page shows it (and as rehype-slug reads it to make the id): no markers of
// emphasis, code or links, no raw HTML (the page drops it); underscores inside words stay. Spaces are kept as they
// are, since the id keeps them too ("a  b" → "a--b"; a picture at the end leaves its space: "x " → "x-").
const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: "\"", "#39": "'" };
export function headingText(src) {
  const escaped = []; // \* and the like are text, not markers: set them aside first, put them back last
  return src
    .trim()
    .replace(/\\([!-/:-@[-`{-~])/g, (_, c) => `\uE000${escaped.push(c) - 1}\uE001`)
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/<\/?[A-Za-z][^>]*>/g, "")
    .replace(/(`+)(.+?)\1/g, (_, __, code) => (/^ .*[^ ].* $/.test(code) ? code.slice(1, -1) : code))
    .replace(/(\*\*|__)(?=\S)(.+?)(?<=\S)\1/g, "$2")
    .replace(/(?<![\w*])\*(?=\S)(.+?)(?<=\S)\*(?![\w*])/g, "$1")
    .replace(/(?<![\p{L}\p{N}_])_(?=\S)(.+?)(?<=\S)_(?![\p{L}\p{N}_])/gu, "$1")
    .replace(/~~?(?=\S)(.+?)(?<=\S)~~?/g, "$1")
    .replace(/&(amp|lt|gt|quot|#39);/g, (_, e) => ENTITIES[e])
    .replace(/\uE000(\d+)\uE001/g, (_, i) => escaped[i]);
}

// A lesson by an author (Markdown): sections at # and ##; deeper headings belong to their section. Every heading is
// counted in order, as rehype-slug counts them on the page, so repeated titles get the same -1, -2 ids there and here.
export function markdownSections(src) {
  // lines inside a code fence are indented past 3 spaces, so none of them can start a heading
  const body = String(src || "").replace(/\r\n?/g, "\n").replace(FENCE, (m) => m.replace(/^/gm, "    "));
  const slugger = new GithubSlugger();
  const out = [{ title: "", anchor: "", lines: [] }];
  const heading = (level, raw) => {
    const text = headingText(raw);
    const anchor = slugger.slug(text);
    const title = text.replace(/\s+/g, " ").trim();
    if (level <= 2) out.push({ title, anchor, lines: [] });
    else out.at(-1).lines.push(title);
  };
  const lines = body.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const m = line.match(/^ {0,3}(#{1,6})(?:[ \t]+(.*?))?(?:[ \t]+#+)?[ \t]*$/);
    // "Title" over a line of = or - is a heading too (setext), when the line above is plain paragraph text
    const next = lines[i + 1];
    const setext = !m && next !== undefined && /^ {0,3}(=+|-+)[ \t]*$/.test(next) && line.trim() &&
      !/^ {0,3}([-+*>|]|\d+[.)]|#|`{3}|~{3})/.test(line) && !/^( {4}|\t)/.test(line) && !(lines[i - 1] || "").trim();
    if (m) heading(m[1].length, m[2] || "");
    else if (setext) {
      heading(next.trim()[0] === "=" ? 1 : 2, line);
      i++;
    } else out.at(-1).lines.push(line);
  }
  return out.map((s) => ({ ...s, text: plain(s.lines.join("\n"), { mdx: false }) })).filter((s) => s.title || s.text);
}
