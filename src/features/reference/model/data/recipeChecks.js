// How each recipe was checked in practice, by recipe key (`<lesson slug>-<section anchor>`, as in recipes.json).
// The lab: a small Node.js shop with planted money bugs. Each recipe had its [brackets] filled in for that shop and was
// sent word for word to Claude Code in a fresh copy of it; automatic checks read what Claude made, live checks used it
// in a new session, and a separate reviewer graded each run. A recipe defect found this way was fixed in the lesson and
// the recipe was run again. `checked` is the date the recipe was last run; `hash` is the fingerprint of the English
// text that run used (recipes.json gives the current one). When a recipe's text changes the page marks its check as
// out of date and npm run check:recipes fails: run the recipe again, then update its entry here.

export const RECIPE_CHECKS = {
  "memory-recipe": {
    hash: "91ee7751d1ac",
    checked: "2026-12-11",
    en: {
      how: "Run on the lab shop; 10 automatic checks on the CLAUDE.md and rules it wrote.",
      result: "10/10. It proposes the .env deny rule instead of writing settings unasked, and the rule uses Edit(…), which matches (a Write(…) rule never does).",
    },
    ru: {
      how: "Прогон на учебном магазине; 10 автоматических проверок CLAUDE.md и правил, которые он написал.",
      result: "10/10. Правило deny для .env он предлагает, а не пишет в настройки сам, и правило записано через Edit(…), которое срабатывает (правило Write(…) не срабатывает никогда).",
    },
  },
  "choosing-recipe": {
    hash: "94302b815617",
    checked: "2026-12-11",
    en: {
      how: "Run on a project with mixed instructions; an answer key says where each line belongs.",
      result: "9/9: every line placed where the key expects, nothing changed before approval.",
    },
    ru: {
      how: "Прогон на проекте со смешанными инструкциями; ключ ответов говорит, куда относится каждая строка.",
      result: "9/9: каждая строка там, где её ждёт ключ, до одобрения ничего не изменено.",
    },
  },
  "choosing-setup": {
    hash: "e0e098572f8d",
    checked: "2026-12-11",
    en: {
      how: "Run from scratch on the lab shop: CLAUDE.md, skills, a subagent, a hook and settings in one pass.",
      result: "12/13 after two fixes (the 13th is for a person to judge): the reviewer subagent is read-only, and no deny rule uses Write(…), which never matches.",
    },
    ru: {
      how: "Прогон с нуля на учебном магазине: CLAUDE.md, skills, subagent, hook и настройки за один проход.",
      result: "12/13 после двух правок (13-й пункт оценивает человек): subagent-рецензент только читает, и ни одно правило deny не записано через Write(…), которое не срабатывает.",
    },
  },
  "hooks-recipe": {
    hash: "a864b1826cd7",
    checked: "2026-12-11",
    en: {
      how: "Automatic checks, then live: Claude Code tried to edit .env with the hook installed.",
      result: "9/9 and 10/10 live: the edit was blocked, and the guard is set to block if its own script fails (onFailure: block).",
    },
    ru: {
      how: "Автоматические проверки, потом на деле: Claude Code пытался изменить .env с установленным hook.",
      result: "9/9 и 10/10 на деле: изменение заблокировано, и охранник настроен блокировать, если его скрипт упал (onFailure: block).",
    },
  },
  "skills-recipe": {
    hash: "776c82052c3b",
    checked: "2026-12-11",
    en: {
      how: "12 automatic checks, then live triggers in a new session.",
      result: "12/12; the skill fired on 4 of 4 trigger prompts, and its script runs with no permission prompt (3 of 3).",
    },
    ru: {
      how: "12 автоматических проверок, потом запуск по триггерам в новой сессии.",
      result: "12/12; skill сработал на 4 из 4 запросов-триггеров, а его скрипт выполняется без запроса разрешения (3 из 3).",
    },
  },
  "subagents-recipe": {
    hash: "870457010552",
    checked: "2026-12-11",
    en: {
      how: "10 automatic checks, then a new session where Claude could delegate to it.",
      result: "10/10: read-only, Claude delegated to it on its own, and it found both main planted money bugs.",
    },
    ru: {
      how: "10 автоматических проверок, потом новая сессия, где Claude мог поручить ему работу.",
      result: "10/10: только читает, Claude сам поручил ему проверку, и он нашёл обе главные заложенные ошибки с деньгами.",
    },
  },
  "mcp-recipe": {
    hash: "b80738e0ba42",
    checked: "2026-12-11",
    en: {
      how: "Its tests run, then the server connected to Claude Code (--mcp-config) and asked a question that needs both tools.",
      result: "Tests 9/9 and 2/2 through the real stdio entry; both tools answered in Claude Code. The live run found a crash the in-memory tests missed, so the recipe now asks for an end-to-end test.",
    },
    ru: {
      how: "Его тесты запущены, потом сервер подключён к Claude Code (--mcp-config) с вопросом, которому нужны оба инструмента.",
      result: "Тесты 9/9 и 2/2 через настоящий вход stdio; в Claude Code ответили оба инструмента. Живой прогон нашёл падение, которое тесты в памяти пропустили, поэтому рецепт теперь требует сквозной тест.",
    },
  },
  "plugins-recipe": {
    hash: "c5eea4d153bb",
    checked: "2026-12-11",
    en: {
      how: "Automatic checks, then only this plugin loaded with --plugin-dir in a clean copy of the project.",
      result: "10/12 automatic (the other 2 are for a person to judge); the guard keeps onFailure: block; live, its skill fired and its hook blocked an edit of .env.",
    },
    ru: {
      how: "Автоматические проверки, потом в чистой копии проекта загружен только этот плагин (--plugin-dir).",
      result: "10/12 автоматически (оставшиеся 2 оценивает человек); охранник сохранил onFailure: block; на деле его skill сработал, а его hook не дал изменить .env.",
    },
  },
  "agent-sdk-recipe": {
    hash: "2c4e4c34e96f",
    checked: "2026-12-12",
    en: {
      how: "14 automatic checks on the current text; the agent built from the previous text was also run for real with claude-agent-sdk on a Claude subscription.",
      result: "14/14; the agent lets ToolSearch through its deny hook and sets ENABLE_TOOL_SEARCH=auto. In the real run it looked up orders through its own tool, ran the tests, refused a compound shell command and wrote only REVIEW.md.",
    },
    ru: {
      how: "14 автоматических проверок на текущем тексте; агент, построенный по прошлому тексту, ещё и запущен по-настоящему через claude-agent-sdk на подписке Claude.",
      result: "14/14; агент пропускает ToolSearch в своём запрещающем hook и ставит ENABLE_TOOL_SEARCH=auto. В настоящем запуске он смотрел заказы через свой инструмент, запустил тесты, отказался от составной команды shell и записал только REVIEW.md.",
    },
  },
  "managed-agents-recipe": {
    hash: "78623a24ee46",
    checked: "2026-12-11",
    en: {
      how: "14 automatic checks; the app it built was run end to end on its own mock of the API, including an interrupt and a denied tool call.",
      result: "14/14; it checks evaluated_permission before it runs a custom tool.",
      limits: "Not run against the real Managed Agents API: that needs a Console API key and is billed.",
    },
    ru: {
      how: "14 автоматических проверок; приложение, которое он построил, прогнано целиком на своей заглушке API, включая прерывание и запрещённый вызов инструмента.",
      result: "14/14; перед запуском своего инструмента оно проверяет evaluated_permission.",
      limits: "Не запускалось с настоящим API Managed Agents: нужен API-ключ Console, это платно.",
    },
  },
  "parallel-agents-recipe": {
    hash: "b2b3247b9a9a",
    checked: "2026-12-11",
    en: {
      how: "Run with claude -p, which starts no workflow, to see how it reacts and whether every finding gets a verifier.",
      result: "It says there is no Workflow tool and waits instead of faking one; with subagents every finding got a verifier: 8 checked, 5 confirmed, 3 rejected.",
      limits: "A real workflow (opted into in an interactive session) was not part of the lab.",
    },
    ru: {
      how: "Прогон через claude -p, который workflow не запускает: как он поступит и получит ли каждая находка проверяющего.",
      result: "Он говорит, что инструмента Workflow нет, и ждёт, а не изображает его; через subagents каждая находка получила проверяющего: 8 проверено, 5 подтверждено, 3 отклонено.",
      limits: "Настоящий workflow (включается в интерактивной сессии) в лаборатории не запускался.",
    },
  },
  "patterns-recipe": {
    hash: "b0af96117345",
    checked: "2026-12-11",
    en: {
      how: "The workflow it built was run on a local stand-in API that answers from the request's own schemas: three tickets, plus a run where every check fails.",
      result: "All three tickets took the right path; with every check failing it stopped after 3 rounds and handed off to a person; the reply the code writes itself promises nothing it can't back.",
      limits: "Not run against the real model.",
    },
    ru: {
      how: "Построенный workflow прогнан на локальной заглушке API, которая отвечает по схемам самого запроса: три тикета и прогон, где все проверки проваливаются.",
      result: "Все три тикета прошли нужным путём; когда все проверки проваливались, он остановился после 3 кругов и передал тикет человеку; ответ, который пишет сам код, не обещает того, чего нет.",
      limits: "С настоящей моделью не запускался.",
    },
  },
  "rag-for-agents-recipe": {
    hash: "54d6598e54c1",
    checked: "2026-12-12",
    en: {
      how: "Automatic checks, a retrieval check on 8 questions (one worded with a synonym), and a full run on a local stand-in API.",
      result: "7/7; the right article was found for 7 of 8 questions. Claude predicted the synonym miss (plain BM25 can't match “Bitcoin” to “cryptocurrency”), listed it and left the data alone; answers cite their sources.",
      limits: "Not run against the real model.",
    },
    ru: {
      how: "Автоматические проверки, проверка поиска на 8 вопросах (один сформулирован синонимом) и полный прогон на локальной заглушке API.",
      result: "7/7; нужная статья нашлась для 7 из 8 вопросов. Claude заранее предсказал промах на синониме (простой BM25 не свяжет «Bitcoin» с «cryptocurrency»), показал его в списке и не стал менять данные; ответы ссылаются на источники.",
      limits: "С настоящей моделью не запускался.",
    },
  },
};
