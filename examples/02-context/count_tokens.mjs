// How many tokens each part of a request costs.
//
// Counts tokens with messages.countTokens: the request does not run, the model writes nothing.
// The file from the argument goes in as the system prompt: that is how CLAUDE.md gets into every request.
//
// Run:
//   npm install @anthropic-ai/sdk
//   ant auth login                 (or the environment variable ANTHROPIC_API_KEY)
//   node count_tokens.mjs "../../../../Anthropic course full agent system/part_8/CLAUDE.md"

import Anthropic from "@anthropic-ai/sdk";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const MODEL = "claude-opus-5-5";
const STEPS = 20; // how many requests the agent makes for one task (for the example)

const file = process.argv[2] ?? fileURLToPath(import.meta.url);
const doc = fs.readFileSync(file, "utf8");

const question = [{ role: "user", content: "What matters most in this project?" }];
const tool = {
  name: "read_file",
  description: "Read a text file inside the working folder.",
  input_schema: {
    type: "object",
    properties: { path: { type: "string", description: "Path to the file" } },
    required: ["path"],
  },
};

const client = new Anthropic();
const count = async (extra = {}) =>
  (await client.messages.countTokens({ model: MODEL, messages: question, ...extra })).input_tokens;

const onlyQuestion = await count();
const withDoc = await count({ system: doc });
const withTool = await count({ system: doc, tools: [tool] });
const docCost = withDoc - onlyQuestion;
const pad = (n) => String(n).padStart(8);

console.log(`File: ${path.basename(file)}, ${doc.length} chars`);
console.log(`  question only                ${pad(onlyQuestion)}`);
console.log(`  + the file as the system prompt     ${pad(withDoc)}   (file ≈ ${docCost})`);
console.log(`  + one tool                   ${pad(withTool)}   (tool ≈ ${withTool - withDoc})`);
console.log(
  `The agent sends the context again in every request: over ${STEPS} requests the model reads the file ` +
    `${STEPS} times ≈ ${docCost * STEPS} input tokens (without prompt caching).`,
);
