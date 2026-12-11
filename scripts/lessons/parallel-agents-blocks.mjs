// Builds src/content/lessons/parallel-agents/blocks.json: "a dynamic workflow run, step by step".
// The rows are the requests of a workflow run in Claude Code 2.1.340 against a mock in place of the model (shortened).
// Run: node scripts/lessons/parallel-agents-blocks.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "../../src/content/lessons/parallel-agents/blocks.json");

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
      legendItem("tu", "main", "the main conversation", "основной разговор"),
      legendItem("sy", "script", "the workflow runtime", "среда выполнения workflow"),
      legendItem("tr", "agent", "a workflow agent", "агент workflow"),
      legendItem("th", "notice", "what Claude Code adds", "что добавляет Claude Code"),
    ],
  },
  {
    t: "div",
    a: { class: "msgs fold" },
    c: [
      row("user", { lit: 1 }, [blk("", "Use a workflow to review the money code in shop/ and verify each finding.",
        "Используй workflow: проверь код с деньгами в shop/ и перепроверь каждую находку.")],
      sr("the explicit opt-in the tool asks for", "явная просьба, которой требует инструмент")),
      row("main", { a: true, from: 2, lit: 2 }, [blk("tu", "Workflow {script: meta + parallel(review ×3) + pipeline(verify)}")]),
      row("script", { from: 2, lit: 2 }, [blk("sy", "Workflow launched in background. Task ID: ws0lvcccr"), blk("sy", "Script file: …/workflows/scripts/money-review-wf_….js")],
        sr("the main turn ends; the run goes on", "ход основного разговора закончен; прогон идёт дальше")),
      row("agent", { from: 3, lit: 3 }, [blk("tr", "review shop/cart.py"), blk("tr", "review shop/prices.py"), blk("tr", "review shop/tax.py")],
        sr("three requests within 0.15 s", "три запроса за 0,15 с")),
      row("agent", { from: 3, lit: 3 }, [blk("th", "system: You are a subagent spawned by a workflow orchestration script… your final text is returned verbatim to the calling script")],
        sr("no Agent, no Workflow: no nesting", "ни Agent, ни Workflow: без вложенности")),
      row("agent", { from: 4, lit: 4 }, [blk("tr", "verify ← review 1"), blk("tr", "verify ← review 2"), blk("tr", "verify ← review 3")],
        sr("each starts when its review returns", "каждая стартует, как только готово её ревью")),
      row("notice", { from: 5, lit: 5 }, [blk("th", "<task-notification> … <status>completed</status> <result>…the script’s return value…</result>")]),
      row("main", { a: true, from: 6, lit: 6 }, [blk("", "The summary for you, from one result", "Итог для вас — из одного результата")],
        sr("intermediate results stayed in script variables", "промежуточные результаты остались в переменных скрипта")),
    ],
  },
];

const caps = [
  cap(1, "An explicit request", "Явная просьба",
    ["The Workflow tool’s description tells Claude to run it only when you opt in: “ultracode”, “use a workflow”, a named workflow. A task that would merely benefit from many agents doesn’t count: Claude has to ask first."],
    ["Описание инструмента Workflow велит Claude запускать его, только если вы явно попросили: «ultracode», «use a workflow», workflow по имени. Задача, которой просто пошло бы на пользу много агентов, не в счёт: Claude должен сначала спросить."]),
  cap(2, "Claude writes the plan as code", "Claude пишет план кодом",
    ["Claude passes a JavaScript script: a ", code("meta"), " block, then ", code("agent()"), ", ", code("parallel()"), ", ", code("pipeline()"), ". The tool returns at once with a task ID and the path where the script was saved; the run continues in the background."],
    ["Claude передаёт скрипт на JavaScript: блок ", code("meta"), ", затем ", code("agent()"), ", ", code("parallel()"), ", ", code("pipeline()"), ". Инструмент сразу возвращает ID задачи и путь к сохранённому скрипту; прогон идёт в фоне."]),
  cap(3, "Agents in parallel", "Агенты параллельно",
    ["The runtime starts the three reviewers together. Each is a subagent with its own context and a system prompt saying its final text is the script’s return value. They have no Agent or Workflow tool, so they can’t spawn more."],
    ["Среда выполнения запускает три ревью вместе. Каждое — subagent со своим контекстом и system prompt, где сказано: его последний текст — это значение, которое получит скрипт. Инструментов Agent и Workflow у них нет, поэтому порождать новых агентов они не могут."]),
  cap(4, "A pipeline", "Конвейер",
    [code("pipeline()"), " starts each verification as soon as its review returns, without waiting for the others. This is where a cross-check lives: an independent agent checks what another one found."],
    [code("pipeline()"), " запускает каждую проверку, как только вернулось её ревью, не дожидаясь остальных. Здесь и живёт перекрёстная проверка: независимый агент проверяет то, что нашёл другой."]),
  cap(5, "The result arrives", "Результат приходит",
    ["When the script returns, Claude Code adds a task notification to the main conversation, with the status and the script’s return value. The per-agent results are in a file, not in the context."],
    ["Когда скрипт вернул значение, Claude Code добавляет в основной разговор уведомление о задаче со статусом и этим значением. Результаты отдельных агентов лежат в файле, а не в контексте."]),
  cap(6, "One answer", "Один ответ",
    ["The main conversation saw two things: the launch and the final result. Six agents’ worth of reading and reasoning stayed in their own windows and in the script’s variables."],
    ["Основной разговор увидел две вещи: запуск и итог. Чтение и рассуждения шести агентов остались в их окнах и в переменных скрипта."]),
];

const spec = { label: { en: "A dynamic workflow run, step by step", ru: "Прогон dynamic workflow по шагам" }, speed: 4200, stageClass: "stage", stage, caps };

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, JSON.stringify({ "flow:player1": spec }, null, 1) + "\n");
console.log(`wrote ${OUT}`);
