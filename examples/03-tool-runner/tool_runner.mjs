// The same agent as in 01-agent-loop, but the loop is run by the SDK: tool runner.
//
// Tool runner calls your functions when the model asks, sends the results,
// keeps the message history and turns an exception into a tool_result with is_error.
// You need a hand-written loop when you must ask a person before a tool call,
// keep your own log, or decide whether to run a call at all.
//
// Run:
//   npm install @anthropic-ai/sdk
//   ant auth login                 (or the environment variable ANTHROPIC_API_KEY)
//   node tool_runner.mjs "What does this project do?" "../../../../Anthropic course full agent system/part_8"

import Anthropic from "@anthropic-ai/sdk";
import { betaTool } from "@anthropic-ai/sdk/helpers/beta/json-schema";
import fs from "node:fs";
import path from "node:path";

const question = process.argv[2] ?? "Which files are in this folder and what do they do?";
const ROOT = path.resolve(process.argv[3] ?? ".");

function safe(p) {
  const full = path.resolve(ROOT, p);
  const rel = path.relative(ROOT, full);
  if (rel.startsWith("..") || path.isAbsolute(rel)) throw new Error(`path ${JSON.stringify(p)} is outside the folder ${ROOT}`);
  return full;
}

// betaTool: JSON schema plus a run function the runner calls itself.
const listFiles = betaTool({
  name: "list_files",
  description: "List the files and folders in a directory inside the working folder.",
  inputSchema: {
    type: "object",
    properties: { path: { type: "string", description: "Path relative to the working folder, for example '.' or 'src'" } },
    required: ["path"],
  },
  run: async ({ path: p }) => {
    const dir = safe(p);
    return fs
      .readdirSync(dir, { withFileTypes: true })
      .slice(0, 200)
      .map((x) => (x.isDirectory() ? `${x.name}/` : `${x.name}  (${fs.statSync(path.join(dir, x.name)).size} B)`))
      .join("\n");
  },
});

const readFile = betaTool({
  name: "read_file",
  description: "Read a text file inside the working folder (the first 20,000 characters).",
  inputSchema: {
    type: "object",
    properties: { path: { type: "string", description: "Path to the file, relative to the working folder" } },
    required: ["path"],
  },
  run: async ({ path: p }) => fs.readFileSync(safe(p), "utf8").slice(0, 20000),
});

const client = new Anthropic();
// In JS SDK 1.x the runner keeps the history on the server by default (message threads, beta):
// only new messages go in each request. thread: false sends the whole history, as in the hand-written loop.
const runner = client.beta.messages.toolRunner({
  model: "claude-opus-5-5",
  max_tokens: 16000,
  max_iterations: 10, // request limit, like MAX_TURNS in the hand-written loop
  system: `You are exploring the folder “${path.basename(ROOT)}”. Answer briefly, based on the files you have read.`,
  tools: [listFiles, readFile],
  messages: [{ role: "user", content: question }],
  betas: ["server-side-fallback-2026-07-01"],
  fallbacks: "default",
});

// Iterating gives each model reply in turn; the runner calls the tools in between.
for await (const message of runner) {
  const calls = message.content.filter((b) => b.type === "tool_use");
  console.log(`— model reply: stop_reason=${message.stop_reason}, input ${message.usage.input_tokens} tokens`);
  for (const c of calls) console.log(`  → ${c.name} ${JSON.stringify(c.input)}`);
  if (calls.length === 0) console.log("\n" + message.content.filter((b) => b.type === "text").map((b) => b.text).join(""));
}
