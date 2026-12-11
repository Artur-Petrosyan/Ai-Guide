// Builds src/content/lessons/choosing/blocks.json: "choosing a mechanism, question by question".
// The questions follow the comparisons in code.claude.com/docs/en/features-overview.
// Run: node scripts/lessons/choosing-blocks.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "../../src/content/lessons/choosing/blocks.json");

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

const q = (n, en, ru, answerEn, answerRu, noteEn, noteRu) =>
  row(`Q${n}`, { from: n, lit: n }, [blk("", en, ru), blk("tu", answerEn, answerRu)], sr(noteEn, noteRu));

const stage = [
  {
    t: "div",
    a: { class: "legend" },
    c: [
      legendItem("", "?", "the question", "вопрос"),
      legendItem("tu", "→", "where it goes if the answer is yes", "куда, если ответ «да»"),
    ],
  },
  {
    t: "div",
    a: { class: "msgs fold" },
    c: [
      q(1, "Must it happen every time, with no exceptions?", "Должно происходить каждый раз, без исключений?",
        "hook · permissions deny", "hook · permissions deny", "enforced by Claude Code, not asked of Claude", "делает Claude Code, а не просьба к Claude"),
      q(2, "Should Claude know it in every session?", "Claude должен знать это в каждой сессии?",
        "CLAUDE.md · .claude/rules/ with paths", "CLAUDE.md · .claude/rules/ с paths", "loads every request; keep it short", "грузится в каждый запрос; держите коротким"),
      q(3, "Is it about how Claude answers: length, tone, role?", "Это про то, как Claude отвечает: длина, тон, роль?",
        "output style", "output style", "one active at a time; switchable", "активен один; можно переключать"),
      q(4, "Is it needed only sometimes, or started with /name?", "Нужно только иногда или запускается через /name?",
        "skill", "skill", "description always, content when used", "описание всегда, содержимое по необходимости"),
      q(5, "Does it live in another system: a database, Slack, a browser?", "Оно в другой системе: база, Slack, браузер?",
        "MCP server (+ a skill on how to use it)", "MCP-сервер (+ skill о том, как им пользоваться)", "tool names at start, schemas on demand", "имена инструментов сразу, схемы по необходимости"),
      q(6, "Would the work flood the conversation, or need its own tools?", "Работа завалит разговор или ей нужны свои инструменты?",
        "subagent · a dynamic workflow for many", "subagent · dynamic workflow для многих", "separate context; a summary comes back", "отдельный контекст; назад приходит сводка"),
      q(7, "Should another repository or team get the same setup?", "Тот же набор нужен другому репозиторию или команде?",
        "plugin", "plugin", "packages the answers above", "упаковывает всё перечисленное"),
    ],
  },
];

const caps = [
  cap(1, "Every time, no exceptions", "Каждый раз, без исключений",
    ["“Never edit .env”, “run the linter after every edit”: a hook or a deny rule. An instruction in CLAUDE.md or a skill is a request; a ", code("PreToolUse"), " hook that blocks the edit is enforcement."],
    ["«Никогда не правь .env», «запускай линтер после каждой правки»: hook или правило deny. Инструкция в CLAUDE.md или skill — просьба; hook ", code("PreToolUse"), ", который блокирует правку, — принуждение."]),
  cap(2, "Always known", "Знать всегда",
    ["Build commands, conventions, “use pnpm, not npm”: CLAUDE.md. Guidelines for one part of the code: ", code(".claude/rules/"), " with ", code("paths"), ", loaded only when Claude works on matching files."],
    ["Команды сборки, соглашения, «pnpm, а не npm»: CLAUDE.md. Правила для части кода: ", code(".claude/rules/"), " с ", code("paths"), ", которые грузятся, только когда Claude работает с подходящими файлами."]),
  cap(3, "How Claude answers", "Как Claude отвечает",
    ["Shorter answers, more explanation, a non-engineering role: an output style. It’s about the response, and you may want it off again; facts about the project stay in CLAUDE.md."],
    ["Короче ответы, больше объяснений, неинженерная роль: output style. Это про сам ответ, и его может захотеться выключить; факты о проекте остаются в CLAUDE.md."]),
  cap(4, "Sometimes, or on command", "Иногда или по команде",
    ["An API style guide, a deploy checklist you start with ", code("/deploy"), ": a skill. Only its description sits in every request; the content loads when it’s used."],
    ["Стайлгайд API, чек-лист деплоя, который вы запускаете через ", code("/deploy"), ": skill. В каждом запросе только его описание; содержимое грузится при использовании."]),
  cap(5, "Another system", "Другая система",
    ["Data you keep copying from a browser tab Claude can’t see: connect the system as an MCP server. A skill can teach Claude how to use it well — your schema, your query patterns."],
    ["Данные, которые вы раз за разом копируете из вкладки браузера, невидимой для Claude: подключите систему как MCP-сервер. Skill может научить Claude правильно им пользоваться — ваша схема, ваши шаблоны запросов."]),
  cap(6, "Isolation", "Изоляция",
    ["A side task whose output you won’t need again: a subagent, which works in its own context and returns a summary. When the job outgrows a handful of subagents, or findings should be cross-checked: a dynamic workflow."],
    ["Побочная задача, вывод которой больше не понадобится: subagent — он работает в своём контексте и возвращает сводку. Когда работа перерастает несколько субагентов или находки нужно перепроверить: dynamic workflow."]),
  cap(7, "Sharing", "Поделиться",
    ["A second repository needs the same setup: package it as a plugin. A plugin isn’t a separate mechanism; it carries skills, subagents, hooks and MCP servers to other projects."],
    ["Второму репозиторию нужен тот же набор: упакуйте его в plugin. Plugin — не отдельный механизм; он переносит skills, субагентов, hooks и MCP-серверы в другие проекты."]),
];

const spec = { label: { en: "Choosing a mechanism, question by question", ru: "Выбор механизма, вопрос за вопросом" }, speed: 4200, stageClass: "stage", stage, caps };

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, JSON.stringify({ "flow:player1": spec }, null, 1) + "\n");
console.log(`wrote ${OUT}`);
