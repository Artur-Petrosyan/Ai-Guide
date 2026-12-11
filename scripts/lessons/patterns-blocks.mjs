// Builds src/content/lessons/patterns/blocks.json: "one ticket through three workflows, step by step".
// The rows are the requests of example 18 (support_workflows.py, the refund ticket) against the mock, shortened.
// Run: node scripts/lessons/patterns-blocks.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "../../src/content/lessons/patterns/blocks.json");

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
      legendItem("tu", "model", "a model call", "вызов модели"),
      legendItem("sy", "code", "your code decides", "решает ваш код"),
      legendItem("wr", "fail", "a check that failed", "проверка не прошла"),
    ],
  },
  {
    t: "div",
    a: { class: "msgs fold" },
    c: [
      row("ticket", { lit: 1 }, [blk("", "Order A-1042 arrived today and the mug is broken. I would like my money back.",
        "Заказ A-1042 пришёл сегодня, кружка разбита. Хочу вернуть деньги.")]),
      row("haiku", { a: true, from: 1, lit: 1 }, [blk("tu", "route_ticket → {category: \"refund\", confidence: 0.93}")],
        sr("routing: one forced tool, a small model", "routing: один принудительный инструмент, маленькая модель")),
      row("code", { from: 2, lit: 2 }, [blk("sy", "PROMPTS[\"refund\"] · WRITER_MODEL")],
        sr("the code picks the prompt for the route", "код выбирает промпт для маршрута")),
      row("haiku", { a: true, from: 3, lit: 3 }, [blk("tu", "extract_facts → {order_id: \"A-1042\", problem: \"the item arrived damaged\", wants: \"refund\"}")],
        sr("chain, step 1", "цепочка, шаг 1")),
      row("code", { from: 3, lit: 3 }, [blk("sy", "gate: refund and order_id present → continue")],
        sr("a check in code, no model", "проверка в коде, без модели")),
      row("sonnet", { a: true, from: 4, lit: 4 }, [blk("", "draft 1: “…I've started your refund to your original payment method…” (32 words)",
        "черновик 1: «…I've started your refund to your original payment method…» (32 слова)")],
        sr("chain, step 2: from the facts only", "цепочка, шаг 2: только по фактам")),
      row("opus", { a: true, from: 5, lit: 5 }, [blk("tu", "output_config.format → {passed: false, problems: […]}"), blk("wr", "doesn't say when the money arrives", "не сказано, когда придут деньги")],
        sr("the evaluator: structured outputs", "оценщик: structured outputs")),
      row("sonnet", { a: true, from: 6, lit: 6 }, [blk("", "draft 2: “…within 5–10 business days…” (39 words)", "черновик 2: «…within 5–10 business days…» (39 слов)")],
        sr("revised with exactly that feedback", "исправлено ровно по этому замечанию")),
      row("opus", { a: true, from: 7, lit: 7 }, [blk("tu", "{passed: true, problems: []}")]),
      row("code", { from: 7, lit: 7 }, [blk("sy", "send the reply · 6 requests · rounds: 2 of MAX_ROUNDS 3")],
        sr("the code knows when to stop", "код знает, когда остановиться")),
    ],
  },
];

const caps = [
  cap(1, "Routing", "Routing",
    ["A small model classifies the ticket through a forced tool, so the answer is data: a category and a confidence. Claude Haiku 5.5 accepts a forced tool; a low confidence would send the ticket to a person."],
    ["Маленькая модель классифицирует тикет через принудительный инструмент, поэтому ответ — данные: категория и уверенность. Claude Haiku 5.5 принимает принудительный инструмент; при низкой уверенности тикет ушёл бы человеку."]),
  cap(2, "The route picks the prompt", "Маршрут выбирает промпт",
    ["The code, not a model, maps the category to a specialized system prompt: the refund team’s policy goes only into refund replies. Without routing, one prompt would have to cover every kind of ticket."],
    ["Не модель, а код сопоставляет категорию со специализированным system prompt: правила отдела возвратов попадают только в ответы о возвратах. Без маршрутизации один промпт пришлось бы растягивать на все виды тикетов."]),
  cap(3, "A chain with a gate", "Цепочка с gate",
    ["Step 1 extracts the facts. Then a gate — an ", code("if"), " in your code — checks them: a refund without an order id stops here and asks the customer, with no further model calls."],
    ["Шаг 1 извлекает факты. Затем gate — обычный ", code("if"), " в вашем коде — их проверяет: возврат без номера заказа останавливается здесь и просит номер у клиента, без новых вызовов модели."]),
  cap(4, "Step 2 writes from the facts", "Шаг 2 пишет по фактам",
    ["The writer sees the brief built from step 1, not the raw ticket: each call does one easier job. That is the trade the article names — a little latency for accuracy."],
    ["Автор ответа видит сводку из шага 1, а не исходный тикет: каждый вызов делает одну более простую работу. Это и есть обмен из статьи — немного задержки ради точности."]),
  cap(5, "The evaluator grades", "Оценщик ставит оценку",
    ["A separate call grades the draft against fixed criteria. Claude Opus 5.5 rejects forced tool use with a 400, so the grade comes back through structured outputs: JSON that matches the schema. The first draft fails one criterion."],
    ["Отдельный вызов оценивает черновик по заданным критериям. Claude Opus 5.5 отвечает на принудительный инструмент ошибкой 400, поэтому оценка приходит через structured outputs — JSON по схеме. Первый черновик не проходит один критерий."]),
  cap(6, "The optimizer revises", "Оптимизатор исправляет",
    ["The writer gets the draft and exactly the evaluator’s problems, with “change nothing else”. Feedback that names the failed criterion is what makes the next round better."],
    ["Автор получает черновик и ровно те замечания оценщика, с припиской «больше ничего не меняй». Замечание, называющее проваленный критерий, — то, что делает следующий раунд лучше."]),
  cap(7, "Pass, and a hard stop", "Пройдено — и жёсткий предел",
    ["The second draft passes. Had it failed three times, the loop would have stopped at MAX_ROUNDS and handed the ticket to a person: the code, not the model, decides how many rounds there are."],
    ["Второй черновик проходит. Если бы он не прошёл трижды, цикл остановился бы на MAX_ROUNDS и передал тикет человеку: сколько будет раундов, решает код, а не модель."]),
];

const spec = { label: { en: "One ticket through three workflows, step by step", ru: "Один тикет через три workflow по шагам" }, speed: 4200, stageClass: "stage", stage, caps };

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, JSON.stringify({ "flow:player1": spec }, null, 1) + "\n");
console.log(`wrote ${OUT}`);
