// Thinking and effort: the same question at different levels of effort.
//
// What it shows:
// - adaptive thinking: the model decides whether and how much to think (always on with Claude Opus 5.5);
// - effort (output_config.effort) — the main lever: the higher it is, the more readily and deeply the model thinks;
// - display: "summarized": the thinking block carries a summary of the reasoning.
//   By default on Claude Opus 5.5, display: “omitted”: the block is there, but its text is empty;
// - usage.output_tokens_details.thinking_tokens: how many billed output tokens went to reasoning.
//   You pay for all the reasoning, not for the summary you see.
//
// Run:
//   npm install @anthropic-ai/sdk
//   ant auth login                 (or the environment variable ANTHROPIC_API_KEY)
//   node thinking.mjs "How many primes are there below 100?" low,high
//
// Each effort level is one paid request to claude-opus-5-5.

import Anthropic from "@anthropic-ai/sdk";

const MODEL = "claude-opus-5-5";
const QUESTION = process.argv[2] ?? "Find the greatest common divisor of 1071 and 462 and briefly explain how.";
const EFFORTS = (process.argv[3] ?? "low,high").split(","); // low, medium, high, xhigh, max

const client = new Anthropic(); // the SDK finds the key or the `ant auth login` sign-in itself

for (const effort of EFFORTS) {
  const response = await client.beta.messages.create({
    model: MODEL,
    max_tokens: 16000, // a hard ceiling on everything at once: reasoning + answer
    thinking: { type: "adaptive", display: "summarized" }, // show the summary
    output_config: { effort }, // a soft hint about how hard to try
    messages: [{ role: "user", content: QUESTION }],
    // a fallback model on the server: if the model refuses, the API repeats the request on another one
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
  });

  console.log(`\n=== effort=${effort}  stop_reason=${response.stop_reason}  model=${response.model}`);

  const thinking = response.content.filter((b) => b.type === "thinking" || b.type === "redacted_thinking");
  if (thinking.length === 0) console.log("thinking blocks: none, the model chose to answer right away");
  for (const b of thinking) {
    if (b.type === "redacted_thinking") console.log("[redacted_thinking] an encrypted block with no text");
    else console.log("[thinking, summary]", (b.thinking || "(empty text)").slice(0, 600));
  }

  const text = response.content.filter((b) => b.type === "text").map((b) => b.text).join("");
  console.log("[answer]", text || "(no text)");

  const usage = response.usage;
  const spent = usage.output_tokens_details?.thinking_tokens ?? "no data"; // may be missing
  console.log(`billed output tokens: ${usage.output_tokens}, of them for reasoning: ${spent}`);

  if (response.stop_reason === "max_tokens" || response.stop_reason === "model_context_window_exceeded") {
    console.log("[reply cut short: the reasoning and the answer did not fit; raise max_tokens or lower effort]");
  } else if (response.stop_reason === "refusal") {
    console.log("[the model refused to answer, and so did the fallback model]");
  }
}
