// Prompt caching: three requests of one conversation and what each one read from the cache.
//
// What it shows:
// - a cache breakpoint (cache_control) on the system prompt with the document, and automatic caching for the conversation
//   (cache_control at the top level of the request moves the breakpoint to the last block itself);
// - usage: cache_read_input_tokens (read from the cache), cache_creation_input_tokens (written),
//   input_tokens (after the last breakpoint), and the price of each request against the price without caching;
// - request 3 changes the system prompt on purpose (adds the date): the cache misses, and cache diagnostics
//   (the diagnostics field) names the reason: system_changed. The thinking blocks in the history are bound to the old
//   system prompt, so such a request can also get a 400; the example asks the API to drop them instead.
//
// Run:
//   npm install @anthropic-ai/sdk
//   ant auth login                 (or the environment variable ANTHROPIC_API_KEY)
//   node caching.mjs                      the document is this very file
//   node caching.mjs notes.md             your own text document (at least ~512 tokens)
//
// Three paid requests to claude-opus-5-5 with short answers (about 3 cents in all). Run the three requests
// back to back: the cache lives for 5 minutes.

import Anthropic from "@anthropic-ai/sdk";
import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { fileURLToPath } from "node:url";

const MODEL = "claude-opus-5-5";
// Claude Opus 5.5 prices per 1M tokens, from the Prompt caching page (2026-12-10)
const PRICE = { input: 4.0, write5m: 5.0, read: 0.2 };

const path = process.argv[2] ?? fileURLToPath(import.meta.url);
const document = readFileSync(path, "utf8");

// system is built once and never changes, or the cache misses
const SYSTEM = [{
  type: "text",
  text: `Answer briefly, in one or two sentences. Here is the document:\n<document>\n${document}\n</document>`,
  cache_control: { type: "ephemeral" }, // a cache breakpoint: everything up to and including this block
}];

const client = new Anthropic(); // the SDK finds the key or the `ant auth login` sign-in itself
const messages = [];
let previousId = null; // id of the previous reply: diagnostics compares the requests with it

async function ask(question, system, { prefixChanged = false } = {}) {
  messages.push({ role: "user", content: question });
  // a fallback model on the server: if the model refuses, the API repeats the request on another one
  const betas = ["server-side-fallback-2026-07-01"], extra = {};
  if (prefixChanged) { // otherwise a possible 400: "The block is bound to a different conversation"
    betas.push("thinking-binding-controls-2026-08-01");
    extra.thinking = { type: "adaptive", block_binding: { prefix_mismatch_behavior: "drop_block" } };
  }
  const response = await client.beta.messages.create({
    model: MODEL,
    max_tokens: 1000,
    system,
    messages,
    cache_control: { type: "ephemeral" }, // automatic caching: a breakpoint on the last block
    diagnostics: { previous_message_id: previousId }, // null on the first request turns it on
    betas,
    fallbacks: "default",
    ...extra,
  });
  messages.push({ role: "assistant", content: response.content }); // the history is only ever appended to
  previousId = response.id;

  const u = response.usage;
  const read = u.cache_read_input_tokens ?? 0, written = u.cache_creation_input_tokens ?? 0, plain = u.input_tokens;
  const total = read + written + plain; // all input tokens of the request
  const cost = (read * PRICE.read + written * PRICE.write5m + plain * PRICE.input) / 1e6;
  const noCache = (total * PRICE.input) / 1e6;
  const text = response.content.filter((b) => b.type === "text").map((b) => b.text).join("").trim();
  const pad = (n, w) => String(n).padStart(w);
  console.log(`\n> ${question}\n${text.slice(0, 300)}`);
  console.log(`  cache read ${pad(read, 6)}  written ${pad(written, 6)}  uncached ${pad(plain, 5)}  total ${pad(total, 6)}` +
    `   $${cost.toFixed(5)} (without caching $${noCache.toFixed(5)})`);
  if (read === 0 && written === 0) {
    console.log("  the cache did not work: the prefix is shorter than the model minimum (512 tokens for Claude Opus 5.5)");
  }

  const reason = response.diagnostics?.cache_miss_reason;
  if (reason) {
    const lost = reason.cache_missed_input_tokens;
    console.log(`  diagnostics: ${reason.type}${lost ? `, after the divergence ≈ ${lost} tokens` : ""}`);
  }
}

console.log(`Document: ${basename(path)}, ${document.length} chars`);
await ask("What is this document about?", SYSTEM);
await ask("Name one important detail from it.", SYSTEM);

// A mistake on purpose: the date in the system prompt. The prefix changed, so nothing in the cache fits.
const changed = [{ ...SYSTEM[0], text: SYSTEM[0].text + `\nToday is ${new Date().toISOString().slice(0, 10)}.` }];
await ask("And one more?", changed, { prefixChanged: true });
console.log("\nThe right way: keep system as it was and put the date into the new user message.");
