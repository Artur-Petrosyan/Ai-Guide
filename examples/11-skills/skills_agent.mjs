// Agent Skills through the Claude API: your own skill in an Anthropic container, versions and pinning a version.
//
// What it shows:
// - uploading a skill folder (SKILL.md + scripts/ + references/) to the Skills API: client.skills.create;
//   uploading the same skill again makes a new version (client.skills.versions.create);
// - container.skills in the request: the skill with a pinned version and the tool code_execution
//   (skills work only in its container);
// - progressive disclosure: Claude sees only name and description, reads SKILL.md itself when
//   the task fits, and runs the skill script: only the script output enters the context;
// - pause_turn and the same container; files from $OUTPUT_DIR are downloaded to out/;
// - deleting the skill (with all its versions).
//
// Run:
//   npm install @anthropic-ai/sdk
//   ant auth login                 (or the environment variable ANTHROPIC_API_KEY)
//   node skills_agent.mjs upload            upload csv-insights/ (again: a new version)
//   node skills_agent.mjs run               ask about orders.csv next to it
//   node skills_agent.mjs run sales.csv     your own CSV
//   node skills_agent.mjs list              your skills in the workspace
//   node skills_agent.mjs delete            delete the skill with all its versions
//
// Paid: run spends claude-opus-5-5 tokens and container time, as in example 07.
// upload, list and delete do not call the model.
// Skill is visible to the whole workspace: any key of this workspace can read, run and delete it.

import Anthropic, { toFile } from "@anthropic-ai/sdk";
import { createReadStream, existsSync, mkdirSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { basename, dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const MODEL = "claude-opus-5-5";
// As in the Skills guide. Versions 20260120 and 20260521 work too: they add a REPL
// and programmatic tool calling. No beta header needed.
const TOOL = { type: "code_execution_20250825", name: "code_execution" };
const MAX_TURNS = 5; // how many times to continue after pause_turn
const HERE = dirname(fileURLToPath(import.meta.url));
const SKILL_DIR = join(HERE, "csv-insights");
const STATE = join(HERE, ".skill.json"); // id skill and the pinned version (not code: in .gitignore)

const client = new Anthropic(); // the SDK finds the key or the `ant auth login` sign-in itself

// All files of the skill folder, with paths such as csv-insights/scripts/summarize.py (as files_from_dir in Python).
async function skillFiles(dir = SKILL_DIR) {
  const files = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== "__pycache__" && entry.name !== "node_modules") files.push(...(await skillFiles(full)));
      continue;
    }
    const name = relative(dirname(SKILL_DIR), full).split("\\").join("/"); // the API takes forward slashes only
    files.push(await toFile(readFileSync(full), name));
  }
  return files;
}

const loadState = () => (existsSync(STATE) ? JSON.parse(readFileSync(STATE, "utf8")) : null);
const saveState = (state) => writeFileSync(STATE, JSON.stringify(state, null, 2) + "\n");

async function upload() {
  let state = loadState();
  const files = await skillFiles();
  console.log(`Files of the skill: ${files.map((f) => f.name).join(", ")}`);
  if (state) { // skill exists: a new version is a full snapshot of the folder, not a diff
    const version = await client.skills.versions.create(state.skill_id, { files });
    state.version = version.id;
    console.log(`New version ${version.id} skill ${version.name}: ${version.description.slice(0, 80)}…`);
  } else {
    const skill = await client.skills.create({ files, display_name: "CSV insights (AI Handbook example)" });
    state = { skill_id: skill.id, version: skill.latest_version_id };
    console.log(`Created skill ${skill.id} “${skill.display_name}”, version ${skill.latest_version_id}`);
  }
  saveState(state); // run takes exactly this version, not "latest"
  console.log(`Pinned version ${state.version} (file ${basename(STATE)})`);
}

// What Claude runs: a bash command or a file action.
function showCall(block) {
  const i = block.input ?? {};
  const what = block.name === "bash_code_execution" ? i.command : `${i.command} ${i.path}`;
  console.log(`  ▶ ${block.name}: ${String(what ?? "").trim().split("\n")[0].slice(0, 110)}`);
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

async function run(csvPath) {
  const state = loadState();
  if (!state) throw new Error("Upload the skill: node skills_agent.mjs upload");
  if (!existsSync(csvPath)) throw new Error(`No file: ${csvPath}`);

  const uploaded = await client.files.upload({ file: createReadStream(csvPath), expires_in_seconds: 3600 });
  console.log(`Uploaded ${uploaded.filename}: ${uploaded.size_bytes} bytes, ${uploaded.id}`);
  // The question does not say “skill”: Claude picks it itself, by its description
  const messages = [{
    role: "user",
    content: [
      { type: "text", text: "The orders are attached. Who leads in revenue, and how does it change by month? I need a report." },
      { type: "container_upload", file_id: uploaded.id },
    ],
  }];
  // A pinned version: a new upload does not change the behavior until you switch the version yourself
  const container = { skills: [{ type: "custom", skill_id: state.skill_id, version: state.version }] };

  const fileIds = [];
  let response;
  try {
    let turn = 0;
    for (; turn < MAX_TURNS; turn++) {
      response = await client.beta.messages.create({
        model: MODEL,
        max_tokens: 8000,
        messages,
        tools: [TOOL],
        container,
        // a fallback model on the server: if the model refuses, the API repeats the request on another one
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
      });
      if (response.container) {
        container.id = response.container.id; // the same container: the same files
        if (turn === 0 && response.container.skills?.length) {
          const loaded = response.container.skills.map((s) => `${s.skill_id}@${s.version}`).join(", ");
          console.log(`In container ${response.container.id}: ${loaded}`);
        }
      }
      for (const b of response.content) {
        if (b.type === "server_tool_use") showCall(b);
        else if (b.type.endsWith("_tool_result")) showResult(b, fileIds);
        else if (b.type === "text" && b.text.trim()) console.log(`\n${b.text.trim()}\n`);
      }
      if (response.stop_reason !== "pause_turn") break;
      console.log(`  … pause_turn, continuing (${turn + 1})`);
      messages.push({ role: "assistant", content: response.content });
    }
    if (turn === MAX_TURNS) console.log(`Stopped: ${MAX_TURNS} continuations in a row.`);
    if (response.stop_reason === "max_tokens") console.log("Reply cut short: max_tokens.");
    console.log(`stop_reason: ${response.stop_reason}`);

    const outDir = join(HERE, "out");
    for (const fid of fileIds) {
      const meta = await client.files.retrieveMetadata(fid);
      mkdirSync(outDir, { recursive: true });
      const target = join(outDir, basename(meta.filename)); // the name only: no foreign folders in the path
      const file = await client.files.download(fid);
      await writeFile(target, Buffer.from(await file.arrayBuffer()));
      await client.files.delete(fid);
      console.log(`Downloaded ${target} (${meta.size_bytes} bytes)`);
    }
    if (!fileIds.length) console.log("No files in $OUTPUT_DIR: Claude did not save any.");
  } finally {
    await client.files.delete(uploaded.id);
    console.log(`Deleted ${uploaded.id}`);
  }
}

async function listSkills() {
  const state = loadState() ?? {};
  let found = false;
  for await (const s of client.skills.list({ source: "custom" })) { // without source, the ready-made ones too from Anthropic
    found = true;
    const mark = s.id === state.skill_id ? "  ← this example" : "";
    console.log(`${s.id}  ${s.display_name}  latest version ${s.latest_version_id}${mark}`);
  }
  if (!found) console.log("No custom skills in the workspace.");
}

async function remove() {
  const state = loadState();
  if (!state) throw new Error(`Nothing to delete: no file ${basename(STATE)}`);
  await client.skills.delete(state.skill_id); // deletes the skill and all its versions
  unlinkSync(STATE);
  console.log(`Deleted ${state.skill_id} with all its versions`);
}

const [command, arg] = process.argv.slice(2);
try {
  if (command === "upload") await upload();
  else if (command === "run") await run(arg ?? join(HERE, "orders.csv"));
  else if (command === "list") await listSkills();
  else if (command === "delete") await remove();
  else {
    console.error("Commands: upload | run [file.csv] | list | delete");
    process.exitCode = 1;
  }
} catch (e) {
  console.error(e instanceof Anthropic.APIError ? `API error ${e.status}: ${e.message}` : e.message);
  process.exitCode = 1;
}
