// Builds src/content/lessons/plugins/blocks.json: the "from folders to a plugin in a session" player.
// The rows come from example 16 with Claude Code 2.1.340: claude plugin validate / marketplace add / install / details,
// and the request of a session with the plugin (a mock in place of the model), shortened.
// Run: node scripts/lessons/plugins-blocks.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "../../src/content/lessons/plugins/blocks.json");

const span = (a, c) => ({ t: "span", a, c: [c] });
const both = (cls, en, ru) => (ru == null ? [span({ class: cls }, en)] : [span({ class: cls, lang: "ru" }, ru), span({ class: cls, lang: "en" }, en)]);
const blk = (kind, en, ru) => both(`blk ${kind}`.trim(), en, ru);
const sr = (en, ru) => both("sr", en, ru);
const row = (role, { a = false, from, lit }, blocks, note = []) => ({
  t: "div",
  a: { class: a ? "msg a" : "msg", ...(from ? { "data-from": String(from) } : {}), ...(lit ? { "data-lit": String(lit) } : {}) },
  c: [span({ class: "r" }, role), { t: "span", a: { class: "blks" }, c: blocks.flat() }, ...note],
});
const cap = (n, titleEn, titleRu, en, ru) => [
  { t: "b", c: [span({ lang: "ru" }, `${n}. ${titleRu}`), span({ lang: "en" }, `${n}. ${titleEn}`)] },
  { t: "p", a: { lang: "ru" }, c: ru },
  { t: "p", a: { lang: "en" }, c: en },
];
const code = (s) => ({ t: "code", c: [s] });
const legendItem = (cls, label, en, ru) => ({ t: "span", c: [{ t: "span", a: { class: `blk ${cls}` }, c: [label] }, span({ lang: "ru" }, ` ${ru}`), span({ lang: "en" }, ` ${en}`)] });

const stage = [
  {
    t: "div",
    a: { class: "legend" },
    c: [
      legendItem("tr", "file", "a file", "файл"),
      legendItem("sy", "shell", "a command in your shell", "команда в терминале"),
      legendItem("th", "context", "what reaches Claude", "что попадает к Claude"),
      legendItem("wr", "hook", "the hook’s answer", "ответ hook"),
    ],
  },
  {
    t: "div",
    a: { class: "msgs fold" },
    c: [
      row("before", { lit: 1 }, [blk("tr", ".claude/skills/money-checklist/SKILL.md"), blk("tr", ".claude/agents/money-reviewer.md"), blk("tr", ".claude/settings.json → hooks")],
        sr("works in one project, under your own names", "работает в одном проекте, под своими именами")),
      row("plugin", { from: 2, lit: 2 }, [blk("tr", "money-tools/.claude-plugin/plugin.json"), blk("tr", "skills/money-checklist/SKILL.md"), blk("tr", "agents/money-reviewer.md"), blk("tr", "hooks/hooks.json + scripts/protect-files.mjs")],
        sr("only plugin.json goes in .claude-plugin/", "в .claude-plugin/ — только plugin.json")),
      row("shell", { from: 3, lit: 3 }, [blk("sy", "claude plugin validate ./money-tools"), blk("sy", "skills: money-tools:money-checklist · agents: money-tools:money-reviewer · ✔")]),
      row("shell", { from: 4, lit: 4 }, [blk("sy", "claude plugin marketplace add ./16-plugins"), blk("sy", "claude plugin install money-tools@ai-guide-examples")],
        sr("enabledPlugins in settings.json (user scope)", "enabledPlugins в settings.json (уровень user)")),
      row("context", { from: 5, lit: 5 }, [blk("th", "Skill: - money-tools:money-checklist: The team's checklist…"), blk("th", "Agent: - money-tools:money-reviewer: Reviews code that handles money…")],
        sr("≈103 tokens in every session", "≈103 токена в каждой сессии")),
      row("claude", { a: true, from: 6, lit: 6 }, [blk("tu", "Write .env  DEBUG=1")]),
      row("hook", { from: 6, lit: 6 }, [blk("wr", "[node …/money-tools/scripts/protect-files.mjs]: Blocked: .env is protected…"), blk("th", "This hook comes from the money-tools@ai-guide-examples plugin.")]),
    ],
  },
];

const caps = [
  cap(1, "Before: loose files", "До: отдельные файлы",
    ["The skill, the subagent and the hook from earlier lessons work on their own in a project’s ", code(".claude/"), ". That’s enough while they serve one project or only you."],
    ["Skill, subagent и hook из прошлых уроков сами по себе работают в ", code(".claude/"), " проекта. Этого хватает, пока они нужны одному проекту или только вам."]),
  cap(2, "One folder, one manifest", "Одна папка, один манифест",
    ["A plugin is a folder: the manifest in ", code(".claude-plugin/plugin.json"), ", and the components next to it in fixed places. Hooks go to ", code("hooks/hooks.json"), " and point at their script through ", code("${CLAUDE_PLUGIN_ROOT}"), "."],
    ["Плагин — это папка: манифест в ", code(".claude-plugin/plugin.json"), ", а компоненты рядом, в положенных местах. Hooks — в ", code("hooks/hooks.json"), ", путь к скрипту — через ", code("${CLAUDE_PLUGIN_ROOT}"), "."]),
  cap(3, "Validate", "Проверка",
    [code("claude plugin validate"), " checks the manifest and the frontmatter and lists what the plugin provides. The skill and the agent now carry the plugin’s name as a prefix, so two plugins can’t collide."],
    [code("claude plugin validate"), " проверяет манифест и frontmatter и показывает, что даёт плагин. У skill и агента теперь приставка с именем плагина — два плагина не столкнутся."]),
  cap(4, "A marketplace and an install", "Marketplace и установка",
    ["A marketplace is a catalog: ", code(".claude-plugin/marketplace.json"), " that lists plugins and where to fetch them. Add it once, then install by name. The install writes ", code("enabledPlugins"), " into the settings of the chosen scope."],
    ["Marketplace — каталог: ", code(".claude-plugin/marketplace.json"), " перечисляет плагины и откуда их брать. Его добавляют один раз, а плагины ставят по имени. Установка пишет ", code("enabledPlugins"), " в настройки выбранного уровня."]),
  cap(5, "What Claude sees", "Что видит Claude",
    ["In every session the plugin is on, the names and descriptions of its skill and agent are in Claude’s lists — about 103 tokens here, whether or not it’s used. The hook costs no context."],
    ["В каждой сессии, где плагин включён, имена и описания его skill и агента лежат в списках Claude — здесь около 103 токенов, даже если плагин не используется. Hook места в контексте не занимает."]),
  cap(6, "The plugin’s hook at work", "Hook плагина в работе",
    ["Claude tries to write ", code(".env"), "; the plugin’s hook blocks it. Claude Code substitutes the plugin’s path into the command and adds a line saying which plugin the hook came from."],
    ["Claude пытается записать ", code(".env"), "; hook плагина его останавливает. Claude Code подставляет в команду путь плагина и добавляет строку о том, из какого плагина пришёл hook."]),
];

const spec = { label: { en: "From loose files to a plugin in a session", ru: "От отдельных файлов к плагину в сессии" }, speed: 4200, stageClass: "stage", stage, caps };

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, JSON.stringify({ "flow:player1": spec }, null, 1) + "\n");
console.log(`wrote ${OUT}`);
