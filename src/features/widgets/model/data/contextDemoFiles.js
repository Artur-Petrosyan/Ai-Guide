// The demo's made-up project ("shop") and its files, with what each step does to each file. All of it is an example:
// a small shop whose refunds go through a skill, an MCP server, hooks and a subagent.
// state: disk (on disk, not loaded) · config (Claude Code reads it, Claude doesn't) · line (only its description is
// in context) · context (in your context) · sub (in the subagent's window) · ran (ran; only its output entered) ·
// denied (an edit to it was denied) · edited (changed; the edit is in context) · summarized (compaction folded it
// into the summary).

const CLAUDE_USER = `# My preferences
- Answer in English, short.
- Prefer small commits with a clear message.
- Run the tests before you say something is done.
`;

const MEMORY = `# Memory index
- [Refund tickets](refund-tickets.md) — support tags refund tickets "refund:"
- [Test runner](test-runner.md) — node --test, no build step
`;

const CLAUDE_PROJECT = `@AGENTS.md

# Claude Code
- For any refund, use the refund-check skill.
- .env is never edited; settings live in config/.
`;

const AGENTS = `# Shop
- Test: npm test (node --test, no build step).
- Money is integer cents everywhere; convert text input once.
- Order ids look like A-1234; getOrder() throws on anything else.
`;

const RULE_BILLING = `---
paths:
  - "src/billing/**"
---
- A refund never exceeds paidCents − refundedCents.
- Round once, at the end, with Math.round.
`;

const SETTINGS = `{
  "permissions": { "deny": ["Read(./.env)", "Edit(./.env)"] },
  "hooks": {
    "SessionStart":     [{ "hooks": [{ "type": "command", "command": "node", "args": ["\${CLAUDE_PROJECT_DIR}/.claude/hooks/session-start.mjs"] }] }],
    "UserPromptSubmit": [{ "hooks": [{ "type": "command", "command": "node", "args": ["\${CLAUDE_PROJECT_DIR}/.claude/hooks/prompt-context.mjs"] }] }],
    "PreToolUse":  [{ "matcher": "Write|Edit|Bash", "hooks": [{ "type": "command", "command": "node", "args": ["\${CLAUDE_PROJECT_DIR}/.claude/hooks/protect-env.mjs"], "onFailure": "block" }] }],
    "PostToolUse": [{ "matcher": "Write|Edit", "hooks": [{ "type": "command", "command": "node", "args": ["\${CLAUDE_PROJECT_DIR}/.claude/hooks/format.mjs"] }] }],
    "Stop":        [{ "hooks": [{ "type": "command", "command": "node", "args": ["\${CLAUDE_PROJECT_DIR}/.claude/hooks/tests-before-stop.mjs"] }] }]
  }
}
`;

const HOOK_START = `// SessionStart: what Claude should know about today. Prints a line; Claude Code adds it to the context.
import { execSync } from "node:child_process";
const branch = execSync("git branch --show-current").toString().trim();
console.log(\`branch \${branch} · 2 open refund tickets: #4821, #4830\`);
`;

const HOOK_PROMPT = `// UserPromptSubmit: adds the ticket that mentions an order id in the prompt.
import { readFileSync } from "node:fs";
const { prompt } = JSON.parse(readFileSync(0, "utf8"));
const id = prompt.match(/A-\\d{4}/)?.[0];
if (id) console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: "UserPromptSubmit",
  additionalContext: \`Ticket #4821 mentions \${id}: headphones arrived broken.\` } }));
`;

const HOOK_GUARD = `// PreToolUse (Write|Edit|Bash): .env stays out of reach. exit 2 blocks the call; stderr goes to Claude.
import { readFileSync } from "node:fs";
const { tool_input: input = {} } = JSON.parse(readFileSync(0, "utf8"));
const target = String(input.file_path ?? input.command ?? "").replaceAll("\\\\", "/");
if (/(^|[\\s/])\\.env\\b/.test(target)) {
  console.error("Blocked: .env is protected. Put settings in config/.");
  process.exit(2);
}
`;

const HOOK_FORMAT = `// PostToolUse (Write|Edit): format the file, then tell Claude it happened.
import { readFileSync } from "node:fs";
const { tool_input: input } = JSON.parse(readFileSync(0, "utf8"));
// … run the formatter on input.file_path …
console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: "PostToolUse",
  additionalContext: \`formatted \${input.file_path}\` } }));
`;

const HOOK_STOP = `// Stop: the tests must pass before Claude finishes. stop_hook_active: don't loop forever.
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
const event = JSON.parse(readFileSync(0, "utf8"));
if (event.stop_hook_active) process.exit(0);
try {
  execSync("npm test", { stdio: "pipe" });
} catch (e) {
  console.log(JSON.stringify({ decision: "block", reason: "Tests fail:\\n" + e.stdout }));
}
`;

const SKILL = `---
name: refund-check
description: Checks a refund against the order and the refund policy before it is issued. Use when the user asks to refund an order or whether a refund amount is allowed.
allowed-tools: Bash(node "\${CLAUDE_SKILL_DIR}/scripts/check.mjs" *)
---

1. Read references/policy.md for the limits.
2. Look up the order with mcp__orders__get_order.
3. Run: node "\${CLAUDE_SKILL_DIR}/scripts/check.mjs" <orderId> <amountCents>
4. "ok" → make the refund in src/billing/refund.js; "too high" → stop and say why.
`;

const POLICY = `# Refund policy
- A refund plus earlier refunds may not exceed what was paid.
- One refund above $50.00 (5000 cents) needs a manager.
- Damaged on arrival: refund without a return.
`;

const CHECK = `// Prints "ok" or "too high: …". Amounts in cents.
import { getOrder } from "../../../../src/api/orders.js";
import limits from "../../../../config/refunds.json" with { type: "json" };
const [id, cents] = process.argv.slice(2);
const order = getOrder(id);
if (!order) { console.log(\`no order \${id}\`); process.exit(1); }
const left = order.paidCents - order.refundedCents;
const amount = Number(cents);
if (!Number.isInteger(amount) || amount <= 0) console.log("amount must be whole cents");
else if (amount > left) console.log(\`too high: \${amount} > \${left} left\`);
else if (amount > limits.maxRefundCents) console.log("too high: needs a manager");
else console.log(\`ok: \${amount} ≤ \${left} left, limit \${limits.maxRefundCents}\`);
`;

const AGENT = `---
name: money-reviewer
description: Reviews a change to code that handles money (refunds, totals, rounding). Use after editing src/billing/. Read-only.
tools: Read, Grep, Glob
model: sonnet
---

You review code that handles money. Read the files you're given and the tests next to them.
Look for: amounts as floats, missing limits, rounding more than once, untested branches.
Report at most five findings: path:line — problem — fix, most important first. Change nothing.
`;

const MCP_JSON = `{
  "mcpServers": {
    "orders": { "command": "node", "args": ["mcp/orders-server.mjs"], "env": { "ORDERS_DB": "\${ORDERS_DB}" } }
  }
}
`;

const ENV = `# protected: the deny rule and the PreToolUse hook keep Claude out
ORDERS_DB=postgres://localhost/shop
`;

const REFUND = `// Refunds. Amounts are integers in cents.
import limits from "../../config/refunds.json" with { type: "json" };

export function refund(order, amountCents) {
  if (order.status !== "paid") throw new Error("only paid orders can be refunded");
  const left = order.paidCents - order.refundedCents;
  if (amountCents > left) throw new Error(\`refund \${amountCents} exceeds \${left} left\`);
  if (amountCents > limits.maxRefundCents) throw new Error("needs a manager");
  order.refundedCents += amountCents;
  if (order.refundedCents === order.paidCents) order.status = "refunded";
  return order;
}
`;

const CART = `// Cart totals. All amounts are integers in cents.
export function subtotal(items) {
  return items.reduce((sum, item) => sum + item.priceCents * item.qty, 0);
}
`;

const LIMITS = `{ "maxRefundCents": 5000 }
`;

const TEST = `import { test } from "node:test";
import assert from "node:assert/strict";
import { refund } from "../src/billing/refund.js";

test("a refund over what is left throws", () => {
  const order = { status: "paid", paidCents: 4999, refundedCents: 0 };
  assert.throws(() => refund(order, 6000), /exceeds/);
});

test("a refund above the manager limit throws", () => {
  const order = { status: "paid", paidCents: 9000, refundedCents: 0 };
  assert.throws(() => refund(order, 6000), /needs a manager/);
});
`;

// Two roots: your own ~/.claude/ and the project. events: [step id, state], applied in order; before the first one a
// file is "disk" (or "config" for files only Claude Code reads).
export const FILES = [
  { path: "~/.claude/CLAUDE.md", content: CLAUDE_USER, href: "/learn/memory#where", events: [["claude-md", "context"]] },
  { path: "~/.claude/projects/shop/memory/MEMORY.md", content: MEMORY, href: "/learn/memory#auto-memory", events: [["env", "context"]] },
  { path: "shop/CLAUDE.md", content: CLAUDE_PROJECT, href: "/learn/memory#where", events: [["claude-md", "context"]] },
  { path: "shop/AGENTS.md", content: AGENTS, href: "/learn/memory#agents-md", events: [["claude-md", "context"]] },
  { path: "shop/.mcp.json", content: MCP_JSON, href: "/learn/mcp#claude-code", base: "config", events: [] },
  { path: "shop/.env", content: ENV, href: "/learn/hooks#examples", events: [["deny", "denied"]] },
  { path: "shop/.claude/settings.json", content: SETTINGS, href: "/learn/hooks#config", base: "config", events: [] },
  { path: "shop/.claude/hooks/session-start.mjs", content: HOOK_START, href: "/learn/hooks#seen", events: [["session-start", "ran"]] },
  { path: "shop/.claude/hooks/prompt-context.mjs", content: HOOK_PROMPT, href: "/learn/hooks#seen", events: [["prompt", "ran"]] },
  { path: "shop/.claude/hooks/protect-env.mjs", content: HOOK_GUARD, href: "/learn/hooks#flow", events: [["script", "ran"], ["deny", "ran"]] },
  { path: "shop/.claude/hooks/format.mjs", content: HOOK_FORMAT, href: "/learn/hooks#seen", events: [["edit", "ran"]] },
  { path: "shop/.claude/hooks/tests-before-stop.mjs", content: HOOK_STOP, href: "/learn/hooks#stop", events: [["stop", "ran"]] },
  { path: "shop/.claude/rules/billing.md", content: RULE_BILLING, href: "/learn/memory#rules", events: [["read", "context"], ["compact", "disk"]] },
  { path: "shop/.claude/skills/refund-check/SKILL.md", content: SKILL, href: "/learn/skills#anatomy", events: [["menus", "line"], ["skill-body", "context"], ["compact", "line"]] },
  { path: "shop/.claude/skills/refund-check/references/policy.md", content: POLICY, href: "/learn/skills#levels", events: [["skill-ref", "context"], ["compact", "context"]] },
  { path: "shop/.claude/skills/refund-check/scripts/check.mjs", content: CHECK, href: "/learn/skills#levels", events: [["script", "ran"]] },
  { path: "shop/.claude/agents/money-reviewer.md", content: AGENT, href: "/learn/subagents#define", events: [["menus", "line"], ["agent", "sub"], ["report", "line"]] },
  { path: "shop/config/refunds.json", content: LIMITS, href: "/learn/context-window#session", events: [] },
  { path: "shop/src/billing/refund.js", content: REFUND, href: "/learn/context-window#session", events: [["read", "context"], ["edit", "edited"], ["compact", "context"]] },
  { path: "shop/src/billing/cart.js", content: CART, href: "/learn/subagents#flow", events: [["sub-work", "sub"], ["report", "disk"]] },
  { path: "shop/test/refund.test.js", content: TEST, href: "/learn/claude-code#verify", events: [["sub-work", "sub"], ["stop", "edited"], ["compact", "context"]] },
];

export const STATES = {
  disk: { en: "On disk, not loaded", ru: "На диске, не загружен" },
  config: { en: "Read by Claude Code, not by Claude", ru: "Читает Claude Code, а не Claude" },
  line: { en: "Only its description is in context", ru: "В контексте только описание" },
  context: { en: "In your context", ru: "В вашем контексте" },
  sub: { en: "In the subagent's window", ru: "В окне subagent" },
  ran: { en: "Ran; only its output entered", ru: "Запущен; вошёл только вывод" },
  denied: { en: "An edit to it was refused", ru: "Правка отклонена" },
  edited: { en: "Edited; the edit is in context", ru: "Изменён; правка в контексте" },
  summarized: { en: "Folded into the summary", ru: "Вошёл в сводку" },
};

// What each block put into the context, in the form a real Claude Code 2.1.340 run showed it (recipe lab:
// ctxdemo/claude-run3.jsonl), with paths made generic. A block whose id has no entry here shows its files instead.
const numbered = (text) => text.trimEnd().split("\n").map((l, i) => `${i + 1}\t${l}`).join("\n");
const REFUND_BEFORE = `// Refunds. Amounts are integers in cents.
export function refund(order, amountCents) {
  if (order.status !== "paid") throw new Error("only paid orders can be refunded");
  order.refundedCents += amountCents;
  if (order.refundedCents === order.paidCents) order.status = "refunded";
  return order;
}
`;
const quoted = (text) => text.trimEnd().split("\n").map((l) => `> ${l}`).join("\n");

export const TEXTS = {
  sys: {
    en: "(Claude Code's own system prompt: how to work, how to use tools, safety and tone.)\n\nTool definitions: Agent, Bash, Edit, Glob, Grep, Read, Skill, ToolSearch, Write, …\nEach is a name, a description and a JSON schema of its parameters.\n\n— This block is a description, not the real text.",
    ru: "(Собственный системный промпт Claude Code: как работать, как пользоваться инструментами, безопасность и тон.)\n\nОписания инструментов: Agent, Bash, Edit, Glob, Grep, Read, Skill, ToolSearch, Write, …\nУ каждого — имя, описание и JSON-схема параметров.\n\n— Это описание блока, а не настоящий текст.",
  },
  env: "# Environment\nYou have been invoked in the following environment:\n - Primary working directory: /home/you/shop\n - Is a git repository: true\n…\n\n# gitStatus\nCurrent branch: main\nStatus: (clean)",
  mem: `Contents of /home/you/.claude/projects/-home-you-shop/memory/MEMORY.md (user's auto-memory, persists across conversations):\n\nThe quoted notes below were saved in earlier conversations. …\n\n${quoted(MEMORY)}`,
  "cmd-user": `Contents of /home/you/.claude/CLAUDE.md (user's private global instructions for all projects):\n\n${CLAUDE_USER}`,
  "cmd-project": `Contents of /home/you/shop/CLAUDE.md (project instructions, checked into the codebase):\n\n${CLAUDE_PROJECT}\nContents of /home/you/shop/AGENTS.md (project instructions, checked into the codebase):\n\n${AGENTS}`,
  "skill-list": "The following skills are available for use with the Skill tool:\n\n- refund-check: Checks a refund against the order and the refund policy before it is issued. Use when the user asks to refund an order or whether a refund amount is allowed.\n- … (the built-in skills follow)",
  "agent-list": "Available agent types for the Agent tool:\n- Explore: Read-only search agent for broad fan-out searches …\n- general-purpose: General-purpose agent for researching complex questions, searching for code, and executing multi-step tasks. …\n- money-reviewer: Reviews a change to code that handles money (refunds, totals, rounding). Use after editing src/billing/. Read-only. (Tools: Read, Grep, Glob)\n- Plan: Software architect agent for designing implementation plans. …\n- … (other built-in agents)",
  "mcp-names": "MCP Server Instructions\n\nThe following MCP servers have provided instructions for how to use their tools and resources:\n\n## orders\nLook orders up by id before changing anything about them.\n\n…\n\n… schemas are NOT loaded — calling them directly will fail with InputValidationError. Use ToolSearch with query \"select:<name>[,<name>...]\" to load tool schemas before calling them:\n…\nmcp__orders__get_order",
  "hook-start": "SessionStart:startup hook success: branch main · 2 open refund tickets: #4821, #4830",
  prompt: "Refund $12.50 on order A-1001, then have the money reviewer check the change.",
  "hook-prompt": "UserPromptSubmit hook additional context: Ticket #4821 mentions A-1001: headphones arrived broken.",
  plan: "I'll use the refund-check skill: it has the policy and a check script.\n\n→ Skill(skill: \"refund-check\")",
  "skill-body": `Launching skill: refund-check\n\nBase directory for this skill: /home/you/shop/.claude/skills/refund-check\n\n${SKILL.split("---\n").slice(2).join("---\n").trim().replaceAll("${CLAUDE_SKILL_DIR}", "/home/you/shop/.claude/skills/refund-check")}`,
  "skill-ref": numbered(POLICY),
  "mcp-schema": "ToolSearch(query: \"select:mcp__orders__get_order\")\n→ Tool loaded.\n\nFrom the next request on, the tool list has its schema:\n{\n  \"name\": \"mcp__orders__get_order\",\n  \"description\": \"Look up one order by id (A- and four digits). Returns status, paidCents, refundedCents, items.\",\n  \"input_schema\": { \"type\": \"object\", \"properties\": { \"id\": { \"type\": \"string\", \"description\": \"order id, for example A-1001\" } }, \"required\": [\"id\"] }\n}",
  "mcp-result": "{\"id\":\"A-1001\",\"status\":\"paid\",\"paidCents\":4999,\"refundedCents\":0,\"items\":[\"Headphones\"]}",
  "script-out": "$ node \"/home/you/shop/.claude/skills/refund-check/scripts/check.mjs\" A-1001 1250\nok: 1250 ≤ 4999 left, limit 5000\n\n— Only this line entered the context. The script's code never did.",
  read: numbered(REFUND_BEFORE),
  rule: "<system-reminder>\nContents of /home/you/shop/.claude/rules/billing.md:\n\n- A refund never exceeds paidCents − refundedCents.\n- Round once, at the end, with Math.round.\n</system-reminder>",
  "rule-deny": "Edit /home/you/shop/.env\n→ <tool_use_error>File is in a directory that is denied by your permission settings.</tool_use_error>",
  "hook-deny": "Write /home/you/shop/.env.local\n→ PreToolUse:Write hook error: [node ${CLAUDE_PROJECT_DIR}/.claude/hooks/protect-env.mjs]: Blocked: .env is protected. Put settings in config/.",
  edit: "Edit src/billing/refund.js\n+ import limits from \"../../config/refunds.json\" with { type: \"json\" };\n+ const left = order.paidCents - order.refundedCents;\n+ if (amountCents > left) throw new Error(`refund ${amountCents} exceeds ${left} left`);\n+ if (amountCents > limits.maxRefundCents) throw new Error(\"needs a manager\");\n\n(The limit comes from config/refunds.json, the file the skill's check script already uses.)",
  "hook-post": "PostToolUse:Edit hook additional context: formatted /home/you/shop/src/billing/refund.js",
  "agent-call": "Agent(description: \"Review the refund change\", subagent_type: \"money-reviewer\")\nprompt: Review the refund change in src/billing/refund.js and config/refunds.json against test/refund.test.js. Report at most five findings, most important first.\n\n→ Async agent launched successfully. … (it runs in the background)",
  "sub-sys": `You are a Claude agent, built on Anthropic's Claude Agent SDK.\n\n${AGENT.split("---\n").slice(2).join("---\n").trim()}\n\nMessages from the agent that launched you — your task and any mid-task course corrections — direct your work. …\n\nNotes:\n- … only use absolute file paths.\n- … Return findings directly as your final assistant message — the parent agent reads your text output, not files you create.`,
  "sub-task": "Review the refund change in src/billing/refund.js and config/refunds.json against test/refund.test.js. Report at most five findings, most important first.",
  "sub-md": "(the same CLAUDE.md and AGENTS.md as yours, with the same \"Contents of …\" headers)\n\n# Environment …\n# gitStatus: main · 2 files modified",
  "sub-reads": "Read src/billing/refund.js\nRead src/billing/cart.js\nRead test/refund.test.js\nGrep \"refundedCents\" src/",
  "sub-think": "The limit check is right. The manager limit is checked but not tested. The status change uses === and is fine.",
  report: "<task-notification>\n<status>completed</status>\n<summary>Agent \"Review the refund change\" finished</summary>\n<result>money-reviewer: 1 finding\n1. test/refund.test.js — no test for the 5000-cent manager limit — add one that expects \"needs a manager\".</result>\n</task-notification>",
  "add-test": "Edit test/refund.test.js: add \"a refund above the manager limit throws\" (order paid 4999, refund 6000)\n→ PostToolUse:Edit hook additional context: formatted /home/you/shop/test/refund.test.js",
  "hook-stop": "<system-reminder>\nStop hook feedback:\nTests fail:\n\n> test\n> node --test test/\n\n✔ a refund over what is left throws\n✖ a refund above the manager limit throws\n…\nAssertionError [ERR_ASSERTION]: The input did not match the regular expression /needs a manager/. Input:\n  'Error: refund 6000 exceeds 4999 left'\n</system-reminder>",
  fix: "Edit test/refund.test.js (the order in the new test was paid 4999, below the limit; now 9000)\n\n$ npm test\n✔ a refund over what is left throws\n✔ a refund above the manager limit throws\nℹ tests 2  pass 2  fail 0",
  answer: "Refunded $12.50 on A-1001 (paid $49.99, nothing refunded before).\n- refund.js now rejects a refund above what's left or above $50.00 without a manager; the limit is in config/refunds.json (.env stays untouched).\n- The money reviewer found one gap, a missing test for the manager limit; it's added.\n- npm test: 2 of 2 pass.",
  recent: "<system-reminder>\nCalled the Read tool with the following input: {\"file_path\":\"/home/you/shop/test/refund.test.js\"}\n</system-reminder>\n<system-reminder>\nResult of calling the Read tool: 1\timport { test } from \"node:test\"; …\n</system-reminder>\n\n(the same for the other recently read files: src/billing/refund.js, references/policy.md, …)\n\nSessionStart:compact hook success: branch main · 2 open refund tickets: #4821, #4830",
  summary: "This session is being continued from a previous conversation that ran out of context. The summary below covers the earlier portion of the conversation.\n\n\n- Task: refund $12.50 on A-1001; done.\n- Changed: src/billing/refund.js (limits from config/refunds.json), test/refund.test.js (manager-limit test).\n- Review: one finding, fixed. Tests: 2 of 2 pass.\n- .env is protected by a deny rule and a hook; settings go to config/.\n\nThe messages after this summary are the most recent messages from before compaction, kept verbatim.",
};

// What each state means, shown when a file is opened.
export const STATE_NOTES = {
  disk: { en: "Not in the context. It enters only if Claude reads it.", ru: "Не в контексте. Попадёт туда, только если Claude его прочтёт." },
  config: { en: "Claude Code reads this file itself, for hooks, permissions or servers; Claude never sees its text.", ru: "Этот файл читает сам Claude Code — ради hooks, разрешений или серверов; Claude его текста не видит." },
  line: { en: "Only a one-line description of it is in the context; the whole text arrives when it is used.", ru: "В контексте только однострочное описание; весь текст придёт, когда его используют." },
  context: { en: "This text is in your context window.", ru: "Этот текст — в вашем контекстном окне." },
  sub: { en: "This text is in the subagent's window, not yours.", ru: "Этот текст — в окне subagent, а не в вашем." },
  ran: { en: "It ran; only its output, if any, entered the context. Its code never did.", ru: "Он запускался; в контекст попал только его вывод, если был. Код — никогда." },
  denied: { en: "Claude tried to edit it; the deny rule Edit(./.env) refused the edit before any hook ran.", ru: "Claude пытался его изменить; правило deny Edit(./.env) отклонило правку ещё до hooks." },
  edited: { en: "Claude changed it; the edit is in the context.", ru: "Claude его изменил; правка в контексте." },
  summarized: { en: "Compaction folded it into the summary; Claude reads it again if it needs it.", ru: "Сжатие свернуло его в сводку; если понадобится, Claude прочтёт его снова." },
};
