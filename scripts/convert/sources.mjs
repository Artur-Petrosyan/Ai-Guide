// What the converter and the inventory share: where every chapter of the two earlier handbooks goes,
// how their links map to the site, and how handbook 1's two editions are read.
import { readFileSync } from "node:fs";
import { join } from "node:path";

// ---------- where things go ----------
export const AGENT_SLUGS = {
  index: "system-map", loop: "agent-loop", context: "context-window", thinking: "thinking", "vision-pdf": "vision-pdf",
  caching: "caching", "code-execution": "code-execution", mcp: "mcp", "claude-code": "claude-code", memory: "memory",
  skills: "skills", subagents: "subagents", parallel: "parallel-agents", hooks: "hooks", plugins: "plugins",
  patterns: "patterns", rag: "rag-for-agents", "agent-sdk": "agent-sdk", "managed-agents": "managed-agents",
  portability: "other-agents", choose: "choosing", glossary: "glossary", faq: "my-questions",
};
export const G1_CHAPTERS = {
  map: "api-map", messages: "messages-api", evals: "prompt-evals", prompting: "prompt-engineering", tools: "tool-use",
  rag: "rag", cheatsheet: "cheat-sheet", practices: "best-practices", "python-js": "python-js", harnesses: "other-agents",
};
export const AGENT_PAGES = ["index", "loop", "context", "thinking", "vision-pdf", "caching", "code-execution", "mcp", "claude-code", "memory", "skills", "subagents"];
export const G1_PARTS = [
  ["g02_messages", "messages"], ["g03_evals", "evals"], ["g04_prompting", "prompting"], ["g05_tools", "tools"], ["g06_rag", "rag"],
  ["g07_cheatsheet", "cheatsheet"], ["g08_practices", "practices"], ["g09_pyjs", "python-js"], ["g10_harnesses", "harnesses"],
];

export function mapHref(href, src) {
  if (!href) return href;
  if (href.startsWith("@")) {
    const [s, h] = href.slice(1).split("#");
    if (!AGENT_SLUGS[s]) throw new Error(`unknown chapter link ${href}`);
    return `/learn/${AGENT_SLUGS[s]}${h ? `#${h}` : ""}`;
  }
  if (src === "g1" && href.startsWith("#") && G1_CHAPTERS[href.slice(1)]) return `/learn/${G1_CHAPTERS[href.slice(1)]}`;
  if (href.startsWith("examples/")) return `/${href}`;
  return href;
}
// ---------- handbook 1: editions and code comments ----------
// Handbook 1's own English for its Russian code comments, from its source/build.cjs
export function commentsEn(OLD) {
  const build = readFileSync(join(OLD, "source", "build.cjs"), "utf8");
  const body = build.match(/const COMMENTS_EN = (\{[\s\S]*?\n\});/)[1];
  return Function(`"use strict"; return (${body});`)(); // the handbook's own object literal, read as data
}
// A handbook 1 page → HTML both editions can be read from (what source/build.cjs does per edition, kept together)
export function g1Html(html, COMMENTS_EN) {
  // <!--only:py--> … <!--/only--> → <only-code data-code="py"> … </only-code> (kept for both, shown by the switch)
  let out = html.replace(/<!--only:(py|js)-->([\s\S]*?)<!--\/only-->/g, (_, code, inner) => `<only-code data-code="${code}">${inner}</only-code>`);
  if (/<!--\/?only/.test(out)) throw new Error("unbalanced only-markers");
  // Russian code comments → both languages, exactly as source/build.cjs step 6 does
  out = out.replace(/<span class="c">([^<]*[А-Яа-яЁё][^<]*)<\/span>/g, (all, txt) => {
    const m = txt.match(/^(# |\/\/ )?(.*)$/s);
    const en = COMMENTS_EN[m[2]];
    if (!en) throw new Error(`no English for the comment ${JSON.stringify(m[2])}`);
    return `<span class="c">${m[1] || ""}<span lang="ru">${m[2]}</span><span lang="en">${en}</span></span>`;
  });
  return out;
}

