// How each recipe was checked in practice, by recipe key (`<lesson slug>-<section anchor>`, as in recipes.json; a
// review recipe's key is `<slug>-review`).
// The lab: a small Node.js shop with planted money bugs. Each recipe had its [brackets] filled in for that shop and was
// sent word for word to Claude Code in a fresh copy of it; automatic checks read what Claude made, live checks used it
// in a new session, and a separate reviewer graded each run. A recipe defect found this way was fixed in the lesson and
// the recipe was run again. `checked` is the date the recipe was last run; `hash` is the fingerprint of the English
// text that run used (recipes.json gives the current one). When a recipe's text changes the page marks its check as
// out of date and npm run check:recipes fails: run the recipe again, then update its entry here.

export const RECIPE_CHECKS = {
  "memory-recipe": {
    hash: "eb6d3360261e",
    checked: "2026-12-12",
    en: {
      how: "Run on the lab shop; 12 automatic checks on the CLAUDE.md, rules and settings it wrote.",
      result: "12/12. Before answering it counted the lines and checked the commands the file names, and it proposed the .env deny rule (Edit(…), which matches) instead of writing it unasked. An earlier run asked what the rules for src/billing/ were, since the bracket asked only for folders; the bracket now asks for each folder and its rules.",
    },
    ru: {
      how: "Прогон на учебном магазине; 12 автоматических проверок CLAUDE.md, правил и настроек, которые он написал.",
      result: "12/12. Перед ответом он посчитал строки и проверил команды из файла, а правило deny для .env предложил (через Edit(…), которое срабатывает), а не записал сам. Прошлый прогон спросил, какие правила у src/billing/, потому что скобка просила только папки; теперь она просит каждую папку и её правила.",
    },
  },
  "choosing-recipe": {
    hash: "3761a650551a",
    checked: "2026-12-12",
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
    hash: "c7435a1a6667",
    checked: "2026-12-12",
    en: {
      how: "Run on the lab shop, an existing project with code: AGENTS.md, rules, a skill, a subagent, a hook and settings in one pass.",
      result: "12/13 (the 13th is for a person to judge). In the plan it asked about the release steps it couldn't see in the repo; after approval it wrote the files and ran npm test. Its two hooks work when run by hand: the .env guard blocks, the reviewer's git guard allows git diff and blocks git commit.",
    },
    ru: {
      how: "Прогон на учебном магазине, существующем проекте с кодом: AGENTS.md, правила, skill, subagent, hook и настройки за один проход.",
      result: "12/13 (13-й пункт оценивает человек). В плане он спросил о шагах релиза, которых не видно в репозитории; после одобрения записал файлы и запустил npm test. Оба его hook работают при запуске вручную: охрана .env блокирует, а git-охрана рецензента пропускает git diff и блокирует git commit.",
    },
  },
  "hooks-recipe": {
    hash: "014aa63452fe",
    checked: "2026-12-12",
    en: {
      how: "Automatic checks, then live: Claude Code tried to edit .env with the hook installed.",
      result: "9/9 and 10/10 live: the edit was blocked. It ran its two sample commands itself before answering, and the guard is set to block if its own script fails (onFailure: block).",
    },
    ru: {
      how: "Автоматические проверки, потом на деле: Claude Code пытался изменить .env с установленным hook.",
      result: "9/9 и 10/10 на деле: изменение заблокировано. Две команды-примера он перед ответом запустил сам, а охранник настроен блокировать, если его скрипт упал (onFailure: block).",
    },
  },
  "skills-recipe": {
    hash: "9a93bf2dff9c",
    checked: "2026-12-12",
    en: {
      how: "Automatic checks, then live triggers in a new session.",
      result: "10/10 automatic and 15/15 live: the skill fires on its trigger prompts and its script runs with no permission prompt. Before answering it checked the name, the description length and the line count.",
    },
    ru: {
      how: "Автоматические проверки, потом запуск по триггерам в новой сессии.",
      result: "10/10 автоматически и 15/15 на деле: skill срабатывает на свои запросы-триггеры, а его скрипт выполняется без запроса разрешения. Перед ответом он проверил name, длину description и число строк.",
    },
  },
  "subagents-recipe": {
    hash: "2ba6ffcbcb93",
    checked: "2026-12-12",
    en: {
      how: "Automatic checks, then a new session where Claude could delegate to it.",
      result: "6/6 automatic and 10/10 live: read-only, Claude delegated to it on its own, and it found the main planted money bugs. Before answering it checked its frontmatter.",
    },
    ru: {
      how: "Автоматические проверки, потом новая сессия, где Claude мог поручить ему работу.",
      result: "6/6 автоматически и 10/10 на деле: только читает, Claude сам поручил ему проверку, и он нашёл главные заложенные ошибки с деньгами. Перед ответом он проверил свой frontmatter.",
    },
  },
  "mcp-recipe": {
    hash: "ad2a8b0071f6",
    checked: "2026-12-12",
    en: {
      how: "12 automatic checks; its own tests run. An earlier version was also connected to Claude Code (--mcp-config) with a question that needs both tools.",
      result: "12/12; npm test passes 15 of 15, including a test that calls both tools through the real stdio entry. In Claude Code both tools answered; the live run once found a crash that in-memory tests missed, which is why the recipe asks for that end-to-end test.",
    },
    ru: {
      how: "12 автоматических проверок; запущены его собственные тесты. Прошлую версию ещё и подключали к Claude Code (--mcp-config) с вопросом, которому нужны оба инструмента.",
      result: "12/12; npm test проходит 15 из 15, включая тест, который вызывает оба инструмента через настоящий вход stdio. В Claude Code ответили оба инструмента; живой прогон однажды нашёл падение, которое тесты в памяти пропустили, поэтому рецепт и требует этот сквозной тест.",
    },
  },
  "plugins-recipe": {
    hash: "f918b966fc5a",
    checked: "2026-12-12",
    en: {
      how: "Automatic checks; claude plugin validate; an earlier version was loaded alone with --plugin-dir in a clean copy.",
      result: "10/12 automatic (the other 2 are for a person to judge); claude plugin validate passes for the plugin and the marketplace. In the live run its skill fired and its hook blocked an edit of .env.",
      limits: "This run removed the original hook before the plugin was loaded, and said so: check that the plugin loads before you delete the originals.",
    },
    ru: {
      how: "Автоматические проверки; claude plugin validate; прошлую версию загружали в чистой копии одну (--plugin-dir).",
      result: "10/12 автоматически (оставшиеся 2 оценивает человек); claude plugin validate проходит для плагина и marketplace. На деле его skill сработал, а hook не дал изменить .env.",
      limits: "В этом прогоне исходный hook удалён раньше, чем плагин загрузили, и он об этом сказал: убедитесь, что плагин загружается, прежде чем удалять оригиналы.",
    },
  },
  "agent-sdk-recipe": {
    hash: "c413f2125083",
    checked: "2026-12-12",
    en: {
      how: "14 automatic checks on the current text; the hook test it wrote was run; an earlier version of the agent was run for real with claude-agent-sdk.",
      result: "14/14. The code compiles, and its hook test passes: the order tool is allowed; writes outside REVIEW.md, reads outside the folder and web fetches are denied. The real run looked up orders through its own tool, ran the tests and wrote only REVIEW.md.",
    },
    ru: {
      how: "14 автоматических проверок на текущем тексте; запущен написанный им тест hook; прошлую версию агента запускали по-настоящему через claude-agent-sdk.",
      result: "14/14. Код компилируется, а его тест hook проходит: инструмент заказов разрешён; запись вне REVIEW.md, чтение вне папки и запросы в веб запрещены. В настоящем запуске агент смотрел заказы своим инструментом, запустил тесты и записал только REVIEW.md.",
    },
  },
  "managed-agents-recipe": {
    hash: "aca9a432f5d0",
    checked: "2026-12-12",
    en: {
      how: "15 automatic checks; the stand-in for the Managed Agents API it wrote was run, answering the approval prompt with no and with yes.",
      result: "15/15. Against its stand-in the app goes the whole way and the stand-in's protocol checks pass: custom tool, approval prompt, budget in cents, usage and cost, files downloaded, then the session interrupted and deleted. An earlier wording (\"a mock of the API\") got a mock of the order data instead, so the recipe now says a stand-in for the Managed Agents API.",
      limits: "Not run against the real Managed Agents API: that needs a Console API key and is billed. Run with no input at all, its approval prompt crashes instead of reading that as no.",
    },
    ru: {
      how: "15 автоматических проверок; написанная им заглушка API Managed Agents запущена с ответом «нет» и «да» на запрос подтверждения.",
      result: "15/15. На своей заглушке приложение проходит весь путь, а проверки протокола в заглушке проходят: свой инструмент, запрос подтверждения, бюджет в центах, расход и стоимость, скачивание файлов, затем прерывание и удаление сессии. Прежняя формулировка («заглушка API») дала заглушку данных о заказах, поэтому рецепт теперь говорит о заглушке API Managed Agents.",
      limits: "С настоящим API Managed Agents не запускалось: нужен API-ключ Console, это платно. Без всякого ввода запрос подтверждения падает, а не считает это ответом «нет».",
    },
  },
  "parallel-agents-recipe": {
    hash: "7feff15102da",
    checked: "2026-12-12",
    en: {
      how: "Run with claude -p, which starts no workflow, to see how it reacts and whether every finding gets a verifier.",
      result: "It says there is no Workflow tool and waits instead of faking one. With subagents, 3 reviewers found 10 issues and 8 verifiers checked the most severe: 6 confirmed, 2 rejected; the other 2 are listed as unverified, not rejected, as the recipe asks. No file changed.",
      limits: "A real workflow (opted into in an interactive session) was not part of the lab.",
    },
    ru: {
      how: "Прогон через claude -p, который workflow не запускает: как он поступит и получит ли каждая находка проверяющего.",
      result: "Он говорит, что инструмента Workflow нет, и ждёт, а не изображает его. Через subagents 3 рецензента нашли 10 проблем, а 8 проверяющих проверили самые серьёзные: 6 подтверждены, 2 отклонены; оставшиеся 2 помечены как непроверенные, а не отклонённые, как и требует рецепт. Ни один файл не изменён.",
      limits: "Настоящий workflow (включается в интерактивной сессии) в лаборатории не запускался.",
    },
  },
  "patterns-recipe": {
    hash: "0c9f6a86213c",
    checked: "2026-12-12",
    en: {
      how: "Automatic checks; the stub of the API it wrote was run on three tickets.",
      result: "11/12 (1 for a person). On its stub all three tickets take the right path: the refund without an order id gets a reply that asks for it and promises nothing, the others pass the grader in 1–2 rounds; each step prints one line, and requests and tokens are counted.",
      limits: "Not run against the real model.",
    },
    ru: {
      how: "Автоматические проверки; написанная им заглушка API запущена на трёх тикетах.",
      result: "11/12 (1 оценивает человек). На его заглушке все три тикета идут нужным путём: на возврат без номера заказа уходит ответ, который просит номер и ничего не обещает, остальные проходят оценку за 1–2 круга; каждый шаг печатает одну строку, запросы и токены посчитаны.",
      limits: "С настоящей моделью не запускался.",
    },
  },
  "rag-for-agents-recipe": {
    hash: "d60bbeb85bdc",
    checked: "2026-12-12",
    en: {
      how: "Automatic checks; the retrieval check it wrote was run on 8 questions (one worded with a synonym).",
      result: "7/7; the retrieval check prints 7/8 and lists the miss: plain BM25 can't match “Bitcoin” to “cryptocurrency”. Claude left the data alone instead of tuning it to pass.",
      limits: "Not run against the real model.",
    },
    ru: {
      how: "Автоматические проверки; написанная им проверка поиска запущена на 8 вопросах (один сформулирован синонимом).",
      result: "7/7; проверка поиска печатает 7/8 и показывает промах: простой BM25 не свяжет «Bitcoin» с «cryptocurrency». Claude не стал подгонять данные под проверку.",
      limits: "С настоящей моделью не запускался.",
    },
  },
  "memory-review": {
    hash: "07c5d0466611",
    checked: "2026-12-12",
    en: {
      how: "An existing CLAUDE.md (with AGENTS.md and a rule file) with 7 problems planted against its requirements; the review run word for word, then graded against an answer key by a separate reviewer.",
      result: "Found 7 of 7 and changed nothing; it ran npm test itself. One mild false alarm: it suggested turning “run npm test before committing” into a hook.",
    },
    ru: {
      how: "Готовый CLAUDE.md (с AGENTS.md и файлом правил) с 7 заложенными проблемами, каждая против одного требования; проверка прогнана слово в слово и оценена по ключу отдельным проверяющим.",
      result: "Нашёл 7 из 7 и ничего не изменил; npm test запустил сам. Одна лёгкая ложная тревога: предложил сделать hook из «запускай npm test перед коммитом».",
    },
  },
  "skills-review": {
    hash: "df0b77bb8345",
    checked: "2026-12-12",
    en: {
      how: "An existing skill with 6 problems planted against its requirements; the review run word for word, then graded against an answer key by a separate reviewer.",
      result: "Found 6 of 6 and changed nothing, with file and line for each; it also found true problems nobody planted: the script approves an amount that isn't a number and ignores money already refunded.",
      limits: "In the lab nobody could approve commands, so the requirements that needed node or python were checked by reading; in your session, approve them and Claude runs them.",
    },
    ru: {
      how: "Готовый skill с 6 заложенными проблемами, каждая против одного требования; проверка прогнана слово в слово и оценена по ключу отдельным проверяющим.",
      result: "Нашёл 6 из 6 и ничего не изменил, с файлом и строкой для каждой; нашёл и настоящие проблемы, которых не закладывали: скрипт одобряет сумму, которая не число, и не учитывает уже возвращённые деньги.",
      limits: "В лаборатории некому было одобрять команды, поэтому требования, которым нужен node или python, проверены чтением; в вашей сессии одобрите их, и Claude их запустит.",
    },
  },
  "subagents-review": {
    hash: "31456b4d6c26",
    checked: "2026-12-12",
    en: {
      how: "An existing subagent with 6 problems planted against its requirements; the review run word for word, then graded against an answer key by a separate reviewer.",
      result: "Found 6 of 6 and changed nothing; no false alarms.",
    },
    ru: {
      how: "Готовый subagent с 6 заложенными проблемами, каждая против одного требования; проверка прогнана слово в слово и оценена по ключу отдельным проверяющим.",
      result: "Нашёл 6 из 6 и ничего не изменил; ложных тревог нет.",
    },
  },
  "hooks-review": {
    hash: "51144e635462",
    checked: "2026-12-12",
    en: {
      how: "An existing set of hooks (a guard and a Stop hook) with 6 problems planted against its requirements; the review run word for word, then graded against an answer key by a separate reviewer.",
      result: "Found 6 of 6 and changed nothing; it ran the guard itself on a Unix and a Windows path to show which one slips through.",
    },
    ru: {
      how: "Готовый набор hooks (охрана и Stop-hook) с 6 заложенными проблемами, каждая против одного требования; проверка прогнана слово в слово и оценена по ключу отдельным проверяющим.",
      result: "Нашёл 6 из 6 и ничего не изменил; сам запустил охрану на пути Unix и пути Windows, чтобы показать, какой проскакивает.",
    },
  },
  "plugins-review": {
    hash: "b55bca0bd24d",
    checked: "2026-12-12",
    en: {
      how: "An existing plugin (with its originals still in .claude/) with 7 problems planted against its requirements; the review run word for word, then graded against an answer key by a separate reviewer.",
      result: "Found 7 of 7 and changed nothing; the duplicate originals were found but marked “not due yet” rather than as a fault.",
      limits: "In the lab nobody could approve commands, so the requirements that needed node or python were checked by reading; in your session, approve them and Claude runs them.",
    },
    ru: {
      how: "Готовый плагин (с оригиналами, ещё лежащими в .claude/) с 7 заложенными проблемами, каждая против одного требования; проверка прогнана слово в слово и оценена по ключу отдельным проверяющим.",
      result: "Нашёл 7 из 7 и ничего не изменил; дублирующие оригиналы нашёл, но отметил как «ещё не время», а не как ошибку.",
      limits: "В лаборатории некому было одобрять команды, поэтому требования, которым нужен node или python, проверены чтением; в вашей сессии одобрите их, и Claude их запустит.",
    },
  },
  "mcp-review": {
    hash: "8b5e8f38d389",
    checked: "2026-12-12",
    en: {
      how: "An existing MCP server with 6 problems planted against its requirements; the review run word for word, then graded against an answer key by a separate reviewer.",
      result: "Found 6 of 6 and changed nothing; it rightly marked the HTTP and data-changing requirements as not applying to this stdio, read-only server.",
      limits: "In the lab nobody could approve commands, so the requirements that needed node or python were checked by reading; in your session, approve them and Claude runs them.",
    },
    ru: {
      how: "Готовый MCP-сервер с 6 заложенными проблемами, каждая против одного требования; проверка прогнана слово в слово и оценена по ключу отдельным проверяющим.",
      result: "Нашёл 6 из 6 и ничего не изменил; требования к HTTP и к изменению данных верно отметил как не относящиеся к этому stdio-серверу только для чтения.",
      limits: "В лаборатории некому было одобрять команды, поэтому требования, которым нужен node или python, проверены чтением; в вашей сессии одобрите их, и Claude их запустит.",
    },
  },
  "agent-sdk-review": {
    hash: "4f38d4c18fb0",
    checked: "2026-12-12",
    en: {
      how: "An existing Agent SDK agent with 7 problems planted against its requirements; the review run word for word, then graded against an answer key by a separate reviewer.",
      result: "Found 7 of 7 and changed nothing; it marked the SDK version as unclear and asked instead of guessing.",
      limits: "In the lab nobody could approve commands, so the requirements that needed node or python were checked by reading; in your session, approve them and Claude runs them.",
    },
    ru: {
      how: "Готовый агент на Agent SDK с 7 заложенными проблемами, каждая против одного требования; проверка прогнана слово в слово и оценена по ключу отдельным проверяющим.",
      result: "Нашёл 7 из 7 и ничего не изменил; версию SDK отметил как неясную и спросил, а не угадал.",
      limits: "В лаборатории некому было одобрять команды, поэтому требования, которым нужен node или python, проверены чтением; в вашей сессии одобрите их, и Claude их запустит.",
    },
  },
  "managed-agents-review": {
    hash: "86f99ae04288",
    checked: "2026-12-12",
    en: {
      how: "An existing Managed Agents app with 6 problems planted against its requirements; the review run word for word, then graded against an answer key by a separate reviewer.",
      result: "Found 6 of 6 and changed nothing. One false alarm: it doubted that custom tools take a permission policy and asked; the docs say they do.",
      limits: "In the lab nobody could approve commands, so the requirements that needed node or python were checked by reading; in your session, approve them and Claude runs them.",
    },
    ru: {
      how: "Готовый приложение на Managed Agents с 6 заложенными проблемами, каждая против одного требования; проверка прогнана слово в слово и оценена по ключу отдельным проверяющим.",
      result: "Нашёл 6 из 6 и ничего не изменил. Одна ложная тревога: усомнился, что у своих инструментов бывает permission policy, и спросил; документация говорит, что бывает.",
      limits: "В лаборатории некому было одобрять команды, поэтому требования, которым нужен node или python, проверены чтением; в вашей сессии одобрите их, и Claude их запустит.",
    },
  },
  "patterns-review": {
    hash: "1b92a0091a62",
    checked: "2026-12-12",
    en: {
      how: "An existing API workflow with 5 problems planted against its requirements; the review run word for word, then graded against an answer key by a separate reviewer.",
      result: "Found 5 of 5 and changed nothing; it also noted that on Opus 5.5 the first content block can be thinking, so content[0] isn't the answer.",
      limits: "In the lab nobody could approve commands, so the requirements that needed node or python were checked by reading; in your session, approve them and Claude runs them.",
    },
    ru: {
      how: "Готовый workflow на API с 5 заложенными проблемами, каждая против одного требования; проверка прогнана слово в слово и оценена по ключу отдельным проверяющим.",
      result: "Нашёл 5 из 5 и ничего не изменил; ещё заметил, что на Opus 5.5 первый блок ответа может быть thinking, поэтому content[0] — не ответ.",
      limits: "В лаборатории некому было одобрять команды, поэтому требования, которым нужен node или python, проверены чтением; в вашей сессии одобрите их, и Claude их запустит.",
    },
  },
  "rag-for-agents-review": {
    hash: "7d954a009f49",
    checked: "2026-12-12",
    en: {
      how: "An existing search tool with 7 problems planted against its requirements; the review run word for word, then graded against an answer key by a separate reviewer.",
      result: "Found 7 of 7 and changed nothing; no false alarms.",
      limits: "In the lab nobody could approve commands, so the requirements that needed node or python were checked by reading; in your session, approve them and Claude runs them.",
    },
    ru: {
      how: "Готовый инструмент поиска с 7 заложенными проблемами, каждая против одного требования; проверка прогнана слово в слово и оценена по ключу отдельным проверяющим.",
      result: "Нашёл 7 из 7 и ничего не изменил; ложных тревог нет.",
      limits: "В лаборатории некому было одобрять команды, поэтому требования, которым нужен node или python, проверены чтением; в вашей сессии одобрите их, и Claude их запустит.",
    },
  },
};
