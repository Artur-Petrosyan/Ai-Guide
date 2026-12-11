// Builds src/content/lessons/hooks/blocks.json: the "how a hook fires" player.
// The rows are messages of the requests from the experiment with example 13's hooks
// (Claude Code 2.1.340, a mock in place of the model), shortened. Run: node scripts/lessons/hooks-blocks.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "../../src/content/lessons/hooks/blocks.json");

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

const stage = [
  {
    t: "div",
    a: { class: "legend" },
    c: [
      { t: "span", c: [{ t: "span", a: { class: "blk tu" }, c: ["tool_use"] }, span({ lang: "ru" }, " вызов Claude"), span({ lang: "en" }, " Claude’s call")] },
      { t: "span", c: [{ t: "span", a: { class: "blk wr" }, c: ["hook"] }, span({ lang: "ru" }, " ответ хука"), span({ lang: "en" }, " the hook’s answer")] },
      { t: "span", c: [{ t: "span", a: { class: "blk th" }, c: ["system"] }, span({ lang: "ru" }, " что добавил Claude Code"), span({ lang: "en" }, " what Claude Code added")] },
    ],
  },
  {
    t: "div",
    a: { class: "msgs fold" },
    c: [
      row("user", { lit: 1 }, [blk("", "Prepare release 2.1.0: set the version to 2.1.0 and turn on the new checkout.",
        "Подготовь релиз 2.1.0: поставь версию 2.1.0 и включи новый checkout.")],
      sr("the request has no list of your hooks", "списка ваших хуков в запросе нет")),
      row("assistant", { a: true, from: 2, lit: 2 }, [blk("tu", "Write .env  \"NEW_CHECKOUT=1\"")]),
      row("hook", { from: 2, lit: 2 }, [blk("sy", "PreToolUse · Write|Edit → protect-files.mjs"), blk("wr", "exit 2")],
        sr("the tool doesn’t run", "инструмент не запускается")),
      row("user", { from: 2, lit: 2 }, [blk("tr", "tool_result is_error: PreToolUse:Write hook error: [node …/protect-files.mjs]: Blocked: .env is protected…")]),
      row("assistant", { a: true, from: 3, lit: 3 }, [blk("tu", "Write config/flags.json  {… \"dark_mode\": true,}")]),
      row("user", { from: 3 }, [blk("tr", "tool_result: The file …/config/flags.json has been updated successfully.")],
        sr("the file is already written", "файл уже записан")),
      row("hook", { from: 3, lit: 3 }, [blk("sy", "PostToolUse · Write|Edit → check-json.mjs"), blk("wr", "{\"decision\": \"block\", \"reason\": \"…not valid JSON…\"}")]),
      row("system", { from: 3, lit: 3 }, [blk("th", "PostToolUse:Write hook blocking error from command: \"node …/check-json.mjs\": …flags.json is not valid JSON…")],
        sr("a system message right after the result", "системное сообщение сразу после результата")),
      row("assistant", { a: true, from: 4, lit: 4 }, [blk("tu", "Write config/flags.json  (fixed)"), blk("tu", "Write config/app.json  \"2.1.0\"")]),
      row("hook", { from: 4, lit: 4 }, [blk("sy", "PostToolUse → check-json.mjs"), blk("pl", "exit 0, no output", "exit 0, вывода нет")],
        sr("silence: nothing reaches the model", "тишина: модели ничего не приходит")),
      row("assistant", { a: true, from: 5, lit: 5 }, [blk("", "Done: version 2.1.0, the new checkout is on.", "Готово: версия 2.1.0, новый checkout включён.")]),
      row("hook", { from: 5, lit: 5 }, [blk("sy", "Stop → release-checks.mjs"), blk("wr", "{\"decision\": \"block\", \"reason\": \"…CHANGELOG.md has no ## 2.1.0 entry…\"}")]),
      row("user", { from: 5, lit: 5 }, [blk("th", "<system-reminder> … Stop hook feedback: Release checks failed: CHANGELOG.md has no \"## 2.1.0\" entry…")],
        sr("the turn isn’t over: Claude keeps working", "ход не закончен: Claude работает дальше")),
      row("assistant", { a: true, from: 6, lit: 6 }, [blk("tu", "Read CHANGELOG.md"), blk("tu", "Edit CHANGELOG.md  + \"## 2.1.0\""), blk("", "Done.", "Готово.")]),
      row("hook", { from: 6, lit: 6 }, [blk("sy", "Stop → release-checks.mjs  stop_hook_active: true"), blk("pl", "checks pass, no output", "проверки прошли, вывода нет")],
        sr("the turn ends", "ход закончен")),
    ],
  },
];

const caps = [
  cap(1, "The request", "Запрос",
    ["Claude Code sends the task. Your hooks aren’t in the request: the system prompt only has a general line saying hooks may intercept tool calls and their output counts as user feedback. Claude learns about a hook only when one answers."],
    ["Claude Code отправляет задачу. Ваших хуков в запросе нет: в system prompt только общая строка о том, что хуки могут перехватывать вызовы инструментов, а их вывод считается обратной связью от пользователя. О конкретном хуке Claude узнаёт, только когда тот ответит."]),
  cap(2, "PreToolUse blocks", "PreToolUse не пускает",
    ["Claude wants to write ", code(".env"), ". Before the call, Claude Code runs ", code("protect-files.mjs"), " with the call’s JSON on stdin. The script exits with 2: the tool doesn’t run, and Claude gets stderr as an error result, with the event, the tool and the command in front."],
    ["Claude хочет записать ", code(".env"), ". До вызова Claude Code запускает ", code("protect-files.mjs"), " и подаёт JSON вызова на stdin. Скрипт выходит с кодом 2: инструмент не запускается, а Claude получает stderr как результат с ошибкой; перед текстом — событие, инструмент и команда."]),
  cap(3, "PostToolUse objects", "PostToolUse возражает",
    ["Claude writes ", code("config/flags.json"), " with a trailing comma. The file is already written: a PostToolUse hook can’t undo that. ", code("check-json.mjs"), " prints ", code("{\"decision\": \"block\"}"), ", and the reason arrives as a system message right after the tool result."],
    ["Claude пишет ", code("config/flags.json"), " с лишней запятой. Файл уже записан: хук PostToolUse это не отменит. ", code("check-json.mjs"), " печатает ", code("{\"decision\": \"block\"}"), ", и причина приходит системным сообщением сразу после результата инструмента."]),
  cap(4, "Silence", "Тишина",
    ["Claude fixes the file and sets the version. The hook finds nothing and exits with 0 and no output: nothing reaches the model, and you see nothing either."],
    ["Claude исправляет файл и ставит версию. Хук ничего не находит и выходит с кодом 0 без вывода: модели ничего не приходит, вы тоже ничего не видите."]),
  cap(5, "Stop sends Claude back", "Stop возвращает к работе",
    ["Claude says it’s done. Before the turn ends, ", code("release-checks.mjs"), " runs: CHANGELOG.md has no 2.1.0 entry. ", code("decision: \"block\""), " puts the reason into a ", code("<system-reminder>"), " message, and Claude keeps working."],
    ["Claude говорит «готово». До конца хода запускается ", code("release-checks.mjs"), ": в CHANGELOG.md нет записи 2.1.0. ", code("decision: \"block\""), " кладёт причину в сообщение ", code("<system-reminder>"), ", и Claude продолжает работу."]),
  cap(6, "The second stop", "Вторая остановка",
    ["Claude adds the entry and stops again. ", code("stop_hook_active"), " is true now: the hook knows it already sent Claude back once. The checks pass, so it says nothing and the turn ends. Had they failed, the hook would warn you with ", code("systemMessage"), " and let Claude stop instead of looping."],
    ["Claude добавляет запись и снова останавливается. Теперь ", code("stop_hook_active"), " равно true: хук знает, что уже один раз вернул Claude к работе. Проверки проходят, хук молчит, ход закончен. Если бы они снова не прошли, хук предупредил бы вас через ", code("systemMessage"), " и отпустил Claude, а не гонял бы его по кругу."]),
];

const spec = {
  label: { en: "A hook at work: PreToolUse, PostToolUse, Stop", ru: "Хуки в работе: PreToolUse, PostToolUse, Stop" },
  speed: 4200,
  stageClass: "stage",
  stage,
  caps,
};

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, JSON.stringify({ "flow:player1": spec }, null, 1) + "\n");
console.log(`wrote ${OUT}`);
