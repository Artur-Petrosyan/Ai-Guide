// "Inside the context window": one request in Claude Code, start to finish, as steps.
// Facts come from code.claude.com/docs/en/context-window (what loads when, what survives compaction, representative
// token counts), the permissions page (PreToolUse hooks run before the permission prompt) and the lessons that cite
// them (skills#levels, subagents#context, hooks#seen, memory#load, mcp#claude-code). Token counts are illustrative;
// the project, its files and every block's text are a made-up example (contextDemoFiles.js).

// Eight kinds of context, in the fixed order of the validated categorical palette (contextDemo.css, --cx-1 … --cx-8).
export const KINDS = [
  { id: "work", slot: 1, en: "Claude's work", ru: "Работа Claude" },
  { id: "memory", slot: 2, en: "Instructions", ru: "Инструкции" },
  { id: "skill", slot: 3, en: "Skill", ru: "Skill" },
  { id: "mcp", slot: 4, en: "MCP", ru: "MCP" },
  { id: "hook", slot: 5, en: "Hook", ru: "Hook" },
  { id: "you", slot: 6, en: "You", ru: "Вы" },
  { id: "system", slot: 7, en: "System", ru: "Система" },
  { id: "subagent", slot: 8, en: "Subagent", ru: "Subagent" },
];

// The participants on the stage. parts: the pieces shown inside a card (the files are in the file tree).
export const ACTORS = [
  { id: "you", icon: "user", href: "/learn/claude-code#prompt", en: "You", ru: "Вы" },
  { id: "harness", icon: "desktop", href: "/learn/claude-code#what", en: "Claude Code", ru: "Claude Code",
    parts: { en: ["loads files", "runs tools", "permission check"], ru: ["грузит файлы", "запускает инструменты", "проверка разрешений"] } },
  { id: "model", icon: "robot", href: "/learn/agent-loop", en: "Claude (the model)", ru: "Claude (модель)" },
  { id: "memory", icon: "file", href: "/learn/memory#load", en: "CLAUDE.md · rules · memory", ru: "CLAUDE.md · правила · память" },
  { id: "skill", icon: "tool", href: "/learn/skills#anatomy", en: "Skill: refund-check", ru: "Skill: refund-check" },
  { id: "mcp", icon: "cloud", href: "/learn/mcp#claude-code", en: "MCP server: orders", ru: "MCP-сервер: orders" },
  { id: "hooks", icon: "thunder", href: "/learn/hooks#events", en: "Hooks", ru: "Hooks",
    parts: { en: ["SessionStart", "UserPromptSubmit", "PreToolUse", "PostToolUse", "Stop"], ru: ["SessionStart", "UserPromptSubmit", "PreToolUse", "PostToolUse", "Stop"] } },
  { id: "subagent", icon: "team", href: "/learn/subagents#flow", en: "Subagent: money-reviewer", ru: "Subagent: money-reviewer" },
  { id: "files", icon: "folder", href: "/learn/context-window#session", en: "Project files", ru: "Файлы проекта" },
];

export const PHASES = [
  { id: "start", en: "Before you type", ru: "До вашего сообщения" },
  { id: "prompt", en: "Your message", ru: "Ваше сообщение" },
  { id: "skill", en: "Skill", ru: "Skill" },
  { id: "mcp", en: "MCP", ru: "MCP" },
  { id: "script", en: "Script and hook", ru: "Скрипт и hook" },
  { id: "edit", en: "Edits and hooks", ru: "Правки и hooks" },
  { id: "subagent", en: "Subagent", ru: "Subagent" },
  { id: "finish", en: "Finish", ru: "Завершение" },
  { id: "compact", en: "Compaction", ru: "Сжатие" },
];

export const PROMPT = {
  en: "Refund $12.50 on order A-1001, then have the money reviewer check the change.",
  ru: "Верни $12.50 по заказу A-1001, потом пусть проверяющий посмотрит изменение.",
};

// A block of context. files: the files it shows when opened (otherwise its text from TEXTS, by id).
const b = (id, kind, tokens, href, en, ru, files) => ({ id, kind, tokens, href, en, ru, files: files || null });
const S = "shop/.claude/skills/refund-check/";

// Each step: its id (the file states in contextDemoFiles.js refer to it), the phase, the actors it lights up (and
// their parts), the path the data takes, the blocks it adds to your window (add) or to the subagent's (sub).
export const STEPS = [
  {
    id: "launch", phase: "start", actors: ["you", "harness"], path: ["you", "harness"],
    add: [b("sys", "system", 4200, "/learn/context-window#startup", "System prompt + tool definitions", "Системный промпт + описания инструментов")],
    href: "/learn/context-window#startup",
    en: ["You run claude", "Before you type a word, Claude Code assembles what every request starts with: its system prompt and the definitions of its built-in tools."],
    ru: ["Вы запускаете claude", "Ещё до вашего первого слова Claude Code собирает то, с чего начинается каждый запрос: свой системный промпт и описания встроенных инструментов."],
  },
  {
    id: "env", phase: "start", actors: ["harness", "memory"], path: ["memory", "harness"],
    add: [
      b("env", "system", 280, "/learn/context-window#startup", "Environment: folder, git status", "Окружение: папка, git status"),
      b("mem", "memory", 680, "/learn/memory#auto-memory", "Auto memory: MEMORY.md", "Автопамять: MEMORY.md", ["~/.claude/projects/shop/memory/MEMORY.md"]),
    ],
    href: "/learn/memory#auto-memory",
    en: ["Environment and auto memory", "It adds the working folder and a git status snapshot, and the start of MEMORY.md, the index of the notes Claude keeps about this project."],
    ru: ["Окружение и автопамять", "Добавляет рабочую папку, снимок git status и начало MEMORY.md — оглавления заметок, которые Claude ведёт об этом проекте."],
  },
  {
    id: "claude-md", phase: "start", actors: ["harness", "memory"], path: ["memory", "harness"],
    add: [
      b("cmd-user", "memory", 320, "/learn/memory#where", "~/.claude/CLAUDE.md", "~/.claude/CLAUDE.md", ["~/.claude/CLAUDE.md"]),
      b("cmd-project", "memory", 1800, "/learn/memory#agents-md", "CLAUDE.md + @AGENTS.md", "CLAUDE.md + @AGENTS.md", ["shop/CLAUDE.md", "shop/AGENTS.md"]),
    ],
    href: "/learn/memory#load",
    en: ["Instruction files", "Then your personal ~/.claude/CLAUDE.md and the project's CLAUDE.md with the AGENTS.md it imports. Rules without paths load now; a rule with paths waits for a matching file."],
    ru: ["Файлы инструкций", "Затем ваш личный ~/.claude/CLAUDE.md и CLAUDE.md проекта вместе с AGENTS.md, который он импортирует. Правила без paths грузятся сразу; правило с paths ждёт подходящего файла."],
  },
  {
    id: "menus", phase: "start", actors: ["harness", "skill", "subagent", "mcp"], path: ["skill", "harness"],
    add: [
      b("skill-list", "skill", 450, "/learn/skills#levels", "Skill descriptions (name + description)", "Описания skills (name + description)"),
      b("agent-list", "subagent", 150, "/learn/subagents#seen", "Subagent list (descriptions)", "Список subagents (описания)"),
      b("mcp-names", "mcp", 120, "/learn/mcp#claude-code", "MCP tool names", "Имена MCP-инструментов"),
    ],
    href: "/learn/skills#levels",
    en: ["Only the menus", "Each skill loads as one line, its name and description; each subagent as its description; the MCP server's tools as names. Skill bodies and tool schemas stay out until they're needed."],
    ru: ["Только меню", "Каждый skill — одной строкой, name и description; каждый subagent — описанием; инструменты MCP-сервера — именами. Тексты skills и схемы инструментов ждут, пока понадобятся."],
  },
  {
    id: "session-start", phase: "start", actors: ["harness", "hooks"], parts: { hooks: ["SessionStart"] }, path: ["hooks", "harness"],
    add: [b("hook-start", "hook", 60, "/learn/hooks#seen", "SessionStart: branch main, 2 open refund tickets", "SessionStart: ветка main, 2 открытых тикета на возврат")],
    href: "/learn/hooks#seen",
    en: ["A SessionStart hook", "A hook that runs when the session starts can add its own text. This one adds the branch and today's open refund tickets."],
    ru: ["Hook SessionStart", "Hook, который запускается при старте сессии, может добавить свой текст. Этот добавляет ветку и открытые на сегодня тикеты на возврат."],
  },
  {
    id: "prompt", phase: "prompt", actors: ["you", "harness", "hooks"], parts: { hooks: ["UserPromptSubmit"] }, path: ["you", "hooks", "harness"],
    add: [
      b("prompt", "you", 45, "/learn/claude-code#prompt", "Your message", "Ваше сообщение"),
      b("hook-prompt", "hook", 40, "/learn/hooks#seen", "UserPromptSubmit: ticket #4821 mentions A-1001", "UserPromptSubmit: тикет #4821 про A-1001"),
    ],
    href: "/learn/hooks#events",
    en: ["You send the message", "Before Claude sees it, a UserPromptSubmit hook runs. It could reject the prompt; this one adds context: the support ticket about this order."],
    ru: ["Вы отправляете сообщение", "Прежде чем его увидит Claude, срабатывает hook UserPromptSubmit. Он мог бы отклонить сообщение; этот добавляет контекст — тикет поддержки про этот заказ."],
    prompt: true,
  },
  {
    id: "plan", phase: "prompt", actors: ["harness", "model"], path: ["harness", "model"],
    add: [b("plan", "work", 120, "/learn/agent-loop", "Claude: plan + Skill call", "Claude: план + вызов Skill")],
    href: "/learn/skills#invoke",
    en: ["Claude reads everything", "Claude Code sends the whole window to Claude. The request matches the refund-check description, so Claude calls the Skill tool."],
    ru: ["Claude читает всё", "Claude Code отправляет Claude всё окно целиком. Запрос подходит под описание refund-check, и Claude вызывает инструмент Skill."],
  },
  {
    id: "skill-body", phase: "skill", actors: ["harness", "skill", "you"], parts: { harness: ["permission check"] }, path: ["skill", "harness", "model"],
    add: [b("skill-body", "skill", 620, "/learn/skills#lifecycle", "SKILL.md body (refund-check)", "Текст SKILL.md (refund-check)", [`${S}SKILL.md`])],
    href: "/learn/skills#lifecycle",
    en: ["The skill's body arrives", "This skill pre-approves a command in allowed-tools, so Claude Code first asks you to allow it (or you add Skill(refund-check) to the allow rules). Then the body of SKILL.md comes in as one message, after a line with the skill's folder, and stays for the rest of the session. Other skills remain one-line descriptions."],
    ru: ["Приходит текст skill", "Этот skill заранее разрешает команду в allowed-tools, поэтому Claude Code сначала спрашивает у вас разрешение (или вы добавляете Skill(refund-check) в правила allow). Потом текст SKILL.md приходит одним сообщением после строки с папкой skill и остаётся до конца сессии. Остальные skills так и остаются однострочными описаниями."],
  },
  {
    id: "skill-ref", phase: "skill", actors: ["model", "harness", "skill"], path: ["model", "harness", "skill"],
    add: [b("skill-ref", "skill", 900, "/learn/skills#anatomy", "references/policy.md (read on demand)", "references/policy.md (по запросу)", [`${S}references/policy.md`])],
    href: "/learn/skills#levels",
    en: ["A reference, on demand", "SKILL.md says the refund limits are in references/policy.md, so Claude reads it. A file bundled with a skill costs nothing until it's read."],
    ru: ["Справка — по запросу", "В SKILL.md сказано, что лимиты возвратов — в references/policy.md, и Claude его читает. Файл в составе skill ничего не стоит, пока его не прочли."],
  },
  {
    id: "tool-search", phase: "mcp", actors: ["model", "harness", "mcp"], path: ["model", "harness"],
    add: [b("mcp-schema", "mcp", 150, "/learn/mcp#claude-code", "get_order schema (via ToolSearch)", "Схема get_order (через ToolSearch)")],
    href: "/learn/mcp#claude-code",
    en: ["Tool search", "To check the order Claude needs get_order, but only its name is loaded. Claude calls ToolSearch, Claude Code answers \"Tool loaded.\", and from the next request on the tool's full schema is in the tool list."],
    ru: ["Поиск инструмента", "Чтобы проверить заказ, Claude нужен get_order, а загружено только его имя. Claude вызывает ToolSearch, Claude Code отвечает «Tool loaded.», и со следующего запроса полная схема инструмента уже в списке инструментов."],
  },
  {
    id: "mcp-call", phase: "mcp", actors: ["model", "harness", "mcp"], path: ["model", "harness", "mcp"],
    add: [b("mcp-result", "mcp", 200, "/learn/mcp#flow", "get_order → A-1001: paid $49.99", "get_order → A-1001: оплачено $49.99")],
    href: "/learn/mcp#flow",
    en: ["An MCP call", "Claude calls mcp__orders__get_order. Claude Code passes the call to the server, and the server's answer joins the context."],
    ru: ["Вызов MCP", "Claude вызывает mcp__orders__get_order. Claude Code передаёт вызов серверу, и ответ сервера попадает в контекст."],
  },
  {
    id: "script", phase: "script", actors: ["model", "hooks", "harness", "skill"], parts: { hooks: ["PreToolUse"], harness: ["permission check"] }, path: ["model", "hooks", "harness", "skill"],
    add: [b("script-out", "skill", 60, "/learn/skills#levels", "scripts/check.mjs output: “ok, within limit”", "Вывод scripts/check.mjs: «ok, в пределах лимита»")],
    href: "/learn/hooks#flow",
    en: ["A script, through the hook and the permission check", "SKILL.md says to run scripts/check.mjs. A PreToolUse hook sees the Bash call first and lets it pass; the skill's allowed-tools pre-approves the command, so there's no prompt. Only the output enters the context, never the script's code."],
    ru: ["Скрипт — через hook и проверку разрешений", "SKILL.md велит запустить scripts/check.mjs. Hook PreToolUse первым видит вызов Bash и пропускает его; allowed-tools у skill заранее разрешает команду, поэтому запроса нет. В контекст попадает только вывод, код скрипта — никогда."],
  },
  {
    id: "read", phase: "edit", actors: ["model", "harness", "files", "memory"], path: ["files", "harness", "model"],
    add: [
      b("read", "work", 1100, "/learn/context-window#session", "Read src/billing/refund.js", "Чтение src/billing/refund.js", ["shop/src/billing/refund.js"]),
      b("rule", "memory", 290, "/learn/memory#rules", "Rule billing.md (paths: src/billing/**)", "Правило billing.md (paths: src/billing/**)", ["shop/.claude/rules/billing.md"]),
    ],
    href: "/learn/memory#rules",
    en: ["A file and its rule", "Claude reads the refund code. Opening a file under src/billing/ brings in the rule scoped to that path."],
    ru: ["Файл и его правило", "Claude читает код возвратов. Открытие файла в src/billing/ подтягивает правило, привязанное к этому пути."],
  },
  {
    id: "deny", phase: "edit", actors: ["model", "harness", "hooks", "files"], parts: { harness: ["permission check"], hooks: ["PreToolUse"] }, path: ["model", "harness", "hooks"], blocked: true,
    add: [
      b("rule-deny", "system", 30, "/learn/claude-code#modes", "Deny rule: Edit .env refused", "Правило deny: правка .env отклонена"),
      b("hook-deny", "hook", 40, "/learn/hooks#seen", "PreToolUse denied: .env.local", "PreToolUse запретил: .env.local"),
    ],
    href: "/learn/hooks#examples",
    en: ["A rule and a hook say no", "Claude wants to keep the limit in .env. The deny rule Edit(./.env) in settings.json refuses it, whatever a hook says. Claude tries .env.local, which that rule doesn't cover; the PreToolUse guard matches every .env file and denies it. Both refusals come back to Claude as errors, and it uses config/refunds.json."],
    ru: ["Правило и hook говорят «нет»", "Claude хочет записать лимит в .env. Правило deny Edit(./.env) в settings.json отклоняет правку, что бы ни сказал hook. Claude пробует .env.local, которого это правило не касается; охранный PreToolUse ловит любой файл .env и запрещает. Оба отказа возвращаются Claude как ошибки, и Claude берёт config/refunds.json."],
  },
  {
    id: "edit", phase: "edit", actors: ["model", "hooks", "harness", "files"], parts: { hooks: ["PreToolUse", "PostToolUse"] }, path: ["model", "hooks", "harness", "files"],
    add: [
      b("edit", "work", 500, "/learn/context-window#session", "Edit refund.js: limits from config/", "Правка refund.js: лимиты из config/"),
      b("hook-post", "hook", 100, "/learn/hooks#seen", "PostToolUse: formatter ran", "PostToolUse: форматирование выполнено"),
    ],
    href: "/learn/hooks#seen",
    en: ["Edits, then PostToolUse", "These edits pass the guard. After each one a PostToolUse hook runs the formatter and adds a line about it to the context."],
    ru: ["Правки, потом PostToolUse", "Эти правки охрана пропускает. После каждой hook PostToolUse запускает форматирование и добавляет об этом строку в контекст."],
  },
  {
    id: "agent", phase: "subagent", actors: ["model", "harness", "subagent"], path: ["model", "harness", "subagent"],
    add: [b("agent-call", "subagent", 80, "/learn/subagents#flow", "Agent call: task for money-reviewer", "Вызов Agent: задача для money-reviewer")],
    sub: [
      b("sub-sys", "system", 400, "/learn/subagents#context", "Its system prompt (the agent's body)", "Его системный промпт (текст агента)", ["shop/.claude/agents/money-reviewer.md"]),
      b("sub-md", "memory", 1800, "/learn/subagents#context", "CLAUDE.md + AGENTS.md, git status", "CLAUDE.md + AGENTS.md, git status"),
      b("sub-task", "you", 80, "/learn/subagents#context", "The task Claude wrote", "Задача, которую написал Claude"),
    ],
    href: "/learn/subagents#context",
    en: ["A fresh window for the subagent", "Claude hands the review to money-reviewer, which starts in the background in its own context window: its system prompt, the CLAUDE.md files and the task. Not your conversation, not the files Claude read."],
    ru: ["Новое окно для subagent", "Claude передаёт проверку money-reviewer; тот стартует в фоне, в собственном окне: свой системный промпт, файлы CLAUDE.md и задача. Не ваш разговор и не файлы, которые читал Claude."],
  },
  {
    id: "sub-work", phase: "subagent", actors: ["subagent", "files"], path: ["files", "subagent"],
    sub: [
      b("sub-reads", "work", 3500, "/learn/subagents#flow", "Reads refund.js, cart.js, tests", "Читает refund.js, cart.js, тесты"),
      b("sub-think", "work", 600, "/learn/subagents#flow", "Its analysis", "Его анализ"),
    ],
    href: "/learn/context-window#ex-delegate",
    en: ["It works in its own window", "The subagent reads what it needs. These thousands of tokens fill its window, not yours."],
    ru: ["Он работает в своём окне", "Subagent читает то, что ему нужно. Эти тысячи токенов заполняют его окно, а не ваше."],
  },
  {
    id: "report", phase: "subagent", actors: ["subagent", "harness", "model"], path: ["subagent", "harness", "model"], subDone: true,
    add: [b("report", "subagent", 420, "/learn/subagents#flow", "Subagent's report", "Отчёт subagent")],
    href: "/learn/subagents#flow",
    en: ["Only the report comes back", "When it finishes, its short report arrives as a notification, and that is all that enters your context. Everything it read stays behind in its window."],
    ru: ["Возвращается только отчёт", "Когда он заканчивает, его короткий отчёт приходит уведомлением — и только он попадает в ваш контекст. Всё, что он прочёл, остаётся в его окне."],
  },
  {
    id: "stop", phase: "finish", actors: ["model", "hooks", "harness", "files"], parts: { hooks: ["Stop"] }, path: ["model", "hooks"], blocked: true,
    add: [
      b("add-test", "work", 300, "/learn/claude-code#verify", "Edit test: the test the reviewer asked for", "Правка теста: тест, который просил проверяющий", ["shop/test/refund.test.js"]),
      b("hook-stop", "hook", 150, "/learn/hooks#stop", "Stop hook feedback: 1 test fails", "Ответ hook Stop: 1 тест падает"),
    ],
    href: "/learn/hooks#stop",
    en: ["A Stop hook checks the work", "Claude adds the test the reviewer asked for and is ready to answer. A Stop hook runs the tests first; the new one fails, so the hook blocks the stop and the failure goes to Claude."],
    ru: ["Hook Stop проверяет работу", "Claude добавляет тест, о котором просил проверяющий, и готов ответить. Hook Stop сначала запускает тесты; новый падает, hook не даёт закончить, и ошибка уходит Claude."],
  },
  {
    id: "fix", phase: "finish", actors: ["model", "harness", "files", "hooks"], parts: { hooks: ["Stop"] }, path: ["model", "harness", "files"],
    add: [b("fix", "work", 1300, "/learn/claude-code#verify", "Fix the test + npm test output", "Исправление теста + вывод npm test")],
    href: "/learn/claude-code#verify",
    en: ["Fixed, and the check passes", "The test's order was paid less than the limit, so another check fired first. Claude fixes the test, the Stop hook runs again, the tests pass, and this time Claude may finish."],
    ru: ["Исправлено, проверка пройдена", "Заказ в тесте был оплачен меньше лимита, и сработала другая проверка. Claude исправляет тест, hook Stop запускается снова, тесты проходят, и теперь Claude может закончить."],
  },
  {
    id: "answer", phase: "finish", actors: ["model", "harness", "you"], path: ["model", "harness", "you"],
    add: [b("answer", "work", 400, "/learn/claude-code#verify", "Claude's answer to you", "Ответ Claude вам")],
    href: "/learn/claude-code#session",
    en: ["The answer", "Claude tells you what changed, what the reviewer found and what the tests say. All of the above is still in the window for your next message."],
    ru: ["Ответ", "Claude рассказывает, что изменилось, что нашёл проверяющий и что показали тесты. Всё выше по-прежнему в окне для вашего следующего сообщения."],
  },
  {
    id: "compact", phase: "compact", actors: ["harness", "memory", "skill"], path: ["harness"],
    compact: {
      keep: ["sys", "env", "mem", "cmd-user", "cmd-project", "skill-list", "agent-list", "mcp-names", "hook-start"],
      add: [
        b("summary", "work", 2000, "/learn/context-window#compact", "Summary of the conversation", "Сводка разговора"),
        b("recent", "work", 3000, "/learn/context-window#compact", "Recent messages and files, kept as they were", "Последние сообщения и файлы — как были"),
      ],
    },
    href: "/learn/context-window#compact",
    en: ["Compaction", "When the window fills, or you run /compact, Claude Code replaces the conversation with a summary and keeps the latest messages and recently read files. CLAUDE.md, AGENTS.md, MEMORY.md and the lists reload; the SessionStart hook runs again. A path rule returns when its file is read again. The docs say invoked skill bodies also come back up to a cap; in our test run (claude -p, then /compact) this skill's body did not come back."],
    ru: ["Сжатие", "Когда окно заполняется или вы запускаете /compact, Claude Code заменяет разговор сводкой и оставляет последние сообщения и недавно прочитанные файлы. CLAUDE.md, AGENTS.md, MEMORY.md и списки перечитываются; hook SessionStart запускается снова. Правило с paths вернётся, когда снова прочтут его файл. По документации тексты вызванных skills тоже возвращаются в пределах лимита; в нашем тестовом прогоне (claude -p, затем /compact) текст этого skill не вернулся."],
  },
];

// The window size the figure assumes; the docs' simulation uses the same illustrative 200K.
export const WINDOW = 200000;
