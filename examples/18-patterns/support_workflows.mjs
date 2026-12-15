// Three workflows from Anthropic's "Building effective agents", in plain code: routing, prompt chaining with a gate,
// evaluator-optimizer. The code holds the path; each model call does one small job.
//
// One support ticket goes through all three:
// 1. routing: a small model classifies the ticket through a forced tool (route_ticket). The code then picks the prompt
//    and the model for that category; a low confidence goes to a person instead;
// 2. prompt chaining with a gate: step 1 extracts the facts (extract_facts). The gate is code, not a model: a refund
//    without an order id stops the chain and asks the customer for it. Step 2 writes the reply from the facts alone;
// 3. evaluator-optimizer: an evaluator grades the draft against fixed criteria and answers JSON (passed + problems)
//    through structured outputs: Claude Opus 5.5 rejects forced tool use with a 400. On a fail, the writer revises with
//    exactly that feedback. At most MAX_ROUNDS rounds; then a person takes over.
//
// Run:
//   npm install @anthropic-ai/sdk
//   ant auth login                 (or the environment variable ANTHROPIC_API_KEY)
//   node support_workflows.mjs                       tickets/refund.txt
//   node support_workflows.mjs tickets/no_order.txt  the gate stops the chain
//   node support_workflows.mjs tickets/login.txt     another route, another prompt
//
// Paid: 3 to 6 short requests per ticket; the script prints each step and the tokens. It only reads the ticket file.

import { readFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import Anthropic from "@anthropic-ai/sdk";

const HERE = dirname(fileURLToPath(import.meta.url));
const TICKET = process.argv[2] ?? join(HERE, "tickets", "refund.txt");
const ROUTER_MODEL = "claude-haiku-5-5"; // classification: a small, fast model is enough
const WRITER_MODEL = "claude-sonnet-5-5";
const EVALUATOR_MODEL = "claude-opus-5-5"; // judgement
const MIN_CONFIDENCE = 0.6; // below it, a person routes the ticket
const MAX_ROUNDS = 3; // evaluator-optimizer: a hard stop
const MAX_WORDS = 120;

// Routing: one specialized prompt per category instead of one prompt that tries to cover everything.
const PROMPTS = {
  refund: "You write replies to customers for the refund team. Policy: a refund for a damaged item needs no " +
    "return; the money goes back to the original payment method within 5–10 business days. Never promise " +
    "an amount.",
  technical: "You write replies to customers for technical support. Give one concrete step to try and say what " +
    "happens if it doesn't help.",
  general: "You write replies to customers for the general inbox. Thank them and say when a teammate will answer.",
};
const CRITERIA = `1. At most ${MAX_WORDS} words.\n2. For a refund: names the order id.\n` +
  "3. Says what happens next and when (for a refund: when the money arrives).";

const ROUTE_TICKET = {
  name: "route_ticket", description: "Classify the support ticket. Call it once.",
  input_schema: { type: "object", required: ["category", "confidence"], properties: {
    category: { type: "string", enum: Object.keys(PROMPTS) },
    confidence: { type: "number", description: "0 to 1" } } },
};
const EXTRACT_FACTS = {
  name: "extract_facts", description: "Hand in the facts of the ticket. Use null when the ticket doesn't say.",
  input_schema: { type: "object", required: ["order_id", "problem", "wants"], properties: {
    order_id: { type: ["string", "null"], description: "Like A-1042, exactly as written" },
    problem: { type: "string", description: "One short sentence" },
    wants: { type: "string", enum: ["refund", "replacement", "help"] } } },
};
const GRADE = { type: "object", required: ["passed", "problems"], additionalProperties: false, properties: {
  passed: { type: "boolean" },
  problems: { type: "array", items: { type: "string" }, description: "One item per failed criterion" } } };

const client = new Anthropic();
const stats = { requests: 0, input_tokens: 0, output_tokens: 0 };
const words = (t) => t.split(/\s+/).filter(Boolean).length;

// One request. The answer comes back as data with a tool (forced: Haiku 5.5 accepts that) or a JSON schema
// (structured outputs: for Opus 5.5 and Sonnet 5.5, which reject forced tools), and as text without either.
async function call(model, system, prompt, { tool, schema } = {}) {
  const params = { model, max_tokens: 4000, system, messages: [{ role: "user", content: prompt }] };
  if (tool) Object.assign(params, { tools: [tool], tool_choice: { type: "tool", name: tool.name } });
  if (schema) params.output_config = { format: { type: "json_schema", schema } };
  const r = await client.messages.create(params);
  stats.requests += 1;
  stats.input_tokens += r.usage.input_tokens;
  stats.output_tokens += r.usage.output_tokens;
  if (!["end_turn", "tool_use"].includes(r.stop_reason)) // cut off at max_tokens or refused: no half answers
    throw new Error(`The step did not finish: ${r.stop_reason}`);
  if (tool) return r.content.find((b) => b.type === "tool_use").input;
  const text = r.content.filter((b) => b.type === "text").map((b) => b.text).join("").trim();
  return schema ? JSON.parse(text) : text;
}

function finish(reply, result) {
  console.log(`\nReply to the customer:\n${reply}\n`);
  console.log(`Requests: ${stats.requests}; tokens: ${stats.input_tokens} in, ${stats.output_tokens} out.`);
  console.log(JSON.stringify(result));
  process.exit(0);
}

const ticket = readFileSync(TICKET, "utf8").trim();
console.log(`Ticket (${basename(TICKET)}): ${ticket}\n`);

// 1. Routing
const route = await call(ROUTER_MODEL, "You route support tickets.", ticket, { tool: ROUTE_TICKET });
const category = route.category;
console.log(`[route]   ${ROUTER_MODEL} → ${category} (confidence ${route.confidence.toFixed(2)})`);
if (route.confidence < MIN_CONFIDENCE) finish("(sent to a person: the router isn't sure)", { category, handed_to: "person" });

// 2. Prompt chaining: step 1 → gate (code) → step 2
const facts = await call(ROUTER_MODEL, "You extract facts from support tickets. Copy ids exactly; don't guess.", ticket, { tool: EXTRACT_FACTS });
console.log(`[chain 1] facts: order ${facts.order_id ?? "—"}, ${facts.problem}, wants: ${facts.wants}`);
if (category === "refund" && !facts.order_id) { // the gate: a check in code, no model needed
  console.log("[gate]    no order id → stop; ask the customer");
  finish("Hi, sorry to hear that. Could you send the order number (it looks like A-1234)? Then we'll sort it out.",
    { category, stopped_at: "gate" });
}
console.log("[gate]    facts complete → continue");

const brief = `Category: ${category}\nOrder id: ${facts.order_id}\nProblem: ${facts.problem}\nWants: ${facts.wants}`;
let draft = await call(WRITER_MODEL, PROMPTS[category], `Write the reply from these facts only.\n${brief}`);
console.log(`[chain 2] draft 1 (${WRITER_MODEL}), ${words(draft)} words`);

// 3. Evaluator-optimizer: grade → revise with the feedback → grade, with a hard stop
for (let rnd = 1; rnd <= MAX_ROUNDS; rnd++) {
  const grade = await call(EVALUATOR_MODEL, "You grade customer replies against the criteria. You didn't write the draft.",
    `${brief}\nCriteria:\n${CRITERIA}\n<draft>\n${draft}\n</draft>`, { schema: GRADE });
  if (grade.passed) {
    console.log(`[eval ${rnd}]  ${EVALUATOR_MODEL} → pass`);
    finish(draft, { category, rounds: rnd, passed: true });
  }
  console.log(`[eval ${rnd}]  ${EVALUATOR_MODEL} → fail: ${grade.problems.join("; ")}`);
  if (rnd === MAX_ROUNDS) break;
  draft = await call(WRITER_MODEL, PROMPTS[category],
    `Revise the reply. Fix exactly these problems and change nothing else.\n${brief}\n` +
    `Reviewer feedback: ${grade.problems.join("; ")}\n<draft>\n${draft}\n</draft>`);
  console.log(`[revise]  draft ${rnd + 1}, ${words(draft)} words`);
}

finish(`(sent to a person after ${MAX_ROUNDS} rounds; last draft below)\n${draft}`, { category, rounds: MAX_ROUNDS, passed: false });
