// An agent that searches a knowledge base through a tool and cites what it found.
//
// What it shows:
// - agentic search: the model decides when and what to search, step by step ("just in time"), instead of a pipeline
//   that retrieves once before the call. The system prompt asks for a short, broad query first, then a narrower one;
// - the index behind the tool: the help center in kb/ split by headings. Each chunk starts with a short context line —
//   the document and the section — and BM25 ranks the chunks by the query's words. (Anthropic's Contextual Retrieval
//   has Claude write that context for every chunk; a heading path is the cheap version of the same idea.);
// - the tool's answer: search_result blocks with a source, a title and one text block per paragraph, citations on.
//   Claude's answer then cites the exact paragraphs it used (search_result_location);
// - a search tool, not a "read everything" tool: at most MAX_RESULTS sections per call. An empty search returns a text
//   block, "No results found.", instead of raising an error, so the agent can try other words or say it doesn't know;
// - limits: MAX_STEPS model calls.
//
// Run:
//   npm install @anthropic-ai/sdk
//   ant auth login                 (or the environment variable ANTHROPIC_API_KEY)
//   node search_agent.mjs                              the default question about a broken item
//   node search_agent.mjs "Can I pay with bitcoin?"   the help center doesn't cover it
//
// Paid: 2 to 4 requests per question; the script prints each search and the tokens. It only reads kb/.

import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import Anthropic from "@anthropic-ai/sdk";

const HERE = dirname(fileURLToPath(import.meta.url));
const KB = join(HERE, "kb");
const QUESTION = process.argv[2] ?? "My mug arrived broken. Do I have to send it back, and when do I get my money?";
const MODEL = "claude-opus-5-5";
const MAX_STEPS = 6;
const MAX_RESULTS = 3;
const STOP = new Set(["the", "and", "you", "can", "with", "for", "are", "does", "have", "how", "what", "when", "get", "from",
  "that", "this", "your", "not", "any", "will", "has", "was", "it"]);

const SYSTEM = "You answer customers' questions from the shop's help center only. Search before you answer. Start with a " +
  "short, broad query, look at what comes back, then narrow it if you need to. If the help center doesn't " +
  "cover the question, say so and suggest contacting support. Keep the answer short.";
const SEARCH_DOCS = {
  name: "search_docs",
  description: "Search the shop's help center: refunds, shipping, account and warranty. Returns at most 3 sections, " +
    "most relevant first, each with its source and title, or 'No results found.' Use 1–3 keywords; if the " +
    "results don't answer the question, search again with other words.",
  input_schema: { type: "object", required: ["query"], properties: {
    query: { type: "string", description: "1–3 keywords, e.g. 'refund damaged'" },
    max_results: { type: "integer", description: "1 to 3; default 3" } } },
};

const slug = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const tokens = (text) => (text.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter((w) => w.length > 2 && !STOP.has(w)).map((w) => w.replace(/s$/, ""));

// One chunk per ## section; the title "Document › Section" is its context line.
function loadChunks() {
  const chunks = [];
  for (const name of readdirSync(KB).filter((f) => f.endsWith(".md")).sort()) {
    let doc = null, section = null, paragraphs = [];
    for (let block of [...readFileSync(join(KB, name), "utf8").replace(/\r\n/g, "\n").split("\n\n"), "## "]) { // the sentinel closes the last section
      block = block.trim();
      if (block.startsWith("## ") || block === "##") {
        if (section && paragraphs.length) chunks.push({ source: `kb/${name}#${slug(section)}`, title: `${doc} › ${section}`, paragraphs });
        section = block.slice(3); paragraphs = [];
      } else if (block.startsWith("# ")) doc = block.slice(2);
      else if (block) paragraphs.push(block);
    }
  }
  return chunks;
}

const CHUNKS = loadChunks();
const DOCS = CHUNKS.map((c) => tokens(`${c.title} ${c.paragraphs.join(" ")}`)); // the context line is indexed too
const AVG = DOCS.reduce((n, d) => n + d.length, 0) / DOCS.length;

function bm25(query, k1 = 1.5, b = 0.75) {
  const scored = [];
  CHUNKS.forEach((chunk, i) => {
    const doc = DOCS[i];
    let score = 0;
    for (const term of new Set(tokens(query))) {
      const n = DOCS.filter((d) => d.includes(term)).length;
      if (!n) continue;
      const idf = Math.log(1 + (DOCS.length - n + 0.5) / (n + 0.5));
      const f = doc.filter((t) => t === term).length;
      score += idf * f * (k1 + 1) / (f + k1 * (1 - b + b * doc.length / AVG));
    }
    if (score > 0) scored.push([score, chunk]);
  });
  return scored.sort((a, b) => b[0] - a[0]).map(([, c]) => c);
}

function searchDocs(query, maxResults = MAX_RESULTS) {
  const hits = bm25(query).slice(0, Math.max(1, Math.min(maxResults, MAX_RESULTS)));
  console.log(`[search]  "${query}" → ${hits.map((h) => h.title).join(", ") || "no results"}`);
  if (!hits.length) return [{ type: "text", text: "No results found. Try fewer or different keywords." }]; // not an error
  return hits.map((h) => ({ type: "search_result", source: h.source, title: h.title,
    content: h.paragraphs.map((p) => ({ type: "text", text: p })), // a paragraph is the citable unit
    citations: { enabled: true } }));
}

const client = new Anthropic();
const messages = [{ role: "user", content: QUESTION }];
let tokensIn = 0, tokensOut = 0, step = 0, r;
console.log(`Question: ${QUESTION}\nIndex: ${CHUNKS.length} sections from ${readdirSync(KB).filter((f) => f.endsWith(".md")).length} files in kb/\n`);

for (step = 1; step <= MAX_STEPS; step++) {
  r = await client.messages.create({ model: MODEL, max_tokens: 2000, system: SYSTEM, tools: [SEARCH_DOCS], messages });
  tokensIn += r.usage.input_tokens;
  tokensOut += r.usage.output_tokens;
  messages.push({ role: "assistant", content: r.content });
  if (r.stop_reason !== "tool_use") break;
  const results = r.content.filter((b) => b.type === "tool_use").map((b) => ({ type: "tool_result", tool_use_id: b.id,
    content: searchDocs(b.input.query ?? "", b.input.max_results ?? MAX_RESULTS) }));
  messages.push({ role: "user", content: results });
}
if (step > MAX_STEPS) { console.log(`\nStopped at MAX_STEPS (${MAX_STEPS}).`); process.exit(1); }
if (!["end_turn", "stop_sequence"].includes(r.stop_reason)) { console.log(`\nStopped: ${r.stop_reason}`); process.exit(1); }

// The answer, with a footnote per citation
const notes = [];
let answer = "";
for (const block of r.content) {
  if (block.type !== "text") continue;
  answer += block.text;
  for (const c of block.citations ?? []) {
    if (c.type !== "search_result_location") continue;
    notes.push(`[${notes.length + 1}] ${c.title} (${c.source}): ${c.cited_text}`);
    answer += `[${notes.length}]`;
  }
}
console.log(`\nAnswer:\n${answer.trim()}\n`);
for (const n of notes) console.log(n);
console.log(`\nRequests: ${step}; tokens: ${tokensIn} in, ${tokensOut} out; citations: ${notes.length}.`);
