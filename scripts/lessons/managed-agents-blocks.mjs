// Builds src/content/lessons/managed-agents/blocks.json: the "a session, step by step" player.
// The rows are the requests and events of example 14 against the mock (shortened).
// Run: node scripts/lessons/managed-agents-blocks.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "../../src/content/lessons/managed-agents/blocks.json");

const span = (a, c) => ({ t: "span", a, c: [c] });
const both = (cls, en, ru) => (ru == null ? [span({ class: cls }, en)] : [span({ class: cls, lang: "ru" }, ru), span({ class: cls, lang: "en" }, en)]);
const blk = (kind, en, ru) => both(`blk ${kind}`.trim(), en, ru);
const sr = (en, ru) => both("sr", en, ru);
const row = (role, { a = false, from, to, lit }, blocks, note = []) => ({
  t: "div",
  a: { class: a ? "msg a" : "msg", ...(from ? { "data-from": String(from) } : {}), ...(to ? { "data-to": String(to) } : {}), ...(lit ? { "data-lit": String(lit) } : {}) },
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
      legendItem("sy", "you", "your app, your machine", "ваша программа, ваша машина"),
      legendItem("tu", "agent", "the agent on Anthropic’s side", "агент на стороне Anthropic"),
      legendItem("tr", "sandbox", "the cloud sandbox", "облачная песочница"),
      legendItem("th", "session", "session status", "статус сессии"),
    ],
  },
  {
    t: "div",
    a: { class: "msgs fold" },
    c: [
      row("you", { lit: 1 }, [blk("sy", "POST /v1/agents  “Orders analyst”, claude-opus-5-5, toolset + get_orders"), blk("sy", "→ agent_…  version 1")],
        sr("once; then reused by id", "один раз; дальше — по id")),
      row("you", { lit: 1 }, [blk("sy", "POST /v1/environments  cloud, networking limited"), blk("sy", "→ env_…")]),
      row("you", { from: 2, lit: 2 }, [blk("sy", "POST /v1/sessions  agent + environment_id"), blk("sy", "→ sesn_…")]),
      row("you", { from: 2, lit: 2 }, [blk("sy", "GET …/events/stream"), blk("sy", "POST …/events  user.message")],
        sr("the stream first: it gets only later events", "сначала поток: он получает только последующие события")),
      row("session", { from: 3, lit: 3 }, [blk("th", "session.status_running")]),
      row("agent", { a: true, from: 3, lit: 3 }, [blk("", "agent.message: I will get the orders from your system first.", "agent.message: Сначала возьму заказы из вашей системы.")]),
      row("agent", { a: true, from: 3, lit: 3 }, [blk("tu", "agent.custom_tool_use  get_orders {}  evaluated_permission: allow")]),
      row("session", { from: 3, lit: 3 }, [blk("th", "session.status_idle  stop_reason: requires_action")],
        sr("waits for you; runtime isn’t billed while idle", "ждёт вас; пока idle, время не оплачивается")),
      row("you", { from: 4, lit: 4 }, [blk("sy", "get_orders() → orders.csv, 1,613 chars"), blk("sy", "POST …/events  user.custom_tool_result")],
        sr("runs on your machine", "выполняется на вашей машине")),
      row("agent", { a: true, from: 5, lit: 5 }, [blk("tu", "agent.tool_use  write /workspace/orders.csv"), blk("tu", "agent.tool_use  bash python3 -c …")]),
      row("sandbox", { from: 5, lit: 5 }, [blk("tr", "agent.tool_result  File created…"), blk("tr", "agent.tool_result  Coffee: 326250 (47%) …")]),
      row("agent", { a: true, from: 5, lit: 5 }, [blk("", "agent.message: 54 orders, revenue 701,430… The top product is Coffee.", "agent.message: 54 заказа, выручка 701 430… Лучший товар — Coffee.")]),
      row("session", { from: 5, lit: 5 }, [blk("th", "session.status_idle  stop_reason: end_turn")]),
      row("you", { from: 6, lit: 6 }, [blk("sy", "GET /v1/sessions/sesn_…  usage: tokens, active_seconds, list_cost"), blk("sy", "DELETE /v1/sessions/sesn_…")],
        sr("events and the sandbox go with it", "вместе с ней удаляются события и песочница")),
    ],
  },
];

const caps = [
  cap(1, "Once: an agent and an environment", "Один раз: агент и среда",
    ["The agent is the configuration: model, system prompt, tools. The environment says where sessions run: here a cloud sandbox with limited networking. Both are created once and reused by ID; ", code("ant apply"), " does the same from files."],
    ["Агент — это конфигурация: модель, system prompt, инструменты. Среда — где выполняются сессии: здесь облачная песочница с ограниченной сетью. Оба создаются один раз и дальше используются по ID; ", code("ant apply"), " делает то же из файлов."]),
  cap(2, "A session and its stream", "Сессия и её поток",
    ["A session is a running instance of the agent in the environment, with its own sandbox. Open the event stream before you send the message: a stream delivers only the events emitted after it opens."],
    ["Сессия — работающий экземпляр агента в среде, со своей песочницей. Откройте поток событий до того, как отправите сообщение: поток доставляет только события, возникшие после его открытия."]),
  cap(3, "The agent asks for your tool", "Агент просит ваш инструмент",
    ["The loop runs on Anthropic’s side. The agent needs data only you have, so it calls the custom tool ", code("get_orders"), ". The session goes ", code("idle"), " with ", code("requires_action"), ": it waits for you."],
    ["Цикл работает на стороне Anthropic. Агенту нужны данные, которые есть только у вас, и он вызывает свой инструмент ", code("get_orders"), ". Сессия переходит в ", code("idle"), " с причиной ", code("requires_action"), ": она ждёт вас."]),
  cap(4, "Your code answers", "Ваш код отвечает",
    ["Your script runs the tool on your machine and sends ", code("user.custom_tool_result"), " with the call’s event ID. The sandbox never had a copy of the file: it gets only what the tool returns."],
    ["Ваш скрипт выполняет инструмент на вашей машине и отправляет ", code("user.custom_tool_result"), " с ID события вызова. Копии файла в песочнице не было: она получает только то, что вернул инструмент."]),
  cap(5, "The sandbox does the work", "Работа в песочнице",
    ["The agent writes the CSV into its sandbox and runs Python over it with the prebuilt tools. These calls run on Anthropic’s side; your app only sees the events. Then the answer, and ", code("idle"), " with ", code("end_turn"), "."],
    ["Агент записывает CSV в свою песочницу и запускает на нём Python встроенными инструментами. Эти вызовы выполняются на стороне Anthropic; ваша программа видит только события. Затем ответ и ", code("idle"), " с причиной ", code("end_turn"), "."]),
  cap(6, "Cost and cleanup", "Цена и уборка",
    ["The session’s ", code("usage"), " has the tokens, the seconds it was running and the list cost. Delete the session when you’re done: transcripts stay until you delete them, and deleting removes its events and sandbox."],
    ["В ", code("usage"), " сессии — токены, секунды в статусе running и цена по прайсу. Когда закончили, удалите сессию: переписка хранится, пока вы её не удалите, а удаление убирает её события и песочницу."]),
];

const spec = { label: { en: "A Managed Agents session, step by step", ru: "Сессия Managed Agents по шагам" }, speed: 4200, stageClass: "stage", stage, caps };

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, JSON.stringify({ "flow:player1": spec }, null, 1) + "\n");
console.log(`wrote ${OUT}`);
