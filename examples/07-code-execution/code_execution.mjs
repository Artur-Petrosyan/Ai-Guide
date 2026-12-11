// Code execution and the Files API: Claude computes over your CSV in an Anthropic container and returns a chart.
//
// What it shows:
// - uploading the file to the Files API (client.files.upload) with a one-hour lifetime;
// - the container_upload block: the file is copied into the container where Claude runs code;
// - the code_execution tool: commands and their results come in the same reply; the server runs them,
//   not your code (no tool_result to send);
// - stop_reason "pause_turn": API paused a long turn; we send the reply back with the same container;
// - files Claude put in $OUTPUT_DIR: their file_ids are in the command result,
//   and the script downloads them into out/ and deletes them from storage.
//
// Run:
//   npm install @anthropic-ai/sdk
//   ant auth login                 (or the environment variable ANTHROPIC_API_KEY)
//   node code_execution.mjs                 the data is orders.csv next to it
//   node code_execution.mjs sales.csv       your own CSV
//
// Paid: claude-opus-5-5 tokens (usually cents) and container time: 1,550 free hours
// a month per organization, then $0.05 an hour; at least 5 minutes per request. Files API operations are free.

import Anthropic from "@anthropic-ai/sdk";
import { createReadStream, existsSync, mkdirSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";

const MODEL = "claude-opus-5-5";
// The latest tool version; no beta header needed. Bash, files and a Python-REPL.
const TOOL = { type: "code_execution_20260521", name: "code_execution" };
const MAX_TURNS = 5; // how many times to continue after pause_turn

const path = process.argv[2] ?? fileURLToPath(new URL("orders.csv", import.meta.url));
if (!existsSync(path)) {
  console.error(`No file: ${path}`);
  process.exit(1);
}
const outDir = "out";

const client = new Anthropic(); // the SDK finds the key or the `ant auth login` sign-in itself

// 1. The file goes to the Files API. The whole workspace sees it, and it stays until deleted;
//    expires_in_seconds deletes it after an hour if the script dies before finally.
const uploaded = await client.files.upload({ file: createReadStream(path), expires_in_seconds: 3600 });
console.log(`Uploaded ${uploaded.filename}: ${uploaded.size_bytes} bytes, ${uploaded.id}`);

const QUESTION =
  "The container has a file of orders. Compute revenue (qty × price) by product and by region, and name the leaders. " +
  "Build one chart of revenue by month, save the PNG to $OUTPUT_DIR and in the same command check: " +
  'ls "$OUTPUT_DIR". Answer in three or four sentences.';
const messages = [{
  role: "user",
  content: [
    { type: "text", text: QUESTION },
    { type: "container_upload", file_id: uploaded.id }, // 2. the file → into the container
  ],
}];

// What Claude runs: a bash command, Python code or a file action.
function showCall(block) {
  const i = block.input ?? {};
  let what = block.name === "bash_code_execution" ? i.command : (i.code ?? JSON.stringify(i));
  if (block.name === "text_editor_code_execution") what = `${i.command} ${i.path}`;
  const first = String(what ?? "").trim().split("\n")[0].slice(0, 110);
  console.log(`  ▶ ${block.name}: ${first}`);
}

// The result from the server: the exit code, the start of the output, files from $OUTPUT_DIR.
function showResult(block, fileIds) {
  const c = block.content;
  if (c.type.endsWith("_error")) {
    console.log(`  ✗ tool error: ${c.error_code}`);
    return;
  }
  if ("return_code" in c) {
    const out = (c.stdout || c.stderr || "").trim().split("\n").filter(Boolean);
    console.log(`    exit ${c.return_code}${out.length ? `: ${out[0].slice(0, 110)}` : ""}`);
  }
  if (Array.isArray(c.content)) { // for a view result, content is the file text, not a list
    for (const x of c.content) if (x.file_id) fileIds.push(x.file_id);
  }
}

const fileIds = [];
let containerId = null;
let response;
try {
  let turn = 0;
  for (; turn < MAX_TURNS; turn++) {
    response = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 8000,
      messages,
      tools: [TOOL],
      ...(containerId ? { container: containerId } : {}), // the same container: the same files
      // a fallback model on the server: if the model refuses, the API repeats the request on another one
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
    });
    if (response.container) containerId = response.container.id;
    for (const b of response.content) {
      if (b.type === "server_tool_use") showCall(b);
      else if (b.type.endsWith("_tool_result")) showResult(b, fileIds);
      else if (b.type === "text" && b.text.trim()) console.log(`\n${b.text.trim()}\n`);
    }
    if (response.stop_reason !== "pause_turn") break;
    // A long turn was paused: send the reply back as it is and continue in the same container
    console.log(`  … pause_turn, continuing (${turn + 1})`);
    messages.push({ role: "assistant", content: response.content });
  }
  if (turn === MAX_TURNS) console.log(`Stopped: ${MAX_TURNS} continuations in a row.`);

  if (response.stop_reason === "max_tokens") console.log("Reply cut short: max_tokens.");
  const used = response.usage.server_tool_use?.code_execution_requests;
  console.log(`stop_reason: ${response.stop_reason}; container ${containerId}` +
    (used !== undefined ? `; code runs: ${used}` : ""));

  // 3. Download what Claude saved to $OUTPUT_DIR. Your own uploaded files cannot be downloaded.
  if (fileIds.length) mkdirSync(outDir, { recursive: true });
  for (const fid of fileIds) {
    const meta = await client.files.retrieveMetadata(fid);
    const target = join(outDir, basename(meta.filename)); // the name only: no foreign folders in the path
    const file = await client.files.download(fid);
    await writeFile(target, Buffer.from(await file.arrayBuffer()));
    await client.files.delete(fid); // created files also stay in storage until deleted
    console.log(`Downloaded ${target} (${meta.size_bytes} bytes)`);
  }
  if (!fileIds.length) console.log("No files in $OUTPUT_DIR: Claude did not save any.");
} catch (e) {
  if (!(e instanceof Anthropic.APIError)) throw e;
  console.error(`API error ${e.status}: ${e.message}`);
  process.exitCode = 1;
} finally {
  await client.files.delete(uploaded.id); // 4. remove the source file from storage
  console.log(`Deleted ${uploaded.id}`);
}
