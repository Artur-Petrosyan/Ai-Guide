// One shiki highlighter for the whole site: the core, the JavaScript RegExp engine (no WebAssembly) and two themes,
// loaded on first use; each language grammar loads only when a code block in that language appears
// (shiki.style: Bundles → Fine-grained Bundle, RegExp Engines).
let ready = null;

const GRAMMARS = {
  python: () => import("@shikijs/langs/python"),
  javascript: () => import("@shikijs/langs/javascript"),
  typescript: () => import("@shikijs/langs/typescript"),
  json: () => import("@shikijs/langs/json"),
  bash: () => import("@shikijs/langs/bash"),
  powershell: () => import("@shikijs/langs/powershell"),
  yaml: () => import("@shikijs/langs/yaml"),
  markdown: () => import("@shikijs/langs/markdown"),
  html: () => import("@shikijs/langs/html"),
  toml: () => import("@shikijs/langs/toml"),
  diff: () => import("@shikijs/langs/diff"),
  sql: () => import("@shikijs/langs/sql"),
  css: () => import("@shikijs/langs/css"),
};
export const SYNTAXES = Object.keys(GRAMMARS);

function getHighlighter() {
  ready ||= (async () => {
    const [{ createHighlighterCore }, { createJavaScriptRegexEngine }] = await Promise.all([
      import("shiki/core"),
      import("shiki/engine/javascript"),
    ]);
    return createHighlighterCore({
      themes: [import("@shikijs/themes/github-light"), import("@shikijs/themes/github-dark")],
      langs: [],
      engine: createJavaScriptRegexEngine(),
    });
  })();
  return ready;
}

const loading = new Map();
// HTML for highlighted code in both themes (colours switch with CSS, see code.css).
export async function highlight(text, syntax) {
  const h = await getHighlighter();
  if (!h.getLoadedLanguages().includes(syntax)) {
    if (!loading.has(syntax)) loading.set(syntax, h.loadLanguage(GRAMMARS[syntax]()));
    await loading.get(syntax);
  }
  return h.codeToHtml(text, { lang: syntax, themes: { light: "github-light", dark: "github-dark" } });
}

const BY_EXT = {
  py: "python", mjs: "javascript", cjs: "javascript", js: "javascript", jsx: "javascript", ts: "typescript",
  json: "json", sh: "bash", ps1: "powershell", yaml: "yaml", yml: "yaml", md: "markdown", mdx: "markdown",
  html: "html", toml: "toml", diff: "diff", sql: "sql", css: "css",
};
const ALIAS = { py: "python", js: "javascript", ts: "typescript", sh: "bash", shell: "bash", ps: "powershell", yml: "yaml", md: "markdown" };

// Which grammar to use: an explicit syntax, the py/js tab, or the file name's extension; otherwise plain text.
export function syntaxFor({ syntax, code, file }) {
  const s = ALIAS[syntax] || syntax;
  if (s && SYNTAXES.includes(s)) return s;
  if (code === "py") return "python";
  if (code === "js") return "javascript";
  const ext = String(file || "").split(/[\s…]/)[0].split(".").pop().toLowerCase();
  return BY_EXT[ext] || "text";
}
