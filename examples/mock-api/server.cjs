// A mock of the Messages API: check the example code without a key and without spending.
//
// This is not a model. The server answers with a script written in advance, to run
// the example code end to end. The token counts are made up.
//
// A request with tools (examples 01 and 03) is the agent loop, in three replies:
//   1) thinking + a call to list_files;
//   2) thinking + text + two read_file calls at once (the second one outside the folder, an error);
//   3) text, the end.
// Like Claude Opus 5.5, every reply with a call starts with a thinking block (empty text,
// a signature). The mock checks that the agent returned these blocks unchanged.
// The real API rejects a changed block with a 400, and may accept a dropped one without an error,
// but the reasoning in it is lost. The mock is stricter: it answers 400 in both cases, so the mistake shows.
//
// A request without tools (example 04) gets one reply: a thinking block (unless effort is low)
// and text; usage has output_tokens_details.thinking_tokens.
//
// A request with an image or a document (example 05) gets a reply shaped like a reply with citations: several
// text-blocks, some with citations (char_location for text, page_location for PDF,
// content_block_location for your own blocks). The mock does not read PDFs: a stub citation from page 1.
// Like the real API, it answers 400 if a request mixes documents with and without citations, or if
// citations are on together with output_config.format (structured outputs).
//
// Prompt caching (example 06): the mock counts the cache as the API does: the prefix tools → system → messages,
// writes only at cache_control breakpoints (and at the last block with top-level cache_control),
// looks back for earlier entries at most 20 blocks, a minimum of 512 tokens, an entry lives 5 minutes (1 hour
// with ttl “1h”). usage has cache_read_input_tokens and cache_creation_input_tokens. Understands cache
// diagnostics: the diagnostics field with previous_message_id, a reply with cache_miss_reason (model_changed,
// system_changed, tools_changed, messages_changed, previous_message_not_found).
//
// Code execution and the Files API (example 07): the mock keeps uploaded files in memory (POST /v1/files,
// metadata, download, delete; your own uploaded files cannot be downloaded, a 400 as in the API). A request with
// the code_execution_* tool is answered as the server does: server_tool_use blocks and their results in the same
// reply. The first reply is pause_turn (it looks at the file), the second computes the revenue from the CSV of container_upload
// for real and “saves” a PNG chart to $OUTPUT_DIR (its file_id is in the command result). Without
// the container parameter, the continuation lands in a new container where the file is missing, as in the API.
//
// MCP (example 08). A request with the search_notes / read_note / add_note tools is the MCP agent loop: the “model”
// guesses an id and gets an error, then searches, reads and saves a summary; each step is built from the real
// result of the MCP server. The “Sum up the note…” prompt without tools gets a summary from the first sentence.
// The mock checks a request with mcp_servers (MCP connector) by the rules of the docs (beta header, https,
// exactly one mcp_toolset per server) and answers with mcp_tool_use / mcp_tool_result blocks, but does not
// connect to the server.
//
// Claude Code (example 09). A request with the x-app: cli header is `claude -p`. Claude Code asks for a stream, so
// the mock answers with SSE events. The script: read the file named in the prompt (the Read tool), find
// Python functions without a full docstring (no Args, “When to use” or example) and return the result with the tool
// StructuredOutput, which Claude Code adds with --json-schema. Without a schema the result comes as text.
//
// Memory tool (example 10). A request with the memory_20250818 tool is the memory agent: the “model” looks at /memories,
// on “Remember: …” it appends the fact to /memories/notes.md; on another question it reads the file and sums it up. A path
// /memories/… in the prompt is requested by the “model” as it is: that tests the handler guard against leaving the folder.
//
// Agent Skills (example 11). The Skills API in memory: POST/GET/DELETE /v1/skills and /v1/skills/{id}/versions, with the checks
// from the docs (SKILL.md, name, description, 30 MB, the version name = the skill name). A request with container.skills without
// code execution — 400. With it, the “model” reads the real SKILL.md of the uploaded version (pause_turn), then “runs”
// scripts/summarize.py: the mock computes the same as the script and puts report.md into $OUTPUT_DIR. In the reply,
// container.skills — the versions actually used.
//
// Subagents (example 12). A request with the delegate tool is the main agent: it looks at list_files, gives the search to explorer,
// after its report, gives the review to two reviewers in one reply (the example runs them in parallel) and sums up the reports.
// A request with report_findings is a subagent: explorer (has list_files) searches with search_text and reads the files found,
// reviewer reads the files from the task and checks them by the checklist rules. Everything is built from real results.
// Stricter than the API: a request to claude-haiku-5-5 with fallbacks gets a 400 (Haiku 5.5 has no server-side fallback).
// Hooks (example 13). A request with the write_file tool is the release agent. The “model” makes the mistakes the hooks
// are there to catch: it writes the flag into .env, writes config/flags.json with a trailing comma and forgets CHANGELOG.md.
// Each next step depends on what came back: a denied .env, a “not valid JSON” note, a Stop hook message. Without hooks
// (--no-hooks) nothing comes back, so the mistakes stay in the folder.
//
// Claude Managed Agents (example 14): agents, environments, sessions and the session event stream live in
// managed-agents.cjs next to this file; see the comment at its top.
//
// Parallel agents (example 17): one-shot requests with a forced submit_findings or submit_verdict tool are a reviewer
// or a verifier; see parallel.cjs.
//
// Agentic search (example 19): requests with the search_docs tool; see search.cjs.
//
// Workflow patterns (example 18): requests with route_ticket, extract_facts or grade_reply, and writer requests whose
// system prompt starts with "You write replies to customers"; see patterns.cjs.
//
// The Agent SDK (example 15) talks to the mock through Claude Code: a request with the x-app: cli header and the
// mcp__team__get_checklist tool gets the script in agent-sdk.cjs.
//
// Understands message threads (beta), which the tool runner of new SDKs turns on by default.
//
// Run (Node.js 18+):
//   node server.cjs            port 8787
//   node server.cjs 9000       another port
// In another terminal, point the SDK at the mock:
//   PowerShell:  $env:ANTHROPIC_BASE_URL="http://127.0.0.1:8787"; $env:ANTHROPIC_API_KEY="test"
//   bash:        export ANTHROPIC_BASE_URL=http://127.0.0.1:8787 ANTHROPIC_API_KEY=test
// and run any example, for example: python ../01-agent-loop/agent_loop.py “What is here?" .

const http = require("node:http");
const crypto = require("node:crypto");
const managedAgents = require("./managed-agents.cjs"); // Claude Managed Agents (example 14)
const agentSdk = require("./agent-sdk.cjs"); // the Agent SDK through Claude Code (example 15)
const parallel = require("./parallel.cjs"); // parallel reviewers and verifiers (example 17)
const patterns = require("./patterns.cjs"); // routing, prompt chaining, evaluator-optimizer (example 18)
const search = require("./search.cjs"); // an agent that searches a knowledge base through a tool (example 19)

// As in the API: these models reject forced tool use (tool_choice any or a named tool) on every request with a 400;
// the docs say to use tool_choice auto with strict tools, or structured outputs (output_config.format), instead.
const NO_FORCED_TOOL = /^claude-(?:opus|sonnet)-5-5$|^claude-(?:fable|mythos)-5-[12]$/;
function checkForcedTool(body) {
  const type = body.tool_choice && body.tool_choice.type;
  if ((type === "tool" || type === "any") && NO_FORCED_TOOL.test(String(body.model)))
    return `${body.model} does not support forced tool use (tool_choice ${type}); use tool_choice auto with strict tools, or output_config.format`;
  return null;
}

const port = Number(process.argv[2] || 8787);
const threads = new Map(); // id of a reply → { history, tools } of the conversation (for message threads)
const issued = new Map(); // a thinking block signature → the block as the mock issued it
const bareUses = new Set(); // id of calls the mock issued without a thinking block (explorer on Haiku in example 12)
let counter = 0;

function thinkingBlock(text) {
  const signature = `sig_mock_${issued.size + 1}`;
  const block = { type: "thinking", thinking: text, signature };
  issued.set(signature, JSON.stringify(block));
  return block;
}

// The agent loop scenario: what the “model” answers depending on how many of its replies are already in the history.
function agentScript(history) {
  const turns = history.filter((m) => m.role === "assistant").length;
  if (turns === 0) {
    return {
      stop: "tool_use",
      content: [thinkingBlock(""), { type: "tool_use", id: "toolu_mock_1", name: "list_files", input: { path: "." } }],
    };
  }
  if (turns === 1) {
    return {
      stop: "tool_use",
      content: [
        thinkingBlock(""),
        { type: "text", text: "I will read the README and check whether the tool lets me out of the folder." },
        { type: "tool_use", id: "toolu_mock_2", name: "read_file", input: { path: "README.md" } },
        { type: "tool_use", id: "toolu_mock_3", name: "read_file", input: { path: "../outside.txt" } },
      ],
    };
  }
  return { stop: "end_turn", content: [{ type: "text", text: "Mock: the loop ran: the tools were called, the results and the error came back." }] };
}

// The MCP agent scenario (example 08): the search_notes, read_note, add_note tools from the MCP server.
// “Model” first guesses an id and gets an error, then searches, reads and saves a summary.
// Each next step is built from the real result of the previous call.
const textOf = (c) => (typeof c === "string" ? c : (c || []).filter((b) => b.type === "text").map((b) => b.text).join("\n"));
function mcpScript(history) {
  const last = history[history.length - 1];
  const results = Array.isArray(last.content) ? last.content.filter((b) => b.type === "tool_result") : [];
  const call = (name, input) => ({ type: "tool_use", id: `toolu_mock_${crypto.randomBytes(6).toString("hex")}`, name, input });
  const step = (text, name, input) => ({
    stop: "tool_use",
    content: [thinkingBlock(""), ...(text ? [{ type: "text", text }] : []), call(name, input)],
  });
  if (results.length === 0) return step("I will look at the release note.", "read_note", { note_id: "next-release" });
  const prev = history[history.length - 2].content.filter((b) => b.type === "tool_use");
  const use = prev.find((b) => b.id === results[0].tool_use_id) || prev[0];
  const result = results[0];
  const text = textOf(result.content);
  if (use.name === "read_note" && result.is_error) return step("No such id, I will search.", "search_notes", { query: "release" });  // the guessed id did not exist: search for the word
  if (use.name === "search_notes") {
    const id = text.split(",")[0].trim();
    if (!id || /nothing found|не найдено/i.test(text)) return { stop: "end_turn", content: [{ type: "text", text: "Mock: found no note about the release." }] };
    return step("", "read_note", { note_id: id });
  }
  if (use.name === "read_note") {
    const short = text.split(". ").slice(0, 2).join(". ").replace(/\.?$/, ".");
    return step("", "add_note", { note_id: "release-summary", text: `Summary: ${short}` });
  }
  const note = history.flatMap((m) => (Array.isArray(m.content) ? m.content : []))
    .filter((b) => b.type === "tool_use" && b.name === "add_note").map((b) => b.input.text).pop() || "";
  const saved = result.is_error ? `Could not save: ${text}` : "The summary is saved in the note release-summary.";
  return { stop: "end_turn", content: [{ type: "text", text: `Mock: ${note.replace(/^Summary: /, "")} ${saved}` }] };
}

// Memory tool (example 10): the tool {type: "memory_20250818", name: "memory"}; the app carries out the commands.
// “Model” first looks at /memories. The prompt “Remember: …” appends the fact to /memories/notes.md
// (create, if there is no file, otherwise view and insert at the end); any other one reads notes.md and sums it up.
// If the prompt has a path /memories/…, the “model” asks for exactly that: this shows that the handler
// does not let anything out of the folder. Each step is built from the real handler reply.
function memoryScript(history) {
  const prompt = textOf(history[0] && history[0].content).trim();
  const remember = /^(запомни|remember)(?![\p{L}\p{N}])/iu.test(prompt); // \b in JS does not see Cyrillic letters
  const fact = prompt.replace(/^(запомни|remember)\s*[:,—-]?\s*/i, "");
  const asked = (prompt.match(/\/memories\/\S+/) || [])[0];
  const call = (input) => ({ type: "tool_use", id: `toolu_mock_${crypto.randomBytes(6).toString("hex")}`, name: "memory", input });
  const step = (text, input) => ({ stop: "tool_use", content: [thinkingBlock(""), ...(text ? [{ type: "text", text }] : []), call(input)] });
  const done = (text) => ({ stop: "end_turn", content: [{ type: "text", text: `Mock: ${text}` }] });
  const last = history[history.length - 1];
  const result = (Array.isArray(last.content) ? last.content : []).find((b) => b.type === "tool_result");
  if (!result) {
    if (asked) return step("", { command: "view", path: asked.replace(/[.,;:!?»"]+$/, "") });
    return step("First I will check what is in memory.", { command: "view", path: "/memories" });
  }
  const use = history[history.length - 2].content.find((b) => b.type === "tool_use" && b.id === result.tool_use_id);
  const text = textOf(result.content);
  if (result.is_error) return done(`memory answered with an error: ${text}`);
  const { command, path } = use.input;
  const hasNotes = /\t\/memories\/notes\.md$/m.test(text);
  if (command === "view" && path === "/memories") {
    if (hasNotes) return step("", { command: "view", path: "/memories/notes.md" });
    if (remember) return step("I will create a notes file.", { command: "create", path: "/memories/notes.md", file_text: `# Notes\n\n- ${fact}\n` });
    return done("nothing in memory yet.");
  }
  if (command === "view") {
    const lines = text.split("\n").filter((l) => /^\s*\d+\t/.test(l)).map((l) => l.replace(/^\s*\d+\t/, ""));
    if (remember) return step("", { command: "insert", path, insert_line: lines.length, insert_text: `- ${fact}\n` });
    if (asked) return done(`in ${path}: ${lines.join(" ").trim() || "(empty)"}`);
    const notes = lines.filter((l) => l.startsWith("- ")).map((l) => l.slice(2));
    return done(notes.length ? `in memory: ${notes.join("; ")}.` : "the notes file is empty.");
  }
  return done(`saved “${fact}” in /memories/notes.md.`);
}

// Subagents (example 12). The main agent is a request with the delegate tool; a subagent is a request with report_findings
// (explorer — with list_files, reviewer without). Each step is built from the real tool results of the example.
const newId = () => `toolu_mock_${crypto.randomBytes(6).toString("hex")}`;
const useOf = (name, input) => ({ type: "tool_use", id: newId(), name, input });
function lastResults(history) { // [{ use, text, error }] for the results of the last message from user
  const last = history[history.length - 1];
  const prev = history[history.length - 2];
  if (!last || !Array.isArray(last.content) || !prev) return [];
  const uses = asBlocks(prev.content).filter((b) => b.type === "tool_use");
  return last.content.filter((b) => b.type === "tool_result")
    .map((r) => ({ use: uses.find((u) => u.id === r.tool_use_id) || {}, text: textOf(r.content), error: !!r.is_error }));
}
const reportOf = (text) => { // a subagent report is JSON after the frame line
  const i = text.indexOf("{");
  try { return i >= 0 ? JSON.parse(text.slice(i)) : null; } catch { return null; }
};
const pyFiles = (text) => [...new Set((text.match(/[\w./-]+\.py/g) || []).map((p) => p.replace(/^\.\//, "")))];

function subagentsMainScript(history) {
  const turns = history.filter((m) => m.role === "assistant").length;
  const question = textOf(history[0].content);
  const results = lastResults(history);
  const step = (text, ...uses) => ({ stop: "tool_use", content: [thinkingBlock(""), ...(text ? [{ type: "text", text }] : []), ...uses] });
  const done = (text) => ({ stop: "end_turn", content: [{ type: "text", text: `Mock: ${text}` }] });
  if (/неизвестн|unknown/i.test(question)) { // the check: there is no agent with this name
    if (turns === 0) return step("", useOf("delegate", { agent: "fixer", task: "Fix all the bugs." }));
    return done(`delegate answered: ${results.map((r) => r.text).join(" ")}`);
  }
  if (turns === 0) return step("First I will look at which files there are.", useOf("list_files", { path: "." }));
  if (turns === 1) {
    const code = pyFiles(results.map((r) => r.text).join("\n")).filter((p) => !/(^|\/)(tests?|__init__)/.test(p));
    return step(`There are ${code.length} code files. I will give the search over them to explorer.`, useOf("delegate", {
      agent: "explorer",
      task: `The project has files ${code.join(", ")}. Find every place where amounts, prices, tax and discounts are computed, and return them with references file:line.`,
    }));
  }
  if (turns === 2) {
    const report = reportOf(results.map((r) => r.text).join("\n")) || { findings: [] };
    const files = pyFiles(report.findings.map((f) => f.evidence).join(" "));
    if (!files.length) return done("explorer did not find where money is computed.");
    const groups = files.length > 1 ? [files.slice(0, 1), files.slice(1)] : [files];
    return step(`Explorer found ${report.findings.length} places in ${files.length} files. I will give the review to reviewer, in parallel.`,
      ...groups.map((g) => useOf("delegate", { agent: "reviewer", task: `Review against the checklist: ${g.join(", ")}.` })));
  }
  const found = results.flatMap((r) => (reportOf(r.text) || { findings: [] }).findings);
  const count = (s) => found.filter((f) => f.severity === s).length;
  const high = found.filter((f) => f.severity === "high").map((f) => f.evidence);
  return done(`reviewer found ${found.length} problems (high ${count("high")}, medium ${count("medium")}, low ${count("low")}). ` +
    `The main one: money in float: ${high.join(", ") || "none"}. Only reports came to the main conversation; the files were read by subagents.`);
}

function explorerScript(history) {
  const turns = history.filter((m) => m.role === "assistant").length;
  if (turns === 0) { // the files from the task and a search in one reply (the example runs them one by one)
    const files = pyFiles(textOf(history[0].content));
    return { stop: "tool_use", content: [{ type: "text", text: "I will read the files and look for rounding." },
      ...files.map((p) => useOf("read_file", { path: p })), useOf("search_text", { pattern: "round|float|percent", path: "." })] };
  }
  const money = /price|total|tax|discount|percent|round|float/i;
  const findings = [];
  for (const { use, text, error } of lastResults(history)) {
    if (error || use.name !== "read_file") continue;
    const lines = text.split("\n").map((l) => l.match(/^(\d+)\t(.*)$/)).filter((m) => m && money.test(m[2]));
    for (const [, n, code] of lines.slice(0, 2)) findings.push({ claim: `Money is computed here: ${code.trim()}`, evidence: `${use.input.path}:${n}`, severity: "info" });
  }
  const files = pyFiles(findings.map((f) => f.evidence).join(" "));
  return { stop: "tool_use", content: [useOf("report_findings", {
    summary: `Money is computed in ${files.length} files: ${files.join(", ")}.`, findings })] };
}

// Reviewer rules: in each file, the first line where a rule fires
const REVIEW_RULES = [
  [/float\(|= 0\.0\b|TAX_RATE = 0\.|"price": \d+\.\d+/, "high", "Money in float: 0.1 * 3 gives 0.30000000000000004. Use Decimal or integer cents."],
  [/round\(/, "medium", "round() on a float: round(2.675, 2) gives 2.67. Round explicitly, with Decimal, in one place."],
];
function reviewerScript(history) {
  const turns = history.filter((m) => m.role === "assistant").length;
  const step = (...uses) => ({ stop: "tool_use", content: [thinkingBlock(""), ...uses] });
  if (turns === 0) return step(...pyFiles(textOf(history[0].content)).map((p) => useOf("read_file", { path: p })));
  const findings = [];
  const read = lastResults(history).filter((r) => !r.error);
  for (const { use, text } of read) {
    const path = use.input && use.input.path;
    const lines = text.split("\n").map((l) => l.match(/^(\d+)\t(.*)$/)).filter(Boolean);
    for (const [rx, severity, claim] of REVIEW_RULES) {
      const hit = lines.find(([, , code]) => rx.test(code));
      if (hit) findings.push({ claim, evidence: `${path}:${hit[1]}`, severity });
    }
    const pct = lines.find(([, , code]) => /def \w+\(.*percent/.test(code));
    if (pct && !lines.some(([, , code]) => /raise|if .*percent/.test(code)))
      findings.push({ claim: "The discount is not range-checked: at 150% the total goes negative.", evidence: `${path}:${pct[1]}`, severity: "medium" });
  }
  return step(useOf("report_findings", { summary: `Files checked: ${read.length}, problems: ${findings.length}.`, findings }));
}

function subagentsScript(history, body, tools) {
  if (body.model === "claude-haiku-5-5" && body.fallbacks !== undefined) return { bad: "claude-haiku-5-5 has no server-side fallback: remove fallbacks" };
  if (tools.some((t) => t.name === "delegate")) return subagentsMainScript(history);
  return tools.some((t) => t.name === "list_files") ? explorerScript(history) : reviewerScript(history);
}

// Hooks (example 13): the release agent. Every step is built from the real results of the example's tools and hooks.
function hooksScript(history) {
  const calls = []; // every call with its result: { name, path, text, error }
  history.forEach((m, i) => {
    if (m.role !== "assistant") return;
    const next = history[i + 1];
    for (const u of asBlocks(m.content).filter((b) => b.type === "tool_use")) {
      const r = next && Array.isArray(next.content) ? next.content.find((b) => b.type === "tool_result" && b.tool_use_id === u.id) : null;
      calls.push({ name: u.name, path: (u.input || {}).path || "", text: r ? textOf(r.content) : "", error: !!(r && r.is_error) });
    }
  });
  const did = (name, path) => calls.filter((c) => c.name === name && (!path || c.path === path));
  const read = (path) => { const c = did("read_file", path).filter((x) => !x.error).pop(); return c ? c.text : null; };
  const json = (text, fallback) => { try { return JSON.parse(text); } catch { return fallback; } };
  const version = (textOf(history[0].content).match(/\d+\.\d+\.\d+/) || ["2.1.0"])[0];
  const last = history[history.length - 1];
  const feedback = last.role === "user" ? textOf(last.content) : "";
  const step = (text, ...uses) => ({ stop: "tool_use", content: [thinkingBlock(""), ...(text ? [{ type: "text", text }] : []), ...uses] });
  const done = (text) => ({ stop: "end_turn", content: [{ type: "text", text: `Mock: ${text}` }] });

  if (!did("list_files").length) return step("First I will look at the project.", useOf("list_files", { path: "." }));
  if (!did("read_file").length) return step("", useOf("read_file", { path: "config/app.json" }), useOf("read_file", { path: "config/flags.json" }));
  if (!did("write_file", ".env").length) return step("I will turn the new checkout on in .env.", useOf("write_file", { path: ".env", content: "NEW_CHECKOUT=1\n" }));
  const on = JSON.stringify({ ...json(read("config/flags.json"), {}), new_checkout: true }, null, 2);
  const flags = did("write_file", "config/flags.json");
  if (!flags.length) {
    const denied = did("write_file", ".env").pop().error;
    return step(denied ? "The .env file is protected. I will turn the flag on in config/flags.json instead." : "And in config/flags.json too.",
      useOf("write_file", { path: "config/flags.json", content: on.replace(/\n}$/, ",\n}\n") })); // a trailing comma: not JSON
  }
  if (flags.length === 1 && /not valid JSON/.test(flags[0].text))
    return step("The hook says the JSON is broken. I will fix it.", useOf("write_file", { path: "config/flags.json", content: on + "\n" }));
  if (!did("write_file", "config/app.json").length) {
    const app = json(read("config/app.json"), {});
    return step("", useOf("write_file", { path: "config/app.json", content: JSON.stringify({ ...app, version }, null, 2) + "\n" }));
  }
  if (did("write_file", "CHANGELOG.md").length) return done(`added the CHANGELOG.md entry for ${version}. The release is ready.`);
  if (did("read_file", "CHANGELOG.md").length) {
    const old = read("CHANGELOG.md") || "# Changelog\n";
    const entry = `## ${version}\n- The new checkout is on.\n\n`;
    const content = old.includes("\n## ") ? old.replace("\n## ", `\n${entry}## `) : `${old}\n${entry}`;
    return step("", useOf("write_file", { path: "CHANGELOG.md", content }));
  }
  if (/CHANGELOG/.test(feedback)) return step("The Stop hook says CHANGELOG.md has no entry. I will add one.", useOf("read_file", { path: "CHANGELOG.md" }));
  return done(`version ${version}, the new checkout is on.`);
}

// MCP connector (example 08, connector.*): the mock checks the request by the rules of the docs,
// but does not connect to the server: the reply has a call and a stub result in the form of mcp_tool_use / mcp_tool_result.
function connectorScript(body, beta) {
  if (!/mcp-client-(2025-11-20|2026-09-15)/.test(beta || "")) return { bad: "mcp_servers requires the beta header mcp-client-2025-11-20" };
  const servers = body.mcp_servers || [];
  const sets = (body.tools || []).filter((t) => t.type === "mcp_toolset");
  const names = servers.map((s) => s.name);
  for (const s of servers) {
    if (s.type !== "url") return { bad: `server ${s.name}: type must be "url"` };
    if (!/^https:\/\//.test(String(s.url || ""))) return { bad: `server ${s.name}: url must start with https://` };
  }
  if (new Set(names).size !== names.length) return { bad: "server names in mcp_servers must differ" };
  for (const t of sets) if (!names.includes(t.mcp_server_name)) return { bad: `mcp_toolset refers to an unknown server ${t.mcp_server_name}` };
  for (const n of names) {
    const k = sets.filter((t) => t.mcp_server_name === n).length;
    if (k !== 1) return { bad: `server ${n} must be named in exactly one mcp_toolset (now ${k})` };
  }
  const set = sets[0];
  const enabled = Object.entries(set.configs || {}).filter(([, c]) => c.enabled !== false).map(([n]) => n);
  const tool = enabled[0] || "echo";
  const id = `mcptoolu_mock_${crypto.randomBytes(6).toString("hex")}`;
  return {
    stop: "end_turn",
    content: [
      { type: "mcp_tool_use", id, name: tool, server_name: set.mcp_server_name, input: { query: "release" } },
      { type: "mcp_tool_result", tool_use_id: id, is_error: false, content: [{ type: "text", text: "(the mock does not connect to the MCP server; the server reply would be here)" }] },
      { type: "text", text: `Mock: the MCP connector request is accepted, allowed tools: ${enabled.join(", ") || "all"}.` },
    ],
  };
}

// Prompt summarize from the MCP server (example 08): the summary is the first sentence of the note from the text of the prompt.
function summarizeScript(history) {
  const text = textOf(history[history.length - 1].content);
  const note = text.split("\n\n").slice(1).join(" ").split(". ")[0].replace(/^Summary: /, "");
  return { stop: "end_turn", content: [{ type: "text", text: `Mock: ${note || "no note"}.` }] };
}

// The scenario for a request without tools: one reply with thinking (example 04).
function thinkingScript(body) {
  const effort = (body.output_config && body.output_config.effort) || "medium";
  const display = (body.thinking && body.thinking.display) || "omitted";
  const content = [];
  let thinkingTokens = 0;
  if (effort !== "low") {
    // At effort low the mock “decides” not to think: adaptive thinking can do that with a simple question.
    thinkingTokens = { medium: 300, high: 900, xhigh: 2400, max: 6000 }[effort] || 300;
    content.push(thinkingBlock(display === "summarized" ? `Mock: a summary of the reasoning (effort=${effort}).` : ""));
  }
  content.push({ type: "text", text: `Mock: the answer to the question (effort=${effort}).` });
  return { stop: "end_turn", content, thinkingTokens };
}

// All image and document blocks of the request in order (and inside tool_result).
function mediaBlocks(history) {
  const out = [];
  for (const m of history) {
    if (!Array.isArray(m.content)) continue;
    for (const b of m.content) {
      if (b.type === "image" || b.type === "document") out.push({ block: b, message: m });
      if (b.type === "tool_result" && Array.isArray(b.content)) {
        for (const x of b.content) if (x.type === "image" || x.type === "document") out.push({ block: x, message: m });
      }
    }
  }
  return out;
}

// The scenario for a request with an image or a document (example 05).
function documentsScript(history, body) {
  const last = history[history.length - 1];
  const all = mediaBlocks(history);
  const docs = all.filter((x) => x.block.type === "document");
  const mine = all.filter((x) => x.message === last).map((x) => x.block);
  const effort = (body.output_config && body.output_config.effort) || "medium";
  const content = effort === "low" ? [] : [thinkingBlock("")];

  const doc = mine.find((b) => b.type === "document" && b.citations && b.citations.enabled);
  if (!doc) {
    const img = mine.find((b) => b.type === "image");
    const what = img
      ? `an image (${img.source.media_type || img.source.type}${img.source.data ? ", " + Math.round((img.source.data.length * 3) / 4 / 1024) + " KB" : ""})`
      : "a document without citations";
    content.push({ type: "text", text: `The mock got ${what}. Only a real model can describe the content.` });
    return { stop: "end_turn", content };
  }

  const index = docs.findIndex((x) => x.block === doc);
  const title = doc.title || null;
  const cite = (extra) => ({ document_index: index, document_title: title, ...extra });
  const src = doc.source || {};
  let citations = [];
  if (src.type === "text") {
    // As in the API: the text is split into sentences; a citation is a whole sentence with the space after it.
    const sentences = [...src.data.matchAll(/[^.!?]+[.!?]+\s*/g)];
    const withDigits = sentences.filter((m) => /\d/.test(m[0]));
    citations = (withDigits.length >= 2 ? withDigits : sentences).slice(0, 2).map((m) =>
      cite({ type: "char_location", cited_text: m[0], start_char_index: m.index, end_char_index: m.index + m[0].length }));
  } else if (src.type === "content") {
    const first = (src.content || []).find((b) => b.type === "text");
    citations = [cite({ type: "content_block_location", cited_text: first ? first.text : "", start_block_index: 0, end_block_index: 1 })];
  } else {
    citations = [cite({ type: "page_location", cited_text: "(the mock does not read PDFs: here would be the text from page 1) ", start_page_number: 1, end_page_number: 2 })];
  }
  content.push({ type: "text", text: "The mock answers from the document: " });
  citations.forEach((c, i) => {
    if (i > 0) content.push({ type: "text", text: "; " });
    content.push({ type: "text", text: c.cited_text.trim().replace(/[.!?]$/, ""), citations: [c] });
  });
  content.push({ type: "text", text: "." });
  return { stop: "end_turn", content };
}

// Citation rules that are also checked by the real API.
function checkCitations(history, body) {
  const docs = mediaBlocks(history).filter((x) => x.block.type === "document").map((x) => x.block);
  const on = docs.filter((d) => d.citations && d.citations.enabled).length;
  if (on > 0 && on < docs.length) return "one request cannot mix documents with and without citations";
  if (on > 0 && body.output_config && body.output_config.format) return "citations do not work with structured outputs (output_config.format)";
  return null;
}

// An estimated cost of images and PDFs instead of the base64 length (the numbers are approximate).
function mediaTokens(history) {
  let n = 0;
  for (const { block } of mediaBlocks(history)) {
    const data = block.source && block.source.data;
    if (block.type === "image" && data) {
      const png = Buffer.from(data.slice(0, 44), "base64");
      const ok = png.length >= 24 && png.toString("latin1", 1, 4) === "PNG";
      const w = ok ? png.readUInt32BE(16) : 1000, h = ok ? png.readUInt32BE(20) : 1000;
      n += Math.min(Math.ceil(w / 28) * Math.ceil(h / 28), 4784); // no exact resizing, only the ceiling
    } else if (block.type === "document" && block.source && block.source.type === "base64") {
      const pages = (Buffer.from(data, "base64").toString("latin1").match(/\/Type\s*\/Page[^s]/g) || []).length || 1;
      n += pages * (2000 + 1568); // the page text + the page image
    } else if (block.type === "document" && block.source && block.source.type === "text") {
      n += Math.ceil(block.source.data.length / 4);
    }
  }
  return n;
}

const withoutMedia = (obj) => JSON.parse(JSON.stringify(obj, (k, v) => (k === "data" && typeof v === "string" && v.length > 200 ? "" : v)));

// ---------- Prompt caching ----------
const MIN_CACHE = 512; // the minimum for Claude Opus 5.5, Sonnet 5.5, Haiku 5.5 and Fable
const cacheEntries = new Map(); // prefix hash → entry expiry (ms)
const fingerprints = new Map(); // id of the reply → the request fingerprint for diagnostics
const hash = (x) => crypto.createHash("sha256").update(JSON.stringify(x)).digest("hex").slice(0, 16);
const noMarker = (b) => {
  if (!b || typeof b !== "object") return b;
  const { cache_control, ...rest } = b;
  return rest;
};
const asBlocks = (c) => (typeof c === "string" ? [{ type: "text", text: c }] : c || []);
const blockTokens = (b) => fakeTokens(withoutMedia(noMarker(b))) + mediaTokens([{ role: "user", content: [b] }]);

// Request blocks in prefix order: tools → system → messages, with a running hash and token count.
function prefixBlocks(body, history) {
  const blocks = [];
  for (const t of body.tools || []) blocks.push({ part: "tools", b: t });
  for (const b of asBlocks(body.system)) blocks.push({ part: "system", b });
  history.forEach((m, i) => asBlocks(m.content).forEach((b) => blocks.push({ part: "messages", msg: i, role: m.role, b })));
  let h = hash([body.model, body.thinking || null, (body.output_config && body.output_config.effort) || null]);
  let tokens = 0;
  for (const x of blocks) {
    h = hash([h, x.role || x.part, noMarker(x.b)]);
    tokens += blockTokens(x.b);
    x.hash = h;
    x.tokens = tokens;
  }
  return blocks;
}

// How much is read from the cache and written to it, by the rules from the docs of Prompt caching.
function cacheUsage(body, history) {
  const blocks = prefixBlocks(body, history);
  const total = blocks.length ? blocks[blocks.length - 1].tokens : 0;
  const marks = new Set();
  blocks.forEach((x, i) => x.b && x.b.cache_control && marks.add(i));
  if (body.cache_control) {
    // automatic caching: the last eligible block (not thinking and not empty text)
    for (let i = blocks.length - 1; i >= 0; i--) {
      const b = blocks[i].b;
      if (b.type === "thinking" || b.type === "redacted_thinking" || (b.type === "text" && !b.text)) continue;
      marks.add(i);
      break;
    }
  }
  const points = [...marks].sort((a, b) => a - b);
  if (points.length > 4) return { error: "more than 4 cache breakpoints (cache_control) in one request" };
  const ttlOf = (i) => {
    const cc = blocks[i].b.cache_control || body.cache_control || {};
    return cc.ttl === "1h" ? 3600e3 : 300e3;
  };
  const now = Date.now();
  let read = 0;
  for (const p of points) {
    for (let j = p, n = 0; j >= 0 && n < 20; j--, n++) { // look back at most 20 blocks
      const until = cacheEntries.get(blocks[j].hash);
      if (until && until > now) {
        read = Math.max(read, blocks[j].tokens);
        cacheEntries.set(blocks[j].hash, Math.max(until, now + 300e3)); // a read extends the lifetime
        break;
      }
    }
  }
  const lastMark = points.length ? blocks[points[points.length - 1]].tokens : 0;
  let created = 0, created1h = 0;
  if (points.length && lastMark >= MIN_CACHE) {
    created = Math.max(0, lastMark - read);
    for (const p of points) cacheEntries.set(blocks[p].hash, now + ttlOf(p)); // writes only at breakpoints
    if (ttlOf(points[points.length - 1]) > 300e3) created1h = created;
  } else {
    read = 0; // the prefix is shorter than the minimum: the cache is silently not used
  }
  return { blocks, total, read, created, created1h, input: total - read - created };
}

// Cache diagnostics: where this request diverged from the previous one.
function fingerprint(body, history) {
  return {
    model: body.model,
    system: hash(asBlocks(body.system).map(noMarker)),
    tools: hash((body.tools || []).map(noMarker)),
    messages: history.map((m) => hash([m.role, asBlocks(m.content).map(noMarker)])),
  };
}
function diagnose(body, fp, blocks, total) {
  const prevId = body.diagnostics.previous_message_id;
  if (!prevId) return null;
  const prev = fingerprints.get(prevId);
  if (!prev) return { cache_miss_reason: { type: "previous_message_not_found" } };
  const before = (part) => blocks.filter((x) => x.part === part).reduce((n, x) => Math.max(n, x.tokens), 0);
  const miss = (type, lost) => ({ cache_miss_reason: { type, cache_missed_input_tokens: Math.max(0, lost) } });
  if (prev.model !== fp.model) return miss("model_changed", total);
  if (prev.tools !== fp.tools) return miss("tools_changed", total);
  if (prev.system !== fp.system) return miss("system_changed", total - before("tools"));
  for (let i = 0; i < prev.messages.length; i++) {
    if (prev.messages[i] !== fp.messages[i]) {
      const start = blocks.find((x) => x.part === "messages" && x.msg === i);
      return miss("messages_changed", total - (start ? start.tokens - blockTokens(start.b) : 0));
    }
  }
  return null;
}

// ---------- Files API ----------
const files = new Map(); // id → { meta, data }
let fileCounter = 0;
function multipartList(buf, contentType) { // all parts in order (a skill has several named files[])
  const m = /boundary=(?:"([^"]+)"|([^;]+))/.exec(contentType || "");
  if (!m) return null;
  const sep = Buffer.from("--" + (m[1] || m[2]));
  const parts = [];
  let pos = buf.indexOf(sep);
  while (pos !== -1) {
    const next = buf.indexOf(sep, pos + sep.length);
    if (next === -1) break;
    const part = buf.subarray(pos + sep.length + 2, next - 2); // without \r\n at the edges
    const split = part.indexOf("\r\n\r\n");
    const head = part.subarray(0, split).toString();
    const name = /name="([^"]*)"/.exec(head);
    const filename = /filename="([^"]*)"/.exec(head);
    const type = /content-type:\s*([^\r\n]+)/i.exec(head);
    if (name) parts.push({ name: name[1], data: part.subarray(split + 4), filename: filename && filename[1], type: type && type[1] });
    pos = next;
  }
  return parts;
}
function multipart(buf, contentType) {
  const list = multipartList(buf, contentType);
  return list && Object.fromEntries(list.map((p) => [p.name, p]));
}
const MIME = { ".csv": "text/csv", ".txt": "text/plain", ".md": "text/plain", ".json": "application/json", ".png": "image/png", ".pdf": "application/pdf", ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" };
function storeFile(filename, data, mime, downloadable, expiresIn) {
  const id = `file_mock_${++fileCounter}`;
  const ext = (/\.[^.]+$/.exec(filename) || [""])[0].toLowerCase();
  const meta = {
    id, type: "file", filename, // the type by extension if the client sent a generic one (the API works out the type itself too)
    mime_type: (mime && mime !== "application/octet-stream" ? mime : MIME[ext]) || "application/octet-stream",
    size_bytes: data.length, created_at: new Date().toISOString(), downloadable,
    expires_at: expiresIn ? new Date(Date.now() + expiresIn * 1000).toISOString() : null,
  };
  files.set(id, { meta, data });
  return meta;
}
function filesApi(req, res, buf) {
  const url = new URL(req.url, "http://x");
  const m = /^\/v1\/files(?:\/([^/]+))?(\/content)?$/.exec(url.pathname);
  if (!m) return false;
  const [, id, content] = m;
  const notFound = () => send(res, 404, { type: "error", error: { type: "not_found_error", message: `(mock) no file ${id}` } });
  if (req.method === "POST" && !id) {
    const parts = multipart(buf, req.headers["content-type"]);
    if (!parts || !parts.file) return send(res, 400, { type: "error", error: { type: "invalid_request_error", message: "(mock) no field file" } }), true;
    const exp = parts.expires_in_seconds && Number(parts.expires_in_seconds.data.toString());
    if (exp && (exp < 3600 || exp > 7776000)) return send(res, 400, { type: "error", error: { type: "invalid_request_error", message: "(mock) expires_in_seconds: from 3600 to 7776000" } }), true;
    const meta = storeFile(parts.file.filename || "upload", parts.file.data, parts.file.type, false, exp);
    console.log(`files: uploaded ${meta.filename}, ${meta.size_bytes} bytes → ${meta.id}${exp ? `, deleted in ${exp} s` : ""}`);
    return send(res, 200, meta), true;
  }
  if (req.method === "GET" && !id) return send(res, 200, { data: [...files.values()].map((f) => f.meta), next_page: null }), true;
  const f = files.get(id);
  if (!f) return notFound(), true;
  if (req.method === "DELETE") {
    files.delete(id);
    console.log(`files: deleted ${id}`);
    return send(res, 200, { id, type: "file_deleted" }), true;
  }
  if (req.method === "GET" && content) {
    if (!f.meta.downloadable) return send(res, 400, { type: "error", error: { type: "invalid_request_error", message: "(mock) your own uploaded files cannot be downloaded: downloadable=false" } }), true;
    console.log(`files: downloaded ${id}`);
    res.writeHead(200, { "content-type": f.meta.mime_type });
    return res.end(f.data), true;
  }
  if (req.method === "GET") return send(res, 200, f.meta), true;
  return false;
}

// ---------- Code execution ----------
const containers = new Map(); // id → the file names inside
let containerCounter = 0;
const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = (b) => { let c = 0xffffffff; for (const x of b) c = crcTable[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
// A real PNG: value bars (a chart “by month”).
function barsPng(values, w = 320, h = 160) {
  const max = Math.max(...values, 1), bw = Math.floor(w / values.length);
  const rows = [];
  for (let y = 0; y < h; y++) {
    const row = Buffer.alloc(1 + w * 3, 255);
    row[0] = 0;
    values.forEach((v, i) => {
      if (h - y > Math.round((v / max) * (h - 10))) return;
      for (let x = i * bw + 6; x < (i + 1) * bw - 6; x++) { row[1 + x * 3] = 37; row[2 + x * 3] = 99; row[3 + x * 3] = 235; }
    });
    rows.push(row);
  }
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
    return Buffer.concat([len, td, crc]);
  };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr),
    chunk("IDAT", require("node:zlib").deflateSync(Buffer.concat(rows))), chunk("IEND", Buffer.alloc(0))]);
}
// container in the request is a string (id) or an object { id?, skills? } (example 11)
const containerIdOf = (body) => (typeof body.container === "string" ? body.container : body.container && body.container.id) || null;
const srv = (name, input) => ({ type: "server_tool_use", id: `srvtoolu_mock_${crypto.randomBytes(6).toString("hex")}`, name, input });
const bashResult = (use, stdout, code = 0, out = []) => ({
  type: "bash_code_execution_tool_result", tool_use_id: use.id,
  content: { type: "bash_code_execution_result", stdout, stderr: code ? stdout : "", return_code: code, content: out },
});
function codeExecScript(history, body) {
  const uploads = history.flatMap((m) => asBlocks(m.content)).filter((b) => b.type === "container_upload");
  for (const u of uploads) if (!files.has(u.file_id)) return { error: `(mock) no file ${u.file_id}: container_upload refers to a file that does not exist` };
  const csv = uploads.map((u) => files.get(u.file_id)).find((f) => /csv|text\/plain/.test(f.meta.mime_type) || /\.(csv|txt)$/i.test(f.meta.filename));
  const last = history[history.length - 1];
  let cid = containers.has(containerIdOf(body)) ? containerIdOf(body) : null;
  const fresh = !cid;
  if (fresh) { cid = `container_mock_${++containerCounter}`; containers.set(cid, uploads.map((u) => files.get(u.file_id).meta.filename)); }
  const container = { id: cid, expires_at: new Date(Date.now() + 5 * 60e3).toISOString() };
  const name = csv ? csv.meta.filename : "data.csv";

  if (last.role === "user") { // step 1: look at the file, then a pause (pause_turn)
    const use = srv("bash_code_execution", { command: `head -3 ${name} && wc -l ${name}` });
    const lines = csv ? csv.data.toString().trim().split("\n") : [];
    return { stop: "pause_turn", container, runs: 1, content: [
      { type: "text", text: "Mock: first I will look at the file." }, use,
      bashResult(use, csv ? `${lines.slice(0, 3).join("\n")}\n${lines.length} ${name}\n` : `head: ${name}: No such file\n`, csv ? 0 : 1),
    ] };
  }
  // step 2: the continuation after pause_turn
  if (fresh) { // no container means a new container, without the files of the previous step
    const use = srv("bash_code_execution", { command: `ls /tmp/analyze.py` });
    return { stop: "end_turn", container, runs: 1, content: [use, bashResult(use, "ls: cannot access '/tmp/analyze.py': No such file or directory\n", 2),
      { type: "text", text: "Mock: the continuation came without the container parameter: this is a new container, and the files of the previous step are not in it." }] };
  }
  const sums = { product: {}, region: {}, month: {} };
  for (const line of (csv ? csv.data.toString() : "").trim().split("\n").slice(1)) {
    const [d, p, r, q, pr] = line.split(",");
    const v = Number(q) * Number(pr);
    if (!Number.isFinite(v)) continue;
    sums.product[p] = (sums.product[p] || 0) + v; sums.region[r] = (sums.region[r] || 0) + v;
    sums.month[d.slice(0, 7)] = (sums.month[d.slice(0, 7)] || 0) + v;
  }
  const top = (o) => Object.entries(o).sort((a, b) => b[1] - a[1])[0] || ["—", 0];
  const fmt = (n) => n.toLocaleString("en-US");
  const png = storeFile("revenue_by_month.png", barsPng(Object.values(sums.month)), "image/png", true);
  const create = srv("text_editor_code_execution", { command: "create", path: "/tmp/analyze.py", file_text: "import pandas as pd\n# ...\n" });
  const run = srv("bash_code_execution", { command: 'python /tmp/analyze.py && cp /tmp/revenue_by_month.png "$OUTPUT_DIR/" && ls "$OUTPUT_DIR"' });
  const [tp, tpv] = top(sums.product), [tr, trv] = top(sums.region);
  return { stop: "end_turn", container, runs: 2, content: [
    create, { type: "text_editor_code_execution_tool_result", tool_use_id: create.id, content: { type: "text_editor_code_execution_create_result", is_file_update: false } },
    run, bashResult(run, `top product: ${tp} ${tpv}\ntop region: ${tr} ${trv}\nrevenue_by_month.png\n`, 0, [{ type: "bash_code_execution_output", file_id: png.id }]),
    { type: "text", text: `Mock: computed from the file in the container. The most revenue is in product “${tp}” (${fmt(tpv)}) and in region “${tr}” (${fmt(trv)}). The chart by month — revenue_by_month.png.` },
  ] };
}

// ---------- Skills API (example 11) ----------
// Keeps skills in memory: each version is a full snapshot of the files. Checks an upload by the rules of the docs:
// SKILL.md at the root or in one common folder, under 30 MB, frontmatter with name (up to 64 characters: lowercase letters, digits,
// a hyphen; no XML tags and no words anthropic/claude) and description (not empty, up to 1024, no XML tags);
// name of a new version matches the skill name. Deleting a skill deletes all versions; the only version cannot be deleted.
const skills = new Map(); // id → { meta, name, versions: [{ id, created_at, name, description, files: Map }] } (newest first)
let skillCounter = 0;
let versionCounter = 0;
const ANTHROPIC_SKILLS = ["pptx", "xlsx", "docx", "pdf"];
const apiError = (res, code, type, message) => send(res, code, { type: "error", error: { type, message: `(mock) ${message}` } });
function frontmatter(text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(text);
  if (!m) return null;
  const fields = {};
  for (const line of m[1].split(/\r?\n/)) {
    const kv = /^([A-Za-z_-]+):\s*(.*)$/.exec(line);
    if (kv) fields[kv[1]] = kv[2].replace(/^(["'])(.*)\1$/, "$2").trim();
  }
  return fields;
}
function readBundle(parts) { // → { name, description, files } or { problem }
  const uploads = (parts || []).filter((p) => p.filename);
  if (!uploads.length) return { problem: "no files: a files[] field with SKILL.md" };
  const size = uploads.reduce((n, p) => n + p.data.length, 0);
  if (size >= 30 * 1024 * 1024) return { problem: `${size} bytes: an upload must be under 30 MB` };
  const paths = uploads.map((p) => p.filename.replace(/\\/g, "/").replace(/^\.\//, ""));
  if (paths.some((p) => p.startsWith("/") || p.split("/").includes(".."))) return { problem: "a file path must be relative, without .." };
  const tops = new Set(paths.map((p) => (p.includes("/") ? p.split("/")[0] : "")));
  const strip = tops.size === 1 && !tops.has("") ? [...tops][0].length + 1 : 0; // one common folder: strip it
  const files = new Map(uploads.map((p, i) => [paths[i].slice(strip), p.data]));
  if (!files.has("SKILL.md")) return { problem: `no SKILL.md at the root of the upload (got: ${[...files.keys()].join(", ")})` };
  const fm = frontmatter(files.get("SKILL.md").toString("utf8"));
  if (!fm) return { problem: "SKILL.md must start with YAML frontmatter between lines ---" };
  const { name = "", description = "" } = fm;
  if (!/^[a-z0-9-]{1,64}$/.test(name)) return { problem: `name "${name}": up to 64 characters, lowercase letters, digits and hyphens only` };
  if (/anthropic|claude/.test(name)) return { problem: `name "${name}": the words anthropic and claude are reserved` };
  if (!description) return { problem: "description cannot be empty" };
  if (description.length > 1024) return { problem: `description: ${description.length} characters, the limit is 1024` };
  if (/<[^>]+>/.test(name + description)) return { problem: "name and description cannot contain XML tags" };
  return { name, description, files };
}
function newVersion(skillId, bundle) {
  return { id: `skver_mock_${++versionCounter}`, type: "skill_version", created_at: new Date().toISOString(),
    name: bundle.name, description: bundle.description, skill_id: skillId, files: bundle.files };
}
const versionMeta = ({ files: _f, ...meta }) => meta;
function skillsApi(req, res, buf) {
  const url = new URL(req.url, "http://x");
  const m = /^\/v1\/skills(?:\/([^/]+))?(?:\/(versions)(?:\/([^/]+))?)?$/.exec(url.pathname);
  if (!m) return false;
  const [, id, versionsPath, versionId] = m;
  if (req.method === "POST" && !id) {
    const bundle = readBundle(multipartList(buf, req.headers["content-type"]));
    if (bundle.problem) return apiError(res, 400, "invalid_request_error", bundle.problem), true;
    const display = (multipart(buf, req.headers["content-type"]).display_name || {}).data;
    const sid = `skill_mock_${++skillCounter}`;
    const version = newVersion(sid, bundle);
    const now = version.created_at;
    const meta = { type: "skill", id: sid, created_at: now, updated_at: now, display_name: display ? display.toString("utf8").slice(0, 255) : bundle.name,
      latest_version_id: version.id, source: { type: "custom" } };
    skills.set(sid, { meta, name: bundle.name, versions: [version] });
    console.log(`skills: created ${sid} (${bundle.name}), version ${version.id}, files: ${[...bundle.files.keys()].join(", ")}`);
    return send(res, 200, meta), true;
  }
  if (req.method === "GET" && !id) {
    const source = url.searchParams.get("source");
    const custom = [...skills.values()].map((s) => s.meta);
    const catalog = ANTHROPIC_SKILLS.map((s) => ({ type: "skill", id: s, display_name: s, latest_version_id: "latest", source: { type: "anthropic" },
      created_at: "2025-10-13T00:00:00Z", updated_at: "2025-10-13T00:00:00Z" }));
    const data = source === "custom" ? custom : source === "anthropic" ? catalog : custom.concat(catalog);
    return send(res, 200, { data, next_page: null }), true;
  }
  const s = skills.get(id);
  if (!s) return apiError(res, 404, "not_found_error", `skill ${id} does not exist`), true;
  if (!versionsPath) {
    if (req.method === "GET") return send(res, 200, s.meta), true;
    if (req.method === "DELETE") {
      skills.delete(id);
      console.log(`skills: deleted ${id} and ${s.versions.length} versions.`);
      return send(res, 200, { type: "skill_deleted", id }), true;
    }
    return false;
  }
  if (req.method === "POST" && !versionId) {
    const bundle = readBundle(multipartList(buf, req.headers["content-type"]));
    if (bundle.problem) return apiError(res, 400, "invalid_request_error", bundle.problem), true;
    if (bundle.name !== s.name) return apiError(res, 400, "invalid_request_error", `name of the new version “${bundle.name}” does not match the skill name “${s.name}”`), true;
    const version = newVersion(id, bundle);
    s.versions.unshift(version);
    s.meta = { ...s.meta, latest_version_id: version.id, updated_at: version.created_at };
    console.log(`skills: ${id} — a new version ${version.id}`);
    return send(res, 200, versionMeta(version)), true;
  }
  if (req.method === "GET" && !versionId) return send(res, 200, { data: s.versions.map(versionMeta), next_page: null }), true;
  const vid = versionId === "latest" ? s.versions[0].id : versionId;
  const v = s.versions.find((x) => x.id === vid);
  if (!v) return apiError(res, 404, "not_found_error", `no version ${versionId}`), true;
  if (req.method === "GET") return send(res, 200, versionMeta(v)), true;
  if (req.method === "DELETE") {
    if (s.versions.length === 1) return apiError(res, 400, "invalid_request_error", "this is the only version: upload a new one or delete the whole skill"), true;
    s.versions = s.versions.filter((x) => x !== v);
    s.meta = { ...s.meta, latest_version_id: s.versions[0].id };
    return send(res, 200, { type: "skill_version_deleted", id: v.id }), true;
  }
  return false;
}
// container.skills: up to 20, type anthropic|custom; custom is an existing skill and a version (“latest” or a version id).
function resolveSkills(body, tools) {
  const list = body.container && typeof body.container === "object" ? body.container.skills : null;
  if (!list) return { skills: null };
  if (!Array.isArray(list) || list.length > 20) return { bad: "container.skills: an array of at most 20 skills" };
  if (!tools.some((t) => /^code_execution_/.test(String(t.type || "")))) return { bad: "skills work only with the code execution tool: add it to tools" };
  const resolved = [];
  for (const ref of list) {
    if (ref.type === "anthropic") {
      if (!ANTHROPIC_SKILLS.includes(ref.skill_id)) return { bad: `no ready-made skill ${ref.skill_id} (available: ${ANTHROPIC_SKILLS.join(", ")})` };
      resolved.push({ type: "anthropic", skill_id: ref.skill_id, version: ref.version || "latest", name: ref.skill_id });
      continue;
    }
    if (ref.type !== "custom") return { bad: `type "${ref.type}": must be anthropic or custom` };
    const s = skills.get(ref.skill_id);
    if (!s) return { error: `skill ${ref.skill_id} is not in the workspace` };
    const v = !ref.version || ref.version === "latest" ? s.versions[0] : s.versions.find((x) => x.id === ref.version);
    if (!v) return { error: `skill ${ref.skill_id} has no version ${ref.version}` };
    resolved.push({ type: "custom", skill_id: s.meta.id, version: v.id, name: v.name, version_data: v });
  }
  return { skills: resolved };
}
// The same as csv-insights/scripts/summarize.py: the mock “runs” the skill script by computing everything itself.
function summarizeCsv(csvText, fileName) {
  const fmt = (v) => { // 1234567 → "1,234,567"; two decimals only when they are not zeros
    const [int, dec] = (Number.isInteger(v) ? String(v) : v.toFixed(2)).split(".");
    return int.replace(/\B(?=(\d{3})+$)/g, ",") + (dec ? `.${dec}` : "");
  };
  const rows = csvText.replace(/^﻿/, "").trim().split(/\r?\n/).map((l) => l.split(","));
  const header = rows[0].map((c) => c.trim());
  const need = ["date", "product", "region", "qty", "price"];
  const missing = need.filter((c) => !header.includes(c));
  if (missing.length) return { code: 2, stdout: "", stderr: `ERROR: missing columns: ${missing.join(", ")}. Found: ${header.join(", ")}. See references/columns.md for renames.\n` };
  const col = Object.fromEntries(need.map((c) => [c, header.indexOf(c)]));
  const sums = { product: new Map(), region: new Map(), month: new Map() };
  const add = (m, k, v) => m.set(k, (m.get(k) || 0) + v);
  const skipped = [];
  rows.slice(1).forEach((r, i) => {
    const q = (r[col.qty] || "").trim(), p = (r[col.price] || "").trim();
    const revenue = Number(q) * Number(p);
    if (!q || !p || !Number.isFinite(revenue)) return skipped.push(i + 2);
    add(sums.product, r[col.product].trim(), revenue); add(sums.region, r[col.region].trim(), revenue);
    add(sums.month, r[col.date].trim().slice(0, 7), revenue);
  });
  const total = [...sums.product.values()].reduce((a, b) => a + b, 0);
  if (!total) return { code: 2, stdout: "", stderr: "ERROR: no rows with numeric qty and price\n" };
  const table = (title, m, byKey) => {
    const items = byKey ? [...m].sort((a, b) => (a[0] < b[0] ? -1 : 1)) : [...m].sort((a, b) => b[1] - a[1]).slice(0, 5);
    return [`## ${title}`, "", "| | Revenue | Share |", "|---|---:|---:|", ...items.map(([k, v]) => `| ${k} | ${fmt(v)} | ${Math.round((v / total) * 100)}% |`), ""];
  };
  const n = rows.length - 1 - skipped.length;
  const report = [`# Revenue report: ${fileName}`, "", `Rows: ${n}, total revenue: ${fmt(total)}.`, "",
    ...table("By product", sums.product), ...table("By region", sums.region), ...table("By month", sums.month, true)];
  if (skipped.length) report.push(`Skipped lines (not numbers): ${skipped.slice(0, 20).join(", ")}`);
  const lead = (m) => [...m].sort((a, b) => b[1] - a[1])[0];
  const [tp, tpv] = lead(sums.product), [tr, trv] = lead(sums.region);
  const months = [...sums.month].sort((a, b) => (a[0] < b[0] ? -1 : 1));
  const stdout = `rows: ${n}, skipped: ${skipped.length}, revenue: ${fmt(total)}\ntop product: ${tp} ${fmt(tpv)}\n` +
    `top region: ${tr} ${fmt(trv)}\nby month: ${months.map(([k, v]) => `${k} ${fmt(v)}`).join(", ")}\nreport: $OUTPUT_DIR/report.md\n`;
  return { code: 0, stdout, report: report.join("\n") + "\n", tp, tpv, tr, trv, months, fmt };
}
// The “model” scenario with skills: read SKILL.md (level 2), find the CSV, pause; then run the script of the skill
// (level 3: only the output enters the reply) and save report.md to $OUTPUT_DIR. The container paths are made up.
function skillsScript(history, body, resolved) {
  const uploads = history.flatMap((m) => asBlocks(m.content)).filter((b) => b.type === "container_upload");
  for (const u of uploads) if (!files.has(u.file_id)) return { error: `(mock) no file ${u.file_id}: container_upload refers to a file that does not exist` };
  const csv = uploads.map((u) => files.get(u.file_id)).find((f) => /\.csv$/i.test(f.meta.filename));
  const last = history[history.length - 1];
  let cid = containers.has(containerIdOf(body)) ? containerIdOf(body) : null;
  const fresh = !cid;
  if (fresh) { cid = `container_mock_${++containerCounter}`; containers.set(cid, uploads.map((u) => files.get(u.file_id).meta.filename)); }
  const container = { id: cid, expires_at: new Date(Date.now() + 5 * 60e3).toISOString(),
    skills: resolved.map(({ type, skill_id, version }) => ({ type, skill_id, version })) };
  const skill = resolved.find((s) => s.version_data && s.version_data.files.has("scripts/summarize.py")) || resolved[0];
  const dir = `/skills/${skill.name}`;
  if (last.role === "user") { // step 1: the description fits: read SKILL.md and find the file
    const text = skill.version_data ? skill.version_data.files.get("SKILL.md").toString("utf8") : `(ready-made skill ${skill.name})`;
    const view = srv("text_editor_code_execution", { command: "view", path: `${dir}/SKILL.md` });
    const find = srv("bash_code_execution", { command: `find . -name "*.csv" -not -path "*/${skill.name}/*"` });
    const lines = text.split("\n").length;
    return { stop: "pause_turn", container, runs: 1, content: [
      { type: "text", text: `Mock: the skill ${skill.name} fits the task; reading its instructions.` },
      view, { type: "text_editor_code_execution_tool_result", tool_use_id: view.id,
        content: { type: "text_editor_code_execution_view_result", file_type: "text", content: text, num_lines: lines, start_line: 1, total_lines: lines } },
      find, bashResult(find, csv ? `./${csv.meta.filename}\n` : "", 0),
    ] };
  }
  if (fresh) { // a continuation without container: a new container, the file found earlier is not there
    const use = srv("bash_code_execution", { command: `ls ./${csv ? csv.meta.filename : "data.csv"}` });
    return { stop: "end_turn", container, runs: 1, content: [use, bashResult(use, "ls: cannot access: No such file or directory\n", 2),
      { type: "text", text: "Mock: the continuation came without a container id: this is a new container, and the file of the previous step is not in it." }] };
  }
  if (!skill.version_data || !skill.version_data.files.has("scripts/summarize.py")) {
    return { stop: "end_turn", container, runs: 0, content: [{ type: "text", text: `Mock: read SKILL.md of ${skill.name}, but the mock scenario only knows a skill with scripts/summarize.py.` }] };
  }
  const name = csv ? csv.meta.filename : "data.csv";
  const result = csv ? summarizeCsv(csv.data.toString("utf8"), name) : { code: 2, stdout: "", stderr: `ERROR: file not found: ${name}\n` };
  const run = srv("bash_code_execution", { command: `python ${dir}/scripts/summarize.py ./${name} "$OUTPUT_DIR/report.md" && ls "$OUTPUT_DIR"` });
  if (result.code) {
    return { stop: "end_turn", container, runs: 1, content: [run, bashResult(run, result.stderr, result.code),
      { type: "text", text: `Mock: the skill script rejected the file: ${result.stderr.trim()} Rename the columns per references/columns.md and run it again.` }] };
  }
  const report = storeFile("report.md", Buffer.from(result.report, "utf8"), "text/markdown", true);
  const { fmt, months } = result;
  const [first, lastM] = [months[0], months[months.length - 1]];
  return { stop: "end_turn", container, runs: 1, content: [
    run, bashResult(run, result.stdout + "report.md\n", 0, [{ type: "bash_code_execution_output", file_id: report.id }]),
    { type: "text", text: `Mock: computed with the skill script ${skill.name}. The revenue leader is “${result.tp}” (${fmt(result.tpv)}), ` +
      `the top region is “${result.tr}” (${fmt(result.trv)}). By month: ${first[0]} — ${fmt(first[1])}, ${lastM[0]} — ${fmt(lastM[1])}. Details are in report.md.` },
  ] };
}

// Preserved thinking, as on Claude Opus 5.5: a thinking block is bound to the system prompt, the tools and the messages it
// was produced after. The real API answers a changed prefix with "a possible 400"; the mock always does, unless the request
// asks for drop_block. cache_control and the thinking blocks themselves don't count.
const boundTo = new Map(); // signature → the prefix the block was produced after
function prefixKey(body, tools, messages) {
  const clean = (v) => JSON.parse(JSON.stringify(v ?? null, (k, x) => (k === "cache_control" ? undefined : x)));
  const blocks = (c) => (typeof c === "string" ? [{ type: "text", text: c }] : (c || []).filter((b) => b.type !== "thinking"));
  return JSON.stringify(clean([blocks(body.system), tools, messages.map((m) => [m.role, blocks(m.content)])]));
}
function checkBinding(body, tools, history, beta) {
  const behavior = body.thinking?.block_binding?.prefix_mismatch_behavior;
  if (behavior && !String(beta || "").includes("thinking-binding-controls-2026-08-01")) return "thinking.block_binding requires the thinking-binding-controls-2026-08-01 beta header";
  if (behavior === "drop_block" || body.thread) return null; // in a thread the API keeps the history itself
  for (const [i, m] of history.entries()) {
    for (const b of Array.isArray(m.content) ? m.content : []) {
      if (b.type !== "thinking" || !boundTo.has(b.signature)) continue;
      if (boundTo.get(b.signature) !== prefixKey(body, tools, history.slice(0, i))) return `messages.${i}: Invalid \`signature\` in \`thinking\` block. The block is bound to a different conversation.`;
    }
  }
  return null;
}

// A check: thinking blocks from earlier replies came back whole and unchanged (stricter than the real API).
function checkThinking(history) {
  for (const m of history) {
    if (m.role !== "assistant" || !Array.isArray(m.content)) continue;
    const hasToolUse = m.content.some((b) => b.type === "tool_use");
    const thinking = m.content.filter((b) => b.type === "thinking");
    const bare = m.content.every((b) => b.type !== "tool_use" || bareUses.has(b.id));
    if (hasToolUse && thinking.length === 0 && !bare) return "thinking block from a reply with a tool call did not come back in the history";
    for (const b of thinking) {
      const original = issued.get(b.signature);
      if (!original) return `unknown thinking block signature: ${b.signature}`;
      const sent = JSON.stringify({ type: b.type, thinking: b.thinking, signature: b.signature });
      if (sent !== original) return "thinking block changed";
    }
  }
  return null;
}

// --- Claude Code (example 09) ---
// `claude -p` sends the x-app: cli header and asks for a stream (stream: true). The history can have messages
// with role “system” (turn settings); the scenario skips them.
// The standard as in DOCS_STANDARD.md of example 09: parameters are described in the docstring Args:
// or with Field(description=...) in the signature; there is a “When to use” section and an example.
const DOC_PARTS = [
  [(doc, sig) => /\(\s*\)/.test(sig) || /Field\(\s*description=/.test(sig) || /Args:|Параметры:/.test(doc), "parameters not described (Args: or Field)"],
  [(doc) => /When to use|Когда использовать/i.test(doc), "no “When to use” section"],
  [(doc) => /Example|Пример/i.test(doc), "no example call"],
];
function docProblems(listing) {
  // Read returns numbered lines: “     1\ttext” or “1→text”
  const lines = listing.split(/\r?\n/).map((l) => l.match(/^\s*(\d+)(?:\t|→)(.*)$/)).filter(Boolean).map((m) => ({ n: +m[1], s: m[2] }));
  const problems = [];
  let functions = 0;
  for (let i = 0; i < lines.length; i++) {
    const def = lines[i].s.match(/^def (\w+)\(/);
    if (!def) continue;
    functions++;
    let j = i;
    while (j < lines.length - 1 && !/\)\s*(->.*)?:\s*$/.test(lines[j].s)) j++; // the end of the signature
    const first = lines[j + 1];
    if (!first || !/^\s+[rRuU]?("""|''')/.test(first.s)) {
      problems.push({ line: lines[i].n, issue: `${def[1]}: does not exist docstring` });
      continue;
    }
    const doc = [first.s];
    const opener = first.s.trim().replace(/^[rRuU]/, "").slice(0, 3);
    const rest = first.s.trim().replace(/^[rRuU]/, "").slice(3);
    if (!rest.includes(opener)) {
      let k = j + 2;
      while (k < lines.length && !lines[k].s.includes(opener)) doc.push(lines[k++].s);
      if (k < lines.length) doc.push(lines[k].s);
    }
    const sig = lines.slice(i, j + 1).map((l) => l.s).join("\n");
    const missing = DOC_PARTS.filter(([ok]) => !ok(doc.join("\n"), sig)).map(([, msg]) => msg);
    if (missing.length) problems.push({ line: lines[i].n, issue: `${def[1]}: ${missing.join(", ")}` });
  }
  return { problems, functions };
}
function fitSchema(obj, schema) {
  // the “model” reply under the --json-schema schema: drop extra fields, fill in missing required ones
  const props = (schema && schema.properties) || {};
  const blank = { boolean: false, string: "", integer: 0, number: 0, array: [], object: {} };
  const out = {};
  for (const [key, p] of Object.entries(props)) if (key in obj) out[key] = obj[key];
  for (const key of (schema && schema.required) || []) if (!(key in out)) out[key] = blank[(props[key] || {}).type] ?? null;
  return Object.keys(props).length ? out : obj;
}
function claudeCodeScript(body) {
  const history = (body.messages || []).filter((m) => m.role === "user" || m.role === "assistant");
  const tools = body.tools || [];
  const has = (name) => tools.some((t) => t.name === name);
  // example 15: the Agent SDK; with tool search the MCP tool may be only named in a message until it is loaded
  if (has("mcp__team__get_checklist") || JSON.stringify(body.messages || []).includes("mcp__team__get_checklist")) return agentSdk.script(body);
  // without --bare the first message starts with <system-reminder> blocks (CLAUDE.md, memory): the prompt is the rest
  const prompt = asBlocks(history[0] && history[0].content)
    .filter((b) => b.type === "text" && !b.text.startsWith("<system-reminder>")).map((b) => b.text).join("\n");
  // example 16: the money-tools plugin is loaded (its agent is in the list) and the task is about .env
  if (JSON.stringify(body).includes("money-tools:money-reviewer") && /\.env\b/.test(prompt)) return agentSdk.pluginScript(body);
  const sys = Array.isArray(body.system) ? body.system.map((b) => b.text).join("\n") : String(body.system || "");
  const cwd = (sys.match(/^CWD: (.+)$/m) || [])[1];
  const uses = new Map(); // id of a call → the tool name
  for (const m of history) if (m.role === "assistant") for (const b of asBlocks(m.content)) if (b.type === "tool_use") uses.set(b.id, b.name);
  const last = history[history.length - 1];
  const results = last && last.role === "user" ? asBlocks(last.content).filter((b) => b.type === "tool_result") : [];
  const id = () => `toolu_mock_${crypto.randomBytes(6).toString("hex")}`;
  const say = (text) => ({ stop: "end_turn", content: [{ type: "text", text }] });

  if (results.some((r) => uses.get(r.tool_use_id) === "StructuredOutput")) return say("Done: the check result is sent.");
  const read = results.find((r) => uses.get(r.tool_use_id) === "Read");
  if (read) {
    const text = typeof read.content === "string" ? read.content : textOf(read.content);
    const { problems, functions } = read.is_error
      ? { problems: [{ line: 0, issue: `could not read the file: ${text.slice(0, 200)}` }], functions: 0 }
      : docProblems(text);
    const verdict = { ok: problems.length === 0, problems };
    const so = tools.find((t) => t.name === "StructuredOutput");
    if (so) return { stop: "tool_use", content: [{ type: "tool_use", id: id(), name: "StructuredOutput", input: fitSchema(verdict, so.input_schema) }] };
    return say(verdict.ok ? `Functions: ${functions}, no issues.` : problems.map((p) => `line ${p.line}: ${p.issue}`).join("\n"));
  }
  const file = (prompt.match(/[\w./\\:-]+\.(?:py|js|mjs|ts|md)\b/) || [])[0];
  if (file && has("Read")) {
    const abs = /^([A-Za-z]:[\\/]|\/)/.test(file) || !cwd ? file : require("node:path").resolve(cwd, file);
    return { stop: "tool_use", content: [{ type: "text", text: `Reading ${file}.` }, { type: "tool_use", id: id(), name: "Read", input: { file_path: abs } }] };
  }
  return say("(mock) The prompt has no file name or there is no Read tool: nothing to check.");
}
function sendStream(res, msg) {
  // An SSE stream, as in the Messages API: message_start → blocks (start, delta, stop) → message_delta → message_stop
  res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-cache" });
  const ev = (type, data) => res.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`);
  ev("message_start", { message: { ...msg, content: [], stop_reason: null, usage: { ...msg.usage, output_tokens: 1 } } });
  msg.content.forEach((b, index) => {
    if (b.type === "tool_use") {
      ev("content_block_start", { index, content_block: { type: "tool_use", id: b.id, name: b.name, input: {} } });
      ev("content_block_delta", { index, delta: { type: "input_json_delta", partial_json: JSON.stringify(b.input) } });
    } else {
      ev("content_block_start", { index, content_block: { type: "text", text: "" } });
      ev("content_block_delta", { index, delta: { type: "text_delta", text: b.text } });
    }
    ev("content_block_stop", { index });
  });
  ev("message_delta", { delta: { stop_reason: msg.stop_reason, stop_sequence: null }, usage: { output_tokens: msg.usage.output_tokens } });
  ev("message_stop", {});
  res.end();
}

const fakeTokens = (obj) => Math.ceil(JSON.stringify(obj).length / 4);

function send(res, code, body) {
  res.writeHead(code, { "content-type": "application/json" });
  res.end(JSON.stringify(body));
}

http
  .createServer((req, res) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => {
      const buf = Buffer.concat(chunks);
      if (req.url.startsWith("/v1/files") && filesApi(req, res, buf) !== false) return;
      if (req.url.startsWith("/v1/skills") && skillsApi(req, res, buf) !== false) return;
      if (managedAgents.handle(req, res, buf) !== false) return; // /v1/agents, /v1/environments, /v1/sessions
      const raw = buf.toString("utf8");
      let body;
      try {
        body = raw ? JSON.parse(raw) : {};
      } catch {
        return send(res, 400, { type: "error", error: { type: "invalid_request_error", message: "invalid JSON" } });
      }

      if (req.url.includes("/count_tokens")) {
        const n = fakeTokens(withoutMedia(body)) + mediaTokens(body.messages || []);
        console.log(`count_tokens: fields ${Object.keys(body).join(", ")} → ${n}`);
        return send(res, 200, { input_tokens: n });
      }
      if (!req.url.startsWith("/v1/messages")) return send(res, 404, { type: "error", error: { type: "not_found_error", message: req.url } });

      if (req.headers["x-app"] === "cli") {
        const { stop, content } = claudeCodeScript(body);
        const msg = {
          id: `msg_mock_${++counter}`, type: "message", role: "assistant", model: body.model, content,
          stop_reason: stop, stop_sequence: null,
          usage: { input_tokens: fakeTokens(body.messages || []), cache_creation_input_tokens: 0, cache_read_input_tokens: 0, output_tokens: fakeTokens(content) },
        };
        const names = (body.tools || []).map((t) => t.name).join(", ");
        console.log(`request ${counter} (Claude Code${body.stream ? ", stream" : ""}): tools ${names || "none"} → ${stop}` +
          `${content.filter((b) => b.type === "tool_use").map((b) => ` ${b.name}`).join("")}`);
        return body.stream ? sendStream(res, msg) : send(res, 200, msg);
      }

      // The history: whole from the request, or from the thread + new messages
      let history = body.messages || [];
      let tools = body.tools || [];
      const thread = body.thread;
      if (thread && thread.type === "continue") {
        const prev = threads.get(thread.previous_message_id);
        if (!prev) return send(res, 404, { type: "error", error: { type: "not_found_error", message: "thread_not_found" } });
        history = prev.history.concat(history);
        if (tools.length === 0) tools = prev.tools; // in a thread the tools need not be sent again
      }

      const problem = checkThinking(history) || checkBinding(body, tools, history, req.headers["anthropic-beta"]) || checkCitations(history, body) || checkForcedTool(body);
      if (problem) {
        console.log(`request rejected: ${problem}`);
        return send(res, 400, { type: "error", error: { type: "invalid_request_error", message: `(mock) ${problem}` } });
      }

      const withTools = tools.length > 0;
      const last = history[history.length - 1];
      const hasMedia = last && mediaBlocks([last]).length > 0;
      const codeExec = tools.some((t) => /^code_execution_/.test(String(t.type || "")));
      const mcpNotes = tools.some((t) => t.name === "search_notes");
      const memoryTool = tools.some((t) => t.type === "memory_20250818");
      const connector = body.mcp_servers !== undefined || tools.some((t) => t.type === "mcp_toolset");
      const containerSkills = resolveSkills(body, tools);
      if (containerSkills.bad || containerSkills.error) {
        console.log(`request rejected: ${containerSkills.bad || containerSkills.error}`);
        return containerSkills.bad ? apiError(res, 400, "invalid_request_error", containerSkills.bad) : apiError(res, 404, "not_found_error", containerSkills.error);
      }
      const script = connector ? connectorScript(body, req.headers["anthropic-beta"])
        : containerSkills.skills ? skillsScript(history, body, containerSkills.skills)
        : codeExec ? codeExecScript(history, body)
        : mcpNotes ? mcpScript(history)
        : memoryTool ? memoryScript(history)
        : tools.some((t) => t.name === "delegate" || t.name === "report_findings") ? subagentsScript(history, body, tools)
        : tools.some((t) => t.name === "write_file") ? hooksScript(history)
        : tools.some((t) => t.name === "submit_findings" || t.name === "submit_verdict") ? parallel.script(body)
        : parallel.script(body) || patterns.script(body) || search.script(history, body) || (withTools ? agentScript(history) : null)
          || (/^(?:Перескажи заметку|Sum up the note)/.test(textOf(last && last.content)) ? summarizeScript(history)
          : hasMedia ? documentsScript(history, body) : thinkingScript(body));
      if (script.error) return send(res, 404, { type: "error", error: { type: "not_found_error", message: script.error } });
      if (script.bad) {
        console.log(`request rejected: ${script.bad}`);
        return send(res, 400, { type: "error", error: { type: "invalid_request_error", message: `(mock) ${script.bad}` } });
      }
      const { stop, content, thinkingTokens = 0, container, runs } = script;
      for (const b of content) if (b.type === "thinking") boundTo.set(b.signature, prefixKey(body, tools, history));
      if (!content.some((b) => b.type === "thinking")) content.filter((b) => b.type === "tool_use").forEach((b) => bareUses.add(b.id));
      const id = `msg_mock_${++counter}`;
      const cache = cacheUsage(body, history);
      if (cache.error) return send(res, 400, { type: "error", error: { type: "invalid_request_error", message: `(mock) ${cache.error}` } });
      let diagnostics;
      if (body.diagnostics !== undefined) {
        const fp = fingerprint(body, history);
        diagnostics = diagnose(body, fp, cache.blocks, cache.total);
        fingerprints.set(id, fp);
      }
      if (thread) threads.set(id, { history: history.concat([{ role: "assistant", content }]), tools });

      const extras = [
        thread && `thread=${thread.type}`,
        body.fallbacks && `fallbacks=${JSON.stringify(body.fallbacks)}`,
        container && `container=${container.id}${containerIdOf(body) ? "" : " (new)"}`,
        container && container.skills && `skills=${container.skills.map((s) => `${s.skill_id}@${s.version}`).join(",")}`,
        body.thinking && `thinking=${JSON.stringify(body.thinking)}`,
        body.output_config && `output_config=${JSON.stringify(body.output_config)}`,
        (cache.read || cache.created) && `cache: read ${cache.read}, written ${cache.created}`,
        diagnostics && `diagnostics=${JSON.stringify(diagnostics)}`,
      ].filter(Boolean);
      console.log(
        `request ${counter}: ${history.length} messages in the history, received ${(body.messages || []).length}` +
          `${extras.length ? ", " + extras.join(", ") : ""} → ${stop}`,
      );
      const outputTokens = fakeTokens(content) + thinkingTokens;
      send(res, 200, {
        id,
        type: "message",
        role: "assistant",
        model: body.model,
        content,
        stop_reason: stop,
        stop_sequence: null,
        stop_details: null,
        ...(container ? { container } : {}),
        ...(body.diagnostics !== undefined ? { diagnostics } : {}),
        usage: {
          input_tokens: cache.input,
          cache_creation_input_tokens: cache.created,
          cache_read_input_tokens: cache.read,
          cache_creation: { ephemeral_5m_input_tokens: cache.created - cache.created1h, ephemeral_1h_input_tokens: cache.created1h },
          output_tokens: outputTokens,
          output_tokens_details: { thinking_tokens: thinkingTokens },
          ...(runs ? { server_tool_use: { web_search_requests: 0, web_fetch_requests: 0, code_execution_requests: runs } } : {}),
        },
      });
    });
  })
  .listen(port, "127.0.0.1", () => console.log(`Messages API mock: http://127.0.0.1:${port}  (Ctrl+C to stop)`));
