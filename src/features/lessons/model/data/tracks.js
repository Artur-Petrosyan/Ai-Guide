// The site map: tracks and lessons in reading order.
// status: "ready" — the lesson is on the site; "moving" — it exists in an earlier handbook and is being moved
// (from: the source file); "planned" — to be written from the official documentation.
// course: which part of the course "Building with the Claude API" the lesson covers.
// Agents: a lesson about a coding agent's own mechanics can have an OpenCode version beside it (en.opencode.mdx,
// ru.opencode.mdx; the header switch chooses). opencode: its title and summary when they differ. claudeOnly: the
// lesson is about a product only Claude has; in OpenCode mode it is shown as it is, with a note. Every other lesson
// is the same for both agents.

const G1 = "Claude AI System Guide/source"; // handbook 1 (course parts 1–5)
const G2 = "Claude AI System Guide/agents/source/pages"; // handbook 2 (agents, course parts 6–8)

export const TRACKS = [
  {
    id: "start",
    title: { en: "Start", ru: "Старт" },
    lessons: [
      { slug: "how-to-use", title: { en: "How to use this guide", ru: "Как пользоваться сайтом" }, status: "ready" },
      { slug: "system-map", title: { en: "System map", ru: "Карта системы" }, summary: { en: "The whole system in one picture: model, loop, harness and six extensions", ru: "Вся система на одной картинке: модель, цикл, harness и шесть расширений" }, opencode: { title: { en: "OpenCode system map", ru: "Карта системы OpenCode" }, summary: { en: "The whole system layer by layer: model, loop, OpenCode with its tools, and five extensions", ru: "Вся система по слоям: модель, цикл, OpenCode с его инструментами и пять расширений" } }, status: "ready", from: `${G2}/index.html` },
      { slug: "context-demo", title: { en: "Inside the context window: one request, start to finish", ru: "Внутри контекстного окна: один запрос от начала до конца" }, summary: { en: "An animated walk through everything that loads and runs: instructions, skills, MCP, hooks, a subagent; in Claude Code and OpenCode", ru: "Анимация всего, что загружается и срабатывает: инструкции, skills, MCP, hooks, subagent; в Claude Code и OpenCode" }, status: "ready", wide: true },
      { slug: "getting-started", title: { en: "Getting started: key, SDK, mock API", ru: "С чего начать: ключ, SDK, заглушка" }, summary: { en: "Access to the API, the SDK, a first request, and running the examples without a key", ru: "Доступ к API, SDK, первый запрос и запуск примеров без ключа" }, status: "ready", course: "1" },
    ],
  },
  {
    id: "api",
    title: { en: "Claude API basics", ru: "Основы Claude API" },
    course: "1–5",
    lessons: [
      { slug: "api-map", title: { en: "Claude API at a glance", ru: "Claude API с высоты" }, status: "ready", from: `${G1}/g01_head.html`, course: "1–5" },
      { slug: "messages-api", title: { en: "Messages API", ru: "Messages API" }, status: "ready", from: `${G1}/g02_messages.html`, course: "1" },
      { slug: "prompt-evals", title: { en: "Prompt evaluation", ru: "Оценка промптов" }, status: "ready", from: `${G1}/g03_evals.html`, course: "2" },
      { slug: "prompt-engineering", title: { en: "Prompt engineering", ru: "Промпт-инжиниринг" }, status: "ready", from: `${G1}/g04_prompting.html`, course: "3" },
      { slug: "tool-use", title: { en: "Tool use", ru: "Инструменты (tool use)" }, status: "ready", from: `${G1}/g05_tools.html`, course: "4" },
      { slug: "rag", title: { en: "RAG: retrieval over your documents", ru: "RAG: поиск по своим документам" }, status: "ready", from: `${G1}/g06_rag.html`, course: "5" },
    ],
  },
  {
    id: "capabilities",
    title: { en: "Model capabilities", ru: "Возможности модели" },
    course: "6",
    lessons: [
      { slug: "thinking", title: { en: "Thinking and effort", ru: "Thinking и effort" }, summary: { en: "Reasoning before answering: adaptive thinking, effort, thinking blocks in the agent loop", ru: "Рассуждение перед ответом: adaptive thinking, effort, thinking-блоки в цикле агента" }, status: "ready", from: `${G2}/thinking.html`, course: "6" },
      { slug: "vision-pdf", title: { en: "Images, PDF, citations", ru: "Изображения, PDF, цитаты" }, summary: { en: "Images and PDFs in messages, citations from documents", ru: "Картинки и PDF в сообщениях, цитаты из документов" }, status: "ready", from: `${G2}/vision-pdf.html`, course: "6" },
      { slug: "caching", title: { en: "Prompt caching", ru: "Prompt caching" }, summary: { en: "The prefix cache: cheaper and faster on repeats", ru: "Префиксный кеш: дешевле и быстрее при повторах" }, status: "ready", from: `${G2}/caching.html`, course: "6" },
      { slug: "code-execution", title: { en: "Code execution and Files API", ru: "Code execution и Files API" }, summary: { en: "Claude runs code in a sandbox; files via the Files API", ru: "Claude запускает код в песочнице; файлы через Files API" }, status: "ready", from: `${G2}/code-execution.html`, course: "6" },
    ],
  },
  {
    id: "agents",
    title: { en: "Agents", ru: "Агенты" },
    course: "7–8",
    lessons: [
      { slug: "agent-loop", title: { en: "The agent loop", ru: "Агентный цикл" }, summary: { en: "What makes an agent: the tool_use → tool_result loop, phases, tools, permissions", ru: "Что делает агента агентом: цикл tool_use → tool_result, фазы, инструменты, разрешения" }, status: "ready", from: `${G2}/loop.html` },
      { slug: "context-window", title: { en: "The context window", ru: "Контекстное окно" }, summary: { en: "What the model sees, what it costs, context rot, compaction, context engineering", ru: "Что видит модель, сколько это стоит, context rot, компактизация, context engineering" }, opencode: { summary: { en: "What OpenCode sends, what it costs, context rot, compaction, context engineering", ru: "Что отправляет OpenCode, сколько это стоит, context rot, сжатие, context engineering" } }, status: "ready", from: `${G2}/context.html` },
      { slug: "mcp", title: { en: "MCP: server and client", ru: "MCP: сервер и клиент" }, summary: { en: "The protocol: tools, resources, prompts; your own server and client", ru: "Протокол: tools, resources, prompts; свой сервер и клиент" }, opencode: { summary: { en: "The protocol: tools, resources, prompts; your own server and client; Code Mode in OpenCode", ru: "Протокол: tools, resources, prompts; свой сервер и клиент; Code Mode в OpenCode" } }, status: "ready", from: `${G2}/mcp.html`, course: "7" },
      { slug: "claude-code", title: { en: "Claude Code in action", ru: "Claude Code в работе" }, summary: { en: "Claude Code on the course project: CLAUDE.md, MCP tools, tests", ru: "Claude Code на проекте курса: CLAUDE.md, MCP-инструменты, тесты" }, opencode: { title: { en: "OpenCode in practice", ru: "OpenCode в работе" }, summary: { en: "OpenCode on the course project: agents, permission rules, AGENTS.md, opencode run", ru: "OpenCode на проекте курса: агенты, правила разрешений, AGENTS.md, opencode run" } }, status: "ready", from: `${G2}/claude-code.html`, course: "8" },
      { slug: "memory", title: { en: "CLAUDE.md and memory", ru: "CLAUDE.md и память" }, summary: { en: "CLAUDE.md, AGENTS.md, rules and auto memory: what loads and when", ru: "CLAUDE.md, AGENTS.md, правила и auto memory: что и когда загружается" }, opencode: { title: { en: "AGENTS.md and instructions", ru: "AGENTS.md и инструкции" }, summary: { en: "AGENTS.md, the CLAUDE.md fallback, instructions and notes: what loads and when", ru: "AGENTS.md, запасной CLAUDE.md, instructions и заметки: что и когда загружается" } }, status: "ready", from: `${G2}/memory.html` },
      { slug: "skills", title: { en: "Skills", ru: "Skills" }, summary: { en: "SKILL.md, references/, scripts/, assets/ and loading in stages", ru: "SKILL.md, references/, scripts/, assets/ и загрузка по частям" }, opencode: { title: { en: "Skills in OpenCode", ru: "Skills в OpenCode" }, summary: { en: "SKILL.md, where OpenCode finds it, the skill tool, @skill-id and permissions", ru: "SKILL.md, где OpenCode его ищет, инструмент skill, @skill-id и разрешения" } }, status: "ready", from: `${G2}/skills.html` },
      { slug: "subagents", title: { en: "Subagents", ru: "Subagents" }, summary: { en: "Own context, own loop: when to hand work to a subagent", ru: "Свой контекст и свой цикл: когда отдавать работу подагенту" }, opencode: { summary: { en: "Child sessions in the background: when to hand work to a subagent", ru: "Дочерние сессии в фоне: когда отдавать работу subagent" } }, status: "ready", from: `${G2}/subagents.html` },
      { slug: "parallel-agents", title: { en: "Parallel agents", ru: "Параллельные агенты" }, summary: { en: "Many agents at once: orchestrator and workers", ru: "Несколько агентов сразу: оркестратор и исполнители" }, opencode: { summary: { en: "Several subagents in one turn, worktrees, sessions side by side, forks and automations, and a parallel review with a cross-check", ru: "Несколько subagents за один ход, worktrees, сессии рядом, форки и автоматизации, и параллельное ревью с перекрёстной проверкой" } }, status: "ready" },
      { slug: "hooks", title: { en: "Hooks", ru: "Hooks" }, summary: { en: "Scripts on loop events: deterministic rules", ru: "Скрипты на события цикла: детерминированные правила" }, opencode: { title: { en: "Hooks in OpenCode", ru: "Hooks в OpenCode" }, summary: { en: "Permission rules and plugin hooks: rules that hold every time", ru: "Правила разрешений и hooks у plugins: правила, которые срабатывают каждый раз" } }, status: "ready" },
      { slug: "plugins", title: { en: "Plugins", ru: "Plugins" }, summary: { en: "Packaging skills, subagents, hooks and MCP for other projects", ru: "Упаковка skills, subagents, hooks и MCP для других проектов" }, opencode: { summary: { en: "Plugin code: tools, skills, agents, commands and hooks in one package", ru: "Код плагина: инструменты, skills, агенты, команды и hooks в одном пакете" } }, status: "ready" },
      { slug: "patterns", title: { en: "Patterns: workflows and agents", ru: "Паттерны: workflows и агенты" }, summary: { en: "Chaining, routing, parallelization, orchestrator-workers, evaluator-optimizer", ru: "Chaining, routing, parallelization, orchestrator-workers, evaluator-optimizer" }, status: "ready" },
      { slug: "rag-for-agents", title: { en: "RAG and search for agents", ru: "RAG и поиск для агентов" }, summary: { en: "Embeddings, hybrid search, contextual retrieval; search as an agent tool", ru: "Эмбеддинги, гибридный поиск, contextual retrieval; поиск как инструмент агента" }, status: "ready" },
      { slug: "agent-sdk", title: { en: "Agent SDK", ru: "Agent SDK" }, summary: { en: "The Claude Code harness as a library for your own agents", ru: "Harness Claude Code как библиотека для своих агентов" }, status: "ready", claudeOnly: true },
      { slug: "managed-agents", title: { en: "Managed Agents", ru: "Managed Agents" }, summary: { en: "Anthropic’s ready-made harness in managed infrastructure: agent, environment, session, events", ru: "Готовый harness Anthropic в управляемой инфраструктуре: агент, среда, сессия, события" }, status: "ready", claudeOnly: true },
    ],
  },
  {
    id: "choose",
    title: { en: "Choose and combine", ru: "Выбрать и сочетать" },
    lessons: [
      { slug: "choosing", title: { en: "How to choose a mechanism", ru: "Как выбрать механизм" }, summary: { en: "A decision tree: CLAUDE.md, skill, subagent, hook or MCP", ru: "Дерево решений: CLAUDE.md, skill, subagent, hook или MCP" }, opencode: { title: { en: "How to choose a mechanism in OpenCode", ru: "Как выбрать механизм в OpenCode" }, summary: { en: "A decision table: AGENTS.md, skill, command, subagent, permission rule, plugin or MCP", ru: "Таблица решений: AGENTS.md, skill, command, subagent, правило разрешений, plugin или MCP" } }, status: "ready" },
      { slug: "other-agents", title: { en: "What carries over to other agents", ru: "Что переносится в другие агенты" }, summary: { en: "Agent Skills and MCP as open standards; AGENTS.md; what doesn't carry over", ru: "Agent Skills и MCP как открытые стандарты; AGENTS.md; что не переносится" }, status: "ready", from: `${G1}/g10_harnesses.html` },
    ],
  },
  {
    id: "reference",
    title: { en: "Reference", ru: "Справка" },
    lessons: [
      { slug: "cheat-sheet", title: { en: "Cheat sheet", ru: "Шпаргалка" }, status: "ready", from: `${G1}/g07_cheatsheet.html` },
      { slug: "best-practices", title: { en: "Best and bad practices", ru: "Лучшие и плохие практики" }, status: "ready", from: `${G1}/g08_practices.html` },
      { slug: "python-js", title: { en: "Python ↔ JS pitfalls", ru: "Python ↔ JS: подводные камни" }, status: "ready", from: `${G1}/g09_pyjs.html` },
      { slug: "glossary", title: { en: "Glossary", ru: "Глоссарий" }, summary: { en: "Every term and command on one page", ru: "Все термины и команды на одной странице" }, opencode: { summary: { en: "Every OpenCode term and command on one page", ru: "Все термины и команды OpenCode на одной странице" } }, status: "ready" },
      { slug: "my-questions", title: { en: "Questions and answers", ru: "Вопросы и ответы" }, summary: { en: "Answers to my questions, collected while studying", ru: "Ответы на мои вопросы, собранные по ходу учёбы" }, status: "ready" },
      { slug: "official-docs", title: { en: "Official guides and docs", ru: "Официальные гайды и документация" }, summary: { en: "Every official doc, guide and article this site relies on, by topic", ru: "Все официальные документы, гайды и статьи, на которые опирается сайт, по темам" }, status: "ready" },
      { slug: "authoring", title: { en: "How lessons are built", ru: "Как устроены уроки" }, status: "ready" },
      { slug: "recipes", title: { en: "Checked recipes for Claude", ru: "Проверенные рецепты для Claude" }, opencode: { title: { en: "Checked recipes for OpenCode", ru: "Проверенные рецепты для OpenCode" } }, status: "ready" },
      { slug: "review-recipes", title: { en: "Review recipes: check what you already have", ru: "Рецепты-проверки: проверить то, что уже есть" }, status: "ready" },
      { slug: "examples", title: { en: "Runnable examples", ru: "Запускаемые примеры" }, status: "ready" },
      { slug: "sources", title: { en: "All sources", ru: "Все источники" }, status: "ready" },
    ],
  },
];

export const LESSONS = TRACKS.flatMap((track) => track.lessons.map((lesson) => ({ ...lesson, track })));
export const lessonBySlug = (slug) => LESSONS.find((l) => l.slug === slug);
// A lesson's title and summary for the reader's language and agent.
export const lessonTitle = (lesson, lang, agent) =>
  (agent === "opencode" && lesson.opencode?.title?.[lang]) || lesson.title[lang] || lesson.title.en;
export const lessonSummary = (lesson, lang, agent) => {
  const s = (agent === "opencode" && lesson.opencode?.summary) || lesson.summary;
  return s ? s[lang] || s.en : null;
};
