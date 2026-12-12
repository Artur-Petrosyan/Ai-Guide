// Builds src/generated/recipes.json: every <Recipe> block of every lesson, both languages, with the lesson and the
// section it sits in — for the "Checked recipes for Claude" page (<RecipeIndex />) — plus a review recipe made from
// each build recipe's requirements, for the review page (<RecipeIndex kind="review" />).
// Runs from vite.config.js together with the search index; can also run alone: node scripts/build-recipes-index.mjs
// Each recipe is for one coding agent: <Recipe agent="opencode"> or any recipe in an OpenCode version of a lesson
// (en.opencode.mdx) is for OpenCode, every other one for Claude Code. key: what its check in recipeChecks.js is
// filed under, <slug>-<section> (OpenCode: opencode-<slug>-<section>; a review recipe: <slug>-review).
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const LESSONS = join(ROOT, "src", "content", "lessons");
const OUT = join(ROOT, "src", "generated", "recipes.json");
const SKIP = new Set(["authoring", "recipes", "review-recipes"]); // authoring shows a demo recipe; the other two are the pages that list them

function recipesOf(src, fileAgent) {
  const out = [];
  let section = { title: "", anchor: "" };
  let inFence = false;
  const lines = src.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^\s*```/.test(line)) inFence = !inFence;
    if (inFence) continue;
    const h = line.match(/^##\s+(.*?)\s*\[#([A-Za-z0-9_-]+)\]\s*$/);
    if (h) section = { title: h[1].replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim(), anchor: h[2] };
    if (/^<Recipe[\s>]/.test(line)) {
      const asked = (line.match(/\bagent="(claude|opencode)"/) || [])[1];
      const agent = asked || fileAgent;
      // a recipe with no agent in a lesson shared by both agents shows with either (as a recipe for Claude)
      const always = !asked && fileAgent === "claude";
      // the first fence inside the block is the prompt
      let j = i + 1;
      while (j < lines.length && !/^\s*```/.test(lines[j]) && !/^<\/Recipe>/.test(lines[j])) j++;
      if (j >= lines.length || !/^\s*```/.test(lines[j])) continue;
      const meta = lines[j];
      const file = (meta.match(/file="([^"]*)"/) || [])[1] || "prompt";
      const body = [];
      for (j = j + 1; j < lines.length && !/^\s*```\s*$/.test(lines[j]); j++) body.push(lines[j]);
      const text = body.join("\n");
      // a fingerprint of the text: a check in recipeChecks.js holds the one it was run on
      out.push({ ...section, agent, ...(always ? { always } : {}), file, text, hash: fingerprint(text) });
      i = j;
    }
  }
  return out;
}

const fingerprint = (text) => createHash("sha256").update(text).digest("hex").slice(0, 12);

// Review recipes: check something the reader already has against the requirements of the recipe that builds it.
// Each is made from that recipe's "Requirements:" list, so the two can't drift apart. target: what to review.
const REVIEWS = {
  memory: {
    en: ["Review an existing CLAUDE.md", "this project's CLAUDE.md (with CLAUDE.local.md, .claude/rules/ and the files it imports)"],
    ru: ["Проверка: готовый CLAUDE.md", "CLAUDE.md этого проекта (вместе с CLAUDE.local.md, .claude/rules/ и файлами, которые он импортирует)"],
  },
  skills: {
    en: ["Review an existing skill", "the skill in [folder, e.g. .claude/skills/<name>/]"],
    ru: ["Проверка: готовый skill", "skill в [папка, например .claude/skills/<имя>/]"],
  },
  subagents: {
    en: ["Review an existing subagent", "the subagent in [file, e.g. .claude/agents/<name>.md]"],
    ru: ["Проверка: готовый subagent", "subagent в [файл, например .claude/agents/<имя>.md]"],
  },
  hooks: {
    en: ["Review existing hooks", "the hooks in [.claude/settings.json, or another settings file] and the scripts they run"],
    ru: ["Проверка: готовые hooks", "hooks в [.claude/settings.json или другом файле настроек] и скрипты, которые они запускают"],
  },
  mcp: {
    en: ["Review an existing MCP server", "the MCP server in [folder]"],
    ru: ["Проверка: готовый MCP-сервер", "MCP-сервер в [папка]"],
  },
  plugins: {
    en: ["Review an existing plugin", "the plugin in [folder]"],
    ru: ["Проверка: готовый плагин", "плагин в [папка]"],
  },
  "agent-sdk": {
    en: ["Review an existing Agent SDK agent", "the Agent SDK agent in [file]"],
    ru: ["Проверка: готовый агент на Agent SDK", "агента на Agent SDK в [файл]"],
  },
  "managed-agents": {
    en: ["Review an existing Managed Agents app", "the Managed Agents app in [folder]"],
    ru: ["Проверка: готовое приложение на Managed Agents", "приложение на Managed Agents в [папка]"],
  },
  patterns: {
    en: ["Review an existing workflow", "the workflow in [file]"],
    ru: ["Проверка: готовый workflow", "workflow в [файл]"],
  },
  "rag-for-agents": {
    en: ["Review an existing search tool", "the search tool in [file]"],
    ru: ["Проверка: готовый инструмент поиска", "инструмент поиска в [файл]"],
  },
};

// The same for OpenCode's versions of the lessons: what to review, in OpenCode's terms.
const REVIEWS_OPENCODE = {
  memory: {
    en: ["Review existing AGENTS.md files", "this project's AGENTS.md files (with the files opencode.json lists under instructions)"],
    ru: ["Проверка: готовые AGENTS.md", "файлы AGENTS.md этого проекта (вместе с файлами из instructions в opencode.json)"],
  },
  skills: {
    en: ["Review an existing skill", "the skill in [folder, e.g. .opencode/skills/<id>/]"],
    ru: ["Проверка: готовый skill", "skill в [папка, например .opencode/skills/<id>/]"],
  },
  subagents: {
    en: ["Review an existing subagent", "the agent in [file, e.g. .opencode/agents/<name>.md]"],
    ru: ["Проверка: готовый subagent", "агента в [файл, например .opencode/agents/<имя>.md]"],
  },
  hooks: {
    en: ["Review existing plugin hooks", "the plugin in [.opencode/plugins/<file>] and the permission rules in opencode.json"],
    ru: ["Проверка: готовые hooks в plugin", "plugin в [.opencode/plugins/<файл>] и правила permissions в opencode.json"],
  },
  mcp: {
    en: ["Review an existing MCP server", "the MCP server in [folder]"],
    ru: ["Проверка: готовый MCP-сервер", "MCP-сервер в [папка]"],
  },
  plugins: {
    en: ["Review an existing plugin", "the plugin in [folder]"],
    ru: ["Проверка: готовый плагин", "плагин в [папка]"],
  },
  patterns: {
    en: ["Review an existing workflow", "the workflow in [file]"],
    ru: ["Проверка: готовый workflow", "workflow в [файл]"],
  },
  "rag-for-agents": {
    en: ["Review an existing search tool", "the search tool in [file]"],
    ru: ["Проверка: готовый инструмент поиска", "инструмент поиска в [файл]"],
  },
};

const REVIEW_HEAD = {
  en: (target) => `Review ${target} against the requirements below. Read the files first.

For each requirement, answer met, not met, doesn't apply or unclear, and
point to the file and line that show it. Where a command can check it (a
test, a parser, a line count), run it and show the output. If a
requirement is unclear here or the files don't tell, ask me instead of
guessing.

Change nothing yet: end with the fixes, most important first, and wait
for my OK.`,
  ru: (target) => `Проверь ${target} по требованиям ниже. Сначала прочитай файлы.

По каждому требованию ответь: выполнено, не выполнено, не относится или
неясно — и укажи файл и строку, которые это показывают. Где это можно
проверить командой (тест, парсер, подсчёт строк), запусти её и покажи
вывод. Если требование здесь неясно или по файлам этого не понять,
спроси меня, а не угадывай.

Пока ничего не меняй: в конце перечисли исправления, сначала самые
важные, и жди моего OK.`,
};

// The "Requirements:" line and the numbered list under it, up to the first blank line.
function requirementsOf(text) {
  const lines = text.split("\n");
  const start = lines.findIndex((l) => /^(Requirements|Требования):\s*$/.test(l));
  if (start < 0) return null;
  let end = start + 1;
  while (end < lines.length && lines[end].trim() !== "") end++;
  return lines.slice(start, end).join("\n");
}

function reviewOf(recipe) {
  const spec = (recipe.agent === "opencode" ? REVIEWS_OPENCODE : REVIEWS)[recipe.slug]?.[recipe.lang];
  const requirements = spec && requirementsOf(recipe.text);
  if (!requirements) return null;
  const [title, target] = spec;
  const text = `${REVIEW_HEAD[recipe.lang](target)}\n\n${requirements}`;
  return {
    slug: recipe.slug, lang: recipe.lang, lesson: recipe.lesson, kind: "review", agent: recipe.agent, ...(recipe.always ? { always: true } : {}),
    key: `${recipe.agent === "opencode" ? "opencode-" : ""}${recipe.slug}-review`,
    title, anchor: "review", buildAnchor: recipe.anchor, buildTitle: recipe.title,
    file: recipe.lang === "ru" ? "промпт: проверка по требованиям" : "prompt: review against the requirements",
    text, hash: fingerprint(text),
  };
}

export function buildRecipesIndex() {
  const items = [];
  for (const slug of readdirSync(LESSONS).sort()) {
    if (SKIP.has(slug)) continue;
    for (const [fileAgent, suffix] of [["claude", ""], ["opencode", ".opencode"]]) {
      for (const lang of ["en", "ru"]) {
        const file = join(LESSONS, slug, `${lang}${suffix}.mdx`);
        if (!existsSync(file)) continue;
        const src = readFileSync(file, "utf8");
        const lesson = (src.match(/^title:\s*"(.*)"\s*$/m) || [])[1] || slug;
        for (const r of recipesOf(src, fileAgent)) {
          items.push({ slug, lang, lesson, key: `${r.agent === "opencode" ? "opencode-" : ""}${slug}-${r.anchor}`, ...r });
        }
      }
    }
  }
  for (const r of items.slice()) {
    const review = reviewOf(r);
    if (review) items.push(review);
  }
  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, JSON.stringify(items, null, 1) + "\n");
  return items.length;
}

if (import.meta.url === pathToFileURL(process.argv[1] || "").href) {
  console.log(`${buildRecipesIndex()} recipes → ${OUT}`);
}
