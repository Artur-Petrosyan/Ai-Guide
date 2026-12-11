// Example 19 (an agent that searches a knowledge base through a tool). A request with the search_docs tool is the agent:
// - first it searches with a short, broad query ("refund" for a question about a broken item and money);
// - then with a narrower one ("damaged item return"), or other words if the first found nothing ("payment");
// - then it answers from the search_result blocks it got back. Each sentence of the answer is a text block that cites
//   one paragraph (a text block of a search_result) with a search_result_location citation, as the API does:
//   search_result_index counts every search_result block in the request in order, across all tool results.
// If no paragraph shares words with the question, the answer says the help center doesn't cover it, without citations.
// Stricter than nothing, like the API: search_result blocks in one request must all have citations on, or all off.

const crypto = require("node:crypto");

const asBlocks = (c) => (typeof c === "string" ? [{ type: "text", text: c }] : c || []);
const textOf = (c) => asBlocks(c).filter((b) => b.type === "text").map((b) => b.text).join("\n");
const STOP = new Set(["the", "and", "you", "can", "with", "for", "are", "does", "have", "how", "what", "when", "get", "from", "that", "this", "your", "not", "any", "will", "has", "was", "it"]);
const tokens = (t) => (t.toLowerCase().match(/[a-z0-9]+/g) || []).filter((w) => w.length > 2 && !STOP.has(w)).map((w) => w.replace(/s$/, ""));
const SYNONYMS = { broken: ["damaged"], back: ["return"], money: ["refund"] };

function searchResults(history) { // every search_result block in the request, in order
  const out = [];
  for (const m of history) {
    if (m.role !== "user") continue;
    for (const b of asBlocks(m.content)) {
      if (b.type === "search_result") out.push(b);
      if (b.type === "tool_result") for (const r of asBlocks(b.content)) if (r.type === "search_result") out.push(r);
    }
  }
  return out;
}

function script(history, body) {
  if (!(body.tools || []).some((t) => t.name === "search_docs")) return null;
  const results = searchResults(history);
  const on = results.filter((r) => r.citations && r.citations.enabled).length;
  if (on > 0 && on < results.length) return { bad: "all search_result blocks in a request must have the same citations setting" };

  const question = textOf((history[0] || {}).content);
  const words = tokens(question);
  const searches = history.filter((m) => m.role === "assistant").flatMap((m) => asBlocks(m.content)).filter((b) => b.type === "tool_use" && b.name === "search_docs").length;
  const search = (query) => ({ stop: "tool_use", content: [
    { type: "text", text: searches === 0 ? "I'll search the help center first." : "Let me narrow that down." },
    { type: "tool_use", id: `toolu_mock_${crypto.randomBytes(6).toString("hex")}`, name: "search_docs", input: { query } }] });
  const broken = /broken|refund|money/i.test(question);
  if (searches === 0) return search(broken ? "refund" : words.slice(0, 2).join(" "));
  if (searches === 1) return search(broken ? "damaged item return" : /\bpay/i.test(question) ? "payment" : words[0] || "help");

  // The answer: the paragraphs that share the most words (or their synonyms) with the question.
  const wanted = new Set(words.flatMap((w) => [w, ...(SYNONYMS[w] || [])]));
  const scored = [];
  results.forEach((r, i) => asBlocks(r.content).forEach((b, j) => {
    const score = new Set(tokens(b.text).filter((t) => wanted.has(t))).size;
    if (score >= 2) scored.push({ score, i, j, r, text: b.text });
  }));
  const seen = new Set();
  const best = scored.sort((a, b) => b.score - a.score || a.i - b.i || a.j - b.j)
    .filter((s) => !seen.has(s.text) && seen.add(s.text)).slice(0, 2);
  if (!best.length) return { stop: "end_turn", content: [{ type: "text", text: "The help center doesn't cover this, so I can't answer it from there. A person from support can help." }] };
  const content = [{ type: "text", text: "Here's what the help center says. " }];
  for (const s of best) {
    content.push({ type: "text", text: s.text, citations: on ? [{ type: "search_result_location", cited_text: s.text, source: s.r.source, title: s.r.title,
      search_result_index: s.i, start_block_index: s.j, end_block_index: s.j + 1 }] : undefined });
    content.push({ type: "text", text: " " });
  }
  return { stop: "end_turn", content: content.map((b) => (b.citations === undefined ? { type: b.type, text: b.text } : b)) };
}

module.exports = { script };
