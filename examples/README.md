# Examples for the lessons

Working code for the lessons. Every example comes in two versions: Python (`.py`) and JavaScript (`.mjs`).

| Folder | Lesson | What it shows |
|---|---|---|
| `01-agent-loop` | The agent loop | A hand-written agent loop: a model, two tools (`list_files`, `read_file`), `tool_use` → `tool_result`, handling errors and stop reasons, a step limit. Prints how many tokens each step takes. |
| `02-context` | The context window | `count_tokens`: what a question costs, a file as the system prompt, and one tool description. The model is not called. |
| `03-tool-runner` | The agent loop | The same agent on the SDK tool runner: the loop, the history and the errors are handled by the SDK. |
| `04-thinking` | Thinking and effort | One question at different effort levels: was there a thinking block, the summary of the reasoning, how many billed tokens went to reasoning. |
| `05-documents` | Images, PDF, citations | A question about an image, a PDF or a text file: a free token count and an answer with footnotes (the quote and the page or characters). With no arguments it asks about `sample.txt` next to it. |
| `06-caching` | Prompt caching | Three questions about a document in a cached system prompt: how much was read from the cache, written, and processed normally, and the price against the price without caching. The third request changes system on purpose, and cache diagnostics answers `system_changed`. With no arguments the document is the script itself. |
| `07-code-execution` | Code execution and Files API | Uploads `orders.csv` (or your own CSV) to the Files API; Claude computes revenue in an Anthropic container and builds a chart. The script prints the commands Claude runs, continues after `pause_turn`, downloads the chart to `out/` and deletes the files from storage. |
| `08-mcp` | MCP: server and client | An MCP server of notes (`notes_server`: three tools, a resource and a resource template, a prompt) and an agent (`mcp_agent`) that starts the server, gives its tools to Claude and runs the loop; the agent works with a server in either language and over HTTP. `connector` asks the same question through the Claude API MCP connector (it needs a server on the internet over https). |
| `09-claude-p` | Claude Code in action | A documentation check for CI or pre-commit: the script runs `claude --bare -p` with one tool, `Read`, the standard from `DOCS_STANDARD.md` and a JSON schema for the answer, and exits with 0 (no issues), 1 (issues) or 2 (the check did not run). With no arguments it checks `sample/tools.py`. |
| `10-memory` | CLAUDE.md and memory | An agent with memory between runs: the Claude API memory tool and a handler of your own. The model sees `/memories`; the handler maps it to `memory/<user>/` next to the script (`demo` by default, another one with `--user anna`), checks every path and limits a file to 20,000 characters. Prints the memory calls, the answer and the memory files. |
| `11-skills` | Skills | Your own skill in the Claude API: uploads the `csv-insights` folder (SKILL.md, `scripts/`, `references/`) to the Skills API, pins the version in `.skill.json` and asks about the revenue in `orders.csv`; the question never says "skill". Claude reads SKILL.md itself and runs the skill script in a container; the report is downloaded to `out/`. Another `upload` makes a new version, `list` shows your skills, `delete` removes the skill with all its versions. The same `csv-insights` folder works as a Claude Code skill. |
| `12-subagents` | Subagents | Your own agent with subagents on the Claude API: a `delegate` tool, and each subagent has its own system prompt, tools and model (explorer on Claude Haiku 5.5, reviewer on Claude Opus 5.5 with a checklist). The main agent looks at the sample shop in `sample/`, gives the search for money calculations to explorer and the review to two reviewers in parallel; subagents hand in their report with the `report_findings` tool. At the end it prints how much the subagents read and how much came back to the main conversation. `claude-code/.claude/agents/` has the same reviewer as a Claude Code subagent. |
| `13-hooks` | Hooks | Hooks in your own agent on the Claude API: functions the loop calls before a tool runs (`PreToolUse`), after it (`PostToolUse`) and when the model wants to finish (`Stop`), with the same input and answers as Claude Code hooks. The agent prepares a release in a temporary copy of `sample/`; the hooks keep it away from `.env`, make it fix broken JSON and add the CHANGELOG entry. `--no-hooks` runs the same task without them. `claude-code/.claude/` has the same three rules as Claude Code hooks (Node scripts, exec form). |
| `14-managed-agents` | Managed Agents | Claude Managed Agents: an agent (Claude Opus 5.5, the built-in tools without the web, one custom tool `get_orders`), a cloud environment with limited networking, a session and its event stream. The custom tool runs on your machine and reads `orders.csv`; the agent computes the revenue in its sandbox. The agent and the environment are created once (`.managed.json`); the same ones are in `agents/orders-analyst.md` and `environments/orders-sandbox.yaml` for `ant apply`, and after it the script takes them from `claude-lock.json`. Prints the cost from the session's usage and deletes the session; `cleanup` archives the agent and deletes the environment. |
| `15-agent-sdk` | Agent SDK | The Claude Agent SDK: Claude Code's loop and tools as a library. The agent gets the team's checklist from your own tool (an in-process MCP server), searches and reads the shop in a temporary copy of `sample/` on your machine and writes `REVIEW.md`; a hook function lets it write only that file, so its attempt to fix the code is denied. Bash and the web are taken away, settings files aren't loaded (`setting_sources=[]`), and `--resume <session_id> <folder> "question"` continues the same session. Prints the turns, tokens and the client-side cost estimate. |
| `16-plugins` | Plugins | A Claude Code plugin, `money-tools`, that packs the money checklist as a skill, the `money-reviewer` subagent from example 12 and the `.env` guard hook from example 13 (`hooks/hooks.json`, the script through `${CLAUDE_PLUGIN_ROOT}`), and a local marketplace (`.claude-plugin/marketplace.json`) that lists it. `use_plugin` loads the plugin through the Agent SDK, prints what loaded and asks to add a line to `.env`: the plugin's hook refuses. |
| `17-parallel-agents` | Parallel agents | Parallel agents with a cross-check, in your own code: the script holds the plan, runs one reviewer per file of the shop in `sample/` in parallel (Claude Haiku 5.5, at most four at once), then sends every finding to an independent verifier (Claude Opus 5.5) that sees the file and the claim but not the reviewer's reasoning. Only confirmed findings are reported; rejected ones are listed with the reason. Each agent is one request answered through a forced tool. |
| `18-patterns` | Patterns: workflows and agents | Three workflows from “Building effective agents” in plain code: a support ticket goes through routing (Claude Haiku 5.5, a forced tool), prompt chaining with a gate in code (a refund without an order id stops and asks the customer) and evaluator-optimizer (Claude Opus 5.5 grades through structured outputs, at most three rounds). Three sample tickets in `tickets/`. |
| `19-agentic-search` | RAG and search for agents | An agent (Claude Opus 5.5) with one tool, `search_docs`, over the help center in `kb/`: BM25 over sections with a context line, at most 3 results per call as `search_result` blocks with citations on. The agent searches broad, then narrow, and answers with footnotes to the exact paragraphs; an empty search returns “No results found.”, not an error. |
| `mock-api` | — | A mock of the Messages API, of Managed Agents (`managed-agents.cjs`) and of the model behind Claude Code for the Agent SDK (`agent-sdk.cjs`): run the examples without a key and without spending. |

The tools in examples 01–07 only read files and never leave the folder you give them. The MCP server of example 08
keeps notes in memory: `add_note` creates a note while the server runs and touches no files.
Example 09 gives Claude Code only `Read` in `dontAsk` mode: everything else is denied without asking.
Example 10 writes only to `memory/<user>/`: a path outside `/memories`, `..`, an encoded `%2e%2e` and links
(symlink, junction) that lead outside are refused. Do not commit the `memory/` folder: it holds what Claude remembered;
`10-memory/.gitignore` excludes it.
Example 11 writes only `.skill.json` (the id of your skill) and `out/` next to the script; `11-skills/.gitignore`
excludes both. An uploaded skill is visible to the whole workspace: any key of the workspace can read, run and delete
it. When you are done, delete it: `python skills_agent.py delete`.
Example 12 only reads files inside the given folder (`sample/` by default) and writes nothing.
Example 13 writes only inside a temporary copy of `sample/` (it prints the path); `sample/` itself stays as it is.
Example 14 writes only `.managed.json` (the ids of the agent and the environment; `14-managed-agents/.gitignore`
excludes it). Its agent, environment and sessions live in your Claude workspace: the script deletes each session,
and `python managed_agent.py cleanup` archives the agent and deletes the environment. The sandbox gets only what
`get_orders` returns.
Example 17 only reads files inside the given folder (`sample/` by default) and writes nothing.
Example 15 works only in a temporary copy of `sample/` (it prints the path); the Claude Code inside the SDK keeps each
session's transcript under `~/.claude/projects/` on your machine.
Example 18 only reads the ticket file you give it (`tickets/refund.txt` by default).
Example 19 only reads `kb/`.

## What you need

- **Python:** Python 3.10+ and SDK 2.x: `pip install -U anthropic`
- **JavaScript:** Node.js and SDK 1.x: `npm install @anthropic-ai/sdk`
- **For `08-mcp`** also MCP SDK 2.x: `pip install -U mcp anthropic` (Python 3.10+);
  `npm install @modelcontextprotocol/server @modelcontextprotocol/client zod @anthropic-ai/sdk`
- **For `09-claude-p`**, an installed Claude Code (`claude` on PATH, or its path in `CLAUDE_BIN`). No SDK needed: the
  scripts use only the standard library of Python 3.10+ or Node.js. `--bare` mode does not use a subscription; it needs
  `ANTHROPIC_API_KEY`. With `--no-bare` the script also works with a subscription sign-in, but then Claude Code loads
  the CLAUDE.md, hooks and MCP servers of the folder with the checked file, so run it that way only in your own repository.

These SDK versions work with API version `2026-10-21`. The examples were tested on `anthropic` 2.18.0 and
`@anthropic-ai/sdk` 1.18.0 (2026-12-09), and also on the older `anthropic` 0.125.0 and `@anthropic-ai/sdk` 0.137.0,
where the tool runner sends the whole history because those versions have no server-side threads yet. `08-mcp` was
tested on 2026-12-10 on `mcp` 2.3.0 and `@modelcontextprotocol/server`, `@modelcontextprotocol/client` 2.5.0 together
with `anthropic` 2.18.0, 2.19.0, 0.125.0 and `@anthropic-ai/sdk` 1.18.0, 1.19.0, 0.137.0. `09-claude-p` was tested on
2026-12-10 on Claude Code 2.1.340 on Windows with the mock in place of the model, on `sample/tools.py` and on
the tools of a small MCP server project. `10-memory` was tested on 2026-12-10 on `anthropic` 0.125.0, 2.18.0, 2.19.0 and
`@anthropic-ai/sdk` 0.137.0, 1.18.0, 1.19.0, including each memory command and each attempt to leave the folder.
`11-skills` was tested on 2026-12-10 on the same SDK versions: upload, a new version, run, list, delete, and the mock's
refusals by the rules of the docs. The `csv-insights` skill was also tested in Claude Code 2.1.340.
`12-subagents` was tested on 2026-12-10 on the same SDK versions: parallel runs, an unknown agent, leaving the folder;
`money-reviewer.md` in Claude Code 2.1.340 (model `claude-sonnet-5-5`, three tools, `claude plugin validate`).
`13-hooks` was tested on 2026-12-10 against the mock on the same SDK versions, with and without hooks; its Claude Code hooks
ran in Claude Code 2.1.340 on Windows with the mock in place of the model.
`14-managed-agents` was tested on 2026-12-10 against the mock on the same SDK versions (all of them have agents,
environments and sessions): a run, a second run that reuses the agent, a month filter, `cleanup`, and the
`claude-lock.json` path with a lockfile written by hand. The real service and `ant` were not called.
`15-agent-sdk` was tested on 2026-12-10 with `claude-agent-sdk` 0.2.190 (Claude Code 2.1.337 inside) and
`@anthropic-ai/claude-agent-sdk` 0.3.341 (Claude Code 2.1.341) against the mock: the tools, the hook and the files
were real, the model was the mock; also `--resume`.
`16-plugins` was tested on 2026-12-10 in Claude Code 2.1.340 with a separate config folder: `claude plugin validate`
(plugin and marketplace), `marketplace add`, `install`, `list`, `details`, and a session with the plugin against the
mock; `use_plugin` with the same Agent SDK versions as example 15.
`17-parallel-agents` was tested on 2026-12-10 against the mock on Python SDK 0.125.0, 2.18.0, 2.19.0 and JS SDK
0.137.0, 1.18.0, 1.19.0; the mock's reviewer makes one plausible mistake on purpose, and the verifiers reject it.
After the comments and messages were translated to English, all examples were run again against the mock on the same
SDK versions.

Example 10 does not use the SDK's ready-made `BetaLocalFilesystemMemoryTool`: on Windows its Python version
(`anthropic` 2.18.0 and 2.19.0) writes files with `\r\n` but reads the bytes as they are, so the model sees `\r` at
the ends of lines and every edit adds one more. Version 0.125.0 and the JS version (1.18.0) do not have this problem.

## Access to the API

The SDK finds credentials itself; you do not pass a key in code. Two ways:

1. **Sign in with the `ant` CLI.** `ant auth login` opens a browser and saves a short-lived token; the SDK finds it.
   On Windows the CLI installs only inside WSL, and then the code has to run in WSL too.
2. **An API key** from Claude Console in the `ANTHROPIC_API_KEY` environment variable:

   ```powershell
   $env:ANTHROPIC_API_KEY = "your-key"
   ```

Never put the key in code or commit it.

## Running

```powershell
cd examples\01-agent-loop
python agent_loop.py "What does this project do?" "C:\path\to\folder"
node agent_loop.mjs "What does this project do?" "C:\path\to\folder"
```

The first argument is the question, the second the folder the agent reads (the current one by default).
`count_tokens` takes a path to a file: `python count_tokens.py ..\..\CLAUDE.md`.

The MCP example starts the server itself (`python mcp_agent.py`), takes the command of another server
(`python mcp_agent.py node notes_server.mjs`) or an address (`python mcp_agent.py http://127.0.0.1:8000/mcp` after
`python notes_server.py --http`). `connector.py` takes an https address and, if needed, a token.

The documentation check takes a path to a Python file; with no argument it checks `sample/tools.py`:

```powershell
python examples\09-claude-p\check_docs.py "C:\path\to\your\project\tools.py"
node examples\09-claude-p\check_docs.mjs "C:\path\to\your\project\tools.py"
```

The `--no-bare` flag runs Claude Code without `--bare` (see "What you need").

The memory agent: run it twice in a row, and the second run remembers the first.

```powershell
cd examples\10-memory
python memory_agent.py "Remember: the client demo is on Wednesday at 15:00"
python memory_agent.py "When is the client demo?"
node memory_agent.mjs "What do you remember?" --user anna
```

The Python and JS versions share one `memory/` folder: what one script remembered, the other reads.

A skill in the Claude API: upload it first, then ask.

```powershell
cd examples\11-skills
python skills_agent.py upload
python skills_agent.py run
node skills_agent.mjs run "C:\path\to\sales.csv"
python skills_agent.py delete
```

Your own CSV needs the columns `date,product,region,qty,price`; other names are described in
`csv-insights/references/columns.md`. `list` shows your skills in the workspace. The Python and JS versions share one
`.skill.json`: a skill uploaded by one script can be run and deleted by the other.

The same skill in Claude Code: copy the `csv-insights` folder to `.claude\skills\` of your project and ask about a CSV
of orders.

The agent with subagents: by default it examines the sample shop in `sample/`; you can give your own question and folder.

```powershell
cd examples\12-subagents
python subagents.py
node subagents.mjs "Where does the project work with files?" "C:\path\to\project"
```

The same reviewer in Claude Code: copy `claude-code\.claude` into your project (or a copy of `sample`) and ask
"check how money is handled here".

The agent with hooks: it prepares release 2.1.0 in a temporary copy of `sample/`; compare the end of the output with
and without hooks.

```powershell
cd examples\13-hooks
python hooks.py
python hooks.py --no-hooks
node hooks.mjs
```

The same rules in Claude Code: copy `claude-code\.claude` into a copy of `sample`, run `/hooks` there, and ask
"Prepare release 2.1.0: set the version to 2.1.0 and turn on the new checkout." The hook scripts need Node.js.

The Managed Agents example: the first run creates the agent and the environment and saves their ids in
`.managed.json`; later runs reuse them. `cleanup` archives the agent and deletes the environment.

```powershell
cd examples\14-managed-agents
python managed_agent.py
python managed_agent.py "Revenue in 2026-02?"
python managed_agent.py cleanup
```

The other way, with files: `ant apply agents/orders-analyst.md environments/orders-sandbox.yaml` (the `ant` CLI,
inside WSL on Windows) creates the same agent and environment and writes `claude-lock.json`; the script then takes
them from there. `cleanup` does not touch them: `ant apply --prune` does.

The Agent SDK example needs its own package (`pip install claude-agent-sdk`, or `npm install
@anthropic-ai/claude-agent-sdk zod`); it bundles Claude Code. Against the mock, set the same `ANTHROPIC_BASE_URL` and
`ANTHROPIC_API_KEY` as for the other examples.

```powershell
cd examples\15-agent-sdk
python agent_sdk.py
python agent_sdk.py --resume <session_id> "<the folder it printed>" "Which finding is the most urgent?"
node agent_sdk.mjs
```

The plugin: check it, load it for one session, or install it from the example's marketplace. `use_plugin` needs the
Agent SDK, like example 15.

```powershell
claude plugin validate .\examples\16-plugins\money-tools
claude --plugin-dir .\examples\16-plugins\money-tools
claude plugin marketplace add .\examples\16-plugins
claude plugin install money-tools@ai-guide-examples --scope local
cd examples\16-plugins
python use_plugin.py
```

**Cost.** `01-agent-loop`, `03-tool-runner`, `04-thinking`, `05-documents`, `06-caching`, `07-code-execution`,
`08-mcp`, `10-memory`, `11-skills` (the `run` command), `12-subagents` and `13-hooks` call the `claude-opus-5-5` model (in
`12-subagents` explorer uses `claude-haiku-5-5`): each run is a few requests (in `04-thinking` one per effort level,
in `05-documents` one, in `06-caching` three, in `07-code-execution` one or two plus container time within the free
hours, in `08-mcp` up to nine for the agent and one for `connector`, in `10-memory` up to ten, in `11-skills` up to
five plus container time, in `12-subagents` about ten, the search ones on Haiku, in `13-hooks` up to fifteen; PDFs and images cost noticeably more
than text), usually cents. Counting tokens in `02-context` is free; `upload`, `list` and `delete` in `11-skills` do
not call the model. `09-claude-p` calls the model through Claude Code (Claude Code's default model); one run is a few
turns, at most 6 and at most $0.50 by Claude Code's estimate (`--max-turns`, `--max-budget-usd`). The script prints
the cost estimate at the end. `14-managed-agents` is billed for the tokens of the session's model requests (a few)
and for session runtime, $0.08 per session-hour while the session is running (a run takes seconds); it prints the
session's list cost at the end. `15-agent-sdk` calls the model through the Claude Code inside the SDK: about seven
turns on the mock, twelve with the real model, at most 20 and at most $0.50 by the SDK's estimate (`max_turns`,
`max_budget_usd`).

**Measured on the real API** on 2026-12-15 (Python SDK 2.18.0, JS SDK 1.18.0, the default arguments or the ones above), in
US dollars per language: 01 0.03 · 02 free · 03 0.02 · 04 0.01 · 05 0.01 · 06 0.03 · 07 0.05 · 08 0.03 · 10 (two runs) 0.05 ·
11 0.08 · 12 0.14–0.19 · 13 0.04 · 14 0.05–0.06 · 15 0.21 · 16 0.14 · 17 0.11 · 18 (three tickets) 0.03–0.07 · 19 (two questions)
0.04–0.05. Together about 1.10 for one language. `09-claude-p` ran through a subscription: 3 turns, an estimated 0.05–0.09.
`connector.py` and `connector.mjs` of 08 need a public MCP server and were not part of this run.

## The fallback model

Model requests in examples 01–07 and 10–13 go with `fallbacks: "default"` and the beta header
`server-side-fallback-2026-07-01`. If the model refuses to answer, the API repeats the same request on the recommended
model and returns one reply. To turn it off, remove the `fallbacks` and `betas` parameters and call
`client.messages.create` instead of `client.beta.messages.create`. `08-mcp` has no fallback model: the example shows
only the MCP wiring, and `mcp_agent` calls `messages.create` directly. In `12-subagents`, explorer on Claude Haiku 5.5
goes without `fallbacks`: Haiku 5.5 has no server-side fallback (per the docs).

## Checking without a key and without spending

`mock-api/server.cjs` is a mock that answers with a script written in advance. It checks the loop code, not the
model: the token counts are made up.

```powershell
node examples\mock-api\server.cjs
```

In another PowerShell window:

```powershell
$env:ANTHROPIC_BASE_URL = "http://127.0.0.1:8787"
$env:ANTHROPIC_API_KEY = "test"
python examples\01-agent-loop\agent_loop.py "What is here?" .
```

Expected result: the agent calls `list_files`, then two `read_file` calls at once; the second gets the error "path …
is outside the folder", and the loop ends with the mock's answer. The mock window shows every request.

Like Claude Opus 5.5, the mock starts every reply that has a tool call with a thinking block and checks that the
agent returned it in the history unchanged; if not, it answers with a 400. For `04-thinking` it answers with one
message: at `effort` `low` without a thinking block, at the other levels with one.

For `05-documents` the mock answers in the shape of a reply with citations: several text blocks, some with
`citations` (for text, the real sentences of the file with character offsets; for a PDF, a stub citation from page 1,
since it does not read PDFs). Like the real API, it answers with a 400 if a request mixes documents with and without
citations, or if citations are on together with `output_config.format`. It counts image and PDF tokens approximately.

For `06-caching` the mock counts the cache by the rules of the docs: the prefix tools → system → messages, writes only
at `cache_control` breakpoints (and at the last block if `cache_control` is set at the top level), a look back for
earlier entries of up to 20 blocks, a minimum of 512 tokens, an entry lives 5 minutes or an hour. The cache lives
while the mock runs. It understands the `diagnostics` field too and names the first divergence from the previous
request.

For `07-code-execution` the mock works both as the Files API (upload, metadata, download, delete; your own uploaded
file cannot be downloaded, a 400) and as the container: the first reply looks at the file and ends with `pause_turn`;
the second really computes the revenue from the CSV and "saves" a real PNG chart to `$OUTPUT_DIR`. If the
continuation comes without `container`, it is a new container without the files of the previous step, as in the API.

For `08-mcp` the model is a mock, and the MCP server is real. The mock builds each step from the real server result:
first it guesses a note id and gets an error, then it searches with `search_notes`, reads the note it found and saves
a summary with `add_note`. It sums up the `summarize` prompt with the first sentence. A request with `mcp_servers`
(MCP connector) is checked by the rules of the docs: the beta header, an `https://` address, exactly one
`mcp_toolset` per server. A wrong request gets a 400, a correct one a reply with `mcp_tool_use` and
`mcp_tool_result` blocks. The mock does not connect to the MCP server in that case.

For `10-memory` the mock answers a request with the memory tool (`memory_20250818`) as the docs describe: first
`view /memories`. On "Remember: …" it creates `/memories/notes.md` or, if the file exists, views it and appends a line
with `insert`; on another question it reads `notes.md` and sums it up. A `/memories/…` path from the question is
requested as it is, which shows how the handler refuses `/memories/../..`. The example itself saves the files; the
mock does not touch them.

For `11-skills` the mock works as the Skills API too: create, new version, list, delete a skill and versions. It
checks an upload by the rules of the docs: SKILL.md at the root or in one common folder, under 30 MB, `name` up to 64
characters of lowercase letters, digits and hyphens without the words `anthropic` and `claude`, `description` up to
1,024 characters, no XML tags; a new version has the same `name`. The only version cannot be deleted (a 400). In a
model request, `container.skills` holds at most 20 and only together with the code execution tool. Like Claude, the
mock first reads `/skills/csv-insights/SKILL.md`, then finds the CSV and runs the skill script (computing by the same
rules as `summarize.py`) and puts the report into `$OUTPUT_DIR`. Without the columns from SKILL.md it answers the
way the script does: exit code 2 and a hint about `references/columns.md`.

For `12-subagents` a request with the `delegate` tool is the main agent: it looks at `list_files`, gives the search to
explorer, and after its report gives the review to two reviewers in one reply (the example runs them in parallel) and
sums up the reports. A request with `report_findings` is a subagent: explorer reads the files from the task and
searches for `round|float|percent`, reviewer reads its files and checks them by the checklist rules. Everything is
built from real tool results. Stricter than the API: the mock refuses a request to `claude-haiku-5-5` with
`fallbacks` (a 400).

For `09-claude-p` the mock answers the real Claude Code: it reads `ANTHROPIC_BASE_URL` too. Claude Code always asks
for a streamed reply, and the mock answers with SSE events. The script: read the file with `Read`, find Python
functions without a full docstring (no `Args:` or `Field`, no "When to use" section, or no example) and return the
result through the `StructuredOutput` tool, which Claude Code adds with `--json-schema`. One more variable turns off
Claude Code's optional network traffic: auto-updates, telemetry, error reports and other checks.

```powershell
$env:CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC = "1"
python examples\09-claude-p\check_docs.py
```

Expected result: `tools.py:29: slugify: …` and exit code 1; on a file that meets the standard, "no issues" and
exit code 0.

```powershell
python examples\10-memory\memory_agent.py "Remember: the demo is on Wednesday"
python examples\10-memory\memory_agent.py "When is the demo?"
python examples\10-memory\memory_agent.py "Read /memories/../../memory_agent.py"
```

Expected result: `memory.view` and `memory.create`, then `memory.view` twice and "in memory: the demo is on
Wednesday", then the error `would escape /memories directory`. To start with a clean memory, delete
`examples\10-memory\memory`.

```powershell
cd examples\11-skills
python skills_agent.py run
python skills_agent.py upload
python skills_agent.py run
python skills_agent.py delete
cd ..\..
```

Expected result: the first `run` asks to upload the skill first; `upload` prints the three skill files and the version
`skver_mock_…`; `run` prints `view /skills/csv-insights/SKILL.md`, `pause_turn`, the run of `summarize.py`
(`rows: 54`), the answer "The revenue leader is “Coffee” (326,250)" and `out\report.md`; `delete` deletes the skill.
Skills live while the mock runs.

```powershell
cd examples\12-subagents
python subagents.py
python subagents.py "Call an unknown agent"
cd ..\..
```

Expected result: explorer on `claude-haiku-5-5` reads four files, two reviewers run in parallel, "reviewer found 6
problems (high 4, medium 2, low 0)" and the line "Subagents read … chars; … chars of reports came back to the main
conversation"; the second run prints "No subagent 'fixer'. Available: explorer, reviewer."

Then remove the variables: `Remove-Item Env:ANTHROPIC_BASE_URL, Env:ANTHROPIC_API_KEY, Env:CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC`.

## Sources

- Tool use: https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview
- Stop reasons: https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons
- Tool runner: https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-runner
- Message threads: https://platform.claude.com/docs/en/build-with-claude/message-threads
- Token counting: https://platform.claude.com/docs/en/build-with-claude/token-counting
- Refusals and fallback: https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback
- Authentication: https://platform.claude.com/docs/en/manage-claude/authentication
- Migrating to API version 2026-10-21: https://platform.claude.com/docs/en/api/migration-2026-10-21
- MCP connector: https://platform.claude.com/docs/en/agents-and-tools/mcp-connector
- Agent Skills overview: https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview
- Using Agent Skills with the API: https://platform.claude.com/docs/en/build-with-claude/skills-guide
- Skills in Claude Code: https://code.claude.com/docs/en/skills
- Subagents in Claude Code: https://code.claude.com/docs/en/sub-agents
- Build an orchestration mode (subagent loop): https://platform.claude.com/docs/en/build-with-claude/mid-conversation-effort-example
- MCP Python SDK: https://py.sdk.modelcontextprotocol.io/
- MCP TypeScript SDK v2: https://ts.sdk.modelcontextprotocol.io/v2/
- Run Claude Code programmatically: https://code.claude.com/docs/en/headless
- Claude Code CLI reference: https://code.claude.com/docs/en/cli-reference
- Memory tool: https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool
