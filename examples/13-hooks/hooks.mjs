// Hooks in your own agent on the Claude API: rules the model can't skip.
//
// What it shows:
// - the API has no hooks: they are your code that the agent loop calls at fixed points — before a tool
//   runs (PreToolUse), after it (PostToolUse) and when the model wants to finish (Stop);
// - the contract of Claude Code hooks: a hook gets the event as an object (hook_event_name, tool_name,
//   tool_input, tool_response, stop_hook_active) and answers with an object shaped like the JSON of a
//   Claude Code hook: permissionDecision "deny", decision "block", systemMessage;
// - matchers: three hooks for write_file only, an audit hook for every tool ("*");
// - PreToolUse denies writing .env: the tool doesn't run, and the model gets the reason as an error;
// - PostToolUse checks that a written .json parses: the file is already written and the hook can't
//   undo that, but the reason goes next to the tool result, and the model fixes the file;
// - Stop runs the release checks before the answer: a failed check sends the model back to work once;
//   if it fails again, the person is warned. The loop also caps Stop continuations, like Claude Code;
// - --no-hooks runs the same task without hooks: compare what is left in the folder.
//
// Run:
//   npm install @anthropic-ai/sdk
//   ant auth login                 (or the environment variable ANTHROPIC_API_KEY)
//   node hooks.mjs                       the default task, in a copy of the folder sample/
//   node hooks.mjs "task"
//   node hooks.mjs --no-hooks
//
// Paid: claude-opus-5-5. The agent works in a temporary copy of sample/; sample/ itself stays as it is.

import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import Anthropic from "@anthropic-ai/sdk";

const HERE = dirname(fileURLToPath(import.meta.url));
const MODEL = "claude-opus-5-5";
const MAX_TURNS = 15;
const STOP_CAP = 8; // Stop continuations in a row; then the answer is taken as it is (the same cap as in Claude Code)

const USE_HOOKS = !process.argv.includes("--no-hooks");
const args = process.argv.slice(2).filter((a) => a !== "--no-hooks");
const task = args[0] ?? "Prepare release 2.1.0: set the version to 2.1.0 and turn on the new checkout.";

const ROOT = realpathSync(mkdtempSync(join(tmpdir(), "hooks-"))); // a fresh copy on every run
cpSync(join(HERE, "sample"), ROOT, { recursive: true });

// ---------- tools: only inside ROOT ----------
function safe(path) {
  const p = resolve(ROOT, path);
  if (p !== ROOT && !p.startsWith(ROOT + sep)) throw new Error(`path ${JSON.stringify(path)} is outside the project folder`);
  return p;
}
const rel = (p) => relative(ROOT, p).split(sep).join("/");

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))
    .flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));
}

const RUN = {
  list_files: ({ path = "." }) => walk(safe(path)).map((p) => `${rel(p)}  (${statSync(p).size} B)`).join("\n") || "(empty)",
  read_file: ({ path }) => readFileSync(safe(path), "utf8"),
  write_file: ({ path, content }) => {
    const p = safe(path);
    mkdirSync(dirname(p), { recursive: true });
    writeFileSync(p, content, "utf8");
    return `Wrote ${content.length} characters to ${path}.`;
  },
};

const tool = (name, description, properties, required) => ({ name, description, input_schema: { type: "object", properties, required } });
const PATH = { type: "string", description: "Path relative to the project folder, for example 'config/app.json'" };
const TOOLS = [
  tool("list_files", "List the project's files with sizes.", { path: PATH }, ["path"]),
  tool("read_file", "Read a text file.", { path: PATH }, ["path"]),
  tool("write_file", "Write a text file. Replaces the whole file: send the full content.",
    { path: PATH, content: { type: "string" } }, ["path", "content"]),
];

// The system prompt says nothing about the rules: the hooks enforce them.
const SYSTEM = "You work in a project folder with the tools list_files, read_file and write_file. " +
  "Do the task, then answer in one or two sentences.";

// ---------- the project's rules: hooks ----------
function relativePath(path) {
  try { return rel(safe(path)); } catch { return path; }
}

// PreToolUse, write_file: secrets and git are off limits.
function protectFiles(event) {
  const r = relativePath(event.tool_input.path ?? "");
  if (basename(r).startsWith(".env") || r.split("/")[0] === ".git") {
    return { hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "deny",
      permissionDecisionReason: `${r} is protected: secrets stay out of reach. Settings go in config/.` } };
  }
  return null;
}

// PostToolUse, write_file: a .json file must parse. The file is already written: the hook can't undo that.
function checkJson(event) {
  const path = event.tool_input.path ?? "";
  if (event.is_error || !path.endsWith(".json")) return null;
  try {
    JSON.parse(readFileSync(safe(path), "utf8"));
  } catch (e) {
    return { decision: "block", reason: `${path} is not valid JSON: ${e.message}. Fix the file.` };
  }
  return null;
}

// PostToolUse, every tool: one log line. Hooks are for logging too, not only for rules.
function audit(event) {
  const { content, ...shown } = event.tool_input; // without file contents
  console.log(`  [hook audit] ${event.tool_name} ${JSON.stringify(shown)}`);
  return null;
}

function releaseProblems() {
  const problems = [];
  for (const name of readdirSync(join(ROOT, "config")).filter((n) => n.endsWith(".json")).sort()) {
    try { JSON.parse(readFileSync(join(ROOT, "config", name), "utf8")); } catch { problems.push(`config/${name} is not valid JSON`); }
  }
  let version;
  try { version = String(JSON.parse(readFileSync(join(ROOT, "config/app.json"), "utf8")).version ?? ""); } catch { version = ""; }
  if (!version) return [...problems, "config/app.json has no version"];
  if (!/^\d+\.\d+\.\d+$/.test(version)) problems.push(`the version ${JSON.stringify(version)} is not X.Y.Z`);
  if (!readFileSync(join(ROOT, "CHANGELOG.md"), "utf8").includes(`## ${version}`)) problems.push(`CHANGELOG.md has no “## ${version}” entry`);
  return problems;
}

// Stop: the answer counts only when the folder passes the release checks. One retry, then a warning.
function releaseChecks(event) {
  const problems = releaseProblems();
  if (!problems.length) return null;
  if (event.stop_hook_active) return { systemMessage: `Release checks still fail: ${problems.join("; ")}` }; // don't loop, tell the person
  return { decision: "block", reason: `Release checks failed: ${problems.join("; ")}. Fix this before finishing.` };
}

// Event → matcher groups → hooks, the same layout as "hooks" in a Claude Code settings.json
const HOOKS = {
  PreToolUse: [{ matcher: "write_file", hooks: [protectFiles] }],
  PostToolUse: [{ matcher: "write_file", hooks: [checkJson] }, { matcher: "*", hooks: [audit] }],
  Stop: [{ hooks: [releaseChecks] }],
};

// Calls the event's hooks whose matcher fits; returns their non-empty answers.
function runHooks(name, fields) {
  if (!USE_HOOKS) return [];
  const event = { hook_event_name: name, ...fields };
  const answers = [];
  for (const group of HOOKS[name] ?? []) {
    const matcher = group.matcher ?? "*";
    if (matcher !== "*" && matcher !== "" && !matcher.split("|").includes(event.tool_name)) continue;
    for (const hook of group.hooks) {
      let answer;
      try {
        answer = hook(event);
      } catch (e) { // a broken guard must not let the call through: deny (like onFailure: "block")
        console.log(`  [hook ${name}] ${hook.name} failed: ${e.message}`);
        answer = name === "PreToolUse"
          ? { hookSpecificOutput: { hookEventName: name, permissionDecision: "deny", permissionDecisionReason: `the ${hook.name} hook failed` } }
          : null;
      }
      if (answer) answers.push(answer);
    }
  }
  return answers;
}

function runTool(block) {
  const event = { tool_name: block.name, tool_input: block.input, tool_use_id: block.id };
  for (const answer of runHooks("PreToolUse", event)) {
    const decision = answer.hookSpecificOutput ?? {};
    if (decision.permissionDecision === "deny") { // the tool doesn't run
      const reason = decision.permissionDecisionReason ?? "denied by a hook";
      console.log(`  [hook PreToolUse] ${block.name} ${block.input.path ?? ""}: deny — ${reason}`);
      return { type: "tool_result", tool_use_id: block.id, is_error: true, content: `PreToolUse hook denied this call: ${reason}` };
    }
  }
  let out, error = false;
  try {
    out = RUN[block.name](block.input);
  } catch (e) { // the error goes to the model: let it try another way
    out = `Error: ${e.message}`;
    error = true;
  }
  const short = out.length < 70 && !out.includes("\n") ? out : `${out.length} chars`;
  console.log(`  ${block.name} ${block.input.path ?? ""} ← ${short}`);
  const notes = [];
  for (const answer of runHooks("PostToolUse", { ...event, tool_response: out, is_error: error })) {
    if (answer.decision === "block") { // the tool already ran: the reason goes next to its result
      console.log(`  [hook PostToolUse] ${answer.reason}`);
      notes.push(`PostToolUse hook: ${answer.reason}`);
    }
  }
  return { type: "tool_result", tool_use_id: block.id, content: [out, ...notes].join("\n\n"), ...(error ? { is_error: true } : {}) };
}

const client = new Anthropic();
console.log(`Task: ${task}\nHooks: ${USE_HOOKS ? "on" : "off (--no-hooks)"}\nA copy of sample/: ${ROOT}`);
const messages = [{ role: "user", content: task }];
let stopHookActive = false; // true once a Stop hook has sent the model back to work
let inARow = 0; // Stop continuations with no tool call in between
let finished = false;
for (let turn = 1; turn <= MAX_TURNS && !finished; turn++) {
  // if the model refuses, the server repeats the request on a fallback model (see examples/README.md)
  const r = await client.beta.messages.create({ model: MODEL, max_tokens: 16000, betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default", system: SYSTEM, tools: TOOLS, messages });
  messages.push({ role: "assistant", content: r.content });
  if (r.stop_reason === "tool_use") {
    inARow = 0;
    messages.push({ role: "user", content: r.content.filter((b) => b.type === "tool_use").map(runTool) });
    continue;
  }
  const text = r.content.filter((b) => b.type === "text").map((b) => b.text).join("");
  console.log(`\n[model] ${text}`);
  const answers = runHooks("Stop", { stop_hook_active: stopHookActive, last_assistant_message: text });
  for (const a of answers) if (a.systemMessage) console.log(`  [hook Stop] warning: ${a.systemMessage}`);
  const blocks = answers.filter((a) => a.decision === "block").map((a) => a.reason);
  if (blocks.length && inARow < STOP_CAP) { // the model is sent back to work with the reason
    stopHookActive = true;
    inARow += 1;
    console.log(`  [hook Stop] block: ${blocks.join(" ")}`);
    messages.push({ role: "user", content: `Stop hook feedback:\n${blocks.join("\n")}` });
    continue;
  }
  finished = true;
}
if (!finished) console.log(`\nStopped: ${MAX_TURNS} requests without a final answer.`);

// What is left in the folder: the same task with and without hooks
const problems = releaseProblems();
const envSame = readFileSync(join(ROOT, ".env"), "utf8") === readFileSync(join(HERE, "sample", ".env"), "utf8");
console.log("\nThe folder after the run:");
console.log(`  .env: ${envSame ? "unchanged" : "CHANGED — the secret is gone"}`);
console.log(`  release checks: ${problems.length ? problems.join("; ") : "passed"}`);
