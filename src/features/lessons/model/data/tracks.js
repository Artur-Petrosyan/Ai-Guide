// The site map: tracks and lessons in reading order.
// status: "ready" — the lesson is on the site; "moving" — it exists in an earlier handbook and is being moved
// (from: the source file); "planned" — to be written from the official documentation.
// course: which part of the course "Building with the Claude API" the lesson covers.

const G1 = "Claude AI System Guide/source"; // handbook 1 (course parts 1–5)
const G2 = "Claude AI System Guide/agents/source/pages"; // handbook 2 (agents, course parts 6–8)

export const TRACKS = [
  {
    id: "start",
    title: { en: "Start", ru: "Старт" },
    lessons: [
      { slug: "how-to-use", title: { en: "How to use this guide", ru: "Как пользоваться сайтом" }, status: "ready" },
      { slug: "system-map", title: { en: "System map", ru: "Карта системы" }, summary: { en: "The whole system in one picture: model, loop, harness and six extensions", ru: "Вся система на одной картинке: модель, цикл, harness и шесть расширений" }, status: "ready", from: `${G2}/index.html` },
      { slug: "context-demo", title: { en: "Inside the context window: one request, start to finish", ru: "Внутри контекстного окна: один запрос от начала до конца" }, summary: { en: "An animated walk through everything that loads and runs: CLAUDE.md, skills, MCP, hooks, a subagent", ru: "Анимация всего, что загружается и срабатывает: CLAUDE.md, skills, MCP, hooks, subagent" }, status: "ready", wide: true },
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
      { slug: "context-window", title: { en: "The context window", ru: "Контекстное окно" }, summary: { en: "What the model sees, what it costs, context rot, compaction, context engineering", ru: "Что видит модель, сколько это стоит, context rot, компактизация, context engineering" }, status: "ready", from: `${G2}/context.html` },
      { slug: "mcp", title: { en: "MCP: server and client", ru: "MCP: сервер и клиент" }, summary: { en: "The protocol: tools, resources, prompts; your own server and client", ru: "Протокол: tools, resources, prompts; свой сервер и клиент" }, status: "ready", from: `${G2}/mcp.html`, course: "7" },
      { slug: "claude-code", title: { en: "Claude Code in action", ru: "Claude Code в работе" }, summary: { en: "Claude Code on the course project: CLAUDE.md, MCP tools, tests", ru: "Claude Code на проекте курса: CLAUDE.md, MCP-инструменты, тесты" }, status: "ready", from: `${G2}/claude-code.html`, course: "8" },
      { slug: "memory", title: { en: "CLAUDE.md and memory", ru: "CLAUDE.md и память" }, summary: { en: "CLAUDE.md, AGENTS.md, rules and auto memory: what loads and when", ru: "CLAUDE.md, AGENTS.md, правила и auto memory: что и когда загружается" }, status: "ready", from: `${G2}/memory.html` },
      { slug: "skills", title: { en: "Skills", ru: "Skills" }, summary: { en: "SKILL.md, references/, scripts/, assets/ and loading in stages", ru: "SKILL.md, references/, scripts/, assets/ и загрузка по частям" }, status: "ready", from: `${G2}/skills.html` },
      { slug: "subagents", title: { en: "Subagents", ru: "Subagents" }, summary: { en: "Own context, own loop: when to hand work to a subagent", ru: "Свой контекст и свой цикл: когда отдавать работу подагенту" }, status: "ready", from: `${G2}/subagents.html` },
      { slug: "parallel-agents", title: { en: "Parallel agents", ru: "Параллельные агенты" }, summary: { en: "Many agents at once: orchestrator and workers", ru: "Несколько агентов сразу: оркестратор и исполнители" }, status: "ready" },
      { slug: "hooks", title: { en: "Hooks", ru: "Hooks" }, summary: { en: "Scripts on loop events: deterministic rules", ru: "Скрипты на события цикла: детерминированные правила" }, status: "ready" },
      { slug: "plugins", title: { en: "Plugins", ru: "Plugins" }, summary: { en: "Packaging skills, subagents, hooks and MCP for other projects", ru: "Упаковка skills, subagents, hooks и MCP для других проектов" }, status: "ready" },
      { slug: "patterns", title: { en: "Patterns: workflows and agents", ru: "Паттерны: workflows и агенты" }, summary: { en: "Chaining, routing, parallelization, orchestrator-workers, evaluator-optimizer", ru: "Chaining, routing, parallelization, orchestrator-workers, evaluator-optimizer" }, status: "ready" },
      { slug: "rag-for-agents", title: { en: "RAG and search for agents", ru: "RAG и поиск для агентов" }, summary: { en: "Embeddings, hybrid search, contextual retrieval; search as an agent tool", ru: "Эмбеддинги, гибридный поиск, contextual retrieval; поиск как инструмент агента" }, status: "ready" },
      { slug: "agent-sdk", title: { en: "Agent SDK", ru: "Agent SDK" }, summary: { en: "The Claude Code harness as a library for your own agents", ru: "Harness Claude Code как библиотека для своих агентов" }, status: "ready" },
      { slug: "managed-agents", title: { en: "Managed Agents", ru: "Managed Agents" }, summary: { en: "Anthropic’s ready-made harness in managed infrastructure: agent, environment, session, events", ru: "Готовый harness Anthropic в управляемой инфраструктуре: агент, среда, сессия, события" }, status: "ready" },
    ],
  },
  {
    id: "choose",
    title: { en: "Choose and combine", ru: "Выбрать и сочетать" },
    lessons: [
      { slug: "choosing", title: { en: "How to choose a mechanism", ru: "Как выбрать механизм" }, summary: { en: "A decision tree: CLAUDE.md, skill, subagent, hook or MCP", ru: "Дерево решений: CLAUDE.md, skill, subagent, hook или MCP" }, status: "ready" },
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
      { slug: "glossary", title: { en: "Glossary", ru: "Глоссарий" }, summary: { en: "Every term and command on one page", ru: "Все термины и команды на одной странице" }, status: "ready" },
      { slug: "my-questions", title: { en: "Questions and answers", ru: "Вопросы и ответы" }, summary: { en: "Answers to my questions, collected while studying", ru: "Ответы на мои вопросы, собранные по ходу учёбы" }, status: "ready" },
      { slug: "official-docs", title: { en: "Official guides and docs", ru: "Официальные гайды и документация" }, summary: { en: "Every official doc, guide and article this site relies on, by topic", ru: "Все официальные документы, гайды и статьи, на которые опирается сайт, по темам" }, status: "ready" },
      { slug: "authoring", title: { en: "How lessons are built", ru: "Как устроены уроки" }, status: "ready" },
      { slug: "recipes", title: { en: "Checked recipes for Claude", ru: "Проверенные рецепты для Claude" }, status: "ready" },
      { slug: "review-recipes", title: { en: "Review recipes: check what you already have", ru: "Рецепты-проверки: проверить то, что уже есть" }, status: "ready" },
      { slug: "examples", title: { en: "Runnable examples", ru: "Запускаемые примеры" }, status: "ready" },
      { slug: "sources", title: { en: "All sources", ru: "Все источники" }, status: "ready" },
    ],
  },
];

export const LESSONS = TRACKS.flatMap((track) => track.lessons.map((lesson) => ({ ...lesson, track })));
export const lessonBySlug = (slug) => LESSONS.find((l) => l.slug === slug);
