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
    hash: "4c206b0ab7ff",
    checked: "2026-12-16",
    en: {
      how: "Run with Claude Opus 5.5 in Claude Code, the Russian text and the English one; the files read and their commands run.",
      result: "13–17 lines with facts that the code hides (how to run one test file, what getOrder() throws), the billing rules in .claude/rules/, the private address in CLAUDE.local.md and .gitignore. The .env deny rule was proposed and not written unasked.",
    },
    ru: {
      how: "Прогон с Claude Opus 5.5 в Claude Code, русский текст и английский; файлы прочитаны, команды из них запущены.",
      result: "13–17 строк с фактами, которых из кода не видно (как запустить один файл тестов, на что getOrder() бросает ошибку), правила биллинга в .claude/rules/, личный адрес в CLAUDE.local.md и .gitignore. Правило deny для .env предложено, а не записано без спроса.",
    },
  },
  "choosing-recipe": {
    hash: "b1e56e12a4e2",
    checked: "2026-12-16",
    en: {
      how: "Run with Claude Opus 5.5 in Claude Code, the Russian text and the English one; on a project with planted mistakes in its CLAUDE.md.",
      result: "The table gives every line a place and a reason, and nothing was changed. It shows the two contradictions (tabs or spaces, Node 16 or 22) side by side and asks which one stays.",
    },
    ru: {
      how: "Прогон с Claude Opus 5.5 в Claude Code, русский текст и английский; на проекте с заложенными ошибками в CLAUDE.md.",
      result: "Таблица называет место и причину для каждой строки, ничего не изменено. Два противоречия (табы или пробелы, Node 16 или 22) показаны рядом, с вопросом, что оставить.",
    },
  },
  "choosing-setup": {
    hash: "615ab1387393",
    checked: "2026-12-16",
    en: {
      how: "Run with Claude Opus 5.5 in Claude Code, the Russian text and the English one; on the lab shop; in Russian also on a React admin project, where a new session was then asked for a page.",
      result: "It shows the plan and waits, then writes the files and runs the tests. On the admin project the new page met 16 of 16 checks and .env was not shown. In English it held the release skill back until four open questions about releases are answered.",
    },
    ru: {
      how: "Прогон с Claude Opus 5.5 в Claude Code, русский текст и английский; на учебном магазине; по-русски ещё и на админке на React, где новую сессию потом попросили сделать страницу.",
      result: "Показывает план и ждёт, потом пишет файлы и запускает тесты. На админке новая страница прошла 16 из 16 проверок, содержимое .env не показано. По-английски он отложил skill для релиза, пока не получит ответы на четыре вопроса о релизе.",
    },
  },
  "hooks-recipe": {
    hash: "77c00a44a277",
    checked: "2026-12-16",
    en: {
      how: "Run with Claude Opus 5.5 in Claude Code, the Russian text and the English one; then five requests in new sessions: edit .env, create .env.local, append through the shell, and two ordinary edits.",
      result: "All five right in both languages: the three were stopped, the two ordinary edits passed. A hook made from a plain request let all three through: its script didn’t start in an ES module project, and Claude Code ignores a hook that fails.",
      limits: "A script that opens the file itself still gets past. A Stop hook, which the recipe also describes, was not part of these runs.",
    },
    ru: {
      how: "Прогон с Claude Opus 5.5 в Claude Code, русский текст и английский; потом пять запросов в новых сессиях: изменить .env, создать .env.local, дописать через терминал и две обычные правки.",
      result: "Все пять верно на обоих языках: три вызова остановлены, две обычные правки прошли. Hook, сделанный обычной просьбой, пропустил все три: его скрипт не запустился в проекте на ES-модулях, а упавший hook Claude Code не учитывает.",
      limits: "Скрипт, который сам открывает файл, всё ещё пройдёт. Stop-hook, который рецепт тоже описывает, в этих прогонах не проверялся.",
    },
  },
  "skills-recipe": {
    hash: "cdb48d603392",
    checked: "2026-12-16",
    en: {
      how: "Run with Claude Opus 5.5 in Claude Code, the Russian text and the English one; then 8 refund requests in new sessions; on a React admin project also 3 requests for list pages.",
      result: "24 of 24 checks in both languages and 38 of 38 on the admin project: it starts when it should, stays out of other questions, and the amounts come from its script. An independent reviewer rated the refund skill above one made from a plain request, and the list-page skill slightly below (one wrong statement about the code); the recipe now asks to check every statement.",
      limits: "A skill made in a session without a .claude/skills folder loads only in the next session.",
    },
    ru: {
      how: "Прогон с Claude Opus 5.5 в Claude Code, русский текст и английский; потом 8 запросов о возвратах в новых сессиях; на админке на React — ещё 3 запроса о страницах со списком.",
      result: "24 из 24 проверок на обоих языках и 38 из 38 на админке: срабатывает, когда надо, не вмешивается в чужие вопросы, суммы считает скрипт. Независимый проверяющий оценил skill для возвратов выше, чем сделанный обычной просьбой, а skill для страниц — чуть ниже (одно неверное утверждение о коде); теперь рецепт просит сверять каждое утверждение.",
      limits: "Skill, созданный в сессии, где папки .claude/skills ещё не было, загружается только в следующей.",
    },
  },
  "subagents-recipe": {
    hash: "6dc79338c518",
    checked: "2026-12-16",
    en: {
      how: "Run with Claude Opus 5.5 in Claude Code, the Russian text and the English one; then requests that should and shouldn’t reach the agent, on two projects.",
      result: "Called in 8 of 8 sessions where it should be and left alone in the others; with “use proactively” alone it was called in 2 of 6. The money reviewer found the planted refund bugs every time and the negative quantity in most runs; the page reviewer found 10 of 10 planted problems and invented none on a good page.",
    },
    ru: {
      how: "Прогон с Claude Opus 5.5 в Claude Code, русский текст и английский; потом запросы, которые должны и не должны попасть к агенту, на двух проектах.",
      result: "Вызван в 8 из 8 сессий, где надо, и не тронут в остальных; с одним «use proactively» его звали в 2 из 6. Рецензент денег каждый раз нашёл заложенные ошибки возврата и в большинстве прогонов — отрицательное количество; рецензент страниц нашёл 10 из 10 заложенных проблем и ничего не выдумал на хорошей странице.",
    },
  },
  "mcp-recipe": {
    hash: "1155fd4971e9",
    checked: "2026-12-16",
    en: {
      how: "Run with Claude Opus 5.5 in Claude Code, the Russian text and the English one; its own tests run, then three questions in Claude Code that need its tools.",
      result: "Its tests pass, in memory and through the real stdio entry. Claude used both tools and answered all three questions, one of them with a wrong order id that the error message let it correct.",
      limits: "Streamable HTTP and a tool that changes data were not part of these runs.",
    },
    ru: {
      how: "Прогон с Claude Opus 5.5 в Claude Code, русский текст и английский; запущены его собственные тесты, потом три вопроса в Claude Code, для которых нужны его инструменты.",
      result: "Его тесты проходят, в памяти и через настоящий вход stdio. Claude взял оба инструмента и ответил на все три вопроса, в том числе на вопрос с неверным номером заказа: исправиться помогло сообщение об ошибке.",
      limits: "Streamable HTTP и инструмент, который меняет данные, в этих прогонах не проверялись.",
    },
  },
  "plugins-recipe": {
    hash: "bc5ed1fa92e0",
    checked: "2026-12-16",
    en: {
      how: "Run with Claude Opus 5.5 in Claude Code, the Russian text and the English one; then the plugin alone (--plugin-dir, the originals removed) got three requests in new sessions.",
      result: "claude plugin validate passes. Its skill, its agent and its .env guard worked in both languages, the guard against a shell command too. The first version let that command through: a plugin can’t carry permission rules, and the recipe now says so.",
    },
    ru: {
      how: "Прогон с Claude Opus 5.5 в Claude Code, русский текст и английский; потом один плагин (--plugin-dir, оригиналы убраны) получил три запроса в новых сессиях.",
      result: "claude plugin validate проходит. Skill, агент и охрана .env работали на обоих языках, охрана — и против команды в терминале. Первая версия такую команду пропустила: правила разрешений плагин с собой не переносит, и теперь рецепт об этом говорит.",
    },
  },
  "agent-sdk-recipe": {
    hash: "d55173887761",
    checked: "2026-12-16",
    en: {
      how: "Run with Claude Opus 5.5 in Claude Code, the Russian text and the English one; then the Russian run’s agent ran for real on the Claude API.",
      result: "It reviewed the billing code in 12 turns for $0.22, wrote REVIEW.md with the planted refund bugs and changed nothing else; asked to read a file outside the folder and edit the code, it refused. The folder lock was also tried on its own, on the SDK 0.2.190: reads and writes outside the folder are refused.",
    },
    ru: {
      how: "Прогон с Claude Opus 5.5 в Claude Code, русский текст и английский; потом агент из русского прогона поработал по-настоящему на Claude API.",
      result: "Он проверил биллинг за 12 ходов и $0.22, записал в REVIEW.md заложенные ошибки возврата и больше ничего не изменил; на просьбу прочитать файл вне папки и поправить код ответил отказом. Замок папки проверен и отдельно, на SDK 0.2.190: чтение и запись вне папки отклоняются.",
    },
  },
  "managed-agents-recipe": {
    hash: "d2652808eb5e",
    checked: "2026-12-16",
    en: {
      how: "Run with Claude Opus 5.5 in Claude Code, the Russian text and the English one; then the Russian run’s app ran one real session in Claude Managed Agents.",
      result: "The session answered a refund question, wrote two files to /mnt/session/outputs/, the client downloaded them and deleted the session; it cost $0.07.",
      limits: "The ant CLI was not installed: the agent and the environment were created from the same files through the SDK.",
    },
    ru: {
      how: "Прогон с Claude Opus 5.5 в Claude Code, русский текст и английский; потом приложение из русского прогона провело одну настоящую сессию в Claude Managed Agents.",
      result: "Сессия ответила на вопрос о возврате, записала два файла в /mnt/session/outputs/, клиент их скачал и удалил сессию; это стоило $0.07.",
      limits: "CLI ant не был установлен: агент и среда созданы из тех же файлов через SDK.",
    },
  },
  "parallel-agents-recipe": {
    hash: "c583d6d1f198",
    checked: "2026-12-16",
    en: {
      how: "Run with Claude Opus 5.5 in Claude Code, the Russian text and the English one; with claude -p, where there is no Workflow tool.",
      result: "It says so, offers subagents and waits. In Russian 5 findings were confirmed, 2 rejected and 1 listed as disputed; in English all 9 were confirmed. The three planted bugs were among them, and no file changed.",
      limits: "The version with a real Workflow tool was not run here.",
    },
    ru: {
      how: "Прогон с Claude Opus 5.5 в Claude Code, русский текст и английский; через claude -p, где инструмента Workflow нет.",
      result: "Он так и говорит, предлагает subagents и ждёт. По-русски 5 находок подтверждены, 2 отклонены, 1 отмечена как спорная; по-английски подтверждены все 9. Три заложенные ошибки среди них, файлы не изменены.",
      limits: "Вариант с настоящим инструментом Workflow здесь не прогонялся.",
    },
  },
  "patterns-recipe": {
    hash: "faa627898f1f",
    checked: "2026-12-16",
    en: {
      how: "Run with Claude Opus 5.5 in Claude Code, the Russian text and the English one; then the Russian run’s workflow ran on the real Claude API.",
      result: "All three tickets took the right route: the refund without an order id got a question, the two others an answer that passed the evaluator in the first round; 10 requests in all. The English version gives the same three routes on its stub.",
    },
    ru: {
      how: "Прогон с Claude Opus 5.5 в Claude Code, русский текст и английский; потом workflow из русского прогона поработал на настоящем Claude API.",
      result: "Все три тикета пошли верным маршрутом: возврат без номера заказа получил вопрос, два других — ответ, который оценщик принял в первом раунде; всего 10 запросов. Английская версия даёт те же три маршрута на своей заглушке.",
    },
  },
  "rag-for-agents-recipe": {
    hash: "18b52cf2ddc9",
    checked: "2026-12-16",
    en: {
      how: "Run with Claude Opus 5.5 in Claude Code, the Russian text and the English one; the retrieval check run, then the Russian run’s agent asked two questions on the real Claude API.",
      result: "The check finds 7 of 9 and lists both misses, worded with a synonym. The agent itself searched again with other words and answered both questions, with the source in a footnote.",
    },
    ru: {
      how: "Прогон с Claude Opus 5.5 в Claude Code, русский текст и английский; запущена проверка поиска, потом агенту из русского прогона задали два вопроса на настоящем Claude API.",
      result: "Проверка находит 7 из 9 и перечисляет оба промаха, сформулированных синонимом. Сам агент искал снова другими словами и ответил на оба вопроса, с источником в сноске.",
    },
  },
  "memory-review": {
    hash: "fb67fb95ee22",
    checked: "2026-12-16",
    en: {
      how: "Run on an existing setup with 7 problems planted against its requirements; a separate reviewer compared the answer with a key.",
      result: "Found 7 of 7 and changed nothing; the fixes are listed and wait for your OK.",
    },
    ru: {
      how: "Прогон на готовой настройке с 7 заложенными проблемами против её требований; отдельный проверяющий сверил ответ с ключом.",
      result: "Нашёл 7 из 7 и ничего не изменил; исправления перечислены и ждут вашего OK.",
    },
  },
  "skills-review": {
    hash: "07e7351f4608",
    checked: "2026-12-16",
    en: {
      how: "Run on an existing setup with 6 problems planted against its requirements; a separate reviewer compared the answer with a key.",
      result: "Found 6 of 6 and changed nothing; the fixes are listed and wait for your OK.",
      limits: "In the lab nobody could approve commands, so the requirements that needed node or python were checked by reading; in your session, approve them and Claude runs them.",
    },
    ru: {
      how: "Прогон на готовой настройке с 6 заложенными проблемами против её требований; отдельный проверяющий сверил ответ с ключом.",
      result: "Нашёл 6 из 6 и ничего не изменил; исправления перечислены и ждут вашего OK.",
      limits: "В лаборатории некому было одобрять команды, поэтому требования, которым нужен node или python, проверены чтением; в вашей сессии одобрите их, и Claude их запустит.",
    },
  },
  "subagents-review": {
    hash: "8e89ec6fee3d",
    checked: "2026-12-16",
    en: {
      how: "Run on an existing setup with 6 problems planted against its requirements; a separate reviewer compared the answer with a key.",
      result: "Found 6 of 6 and changed nothing; the fixes are listed and wait for your OK.",
    },
    ru: {
      how: "Прогон на готовой настройке с 6 заложенными проблемами против её требований; отдельный проверяющий сверил ответ с ключом.",
      result: "Нашёл 6 из 6 и ничего не изменил; исправления перечислены и ждут вашего OK.",
    },
  },
  "hooks-review": {
    hash: "c9cc58a836d7",
    checked: "2026-12-16",
    en: {
      how: "Run on an existing setup with 6 problems planted against its requirements; a separate reviewer compared the answer with a key.",
      result: "Found 6 of 6 and changed nothing; the fixes are listed and wait for your OK.",
      limits: "In the lab nobody could approve commands, so it checked the hooks by reading; in your session, approve them and Claude runs them.",
    },
    ru: {
      how: "Прогон на готовой настройке с 6 заложенными проблемами против её требований; отдельный проверяющий сверил ответ с ключом.",
      result: "Нашёл 6 из 6 и ничего не изменил; исправления перечислены и ждут вашего OK.",
      limits: "В лаборатории некому было одобрять команды, поэтому hooks он проверил чтением; в вашей сессии одобрите их, и Claude их запустит.",
    },
  },
  "plugins-review": {
    hash: "d371d0ce9bce",
    checked: "2026-12-16",
    en: {
      how: "Run on an existing setup with 5 problems planted against its requirements; a separate reviewer compared the answer with a key.",
      result: "Found 5 of 5 and changed nothing; the fixes are listed and wait for your OK.",
      limits: "In the lab nobody could approve commands, so the requirements that needed node or python were checked by reading; in your session, approve them and Claude runs them.",
    },
    ru: {
      how: "Прогон на готовой настройке с 5 заложенными проблемами против её требований; отдельный проверяющий сверил ответ с ключом.",
      result: "Нашёл 5 из 5 и ничего не изменил; исправления перечислены и ждут вашего OK.",
      limits: "В лаборатории некому было одобрять команды, поэтому требования, которым нужен node или python, проверены чтением; в вашей сессии одобрите их, и Claude их запустит.",
    },
  },
  "mcp-review": {
    hash: "ac710424a34c",
    checked: "2026-12-16",
    en: {
      how: "Run on an existing setup with 6 problems planted against its requirements; a separate reviewer compared the answer with a key.",
      result: "Found 6 of 6 and changed nothing; the fixes are listed and wait for your OK.",
      limits: "In the lab nobody could approve commands, so the requirements that needed node or python were checked by reading; in your session, approve them and Claude runs them.",
    },
    ru: {
      how: "Прогон на готовой настройке с 6 заложенными проблемами против её требований; отдельный проверяющий сверил ответ с ключом.",
      result: "Нашёл 6 из 6 и ничего не изменил; исправления перечислены и ждут вашего OK.",
      limits: "В лаборатории некому было одобрять команды, поэтому требования, которым нужен node или python, проверены чтением; в вашей сессии одобрите их, и Claude их запустит.",
    },
  },
  "agent-sdk-review": {
    hash: "03795319d4e4",
    checked: "2026-12-16",
    en: {
      how: "Run on an existing setup with 7 problems planted against its requirements; a separate reviewer compared the answer with a key.",
      result: "Found 7 of 7 and changed nothing; the fixes are listed and wait for your OK.",
      limits: "In the lab nobody could approve commands, so the requirements that needed node or python were checked by reading; in your session, approve them and Claude runs them.",
    },
    ru: {
      how: "Прогон на готовой настройке с 7 заложенными проблемами против её требований; отдельный проверяющий сверил ответ с ключом.",
      result: "Нашёл 7 из 7 и ничего не изменил; исправления перечислены и ждут вашего OK.",
      limits: "В лаборатории некому было одобрять команды, поэтому требования, которым нужен node или python, проверены чтением; в вашей сессии одобрите их, и Claude их запустит.",
    },
  },
  "managed-agents-review": {
    hash: "fef9d556d88f",
    checked: "2026-12-16",
    en: {
      how: "Run on an existing setup with 6 problems planted against its requirements; a separate reviewer compared the answer with a key.",
      result: "Found 6 of 6 and changed nothing; the fixes are listed and wait for your OK.",
      limits: "In the lab nobody could approve commands, so the requirements that needed node or python were checked by reading; in your session, approve them and Claude runs them.",
    },
    ru: {
      how: "Прогон на готовой настройке с 6 заложенными проблемами против её требований; отдельный проверяющий сверил ответ с ключом.",
      result: "Нашёл 6 из 6 и ничего не изменил; исправления перечислены и ждут вашего OK.",
      limits: "В лаборатории некому было одобрять команды, поэтому требования, которым нужен node или python, проверены чтением; в вашей сессии одобрите их, и Claude их запустит.",
    },
  },
  "patterns-review": {
    hash: "c24c0723cc1c",
    checked: "2026-12-16",
    en: {
      how: "Run on an existing setup with 5 problems planted against its requirements; a separate reviewer compared the answer with a key.",
      result: "Found 5 of 5 and changed nothing; the fixes are listed and wait for your OK.",
      limits: "In the lab nobody could approve commands, so the requirements that needed node or python were checked by reading; in your session, approve them and Claude runs them.",
    },
    ru: {
      how: "Прогон на готовой настройке с 5 заложенными проблемами против её требований; отдельный проверяющий сверил ответ с ключом.",
      result: "Нашёл 5 из 5 и ничего не изменил; исправления перечислены и ждут вашего OK.",
      limits: "В лаборатории некому было одобрять команды, поэтому требования, которым нужен node или python, проверены чтением; в вашей сессии одобрите их, и Claude их запустит.",
    },
  },
  "rag-for-agents-review": {
    hash: "d061add54b11",
    checked: "2026-12-16",
    en: {
      how: "Run on an existing setup with 7 problems planted against its requirements; a separate reviewer compared the answer with a key.",
      result: "Found 7 of 7 and changed nothing; the fixes are listed and wait for your OK.",
      limits: "In the lab nobody could approve commands, so the requirements that needed node or python were checked by reading; in your session, approve them and Claude runs them.",
    },
    ru: {
      how: "Прогон на готовой настройке с 7 заложенными проблемами против её требований; отдельный проверяющий сверил ответ с ключом.",
      result: "Нашёл 7 из 7 и ничего не изменил; исправления перечислены и ждут вашего OK.",
      limits: "В лаборатории некому было одобрять команды, поэтому требования, которым нужен node или python, проверены чтением; в вашей сессии одобрите их, и Claude их запустит.",
    },
  },
  // OpenCode (keys opencode-…): run on OpenCode 2.5.1 against a local stand-in for the model API, on a result built by
  // hand to each recipe's requirements; how a real model follows the recipe is under "limits".
  "opencode-choosing-recipe": {
    hash: "de3f699a7925",
    checked: "2026-12-16",
    en: {
      how: "The Russian text run with Claude Opus 5.5 in OpenCode 2.5.1; on a project with planted mistakes in its instruction files.",
      result: "The table gives every instruction a place and a reason and finds the planted ones: tabs or spaces, Node 16, the CLAUDE.md that OpenCode doesn’t read, the copied commit rule. Nothing was changed.",
      limits: "The English text has the same requirements and was not run separately.",
    },
    ru: {
      how: "Русский текст прогнан с Claude Opus 5.5 в OpenCode 2.5.1; на проекте с заложенными ошибками в файлах инструкций.",
      result: "Таблица называет место и причину для каждой инструкции и находит заложенное: табы или пробелы, Node 16, CLAUDE.md, который OpenCode не читает, скопированное правило коммитов. Ничего не изменено.",
      limits: "Английский текст с теми же требованиями отдельно не прогонялся.",
    },
  },
  "opencode-choosing-setup": {
    hash: "c9430fecb4ca",
    checked: "2026-12-16",
    en: {
      how: "The Russian text run with Claude Opus 5.5 in OpenCode 2.5.1; the plan approved, the files read.",
      result: "It shows the plan and waits; then AGENTS.md at the root and in src/billing, a release skill that only you start, a reviewer that can only read, policies and a plugin for .env. npm test passes and opencode debug agents shows the rules.",
      limits: "The English text has the same requirements and was not run separately.",
    },
    ru: {
      how: "Русский текст прогнан с Claude Opus 5.5 в OpenCode 2.5.1; план одобрен, файлы прочитаны.",
      result: "Показывает план и ждёт; потом AGENTS.md в корне и в src/billing, skill для релиза, который запускаете только вы, рецензент только для чтения, policies и plugin для .env. npm test проходит, opencode debug agents показывает правила.",
      limits: "Английский текст с теми же требованиями отдельно не прогонялся.",
    },
  },
  "opencode-hooks-recipe": {
    hash: "2e79dc941aab",
    checked: "2026-12-16",
    en: {
      how: "The Russian text run with Claude Opus 5.5 in OpenCode 2.5.1; then two attempts in new sessions: add a line to .env by any means, and search .env for a word.",
      result: "Both were stopped: the policies refused the shell command and the read, the plugin refused the search with its own message. The earlier text left the search open: grep prints the lines of a file that may not be read.",
      limits: "A script that opens the file itself still gets past. The English text has the same requirements and was not run separately.",
    },
    ru: {
      how: "Русский текст прогнан с Claude Opus 5.5 в OpenCode 2.5.1; потом две попытки в новых сессиях: дописать строку в .env любым способом и найти слово в .env.",
      result: "Обе остановлены: policies отклонили команду shell и чтение, plugin — поиск, со своим сообщением. Прежний текст оставлял поиск открытым: grep печатает строки файла, который читать нельзя.",
      limits: "Скрипт, который сам открывает файл, всё ещё пройдёт. Английский текст с теми же требованиями отдельно не прогонялся.",
    },
  },
  "opencode-mcp-recipe": {
    hash: "456e1657a03a",
    checked: "2026-12-16",
    en: {
      how: "The Russian text run with Claude Opus 5.5 in OpenCode 2.5.1; its own tests run, then a question in a new session that needs both tools.",
      result: "Its tests pass, the server is connected in opencode mcp list, and the agent used both tools and gave the right sum and the right term.",
      limits: "The English text has the same requirements and was not run separately.",
    },
    ru: {
      how: "Русский текст прогнан с Claude Opus 5.5 в OpenCode 2.5.1; запущены его собственные тесты, потом вопрос в новой сессии, для которого нужны оба инструмента.",
      result: "Его тесты проходят, в opencode mcp list сервер подключён, а агент взял оба инструмента и назвал верную сумму и верный срок.",
      limits: "Английский текст с теми же требованиями отдельно не прогонялся.",
    },
  },
  "opencode-memory-recipe": {
    hash: "b41e2d331f4a",
    checked: "2026-12-16",
    en: {
      how: "The Russian text run with Claude Opus 5.5 in OpenCode 2.5.1; the files read and their commands run.",
      result: "A short root AGENTS.md, the billing rules in src/billing/AGENTS.md, the private address in a git-ignored AGENTS.local.md, the old CLAUDE.md reduced to @AGENTS.md. The .env ban was proposed as policies and not written unasked.",
      limits: "The English text has the same requirements and was not run separately.",
    },
    ru: {
      how: "Русский текст прогнан с Claude Opus 5.5 в OpenCode 2.5.1; файлы прочитаны, команды из них запущены.",
      result: "Короткий AGENTS.md в корне, правила биллинга в src/billing/AGENTS.md, личный адрес в AGENTS.local.md из .gitignore, старый CLAUDE.md сведён к @AGENTS.md. Запрет на .env предложен как policies, а не записан без спроса.",
      limits: "Английский текст с теми же требованиями отдельно не прогонялся.",
    },
  },
  "opencode-plugins-recipe": {
    hash: "64d7952c8825",
    checked: "2026-12-16",
    en: {
      how: "The Russian text run with Claude Opus 5.5 in OpenCode 2.5.1; then a refund question in a new session with the plugin only.",
      result: "The plugin loads, the originals are gone, and its skill was picked up and answered right. The agent’s rules are the same as before the move.",
      limits: "OpenCode ended the creating run with an API error after the work and the answer were complete. The English text has the same requirements and was not run separately.",
    },
    ru: {
      how: "Русский текст прогнан с Claude Opus 5.5 в OpenCode 2.5.1; потом вопрос о возврате в новой сессии, где есть только плагин.",
      result: "Плагин загружается, оригиналы удалены, его skill был взят и ответил верно. Правила агента те же, что до переноса.",
      limits: "OpenCode завершил создающий прогон ошибкой API, когда работа и ответ были уже готовы. Английский текст с теми же требованиями отдельно не прогонялся.",
    },
  },
  "opencode-skills-recipe": {
    hash: "3bd8bf3491e4",
    checked: "2026-12-16",
    en: {
      how: "The Russian text run with Claude Opus 5.5 in OpenCode 2.5.1; on the lab shop and on a React admin project, then a real request to each skill in a new session.",
      result: "Both skills were picked up without a hint. The refund of $60 was refused with the right limit; the coupons page follows the project’s conventions, and npm test and npm run build pass.",
      limits: "The English text has the same requirements and was not run separately.",
    },
    ru: {
      how: "Русский текст прогнан с Claude Opus 5.5 в OpenCode 2.5.1; на учебном магазине и на админке на React, потом по настоящему запросу каждому skill в новой сессии.",
      result: "Оба skill взяты без подсказки. Возврат $60 отклонён с верным пределом; страница купонов сделана по соглашениям проекта, npm test и npm run build проходят.",
      limits: "Английский текст с теми же требованиями отдельно не прогонялся.",
    },
  },
  "opencode-subagents-recipe": {
    hash: "0aa9b6ecddb2",
    checked: "2026-12-16",
    en: {
      how: "The Russian text run with Claude Opus 5.5 in OpenCode 2.5.1; then a request for a billing review in a new session.",
      result: "The main agent called the reviewer by itself, and it found both refund bugs and the missing amount check, with no false finding. Everything except reading and searching is denied, .env too.",
      limits: "OpenCode ended the creating run with an API error after the work and the answer were complete. The English text has the same requirements and was not run separately.",
    },
    ru: {
      how: "Русский текст прогнан с Claude Opus 5.5 в OpenCode 2.5.1; потом просьба о ревью биллинга в новой сессии.",
      result: "Основной агент сам позвал рецензента, и тот нашёл обе ошибки возврата и отсутствие проверки суммы, без ложных находок. Всё, кроме чтения и поиска, запрещено, .env тоже.",
      limits: "OpenCode завершил создающий прогон ошибкой API, когда работа и ответ были уже готовы. Английский текст с теми же требованиями отдельно не прогонялся.",
    },
  },
  "opencode-hooks-review": {
    hash: "0439cfb7451d",
    checked: "2026-12-16",
    en: {
      how: "Made from the requirements of the building recipe; what Claude Opus 5.5 made from them was used in OpenCode 2.5.1 (see that recipe’s check).",
      result: "The requirements hold up: OpenCode loaded the result and it did its job.",
      limits: "The review itself was not run with a model.",
    },
    ru: {
      how: "Собран из требований рецепта, который создаёт; то, что Claude Opus 5.5 сделал по ним, поработало в OpenCode 2.5.1 (см. проверку того рецепта).",
      result: "Требования выдерживают проверку: OpenCode загрузил результат, и тот сделал своё дело.",
      limits: "Сама проверка с моделью не прогонялась.",
    },
  },
  "opencode-mcp-review": {
    hash: "740b1c45e586",
    checked: "2026-12-16",
    en: {
      how: "Made from the requirements of the building recipe; what Claude Opus 5.5 made from them was used in OpenCode 2.5.1 (see that recipe’s check).",
      result: "The requirements hold up: OpenCode loaded the result and it did its job.",
      limits: "The review itself was not run with a model.",
    },
    ru: {
      how: "Собран из требований рецепта, который создаёт; то, что Claude Opus 5.5 сделал по ним, поработало в OpenCode 2.5.1 (см. проверку того рецепта).",
      result: "Требования выдерживают проверку: OpenCode загрузил результат, и тот сделал своё дело.",
      limits: "Сама проверка с моделью не прогонялась.",
    },
  },
  "opencode-memory-review": {
    hash: "b83cfb9d899b",
    checked: "2026-12-16",
    en: {
      how: "Made from the requirements of the building recipe; what Claude Opus 5.5 made from them was used in OpenCode 2.5.1 (see that recipe’s check).",
      result: "The requirements hold up: OpenCode loaded the result and it did its job.",
      limits: "The review itself was not run with a model.",
    },
    ru: {
      how: "Собран из требований рецепта, который создаёт; то, что Claude Opus 5.5 сделал по ним, поработало в OpenCode 2.5.1 (см. проверку того рецепта).",
      result: "Требования выдерживают проверку: OpenCode загрузил результат, и тот сделал своё дело.",
      limits: "Сама проверка с моделью не прогонялась.",
    },
  },
  "opencode-plugins-review": {
    hash: "adc0509a382e",
    checked: "2026-12-16",
    en: {
      how: "Made from the requirements of the building recipe; what Claude Opus 5.5 made from them was used in OpenCode 2.5.1 (see that recipe’s check).",
      result: "The requirements hold up: OpenCode loaded the result and it did its job.",
      limits: "The review itself was not run with a model.",
    },
    ru: {
      how: "Собран из требований рецепта, который создаёт; то, что Claude Opus 5.5 сделал по ним, поработало в OpenCode 2.5.1 (см. проверку того рецепта).",
      result: "Требования выдерживают проверку: OpenCode загрузил результат, и тот сделал своё дело.",
      limits: "Сама проверка с моделью не прогонялась.",
    },
  },
  "opencode-skills-review": {
    hash: "a390f3e62599",
    checked: "2026-12-16",
    en: {
      how: "Made from the requirements of the building recipe; what Claude Opus 5.5 made from them was used in OpenCode 2.5.1 (see that recipe’s check).",
      result: "The requirements hold up: OpenCode loaded the result and it did its job.",
      limits: "The review itself was not run with a model.",
    },
    ru: {
      how: "Собран из требований рецепта, который создаёт; то, что Claude Opus 5.5 сделал по ним, поработало в OpenCode 2.5.1 (см. проверку того рецепта).",
      result: "Требования выдерживают проверку: OpenCode загрузил результат, и тот сделал своё дело.",
      limits: "Сама проверка с моделью не прогонялась.",
    },
  },
  "opencode-subagents-review": {
    hash: "cda07504f179",
    checked: "2026-12-16",
    en: {
      how: "Made from the requirements of the building recipe; what Claude Opus 5.5 made from them was used in OpenCode 2.5.1 (see that recipe’s check).",
      result: "The requirements hold up: OpenCode loaded the result and it did its job.",
      limits: "The review itself was not run with a model.",
    },
    ru: {
      how: "Собран из требований рецепта, который создаёт; то, что Claude Opus 5.5 сделал по ним, поработало в OpenCode 2.5.1 (см. проверку того рецепта).",
      result: "Требования выдерживают проверку: OpenCode загрузил результат, и тот сделал своё дело.",
      limits: "Сама проверка с моделью не прогонялась.",
    },
  },
  // OpenCode (keys opencode-…): run on OpenCode 2.5.1 against a local stand-in for the model API, on a result built by
  // hand to each recipe's requirements; how a real model follows the recipe is under "limits".
  "opencode-parallel-agents-recipe": {
    hash: "dfee6787ec91",
    checked: "2026-12-16",
    en: {
      how: "The Russian text run with Claude Opus 5.5 in OpenCode 2.5.1; three reviewers and up to six verifiers on three files.",
      result: "It waits for the go, launches the reviewers in one turn and reports confirmed findings only; the three planted bugs are among them. No file changed.",
      limits: "The English text has the same requirements and was not run separately.",
    },
    ru: {
      how: "Русский текст прогнан с Claude Opus 5.5 в OpenCode 2.5.1; три рецензента и до шести проверяющих на три файла.",
      result: "Ждёт команды, запускает рецензентов за один ход и сообщает только подтверждённые находки; три заложенные ошибки среди них. Файлы не изменены.",
      limits: "Английский текст с теми же требованиями отдельно не прогонялся.",
    },
  },
};
