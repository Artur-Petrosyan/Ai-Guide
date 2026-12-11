// Builds src/content/lessons/rag-for-agents/blocks.json: "an agent searches, step by step".
// The rows are the requests of example 19 (search_agent.py, the default question) against the mock, shortened.
// Run: node scripts/lessons/rag-for-agents-blocks.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "../../src/content/lessons/rag-for-agents/blocks.json");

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
      legendItem("tu", "tool_use", "Claude’s search", "поиск Claude"),
      legendItem("tr", "search_result", "what your tool returns", "что возвращает ваш инструмент"),
      legendItem("th", "citation", "a citation in the answer", "цитата в ответе"),
    ],
  },
  {
    t: "div",
    a: { class: "msgs fold" },
    c: [
      row("user", { lit: 1 }, [blk("", "My mug arrived broken. Do I have to send it back, and when do I get my money?",
        "Кружка пришла разбитой. Нужно ли её отправлять обратно и когда вернут деньги?")],
      sr("the help center isn’t in the prompt", "справочного центра в промпте нет")),
      row("assistant", { a: true, from: 2, lit: 2 }, [blk("tu", "search_docs {query: \"refund\"}")],
        sr("short and broad first", "сначала коротко и широко")),
      row("user", { from: 2, lit: 2 }, [blk("tr", "search_result #0 · Refunds › Damaged items · 3 paragraphs"), blk("tr", "search_result #1 · Refunds › Other returns · 2 paragraphs")],
        sr("BM25 over sections; at most 3", "BM25 по разделам; не больше 3")),
      row("assistant", { a: true, from: 3, lit: 3 }, [blk("tu", "search_docs {query: \"damaged item return\"}")],
        sr("then narrower", "потом уже")),
      row("user", { from: 3, lit: 3 }, [blk("tr", "search_result #2 · Refunds › Damaged items"), blk("tr", "search_result #3 · Refunds › Other returns")],
        sr("indices count every search_result in the request", "индексы считают все search_result в запросе")),
      row("assistant", { a: true, from: 4, lit: 4 }, [blk("", "“A refund for a damaged item needs no return…”"), blk("th", "search_result_location · index 0 · blocks 0–1")]),
      row("assistant", { a: true, from: 4, lit: 4 }, [blk("", "“The money goes back … within 5–10 business days…”"), blk("th", "search_result_location · index 0 · blocks 2–3")],
        sr("each claim points to one paragraph", "каждое утверждение указывает на один абзац")),
      row("script", { from: 5, lit: 5 }, [blk("", "[1] Refunds › Damaged items (kb/refunds.md#damaged-items) · [2] …")],
        sr("footnotes from the citations", "сноски из цитат")),
    ],
  },
];

const caps = [
  cap(1, "The question", "Вопрос",
    ["The knowledge base isn’t in the prompt. The agent has a ", code("search_docs"), " tool and a system prompt that says: search before answering, start broad, then narrow."],
    ["Базы знаний в промпте нет. У агента есть инструмент ", code("search_docs"), " и system prompt: искать перед ответом, сначала широко, потом уже."]),
  cap(2, "A broad search", "Широкий поиск",
    ["Claude starts with one word. Your tool ranks the help center’s sections with BM25 — each section indexed together with its “Document › Section” line — and returns at most three as ", code("search_result"), " blocks: a source, a title and one text block per paragraph, citations on."],
    ["Claude начинает с одного слова. Ваш инструмент ранжирует разделы справочного центра по BM25 — каждый раздел индексируется вместе со строкой «Документ › Раздел» — и возвращает не больше трёх блоками ", code("search_result"), ": источник, заголовок и по текстовому блоку на абзац, цитаты включены."]),
  cap(3, "A narrower search", "Поиск поуже",
    ["Having seen what exists, Claude searches with the words of the help center: “damaged item return”. Small, targeted searches keep each result short."],
    ["Увидев, что вообще есть, Claude ищет словами самого справочного центра: «damaged item return». Маленькие точные поиски держат каждый результат коротким."]),
  cap(4, "An answer with citations", "Ответ с цитатами",
    ["Each claim is its own text block with a ", code("search_result_location"), " citation: which search result (counted across the whole request), which paragraphs, the source, the title and the cited text."],
    ["Каждое утверждение — отдельный текстовый блок с цитатой ", code("search_result_location"), ": какой результат поиска (счёт по всему запросу), какие абзацы, источник, заголовок и цитируемый текст."]),
  cap(5, "Footnotes", "Сноски",
    ["The script turns the citations into footnotes with the exact paragraph and its source, so a person can check every sentence."],
    ["Скрипт превращает цитаты в сноски с точным абзацем и его источником, чтобы человек мог проверить каждое предложение."]),
];

const spec = { label: { en: "An agent searches, step by step", ru: "Агент ищет, по шагам" }, speed: 4200, stageClass: "stage", stage, caps };

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, JSON.stringify({ "flow:player1": spec }, null, 1) + "\n");
console.log(`wrote ${OUT}`);
