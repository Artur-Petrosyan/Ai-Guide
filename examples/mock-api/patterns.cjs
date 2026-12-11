// Example 18 (workflow patterns: routing, prompt chaining with a gate, evaluator-optimizer). Four kinds of requests:
// - route_ticket (forced tool): the router. Keywords decide the category, as a small classifier would;
// - extract_facts (forced tool): step 1 of the chain. Pulls the order id (A-1234 style), the problem and what the
//   customer wants out of the ticket text; no order id → order_id is null, so the script's gate stops the chain;
// - the evaluator (structured outputs: output_config.format with passed and problems; Opus 5.5 rejects forced tools). It checks the draft against the criteria the prompt lists: word limit,
//   the order id for refunds, and a next step with a time ("5–10 business days", "within 24 hours");
// - a writer request (no tools, a system prompt that starts with "You write replies to customers"): the generator.
//   On purpose, the first refund draft forgets to say when the money arrives, so the evaluator fails it once; the
//   revision (the prompt carries "Reviewer feedback:") adds it. That is what the evaluator-optimizer loop is for.

const crypto = require("node:crypto");

const asBlocks = (c) => (typeof c === "string" ? [{ type: "text", text: c }] : c || []);
const textOf = (c) => asBlocks(c).filter((b) => b.type === "text").map((b) => b.text).join("\n");
const forced = (name, input) => ({ stop: "tool_use", content: [{ type: "tool_use", id: `toolu_mock_${crypto.randomBytes(6).toString("hex")}`, name, input }] });
const text = (t) => ({ stop: "end_turn", content: [{ type: "text", text: t }] });
const schemaProps = (body) => Object.keys((((body.output_config || {}).format || {}).schema || {}).properties || {});
const systemText = (s) => (typeof s === "string" ? s : asBlocks(s).map((b) => b.text || "").join("\n"));
const words = (t) => t.split(/\s+/).filter(Boolean).length;

function route(ticket) {
  const t = ticket.toLowerCase();
  if (/refund|money back|broken|damaged|return/.test(t)) return forced("route_ticket", { category: "refund", confidence: 0.93 });
  if (/log ?in|password|error|crash|app/.test(t)) return forced("route_ticket", { category: "technical", confidence: 0.88 });
  return forced("route_ticket", { category: "general", confidence: 0.71 });
}

function facts(ticket) {
  const id = (ticket.match(/\b([A-Z]-\d{3,6})\b/) || [])[1] || null;
  const t = ticket.toLowerCase();
  const problem = /broken|damaged|cracked/.test(t) ? "the item arrived damaged"
    : /log ?in|password/.test(t) ? "can't log in after the password reset" : "a question about the order";
  const wants = /refund|money back/.test(t) ? "refund" : /replace/.test(t) ? "replacement" : "help";
  return forced("extract_facts", { order_id: id, problem, wants });
}

function grade(prompt) {
  const draft = (prompt.match(/<draft>\n?([\s\S]*?)\n?<\/draft>/) || [])[1] || "";
  const category = (prompt.match(/^Category: (\w+)/m) || [])[1] || "";
  const order = (prompt.match(/^Order id: ([A-Z]-\d+)/m) || [])[1];
  const limit = Number((prompt.match(/at most (\d+) words/) || [])[1] || 120);
  const problems = [];
  if (words(draft) > limit) problems.push(`the reply has ${words(draft)} words; the limit is ${limit}`);
  if (category === "refund" && order && !draft.includes(order)) problems.push(`the reply doesn't name the order ${order}`);
  if (!/\b(\d+[–-]\d+|\d+) (business )?(days|hours|minutes)\b|today|tomorrow/.test(draft))
    problems.push("the reply doesn't say when the next step happens (for a refund: when the money arrives)");
  return text(JSON.stringify({ passed: problems.length === 0, problems })); // structured outputs: JSON text
}

function write(system, prompt) {
  const order = (prompt.match(/^Order id: ([A-Z]-\d+)/m) || [])[1];
  const revising = /Reviewer feedback:/.test(prompt);
  if (/refund/i.test(system)) {
    return text(revising
      ? `Hi, I'm sorry order ${order} arrived damaged. I've started your refund: it goes back to your original payment method within 5–10 business days. You don't need to send the item back. Reply here if it hasn't arrived by then.`
      : `Hi, I'm sorry order ${order} arrived damaged. I've started your refund to your original payment method. You don't need to send the item back. Reply here if you have any other questions.`);
  }
  if (/technical/i.test(system))
    return text("Hi, sorry about the trouble logging in. Please clear the app's cache and sign in with the new password; if it still fails, reply here and we'll reset your session within 24 hours.");
  return text("Hi, thanks for writing. A teammate will look at your question and reply within 1 business day.");
}

// Returns a script result for an example 18 request, or null.
function script(body) {
  const tools = (body.tools || []).map((t) => t.name);
  const prompt = textOf(((body.messages || [])[0] || {}).content);
  if (tools.includes("route_ticket")) return route(prompt);
  if (tools.includes("extract_facts")) return facts(prompt);
  if (schemaProps(body).includes("passed")) return grade(prompt); // the evaluator on structured outputs
  const system = systemText(body.system);
  if (!tools.length && /^You write replies to customers/.test(system)) return write(system, prompt);
  return null;
}

module.exports = { script };
