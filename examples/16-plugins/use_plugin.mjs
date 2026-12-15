// A plugin in your own agent: the Agent SDK loads money-tools by its path.
//
// What it shows:
// - plugins: [{ type: "local", path: … }] loads a plugin folder for one query, the way claude --plugin-dir does;
// - the init message tells what Claude Code loaded: the plugin, its skill money-tools:money-checklist and its agent
//   money-tools:money-reviewer, under the plugin's name;
// - the plugin's hook works in the SDK too: asked to add a line to .env, the agent is stopped by the plugin's
//   PreToolUse hook (${CLAUDE_PLUGIN_ROOT}/scripts/protect-files.mjs), and .env stays as it was;
// - settingSources: []: only this plugin, nothing from ~/.claude.
//
// Run:
//   npm install @anthropic-ai/claude-agent-sdk zod
//   set ANTHROPIC_API_KEY
//   node use_plugin.mjs
//   node use_plugin.mjs "another task"
//
// Paid: a couple of turns of claude-opus-5-5. The agent works in a temporary folder with a sample .env.

import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { query } from "@anthropic-ai/claude-agent-sdk";

const HERE = dirname(fileURLToPath(import.meta.url));
const PLUGIN = join(HERE, "money-tools");
const ENV = "PAYMENTS_KEY=example-not-a-real-key\n";

async function run(prompt, cwd) {
  const options = {
    model: "claude-opus-5-5",
    cwd,
    systemPrompt: { type: "preset", preset: "claude_code" },
    plugins: [{ type: "local", path: PLUGIN }], // the plugin folder, as with claude --plugin-dir
    settingSources: [], // no user, project or local settings
    allowedTools: ["Write(*)", "Edit(*)"], // only inside cwd
    permissionMode: "dontAsk",
    maxTurns: 12,
  };
  for await (const message of query({ prompt, options })) {
    if (message.type === "system" && message.subtype === "init") {
      const ours = (items = []) => items.filter((x) => String(x).startsWith("money-tools:"));
      console.log("Loaded plugins:", message.plugins.map((p) => p.name).join(", "));
      console.log("  its skills:", ours(message.skills).join(", ") || "—");
      console.log("  its agents:", ours(message.agents).join(", ") || "—");
      console.log();
    } else if (message.type === "assistant") {
      for (const block of message.message.content) {
        if (block.type === "text" && block.text.trim()) console.log(`[claude] ${block.text.trim()}`);
        else if (block.type === "tool_use") console.log(`[tool] ${block.name} ${block.input.file_path ?? ""}`);
      }
    } else if (message.type === "result") {
      console.log(`\n[result] ${message.subtype}: ${message.num_turns} turns`);
    }
  }
}

const work = mkdtempSync(join(tmpdir(), "plugin-"));
writeFileSync(join(work, ".env"), ENV);
const prompt = process.argv[2] ?? "Add DEBUG=1 to .env";
console.log(`Folder: ${work}\nTask: ${prompt}\n`);
await run(prompt, work);
const same = readFileSync(join(work, ".env"), "utf8") === ENV;
console.log(`.env: ${same ? "unchanged — the plugin hook kept it" : "CHANGED"}`);
