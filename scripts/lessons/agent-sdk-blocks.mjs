// Builds src/content/lessons/agent-sdk/blocks.json: the "a query, step by step" player.
// The rows are what example 15 printed and what the mock logged (Agent SDK 0.2.190 with Claude Code 2.1.337), shortened.
// Run: node scripts/lessons/agent-sdk-blocks.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "../../src/content/lessons/agent-sdk/blocks.json");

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
      legendItem("sy", "you", "your program and its functions", "ваша программа и её функции"),
      legendItem("th", "claude", "the Claude Code subprocess", "подпроцесс Claude Code"),
      legendItem("tu", "model", "Claude’s calls", "вызовы Claude"),
      legendItem("tr", "tool", "a tool run on your machine", "инструмент на вашей машине"),
    ],
  },
  {
    t: "div",
    a: { class: "msgs fold" },
    c: [
      row("you", { lit: 1 }, [blk("sy", "query(prompt, options)  cwd, allowed_tools, hooks, mcp_servers, setting_sources=[]")]),
      row("claude", { lit: 1 }, [blk("th", "claude subprocess, stdio"), blk("th", "tools: Glob Grep Read Edit Write ToolSearch …  no Bash, no web")],
        sr("one query, one subprocess", "один запрос — один подпроцесс")),
      row("model", { a: true, from: 2, lit: 2 }, [blk("tu", "ToolSearch select:mcp__team__get_checklist"), blk("tu", "mcp__team__get_checklist {}")],
        sr("tool search is on: the MCP tool is loaded on demand", "поиск инструментов включён: MCP-инструмент подгружается по запросу")),
      row("you", { from: 2, lit: 2 }, [blk("sy", "get_checklist() → the team’s checklist", "get_checklist() → чек-лист команды")],
        sr("your function, in your process", "ваша функция, в вашем процессе")),
      row("model", { a: true, from: 3, lit: 3 }, [blk("tu", "Grep float|round\\(|percent"), blk("tu", "Read shop/cart.py")]),
      row("tool", { from: 3, lit: 3 }, [blk("tr", "shop/cart.py:5 … shop/prices.py:6"), blk("tr", "cart.py: 13 lines")],
        sr("your files, in cwd", "ваши файлы, в cwd")),
      row("model", { a: true, from: 4, lit: 4 }, [blk("tu", "Edit shop/cart.py  subtotal = 0.0 → Decimal(0)")]),
      row("you", { from: 4, lit: 4 }, [blk("sy", "hook only_review_md → deny"), blk("wr", "This agent reviews code: it may write only REVIEW.md.")],
        sr("the file is not changed", "файл не изменён")),
      row("model", { a: true, from: 5, lit: 5 }, [blk("tu", "Write REVIEW.md  5 findings")]),
      row("tool", { from: 5, lit: 5 }, [blk("tr", "hook: no decision → allowed_tools: Write → written")]),
      row("you", { from: 6, lit: 6 }, [blk("sy", "ResultMessage success: 7 turns, usage, total_cost_usd ≈ $0.12, session_id")],
        sr("--resume session_id continues it", "--resume session_id продолжает её")),
    ],
  },
];

const caps = [
  cap(1, "query() starts Claude Code", "query() запускает Claude Code",
    [code("query()"), " starts a ", code("claude"), " subprocess and talks to it over stdio. The options become its tools, permissions and hooks. ", code("disallowed_tools"), " with a bare name takes a tool out of Claude’s context: there is no Bash and no web in the request."],
    [code("query()"), " запускает подпроцесс ", code("claude"), " и общается с ним через stdio. Опции становятся его инструментами, разрешениями и hooks. ", code("disallowed_tools"), " с голым именем убирает инструмент из контекста Claude: в запросе нет ни Bash, ни интернета."]),
  cap(2, "Your tool, in your process", "Ваш инструмент в вашем процессе",
    ["The checklist tool lives in an in-process MCP server. Tool search is on by default, so Claude first loads it with ", code("ToolSearch"), ", then calls it, and the SDK runs your function."],
    ["Инструмент с чек-листом живёт во встроенном MCP-сервере в вашем процессе. Поиск инструментов включён по умолчанию, поэтому Claude сначала подгружает его через ", code("ToolSearch"), ", потом вызывает, и SDK запускает вашу функцию."]),
  cap(3, "Built-in tools on your files", "Встроенные инструменты — на ваших файлах",
    ["Grep and Read run on your machine, in ", code("cwd"), ": the temporary copy of the shop. Reads inside the working directory need no rule; ", code("allowed_tools"), " approves the rest."],
    ["Grep и Read работают на вашей машине, в ", code("cwd"), " — временной копии магазина. Чтение внутри рабочей папки не требует правил; остальное одобряет ", code("allowed_tools"), "."]),
  cap(4, "A hook says no", "Hook говорит «нет»",
    ["Claude tries to fix the code. Hooks run first in the permission flow: your Python function denies the edit, and Claude gets the reason. The file stays as it was."],
    ["Claude пытается исправить код. В проверке разрешений hooks идут первыми: ваша функция на Python запрещает правку, и Claude получает причину. Файл остаётся прежним."]),
  cap(5, "The allowed write", "Разрешённая запись",
    ["For REVIEW.md the hook returns no decision, the call reaches the allow rules, and ", code("Write"), " is on the list. Any other call that needs approval would be denied without asking: the mode is ", code("dontAsk"), "."],
    ["Для REVIEW.md hook не принимает решения, вызов доходит до правил allow, а ", code("Write"), " в списке. Любой другой вызов, которому нужно одобрение, был бы запрещён без вопросов: режим — ", code("dontAsk"), "."]),
  cap(6, "The result", "Итог",
    ["The last message is the result: turns, tokens, ", code("total_cost_usd"), " — a client-side estimate — and ", code("session_id"), ". Passing it as ", code("resume"), " continues the session with its history; the cost then counts the whole session."],
    ["Последнее сообщение — результат: ходы, токены, ", code("total_cost_usd"), " (оценка на стороне клиента) и ", code("session_id"), ". Если передать его в ", code("resume"), ", сессия продолжится со своей историей; цена тогда считается за всю сессию."]),
];

const spec = { label: { en: "An Agent SDK query, step by step", ru: "Запрос Agent SDK по шагам" }, speed: 4200, stageClass: "stage", stage, caps };

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, JSON.stringify({ "flow:player1": spec }, null, 1) + "\n");
console.log(`wrote ${OUT}`);
