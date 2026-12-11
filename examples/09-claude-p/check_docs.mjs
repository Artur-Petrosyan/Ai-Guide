// Checking docstrings with Claude Code without a dialog (claude -p): a step for CI or pre-commit.
//
// What it shows:
// - claude -p: Claude Code run from a script, the answer goes to stdout;
// - --bare: do not load the project CLAUDE.md, hooks, skills and MCP servers, only what the flags pass;
// - --output-format json and --json-schema: the result, by the schema, in the field structured_output;
// - --tools Read and --permission-mode dontAsk: Claude can only read; everything else is denied;
// - --max-turns and --max-budget-usd: a ceiling on turns and spending;
// - an exit code for CI: 0 means no issues, 1 means issues found, 2 means the check did not run.
//
// Run (needs Claude Code: https://code.claude.com/docs/en/quickstart, Node.js 18+):
//   node check_docs.mjs                       check sample/tools.py
//   node check_docs.mjs path/to/file.py       check your own file
//   node check_docs.mjs --no-bare             without --bare (see below)
//
// With --bare, Claude Code does not use your subscription sign-in or read the keychain: it needs an API
// key in the environment variable ANTHROPIC_API_KEY (a key from Claude Console). With --no-bare the script works
// with your usual sign-in, but Claude Code loads the CLAUDE.md, hooks and MCP servers of the project,
// where the checked file lives.
//
// The script looks for the claude executable (where the official installer puts it). For another path, set it —
// in the variable CLAUDE_BIN.
//
// Paid: tokens of the default model; the ceiling for one run is set by --max-budget-usd (0.50 $).
// Without spending, the code is checked against the mock ../mock-api (see README).

import { spawnSync } from "node:child_process";
import { existsSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));

// The result schema: Claude Code turns it into a StructuredOutput tool and checks the answer against it
const SCHEMA = {
  type: "object",
  properties: {
    ok: { type: "boolean" },
    problems: {
      type: "array",
      items: {
        type: "object",
        properties: { line: { type: "integer" }, issue: { type: "string" } },
        required: ["line", "issue"],
      },
    },
  },
  required: ["ok", "problems"],
};

function runClaude(claude, target, bare) {
  const prompt =
    `Check the docstring of every function in ${path.basename(target)} against the standard in the system prompt. ` +
    "Return ok=true if there are no issues; otherwise list the issues with the line number where the function is declared.";
  const args = [
    ...(bare ? ["--bare"] : []),
    "-p", prompt, // the prompt right after -p: list flags (--tools) must not swallow it
    "--output-format", "json",
    "--json-schema", JSON.stringify(SCHEMA),
    "--append-system-prompt-file", path.join(HERE, "DOCS_STANDARD.md"),
    "--tools", "Read",
    "--permission-mode", "dontAsk",
    "--max-turns", "6",
    "--max-budget-usd", "0.50",
    "--no-session-persistence",
  ];
  // cwd — the folder of the file: it becomes the Claude Code working folder, and reading inside it is allowed.
  // stdin is closed (“ignore”): otherwise claude -p waits 3 seconds for input and prints a warning.
  return spawnSync(claude, args, {
    cwd: path.dirname(target),
    stdio: ["ignore", "pipe", "pipe"],
    encoding: "utf8",
    timeout: 600_000,
    maxBuffer: 64 * 1024 * 1024,
  });
}

function main(argv) {
  const bare = !argv.includes("--no-bare");
  const args = argv.filter((a) => a !== "--no-bare");
  const target = args[0] ? path.resolve(args[0]) : path.join(HERE, "sample", "tools.py");
  if (!existsSync(target) || !statSync(target).isFile()) {
    console.error(`No file: ${target}`);
    return 2;
  }

  const r = runClaude(process.env.CLAUDE_BIN || "claude", target, bare);
  if (r.error) {
    if (r.error.code === "ENOENT") console.error("claude not found in PATH. Install Claude Code or give the path in CLAUDE_BIN.");
    else if (r.error.code === "ETIMEDOUT") console.error("Claude Code did not finish within 10 minutes.");
    else console.error(`Could not start claude: ${r.error.message}`);
    return 2;
  }
  let data;
  try {
    data = JSON.parse(r.stdout);
  } catch {
    // a wrong flag: an error in stderr before the run even starts
    console.error(`Claude Code returned something other than JSON (exit ${r.status}):\n${(r.stderr || r.stdout).slice(-2000)}`);
    return 2;
  }

  const cost = data.total_cost_usd ?? 0;
  // subtype is “success” even on an API error, so we also look at is_error
  if (data.is_error || data.subtype !== "success") {
    console.error(`The check did not run (${data.subtype}, exit ${r.status}): ${data.result}`);
    return 2;
  }
  const verdict = data.structured_output;
  if (verdict === undefined) {
    // the field is missing if Claude gave no answer by the schema (for example, it refused)
    console.error(`No structured_output. Reply: ${data.result}`);
    return 2;
  }

  for (const p of verdict.problems) console.log(`${path.basename(target)}:${p.line}: ${p.issue}`);
  const status = verdict.ok ? "no issues" : `issues: ${verdict.problems.length}`;
  console.log(`Result: ${status}. Turns: ${data.num_turns}, estimated cost: $${cost.toFixed(4)}`);
  return verdict.ok ? 0 : 1;
}

process.exitCode = main(process.argv.slice(2));
