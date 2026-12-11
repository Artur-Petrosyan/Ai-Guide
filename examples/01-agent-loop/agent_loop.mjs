// A minimal agent: a model + two tools + a loop.
//
// The agent explores a folder: it decides which files to list and read,
// until it can answer the question. The tools only read, change nothing
// and never leave the given folder.
//
// Run:
//   npm install @anthropic-ai/sdk
//   ant auth login                 (or the environment variable ANTHROPIC_API_KEY)
//   node agent_loop.mjs "What does this project do?" "../../../../Anthropic course full agent system/part_8"

import Anthropic from "@anthropic-ai/sdk";
import fs from "node:fs";
import path from "node:path";

const MODEL = "claude-opus-5-5";
const MAX_TURNS = 10; // stop condition: the agent must not spin forever

const question = process.argv[2] ?? "Which files are in this folder and what do they do?";
const ROOT = path.resolve(process.argv[3] ?? ".");

// A path inside ROOT. Anything that leads outside is refused.
function safe(p) {
  const full = path.resolve(ROOT, p);
  const rel = path.relative(ROOT, full);
  if (rel.startsWith("..") || path.isAbsolute(rel)) throw new Error(`path ${JSON.stringify(p)} is outside the folder ${ROOT}`);
  return full;
}

function listFiles({ path: p = "." }) {
  const dir = safe(p);
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .sort((a, b) => Number(a.isFile()) - Number(b.isFile()) || a.name.localeCompare(b.name))
    .slice(0, 200)
    .map((x) => (x.isDirectory() ? `${x.name}/` : `${x.name}  (${fs.statSync(path.join(dir, x.name)).size} B)`))
    .join("\n");
}

function readFile({ path: p }) {
  return fs.readFileSync(safe(p), "utf8").slice(0, 20000); // a big file must not eat the whole context
}

const TOOLS = [
  {
    name: "list_files",
    description:
      "List the files and folders in a directory inside the working folder. Use it to see what is where before reading files.",
    input_schema: {
      type: "object",
      properties: { path: { type: "string", description: "Path relative to the working folder, for example '.' or 'src'" } },
      required: ["path"],
    },
  },
  {
    name: "read_file",
    description: "Read a text file inside the working folder (the first 20,000 characters).",
    input_schema: {
      type: "object",
      properties: { path: { type: "string", description: "Path to the file, relative to the working folder" } },
      required: ["path"],
    },
  },
];
const RUN = { list_files: listFiles, read_file: readFile };

const client = new Anthropic();
const messages = [{ role: "user", content: question }];

let done = false;
for (let turn = 1; turn <= MAX_TURNS && !done; turn++) {
  const response = await client.beta.messages.create({
    model: MODEL,
    max_tokens: 16000,
    system: `You are exploring the folder “${path.basename(ROOT)}”. Answer briefly, based on the files you have read.`,
    tools: TOOLS,
    messages,
    // if the model refuses under the safety rules, the server repeats the request on another model
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
  });
  console.log(`\n— request ${turn}: ${response.usage.input_tokens} input tokens, stop_reason=${response.stop_reason}`);

  // the model reply goes into the history whole, with all its blocks, not just the text
  messages.push({ role: "assistant", content: response.content });

  if (response.stop_reason === "tool_use") {
    const results = [];
    for (const block of response.content) {
      if (block.type !== "tool_use") continue;
      console.log(`  → ${block.name} ${JSON.stringify(block.input)}`);
      try {
        const out = RUN[block.name](block.input);
        results.push({ type: "tool_result", tool_use_id: block.id, content: out });
        console.log(`  ← ${out.length} chars`);
      } catch (e) {
        // the error goes to the model: let it try another way
        results.push({ type: "tool_result", tool_use_id: block.id, content: `Error: ${e.message}`, is_error: true });
        console.log(`  ← error: ${e.message}`);
      }
    }
    // all results of one step go back as one message of role user
    messages.push({ role: "user", content: results });
    continue;
  }

  // pause_turn only happens with server tools (web_search and the like): send the history
  // again without a new user message, and the server continues. There are none here, but the loop is ready.
  if (response.stop_reason === "pause_turn") continue;

  // end_turn, max_tokens, model_context_window_exceeded, refusal, stop_sequence: the loop is over
  const text = response.content.filter((b) => b.type === "text").map((b) => b.text).join("");
  console.log("\n" + (text || "(no text in the reply)"));
  if (["max_tokens", "model_context_window_exceeded"].includes(response.stop_reason)) {
    console.log(`[reply cut short: ${response.stop_reason}]`);
  } else if (response.stop_reason === "refusal") {
    console.log("[the model refused to answer, and so did the fallback model]");
  }
  done = true;
}
if (!done) console.log(`\nStopped: reached the limit of ${MAX_TURNS} requests.`);
