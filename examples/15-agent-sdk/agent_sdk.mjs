// The Agent SDK: Claude Code's agent loop and tools as a library in your own JavaScript program.
//
// What it shows:
// - query() runs Claude Code's loop in a process on your machine: the built-in tools (Glob, Grep, Read, Edit, Write)
//   work on your files, in the folder given as cwd (a temporary copy of sample/);
// - a custom tool in an in-process MCP server: tool() with a zod shape and createSdkMcpServer(). Claude sees it as
//   mcp__team__get_checklist; it returns the team's money-handling checklist from "your system";
// - permissions: allowedTools approves what's needed, Bash and the web are taken away, permissionMode "dontAsk"
//   denies any other call that would need approval; settingSources: [] leaves out user, project and local settings;
// - the system prompt: the claude_code preset plus our role (without it the SDK uses a minimal prompt that leaves out
//   the preset's safety instructions);
// - a hook as a JavaScript function: PreToolUse on Write|Edit lets the agent write only REVIEW.md, so it reviews the
//   code but can't change it;
// - the messages: assistant (text and tool calls) and result with session_id, num_turns, total_cost_usd
//   (a client-side estimate) and usage; --resume continues the same session with a follow-up question.
//
// Run:
//   npm install @anthropic-ai/claude-agent-sdk zod     (it bundles the Claude Code binary)
//   set ANTHROPIC_API_KEY              (the SDK reads only the environment; claude.ai login is not for SDK products)
//   node agent_sdk.mjs                 review the copy of sample/ and write REVIEW.md
//   node agent_sdk.mjs --resume <session_id> <folder> "a follow-up question"
//
// Paid: claude-opus-5-5, a few turns; maxTurns and maxBudgetUsd cap a run.

import { cpSync, existsSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createSdkMcpServer, query, tool } from "@anthropic-ai/claude-agent-sdk";

const HERE = dirname(fileURLToPath(import.meta.url));
const MODEL = "claude-opus-5-5";
const CHECKLIST = `Money-handling checklist of the team:
1. Amounts are Decimal or integer cents, never float.
2. Rounding is explicit, in one place, with a stated rule.
3. Percentages and discounts are checked for a valid range.
4. Every money function has a test.`;

const getChecklist = tool("get_checklist", "Returns the team's checklist for reviewing code that handles money. Call it " +
  "before a review: the rules are not in the code. Takes no arguments.", {},
  async () => ({ content: [{ type: "text", text: CHECKLIST }] }));

const TEAM = createSdkMcpServer({ name: "team", version: "1.0.0", tools: [getChecklist] });

// PreToolUse hook for Write|Edit: the agent may write REVIEW.md and nothing else.
async function onlyReviewMd(input) {
  const path = String(input.tool_input?.file_path ?? "").replaceAll("\\", "/");
  if (path.split("/").pop() === "REVIEW.md") return {}; // no decision: the normal permission flow goes on
  console.log(`  [hook] deny ${input.tool_name} ${path.split("/").pop()}`);
  return { hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "deny",
    permissionDecisionReason: "This agent reviews code: it may write only REVIEW.md." } };
}

const options = (cwd, resume) => ({
  model: MODEL,
  cwd,
  systemPrompt: { type: "preset", preset: "claude_code",
    append: "You review Python code that handles money. Get the team's checklist first, check the " +
      "code against it and write the findings to REVIEW.md as path:line — problem — fix." },
  mcpServers: { team: TEAM },
  // approves edits inside cwd; a bare "Write" would approve any path. Reads inside cwd need no approval
  allowedTools: ["Edit(*)", "Write(*)", "mcp__team__get_checklist"],
  disallowedTools: ["Bash", "WebFetch", "WebSearch"], // a bare name removes the tool from Claude's context
  settings: { permissions: { blockReadsOutsideWorkingDirectories: true, blockWritesOutsideWorkingDirectories: true } }, // the file tools can't leave cwd
  permissionMode: "dontAsk", // a call that would need approval is denied without asking
  settingSources: [], // no user, project or local settings
  hooks: { PreToolUse: [{ matcher: "Write|Edit", hooks: [onlyReviewMd] }] },
  maxTurns: 20,
  maxBudgetUsd: 0.5,
  ...(resume ? { resume } : {}),
});

async function run(prompt, cwd, resume) {
  for await (const message of query({ prompt, options: options(cwd, resume) })) {
    if (message.type === "assistant") {
      for (const block of message.message.content) {
        if (block.type === "text" && block.text.trim()) console.log(`[claude] ${block.text.trim()}`);
        else if (block.type === "tool_use") {
          const { content, old_string, new_string, ...shown } = block.input;
          console.log(`[tool] ${block.name} ${JSON.stringify(shown)}`);
        }
      }
    } else if (message.type === "result") {
      const cost = message.total_cost_usd != null ? `$${message.total_cost_usd.toFixed(4)}` : "?";
      console.log(`\n[result] ${message.subtype}: ${message.num_turns} turns, ${message.usage?.input_tokens ?? "?"} input and ` +
        `${message.usage?.output_tokens ?? "?"} output tokens, about ${cost} (a client-side estimate)`);
      console.log(`Session: ${message.session_id}`);
    }
  }
}

const args = process.argv.slice(2);
if (args[0] === "--resume" && args.length >= 4) {
  await run(args[3], args[2], args[1]);
} else {
  const work = mkdtempSync(join(tmpdir(), "agent-sdk-")); // the agent works on a copy; sample/ stays as it is
  cpSync(join(HERE, "sample"), work, { recursive: true });
  console.log(`Folder: ${work}\n`);
  await run("Review the money handling in shop/ and write REVIEW.md.", work);
  const review = join(work, "REVIEW.md");
  const findings = existsSync(review) ? readFileSync(review, "utf8").split("\n").filter((l) => l.startsWith("- ")) : [];
  console.log(`\nREVIEW.md: ${existsSync(review) ? `written, ${findings.length} findings` : "not written"}`);
  console.log(`To ask a follow-up in the same session: node agent_sdk.mjs --resume <session_id> "${work}" "question"`);
}
