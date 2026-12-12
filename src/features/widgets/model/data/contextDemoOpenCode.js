// "Inside the context window" for OpenCode (V2): the same request as the Claude Code demo, step by step.
// Facts come from opencode.ai/docs (instructions, skills, agents, permissions, plugins, MCP servers, compaction,
// formatters) and from a real OpenCode 2.5.1 run against a local stand-in for the model API (recipe lab:
// ctxdemo/opencode-run.jsonl, opencode-compact.jsonl); every block's text below is in the form that run showed,
// with paths made generic. Token counts are illustrative; the project and its files are a made-up example
// (contextDemoOpenCodeFiles.js).
import { OPENCODE_FILES, OPENCODE_SOURCES } from "./contextDemoOpenCodeFiles.js";

const { AGENTS_GLOBAL, AGENTS_PROJECT, AGENTS_BILLING, SKILL, POLICY, AGENT } = OPENCODE_SOURCES;
const D = "https://opencode.ai/docs/";

// The same eight kinds and palette slots as the Claude Code demo; slot 5 is a plugin here.
export const KINDS = [
  { id: "work", slot: 1, en: "The model's work", ru: "Работа модели" },
  { id: "memory", slot: 2, en: "Instructions", ru: "Инструкции" },
  { id: "skill", slot: 3, en: "Skill", ru: "Skill" },
  { id: "mcp", slot: 4, en: "MCP", ru: "MCP" },
  { id: "hook", slot: 5, en: "Plugin", ru: "Plugin" },
  { id: "you", slot: 6, en: "You", ru: "Вы" },
  { id: "system", slot: 7, en: "System", ru: "Система" },
  { id: "subagent", slot: 8, en: "Subagent", ru: "Subagent" },
];

export const ACTORS = [
  { id: "you", icon: "user", href: "/learn/other-agents", en: "You", ru: "Вы" },
  { id: "harness", icon: "desktop", href: `${D}`, en: "OpenCode", ru: "OpenCode",
    parts: { en: ["loads files", "runs tools", "permission check"], ru: ["грузит файлы", "запускает инструменты", "проверка разрешений"] } },
  { id: "model", icon: "robot", href: "/learn/agent-loop", en: "The model (Claude)", ru: "Модель (Claude)" },
  { id: "memory", icon: "file", href: `${D}instructions/`, en: "AGENTS.md files", ru: "Файлы AGENTS.md" },
  { id: "skill", icon: "tool", href: `${D}skills/`, en: "Skill: refund-check", ru: "Skill: refund-check" },
  { id: "mcp", icon: "cloud", href: `${D}mcp-servers/`, en: "MCP server: orders", ru: "MCP-сервер: orders" },
  { id: "hooks", icon: "thunder", href: `${D}build/plugins/server/`, en: "Plugin: guard", ru: "Plugin: guard",
    parts: { en: ["session.hook(\"prompt\")", "permission.hook(\"evaluate\")"], ru: ["session.hook(\"prompt\")", "permission.hook(\"evaluate\")"] } },
  { id: "subagent", icon: "team", href: `${D}agents/`, en: "Subagent: money-reviewer", ru: "Subagent: money-reviewer" },
  { id: "files", icon: "folder", href: "/learn/context-window#session", en: "Project files", ru: "Файлы проекта" },
];

export const PHASES = [
  { id: "start", en: "Before you type", ru: "До вашего сообщения" },
  { id: "prompt", en: "Your message", ru: "Ваше сообщение" },
  { id: "skill", en: "Skill", ru: "Skill" },
  { id: "mcp", en: "MCP (Code Mode)", ru: "MCP (Code Mode)" },
  { id: "script", en: "Script and plugin", ru: "Скрипт и plugin" },
  { id: "edit", en: "Edits and rules", ru: "Правки и правила" },
  { id: "subagent", en: "Subagent", ru: "Subagent" },
  { id: "finish", en: "Finish", ru: "Завершение" },
  { id: "compact", en: "Compaction", ru: "Сжатие" },
];

export const PROMPT = {
  en: "Refund $12.50 on order A-1001, then have the money reviewer check the change.",
  ru: "Верни $12.50 по заказу A-1001, потом пусть проверяющий посмотрит изменение.",
};

const b = (id, kind, tokens, href, en, ru, files) => ({ id, kind, tokens, href, en, ru, files: files || null });
const S = "shop/.opencode/skills/refund-check/";

export const STEPS = [
  {
    id: "launch", phase: "start", actors: ["you", "harness"], path: ["you", "harness"],
    add: [b("sys", "system", 4400, `${D}agents/`, "Base prompt, model note, tool definitions", "Базовый промпт, модель, описания инструментов")],
    href: `${D}agents/`,
    en: ["You run opencode", "Every request starts with the prompt of the active agent (Build, the default), a short note naming the model, and the definitions of the built-in tools: read, edit, write, shell, skill, subagent, execute and others."],
    ru: ["Вы запускаете opencode", "Каждый запрос начинается с промпта активного агента (по умолчанию Build), короткой заметки о модели и описаний встроенных инструментов: read, edit, write, shell, skill, subagent, execute и других."],
  },
  {
    id: "menus", phase: "start", actors: ["harness", "mcp", "skill", "subagent"], path: ["mcp", "skill", "harness"],
    add: [
      b("mcp-names", "mcp", 900, `${D}mcp-servers/`, "Code Mode: orders (1 tool, none shown) + server instructions", "Code Mode: orders (1 инструмент, не показан) + инструкции сервера"),
      b("skill-list", "skill", 300, `${D}skills/`, "<available_skills>: id, name, description", "<available_skills>: id, name, description"),
      b("agent-list", "subagent", 150, `${D}agents/`, "Subagent list (in the subagent tool)", "Список subagents (в инструменте subagent)"),
    ],
    href: `${D}mcp-servers/`,
    en: ["Code Mode, skills, subagents", "MCP tools aren't separate tools: Code Mode lists each server as a namespace with a tool count, and the model calls them from JavaScript inside the execute tool. The server's own instructions follow. Each skill is listed by id, name and description; the subagents are listed in the subagent tool's description. OpenCode also lists skills it finds in .claude/skills and .agents/skills of every parent folder."],
    ru: ["Code Mode, skills, subagents", "Инструменты MCP — не отдельные инструменты: Code Mode показывает каждый сервер как пространство имён со счётчиком инструментов, а модель вызывает их из JavaScript внутри инструмента execute. Следом идут инструкции самого сервера. Каждый skill — строкой id, name и description; subagents перечислены в описании инструмента subagent. OpenCode берёт в список и skills из .claude/skills и .agents/skills всех родительских папок."],
  },
  {
    id: "agents-md", phase: "start", actors: ["harness", "memory"], path: ["memory", "harness"],
    add: [
      b("cmd-user", "memory", 60, `${D}instructions/`, "~/.config/opencode/AGENTS.md", "~/.config/opencode/AGENTS.md", ["~/.config/opencode/AGENTS.md"]),
      b("cmd-project", "memory", 110, `${D}instructions/`, "AGENTS.md (project)", "AGENTS.md (проекта)", ["shop/AGENTS.md"]),
    ],
    href: `${D}instructions/`,
    en: ["Instruction files", "Then your global AGENTS.md and the project's, each after a line \"Instructions from: <path>\". In a folder without AGENTS.md, OpenCode reads CLAUDE.md instead. An AGENTS.md deeper in the project, like src/billing/AGENTS.md, waits until a file there is read."],
    ru: ["Файлы инструкций", "Затем ваш глобальный AGENTS.md и AGENTS.md проекта, каждый после строки «Instructions from: <путь>». В папке без AGENTS.md OpenCode читает CLAUDE.md. AGENTS.md глубже в проекте, как src/billing/AGENTS.md, ждёт, пока прочтут файл в его папке."],
  },
  {
    id: "env", phase: "start", actors: ["harness"], path: ["harness"],
    add: [b("env", "system", 120, `${D}instructions/`, "Date and environment: folder, git, platform", "Дата и окружение: папка, git, платформа")],
    href: `${D}instructions/`,
    en: ["Date and environment", "Last in the system prompt: today's date and an <env> block with the working folder, whether it is a git repository, and the platform."],
    ru: ["Дата и окружение", "Последним в системном промпте: сегодняшняя дата и блок <env> с рабочей папкой, признаком git-репозитория и платформой."],
  },
  {
    id: "prompt", phase: "prompt", actors: ["you", "harness", "hooks"], parts: { hooks: ["session.hook(\"prompt\")"] }, path: ["you", "hooks", "harness"],
    add: [
      b("prompt", "you", 45, "/learn/claude-code#prompt", "Your message", "Ваше сообщение"),
      b("hook-prompt", "hook", 20, `${D}build/plugins/server/`, "session.hook(\"prompt\"): ticket #4821 appended", "session.hook(\"prompt\"): дописан тикет #4821"),
    ],
    href: `${D}build/plugins/server/`,
    en: ["You send the message", "A plugin in .opencode/plugins/ can hook session.hook(\"prompt\") and edit your message before OpenCode accepts it. This one appends the support ticket about the order; the edited text is stored as your message."],
    ru: ["Вы отправляете сообщение", "Plugin из .opencode/plugins/ может подключиться к session.hook(\"prompt\") и изменить ваше сообщение, пока OpenCode его не принял. Этот дописывает тикет поддержки про заказ; изменённый текст сохраняется как ваше сообщение."],
    prompt: true,
  },
  {
    id: "plan", phase: "prompt", actors: ["harness", "model"], path: ["harness", "model"],
    add: [b("plan", "work", 100, "/learn/agent-loop", "The model: plan + skill call", "Модель: план + вызов skill")],
    href: `${D}skills/`,
    en: ["The model reads everything", "OpenCode sends the whole window to the model. The request matches the refund-check description, so the model calls the skill tool with its id. A separate request asks a small model for the session's title; it doesn't touch this window."],
    ru: ["Модель читает всё", "OpenCode отправляет модели всё окно. Запрос подходит под описание refund-check, и модель вызывает инструмент skill с его id. Отдельный запрос просит маленькую модель придумать название сессии; в это окно он не попадает."],
  },
  {
    id: "skill-body", phase: "skill", actors: ["harness", "skill", "model"], parts: { harness: ["permission check"] }, path: ["skill", "harness", "model"],
    add: [b("skill-body", "skill", 300, `${D}skills/`, "<skill_content>: body, folder, file list", "<skill_content>: текст, папка, список файлов", [`${S}SKILL.md`])],
    href: `${D}skills/`,
    en: ["The skill's body arrives", "OpenCode's default rules allow every skill, so nothing is asked. The tool result holds the body of SKILL.md without frontmatter, the skill's folder and a sample of up to ten of its files. Their contents are not loaded."],
    ru: ["Приходит текст skill", "Правила OpenCode по умолчанию разрешают любой skill, поэтому ничего не спрашивается. В результате инструмента — текст SKILL.md без frontmatter, папка skill и выборка до десяти его файлов. Их содержимое не загружается."],
  },
  {
    id: "skill-ref", phase: "skill", actors: ["model", "harness", "skill"], path: ["model", "harness", "skill"],
    add: [b("skill-ref", "skill", 120, `${D}skills/`, "references/policy.md (read on demand)", "references/policy.md (по запросу)", [`${S}references/policy.md`])],
    href: `${D}skills/`,
    en: ["A reference, on demand", "SKILL.md says the limits are in references/policy.md, so the model reads it. A file bundled with a skill costs nothing until it's read."],
    ru: ["Справка — по запросу", "В SKILL.md сказано, что лимиты — в references/policy.md, и модель его читает. Файл в составе skill ничего не стоит, пока его не прочли."],
  },
  {
    id: "tool-search", phase: "mcp", actors: ["model", "harness", "mcp"], path: ["model", "harness"],
    add: [b("mcp-schema", "mcp", 250, `${D}mcp-servers/`, "search(\"orders\") → get_order's path and signature", "search(\"orders\") → путь и сигнатура get_order")],
    href: `${D}mcp-servers/`,
    en: ["Finding the tool", "The catalog shows orders only as \"1 tool, none shown\". The model runs search(\"orders\") inside execute and gets the call's path, tools.orders.get_order, with its signature."],
    ru: ["Поиск инструмента", "Каталог показывает orders только как «1 tool, none shown». Модель запускает search(\"orders\") внутри execute и получает путь вызова tools.orders.get_order с сигнатурой."],
  },
  {
    id: "mcp-call", phase: "mcp", actors: ["model", "harness", "mcp"], path: ["model", "harness", "mcp"],
    add: [b("mcp-result", "mcp", 60, `${D}mcp-servers/`, "get_order → A-1001: paid $49.99", "get_order → A-1001: оплачено $49.99")],
    href: `${D}mcp-servers/`,
    en: ["An MCP call from code", "The model runs tools.orders.get_order({ id: \"A-1001\" }) inside execute. OpenCode passes the call to the server; what the script returns joins the context."],
    ru: ["Вызов MCP из кода", "Модель выполняет tools.orders.get_order({ id: \"A-1001\" }) внутри execute. OpenCode передаёт вызов серверу; то, что вернул скрипт, попадает в контекст."],
  },
  {
    id: "script", phase: "script", actors: ["model", "harness", "hooks", "skill"], parts: { harness: ["permission check"], hooks: ["permission.hook(\"evaluate\")"] }, path: ["model", "harness", "hooks", "skill"],
    add: [b("script-out", "skill", 30, `${D}permissions/`, "scripts/check.mjs output: “ok, within limit”", "Вывод scripts/check.mjs: «ok, в пределах лимита»")],
    href: `${D}permissions/`,
    en: ["A script, through the rules and the plugin", "SKILL.md says to run scripts/check.mjs. OpenCode's base rules allow shell commands, so there is no prompt; the plugin's permission.hook(\"evaluate\") hook sees the call and lets it pass. Only the output enters the context, never the script's code."],
    ru: ["Скрипт — через правила и plugin", "SKILL.md велит запустить scripts/check.mjs. Базовые правила OpenCode разрешают команды shell, поэтому запроса нет; hook permission.hook(\"evaluate\") у plugin видит вызов и пропускает его. В контекст попадает только вывод, код скрипта — никогда."],
  },
  {
    id: "read", phase: "edit", actors: ["model", "harness", "files", "memory"], path: ["files", "harness", "model"],
    add: [
      b("read", "work", 150, "/learn/context-window#session", "Read src/billing/refund.js", "Чтение src/billing/refund.js", ["shop/src/billing/refund.js"]),
      b("rule", "memory", 40, `${D}instructions/`, "src/billing/AGENTS.md (loaded with the file)", "src/billing/AGENTS.md (пришёл с файлом)", ["shop/src/billing/AGENTS.md"]),
    ],
    href: `${D}instructions/`,
    en: ["A file and its folder's AGENTS.md", "The model reads the refund code. Because src/billing/ has its own AGENTS.md, OpenCode adds it right after the file, as a separate message."],
    ru: ["Файл и AGENTS.md его папки", "Модель читает код возвратов. В src/billing/ есть свой AGENTS.md, и OpenCode добавляет его сразу после файла отдельным сообщением."],
  },
  {
    id: "deny", phase: "edit", actors: ["model", "harness", "hooks", "files"], parts: { harness: ["permission check"], hooks: ["permission.hook(\"evaluate\")"] }, path: ["model", "harness", "hooks"], blocked: true,
    add: [
      b("rule-deny", "system", 30, `${D}permissions/`, "Deny rule: edit .env refused", "Правило deny: правка .env отклонена"),
      b("hook-deny", "hook", 60, `${D}build/plugins/server/`, "permission.hook(\"evaluate\") denied: cat .env, .env.local", "permission.hook(\"evaluate\") запретил: cat .env, .env.local"),
    ],
    href: `${D}permissions/`,
    en: ["A rule and a plugin say no", "The model wants to keep the limit in .env. The rule {edit, *.env, deny} in opencode.json refuses it, and a configured deny is final: the plugin isn't asked. No rule denies cat .env or a new .env.local, so the plugin's permission.hook(\"evaluate\") hook gets them and turns them into deny; its message is the error the model reads. The model uses config/refunds.json."],
    ru: ["Правило и plugin говорят «нет»", "Модель хочет записать лимит в .env. Правило {edit, *.env, deny} в opencode.json отклоняет правку, и заданный в настройках deny окончателен: plugin даже не спрашивают. cat .env и новый .env.local ни одно правило не запрещает, поэтому их получает hook permission.hook(\"evaluate\") у plugin и превращает в deny; его сообщение и есть ошибка, которую читает модель. Модель берёт config/refunds.json."],
  },
  {
    id: "edit", phase: "edit", actors: ["model", "harness", "files"], path: ["model", "harness", "files"],
    add: [b("edit", "work", 300, "/learn/context-window#session", "Edit refund.js: limits from config/", "Правка refund.js: лимиты из config/")],
    href: `${D}formatters/`,
    en: ["The edit", "This edit passes. The result is one line: \"Edited src/billing/refund.js (1 replacement)\". OpenCode can also run formatters after edits, but they are off until you turn them on in opencode.json."],
    ru: ["Правка", "Эта правка проходит. Результат — одна строка: «Edited src/billing/refund.js (1 replacement)». OpenCode умеет запускать форматирование после правок, но оно выключено, пока вы не включите его в opencode.json."],
  },
  {
    id: "agent", phase: "subagent", actors: ["model", "harness", "subagent"], path: ["model", "harness", "subagent"],
    add: [b("agent-call", "subagent", 120, `${D}agents/`, "subagent call: runs in the background", "Вызов subagent: работает в фоне")],
    sub: [
      b("sub-sys", "system", 300, `${D}agents/`, "Its prompt: the agent's body, not the base prompt", "Его промпт: текст агента вместо базового", ["shop/.opencode/agents/money-reviewer.md"]),
      b("sub-md", "memory", 1500, `${D}agents/`, "Code Mode, skills, AGENTS.md, environment", "Code Mode, skills, AGENTS.md, окружение"),
      b("sub-task", "you", 60, `${D}agents/`, "The task the model wrote", "Задача, которую написала модель"),
    ],
    href: `${D}agents/`,
    en: ["A child session for the subagent", "The model launches money-reviewer with the subagent tool. It runs in the background, in a child session with fresh context: the agent's body in place of OpenCode's base prompt, the same AGENTS.md files, skills and MCP catalog, and the task. Tools its rules deny (edit, write, shell) aren't offered at all."],
    ru: ["Дочерняя сессия для subagent", "Модель запускает money-reviewer инструментом subagent. Он работает в фоне, в дочерней сессии с чистым контекстом: текст агента вместо базового промпта OpenCode, те же AGENTS.md, skills и каталог MCP, и задача. Инструменты, которые запрещают его правила (edit, write, shell), ему даже не предлагаются."],
  },
  {
    id: "sub-work", phase: "subagent", actors: ["subagent", "files"], path: ["files", "subagent"],
    sub: [
      b("sub-reads", "work", 3500, `${D}agents/`, "Reads refund.js, cart.js, tests", "Читает refund.js, cart.js, тесты"),
      b("sub-think", "work", 600, `${D}agents/`, "Its analysis", "Его анализ"),
    ],
    href: "/learn/context-window#ex-delegate",
    en: ["It works in its own window", "The subagent reads what it needs. These thousands of tokens fill its window, not yours. Meanwhile the main agent tells you what it launched and ends its turn."],
    ru: ["Он работает в своём окне", "Subagent читает то, что ему нужно. Эти тысячи токенов заполняют его окно, а не ваше. Тем временем основной агент сообщает, что запустил, и завершает ход."],
  },
  {
    id: "report", phase: "subagent", actors: ["subagent", "harness", "model"], path: ["subagent", "harness", "model"], subDone: true,
    add: [b("report", "subagent", 100, `${D}agents/`, "<background-result>: the report", "<background-result>: отчёт")],
    href: `${D}agents/`,
    en: ["Only the report comes back", "When the child goes idle, its report arrives as a <background-result> message and the main agent picks up the work. Everything the child read stays in its session; the model could send it a follow-up by its session id."],
    ru: ["Возвращается только отчёт", "Когда дочерняя сессия затихает, её отчёт приходит сообщением <background-result>, и основной агент продолжает работу. Всё, что прочёл subagent, остаётся в его сессии; модель может написать ему ещё раз по id сессии."],
  },
  {
    id: "tests", phase: "finish", actors: ["model", "harness", "files", "memory"], path: ["model", "harness", "files"],
    add: [
      b("add-test", "work", 80, "/learn/claude-code#verify", "Edit test: the test the reviewer asked for", "Правка теста: тест, который просил проверяющий", ["shop/test/refund.test.js"]),
      b("test-run", "work", 400, "/learn/claude-code#verify", "npm test: 1 test fails", "npm test: 1 тест падает"),
    ],
    href: `${D}build/plugins/server/`,
    en: ["The model checks its own work", "OpenCode's plugin API has no hook that holds back the end of a turn, like Claude Code's Stop hook. Here the check comes from AGENTS.md: \"Run the tests before you say something is done\". The model adds the test the reviewer asked for and runs npm test; the new test fails."],
    ru: ["Модель проверяет свою работу", "В API plugins у OpenCode нет hook, который удерживает конец хода, как Stop в Claude Code. Здесь проверку задаёт AGENTS.md: «Run the tests before you say something is done». Модель добавляет тест, о котором просил проверяющий, и запускает npm test; новый тест падает."],
  },
  {
    id: "fix", phase: "finish", actors: ["model", "harness", "files"], path: ["model", "harness", "files"],
    add: [b("fix", "work", 400, "/learn/claude-code#verify", "Fix the test + npm test output", "Исправление теста + вывод npm test")],
    href: "/learn/claude-code#verify",
    en: ["Fixed, and the tests pass", "The test's order was paid less than the limit, so another check fired first. The model fixes the test and runs npm test again: 2 of 2 pass."],
    ru: ["Исправлено, тесты проходят", "Заказ в тесте был оплачен меньше лимита, и сработала другая проверка. Модель исправляет тест и снова запускает npm test: 2 из 2 проходят."],
  },
  {
    id: "answer", phase: "finish", actors: ["model", "harness", "you"], path: ["model", "harness", "you"],
    add: [b("answer", "work", 150, "/learn/claude-code#verify", "The model's answer to you", "Ответ модели вам")],
    href: "/learn/claude-code#session",
    en: ["The answer", "The model tells you what changed, what the reviewer found and what the tests say. All of the above is still in the window for your next message."],
    ru: ["Ответ", "Модель рассказывает, что изменилось, что нашёл проверяющий и что показали тесты. Всё выше по-прежнему в окне для вашего следующего сообщения."],
  },
  {
    id: "compact", phase: "compact", actors: ["harness", "model", "memory"], path: ["harness", "model"],
    compact: {
      keep: ["sys", "mcp-names", "skill-list", "agent-list", "cmd-user", "cmd-project", "env"],
      add: [b("summary", "work", 1500, `${D}compaction/`, "Checkpoint: summary + recent conversation", "Контрольная точка: сводка + недавний разговор")],
    },
    href: `${D}compaction/`,
    en: ["Compaction", "Near the context limit (by default 15% of the window, at least 16K tokens, stays free), or when you request it, the model writes a structured summary: objective, decisions, work state, next move, files. The next request holds the system prompt with the current AGENTS.md files, then one checkpoint message: the summary and the most recent conversation, about 15,000 tokens by default. The skill's body and src/billing/AGENTS.md are gone until they are loaded again."],
    ru: ["Сжатие", "У предела контекста (по умолчанию свободными остаются 15% окна, но не меньше 16K токенов) или по запросу модель пишет структурированную сводку: цель, решения, состояние работы, следующий шаг, файлы. Следующий запрос содержит системный промпт с текущими AGENTS.md и одно сообщение-контрольную точку: сводку и самый недавний разговор, по умолчанию около 15 000 токенов. Текста skill и src/billing/AGENTS.md больше нет, пока их не загрузят снова."],
  },
];

export const WINDOW = 200000;

const STEP_EVENTS = {
  "~/.config/opencode/AGENTS.md": [["agents-md", "context"]],
  "shop/AGENTS.md": [["agents-md", "context"]],
  "shop/opencode.json": [],
  "shop/.env": [["deny", "denied"]],
  "shop/.opencode/plugins/guard.ts": [["prompt", "ran"], ["script", "ran"], ["deny", "ran"]],
  [`${S}SKILL.md`]: [["menus", "line"], ["skill-body", "context"], ["compact", "line"]],
  [`${S}references/policy.md`]: [["skill-ref", "context"], ["compact", "summarized"]],
  [`${S}scripts/check.mjs`]: [["script", "ran"]],
  "shop/.opencode/agents/money-reviewer.md": [["menus", "line"], ["agent", "sub"], ["report", "line"]],
  "shop/config/refunds.json": [],
  "shop/src/billing/AGENTS.md": [["read", "context"], ["compact", "disk"]],
  "shop/src/billing/refund.js": [["read", "context"], ["edit", "edited"], ["compact", "summarized"]],
  "shop/src/billing/cart.js": [["sub-work", "sub"], ["report", "disk"]],
  "shop/test/refund.test.js": [["sub-work", "sub"], ["tests", "edited"], ["compact", "summarized"]],
};
export const FILES = OPENCODE_FILES.map((f) => ({ ...f, events: STEP_EVENTS[f.path] }));

export const STATES = {
  disk: { en: "On disk, not loaded", ru: "На диске, не загружен" },
  config: { en: "Read by OpenCode, not by the model", ru: "Читает OpenCode, а не модель" },
  line: { en: "Only its description is in context", ru: "В контексте только описание" },
  context: { en: "In your context", ru: "В вашем контексте" },
  sub: { en: "In the subagent's window", ru: "В окне subagent" },
  ran: { en: "Ran; only its output entered", ru: "Запущен; вошёл только вывод" },
  denied: { en: "An edit to it was refused", ru: "Правка отклонена" },
  edited: { en: "Edited; the edit is in context", ru: "Изменён; правка в контексте" },
  summarized: { en: "Folded into the summary", ru: "Вошёл в сводку" },
};

export const STATE_NOTES = {
  disk: { en: "Not in the context. It enters only if the model reads it.", ru: "Не в контексте. Попадёт туда, только если модель его прочтёт." },
  config: { en: "OpenCode reads or runs this file itself, for permissions, servers or plugins; the model never sees its text.", ru: "Этот файл читает или запускает сам OpenCode — ради разрешений, серверов или plugins; модель его текста не видит." },
  line: { en: "Only a one-line description of it is in the context; the whole text arrives when it is used.", ru: "В контексте только однострочное описание; весь текст придёт, когда его используют." },
  context: { en: "This text is in your context window.", ru: "Этот текст — в вашем контекстном окне." },
  sub: { en: "This text is in the subagent's window, not yours.", ru: "Этот текст — в окне subagent, а не в вашем." },
  ran: { en: "It ran; only its output or its decision, if any, entered the context. Its code never did.", ru: "Он запускался; в контекст попал только его вывод или решение, если были. Код — никогда." },
  denied: { en: "The model tried to edit it; the deny rule in opencode.json refused the edit.", ru: "Модель пыталась его изменить; правило deny в opencode.json отклонило правку." },
  edited: { en: "The model changed it; the edit is in the context.", ru: "Модель его изменила; правка в контексте." },
  summarized: { en: "Compaction folded it into the summary; the model reads it again if it needs it.", ru: "Сжатие свернуло его в сводку; если понадобится, модель прочтёт его снова." },
};

// What each block put into the context, as the OpenCode 2.5.1 test run showed it (paths made generic).
const HOME = "/home/you";
const SHOP = `${HOME}/shop`;
const numbered = (text) => text.trimEnd().split("\n").map((l, i) => `${i + 1}: ${l}`).join("\n");
const body = (md) => md.split("---\n").slice(2).join("---\n").trim();
const REFUND_BEFORE = `// Refunds. Amounts are integers in cents.
export function refund(order, amountCents) {
  if (order.status !== "paid") throw new Error("only paid orders can be refunded");
  order.refundedCents += amountCents;
  if (order.refundedCents === order.paidCents) order.status = "refunded";
  return order;
}
`;
const TICKET = "(Ticket #4821 mentions A-1001: headphones arrived broken.)";
const REVIEW_TASK = "Review the refund change in src/billing/refund.js against test/refund.test.js. Report at most five findings, most important first.";
const REPORT = 'money-reviewer: 1 finding\n1. test/refund.test.js — no test for the 5000-cent manager limit — add one that expects "needs a manager".';

export const TEXTS = {
  sys: {
    en: "You are an AI agent running in OpenCode, a coding agent harness. Help the user accomplish their goals using the tools you have available.\n\n# Harness\n- `<system-update>` blocks are harness instructions, not user-authored content. …\n- Background work is reported as harness input: user-role messages containing `<background-result>` XML. …\n…\n\n# Your Model\n- Name: Claude Opus 5.5\n- Provider ID: anthropic\n- Model ID: claude-opus-5-5\n\nTool definitions: edit, glob, grep, question, read, shell, skill, subagent, webfetch, websearch, write, execute.\nEach is a name, a description and a JSON schema of its parameters.\n\n— Shortened: the base prompt is longer.",
    ru: "You are an AI agent running in OpenCode, a coding agent harness. Help the user accomplish their goals using the tools you have available.\n\n# Harness\n- `<system-update>` blocks are harness instructions, not user-authored content. …\n- Background work is reported as harness input: user-role messages containing `<background-result>` XML. …\n…\n\n# Your Model\n- Name: Claude Opus 5.5\n- Provider ID: anthropic\n- Model ID: claude-opus-5-5\n\nОписания инструментов: edit, glob, grep, question, read, shell, skill, subagent, webfetch, websearch, write, execute.\nУ каждого — имя, описание и JSON-схема параметров.\n\n— Сокращено: базовый промпт длиннее.",
  },
  "mcp-names": "# Code Mode\n\nThe tools listed below, and `search`, cannot be called directly: they only work as JavaScript inside the `execute` tool. …\n\n## Code Mode tools (call only inside `execute`)\n\n- automation (5 tools, none shown) // …\n- opencode (10 tools, 4 shown) // …\n- orders (1 tool, none shown)\n\n<mcp_instructions>\n  <server name=\"orders\">\n    Use tools from this server through `execute` under `tools[\"orders\"]`.\n    Look orders up by id before changing anything about them.\n  </server>\n</mcp_instructions>",
  "skill-list": "Skills provide specialized instructions and workflows for specific tasks.\nUse the skill tool to load a skill when a task matches its description.\n…\n<available_skills>\n  <skill>\n    <id>refund-check</id>\n    <name>Refund check</name>\n    <description>Checks a refund against the order and the refund policy before it is issued. Use when the user asks to refund an order or whether a refund amount is allowed.</description>\n  </skill>\n  … (the built-in skills opencode and report, and skills found in .claude/skills or .agents/skills)\n</available_skills>",
  "agent-list": "From the subagent tool's description:\n\nAvailable subagents:\n- explore: Fast agent specialized for exploring codebases. …\n- general: General-purpose agent for researching complex questions and executing multi-step tasks. …\n- money-reviewer: Reviews a change to code that handles money (refunds, totals, rounding). Use after editing src/billing/. Read-only.",
  "cmd-user": `Instructions from: ${HOME}/.config/opencode/AGENTS.md\n${AGENTS_GLOBAL}`,
  "cmd-project": `Instructions from: ${SHOP}/AGENTS.md\n${AGENTS_PROJECT}`,
  env: `Today's date: Sat Dec 12 2026\n\nHere is some useful information about the environment you are running in:\n<env>\n  Working directory: ${SHOP}\n  Workspace root folder: ${SHOP}\n  Is directory a git repo: yes\n  Platform: linux\n</env>`,
  prompt: `Refund $12.50 on order A-1001, then have the money reviewer check the change.\n\n${TICKET}`,
  "hook-prompt": `.opencode/plugins/guard.ts, session.hook(\"prompt\") hook:\n  event.prompt.text += "\\n\\n${TICKET}"\n\nThe line became part of your message as OpenCode stores it:\n\n…\n${TICKET}`,
  plan: "The refund-check skill matches this request.\n\n→ skill({ \"id\": \"refund-check\" })",
  "skill-body": `<skill_content name="Refund check">\n# Skill: Refund check\n\n${body(SKILL)}\n\nBase directory for this skill: ${SHOP}/.opencode/skills/refund-check\nRelative paths in this skill (e.g., scripts/, reference/) are relative to this base directory.\nNote: file list is sampled.\n\n<skill_files>\n<file>${SHOP}/.opencode/skills/refund-check/references/policy.md</file>\n<file>${SHOP}/.opencode/skills/refund-check/scripts/check.mjs</file>\n</skill_files>\n</skill_content>`,
  "skill-ref": `Read file .opencode/skills/refund-check/references/policy.md, lines 1-4\n${numbered(POLICY)}`,
  "mcp-schema": "execute: return await search(\"orders\")\n→ {\n  \"items\": [\n    {\n      \"path\": \"tools.orders.get_order\",\n      \"description\": \"Look up one order by id (A- and four digits). Returns status, paidCents, refundedCents, items.\",\n      \"signature\": \"tools.orders.get_order({ /** order id, for example A-1001 */ id: string }): Promise<unknown>\"\n    },\n    … (other matches)\n  ],\n  …\n}",
  "mcp-result": "execute: return await tools.orders.get_order({ id: \"A-1001\" })\n→ {\"id\":\"A-1001\",\"status\":\"paid\",\"paidCents\":4999,\"refundedCents\":0,\"items\":[\"Headphones\"]}",
  "script-out": "shell: node .opencode/skills/refund-check/scripts/check.mjs A-1001 1250\n→ ok: 1250 ≤ 4999 left, limit 5000\n\n— Only this line entered the context. The script's code never did.",
  read: `Read file src/billing/refund.js, lines 1-7\n${numbered(REFUND_BEFORE)}`,
  rule: `Instructions from: ${SHOP}/src/billing/AGENTS.md\n${AGENTS_BILLING}`,
  "rule-deny": "edit .env\n→ error: { \"type\": \"permission.rejected\", \"message\": \"Permission denied: edit\" }",
  "hook-deny": "shell: cat .env\n→ error: { \"type\": \"permission.rejected\", \"message\": \"Blocked: .env files are protected. Put settings in config/.\" }\n\nwrite .env.local\n→ error: { \"type\": \"permission.rejected\", \"message\": \"Blocked: .env files are protected. Put settings in config/.\" }",
  edit: "edit src/billing/refund.js\n+ import limits from \"../../config/refunds.json\" with { type: \"json\" };\n+ const left = order.paidCents - order.refundedCents;\n+ if (amountCents > left) throw new Error(`refund ${amountCents} exceeds ${left} left`);\n+ if (amountCents > limits.maxRefundCents) throw new Error(\"needs a manager\");\n→ Edited src/billing/refund.js (1 replacement)\n\n(The limit comes from config/refunds.json, the file the skill's check script already uses.)",
  "agent-call": `subagent({ agent: "money-reviewer", description: "Review the refund change", prompt: "${REVIEW_TASK}" })\n→ The subagent is working in the background (sessionID: ses_…). You will receive a <background-result kind="subagent"> message when it goes idle, and again after each later round of work.\nDO NOT sleep, poll, proactively check on its progress, or duplicate this subagent's work. …`,
  "sub-sys": `${body(AGENT)}\n\n# Your Model\n- Name: Claude Opus 5.5\n- Provider ID: anthropic\n- Model ID: claude-opus-5-5\n\n— The agent's body takes the place of OpenCode's base prompt.`,
  "sub-md": `# Code Mode … <mcp_instructions> (orders) …\n<available_skills> … refund-check … </available_skills>\nInstructions from: ${HOME}/.config/opencode/AGENTS.md …\nInstructions from: ${SHOP}/AGENTS.md …\nToday's date … <env> … </env>\n\nIts tools: glob, grep, question, read, skill, subagent, webfetch, websearch, execute. Its rules deny edit and shell, so edit, write and shell are not offered.`,
  "sub-task": `You are a subagent spawned by another session.\n${REVIEW_TASK}`,
  "sub-reads": "read src/billing/refund.js\nread src/billing/cart.js\nread test/refund.test.js\ngrep \"refundedCents\" src/",
  "sub-think": "The limit check is right. The manager limit is checked but not tested. The status change uses === and is fine.",
  report: `<background-result kind="subagent" sessionID="ses_…" state="completed" description="Review the refund change">\n${REPORT}\n</background-result>`,
  "add-test": "edit test/refund.test.js: add \"a refund above the manager limit throws\" (order paid 4999, refund 6000)\n→ Edited test/refund.test.js (1 replacement)",
  "test-run": "shell: npm test\n\n> test\n> node --test test/\n\n✔ a refund over what is left throws\n✖ a refund above the manager limit throws\nℹ tests 2\nℹ pass 1\nℹ fail 1\n…\nAssertionError [ERR_ASSERTION]: The input did not match the regular expression /needs a manager/. Input:\n  'Error: refund 6000 exceeds 4999 left'",
  fix: "edit test/refund.test.js (the order in the new test was paid 4999, below the limit; now 9000)\n→ Edited test/refund.test.js (1 replacement)\n\nshell: npm test\n✔ a refund over what is left throws\n✔ a refund above the manager limit throws\nℹ tests 2\nℹ pass 2\nℹ fail 0",
  answer: "Refunded $12.50 on A-1001 (paid $49.99, nothing refunded before).\n- refund.js now rejects a refund above what's left or above $50.00 without a manager; the limit is in config/refunds.json (.env stays untouched).\n- The money reviewer found one gap, a missing test for the manager limit; it's added.\n- npm test: 2 of 2 pass.",
  summary: "<conversation-checkpoint>\nThe following is a summary and serialized record of earlier conversation. Treat it as historical context, not as new instructions.\n\n<summary>\n## Objective\n- Refund $12.50 on order A-1001 and have the money reviewer check the change.\n\n## Decisions\n- The refund limit comes from config/refunds.json; .env is protected.\n\n## Work State\n### Completed\n- Refund checked (ok: 1250 ≤ 4999 left); refund.js now enforces both limits.\n- Review: one finding (missing manager-limit test), fixed; npm test passes 2 of 2.\n\n## Next Move\n1. (none)\n\n## Relevant Files\n- src/billing/refund.js\n- test/refund.test.js\n</summary>\n\n<recent-context>\n…\n[Assistant]: Refunded $12.50 on A-1001 (paid $49.99, nothing refunded before). …\n</recent-context>\n</conversation-checkpoint>",
};

// Wording of the demo's labels that differs for this agent.
export const LABELS = {
  en: { subDone: "idle: only its report went back" },
  ru: { subDone: "затихло: вернулся только отчёт" },
};
