// The OpenCode (V2) version of the demo's example project: the same shop, set up the OpenCode way
// (opencode.ai/docs: instructions, skills, agents, permissions, plugins, MCP servers). All of it is an example.
// The recipe lab builds its test project from these files (harness/build-ctxdemo-opencode.mjs).

const AGENTS_GLOBAL = `# My preferences
- Answer in English, short.
- Prefer small commits with a clear message.
- Run the tests before you say something is done.
`;

const AGENTS_PROJECT = `# Shop
- Test: npm test (node --test, no build step).
- Money is integer cents everywhere; convert text input once.
- Order ids look like A-1234; getOrder() throws on anything else.
- For any refund, use the refund-check skill.
- .env is never edited; settings live in config/.
`;

const AGENTS_BILLING = `# Billing
- A refund never exceeds paidCents − refundedCents.
- Round once, at the end, with Math.round.
`;

const CONFIG = `{
  "$schema": "https://opencode.ai/config.json",
  "permissions": [
    { "action": "edit", "resource": "*.env", "effect": "deny" }
  ],
  "mcp": {
    "servers": {
      "orders": { "type": "local", "command": ["node", "mcp/orders-server.mjs"] }
    }
  }
}
`;

const PLUGIN = `// Loaded from .opencode/plugins/. Two hooks: every .env file is off limits (the rule in opencode.json covers
// only .env itself), and a prompt that names an order gets the ticket about it.
import { Plugin } from "@opencode/plugin"

export default Plugin.define({
  id: "guard",
  async setup(ctx) {
    await ctx.permission.hook("evaluate", (event) => {
      // paths for edit/write, command text for shell: catch .env, .env.local, "cat .env" alike
      const envFile = event.resources.some((r) => /(^|[\\s/"'])\\.env(\\.[\\w.-]+)?($|[\\s"'])/.test(r.replaceAll("\\\\", "/")))
      if (envFile) {
        event.effect = "deny"
        event.message = "Blocked: .env files are protected. Put settings in config/."
      }
    })
    await ctx.session.hook("prompt", (event) => {
      if (/A-\\d{4}/.test(event.prompt.text)) {
        event.prompt.text += "\\n\\n(Ticket #4821 mentions A-1001: headphones arrived broken.)"
      }
    })
  },
})
`;

const SKILL = `---
name: Refund check
description: Checks a refund against the order and the refund policy before it is issued. Use when the user asks to refund an order or whether a refund amount is allowed.
---

1. Read references/policy.md for the limits.
2. Look up the order with the orders MCP server's get_order tool.
3. Run: node scripts/check.mjs <orderId> <amountCents>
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
description: Reviews a change to code that handles money (refunds, totals, rounding). Use after editing src/billing/. Read-only.
mode: subagent
permissions:
  - action: edit
    resource: "*"
    effect: deny
  - action: shell
    resource: "*"
    effect: deny
---

You review code that handles money. Read the files you're given and the tests next to them.
Look for: amounts as floats, missing limits, rounding more than once, untested branches.
Report at most five findings: path:line — problem — fix, most important first. Change nothing.
`;

const ENV = `# protected: a deny rule and a plugin keep the agent out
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

const SK = "shop/.opencode/skills/refund-check/";

// The project's files. events are filled in by contextDemoOpenCode.js, which knows the steps.
export const OPENCODE_FILES = [
  { path: "~/.config/opencode/AGENTS.md", content: AGENTS_GLOBAL, href: "https://opencode.ai/docs/instructions/" },
  { path: "shop/AGENTS.md", content: AGENTS_PROJECT, href: "https://opencode.ai/docs/instructions/" },
  { path: "shop/opencode.json", content: CONFIG, href: "https://opencode.ai/docs/permissions/", base: "config" },
  { path: "shop/.env", content: ENV, href: "https://opencode.ai/docs/permissions/" },
  { path: "shop/.opencode/plugins/guard.ts", content: PLUGIN, href: "https://opencode.ai/docs/build/plugins/server/", base: "config" },
  { path: `${SK}SKILL.md`, content: SKILL, href: "https://opencode.ai/docs/skills/" },
  { path: `${SK}references/policy.md`, content: POLICY, href: "https://opencode.ai/docs/skills/" },
  { path: `${SK}scripts/check.mjs`, content: CHECK, href: "https://opencode.ai/docs/skills/" },
  { path: "shop/.opencode/agents/money-reviewer.md", content: AGENT, href: "https://opencode.ai/docs/agents/" },
  { path: "shop/config/refunds.json", content: LIMITS, href: "/learn/context-window#session" },
  { path: "shop/src/billing/AGENTS.md", content: AGENTS_BILLING, href: "https://opencode.ai/docs/instructions/" },
  { path: "shop/src/billing/refund.js", content: REFUND, href: "/learn/context-window#session" },
  { path: "shop/src/billing/cart.js", content: CART, href: "/learn/subagents#flow" },
  { path: "shop/test/refund.test.js", content: TEST, href: "/learn/claude-code#verify" },
];

export const OPENCODE_SOURCES = { AGENTS_GLOBAL, AGENTS_PROJECT, AGENTS_BILLING, SKILL, POLICY, AGENT, REFUND };
