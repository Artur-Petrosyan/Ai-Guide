// An agent with memory between runs: the Claude API memory tool and your own handler.
//
// Memory tool — an Anthropic tool: the model knows its description and schema, while the file operations
// (view, create, str_replace, insert, delete, rename) are carried out by your app. The model
// sees the path /memories, and the handler decides where it really leads. Here each
// user has their own folder: /memories → memory/<user>/ next to the script.
//
// The handler checks every path itself: the model (or text it has read) cannot
// get out of the user folder. This is the duty of the app, not the API.
//
// The JS SDK has a ready-made BetaLocalFilesystemMemoryTool (@anthropic-ai/sdk/tools/memory/node);
// a handler of your own is for your own storage: a database, the cloud, encryption.
//
// Run:
//   npm install @anthropic-ai/sdk
//   ant auth login                 (or the environment variable ANTHROPIC_API_KEY)
//   node memory_agent.mjs "Remember: the client demo is on Wednesday at 15:00"
//   node memory_agent.mjs "When is the client demo?"
//   node memory_agent.mjs "What do you remember?" --user anna     (anna has her own memory)

import Anthropic from "@anthropic-ai/sdk";
import { betaMemoryTool } from "@anthropic-ai/sdk/helpers/beta/memory";
import { ToolError } from "@anthropic-ai/sdk/lib/tools/ToolError";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const MAX_FILE_CHARS = 20_000; // a size limit for one memory file: memory must not grow forever
const HIDDEN = ["node_modules"];

const human = (n) => (n < 1024 ? `${n}B` : n < 1024 * 1024 ? `${(n / 1024).toFixed(1)}K` : `${(n / 1024 / 1024).toFixed(1)}M`);
const numbered = (lines, start = 1) => lines.map((l, i) => `${String(i + start).padStart(6)}\t${l}`).join("\n");
const splitLines = (text) => {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  if (lines.length && lines[lines.length - 1] === "") lines.pop(); // the newline at the end of the file is not a separate line
  return lines;
};
const sizeOf = (p) =>
  fs.statSync(p).isFile() ? fs.statSync(p).size : fs.readdirSync(p).reduce((s, n) => s + sizeOf(path.join(p, n)), 0);

// Memory in a folder on disk. Reply strings as in the docs of the memory tool;
// an error is a ToolError: the runner gives its text to the model as a tool_result with is_error.
function folderMemory(folder) {
  fs.mkdirSync(folder, { recursive: true });
  const root = fs.realpathSync(folder);

  // The main guard: every path from the model must stay inside root.
  function real(p) {
    if (p !== "/memories" && !p.startsWith("/memories/")) throw new ToolError(`Error: Path must start with /memories, got: ${p}`);
    if (p.includes("%")) throw new ToolError(`Error: Path ${p} contains encoded characters`); // %2e%2e%2f is refused, not decoded
    let full = path.resolve(root, p.slice("/memories".length).replace(/^[/\\]+/, ""));
    // A link inside the folder can lead outside: we check the real path of the deepest existing ancestor.
    let probe = full;
    while (!fs.existsSync(probe)) probe = path.dirname(probe);
    const realProbe = fs.realpathSync(probe);
    full = path.join(realProbe, path.relative(probe, full));
    const rel = path.relative(root, full);
    if (rel.startsWith("..") || path.isAbsolute(rel)) throw new ToolError(`Error: Path ${p} would escape /memories directory`);
    return full;
  }
  const toMemoryPath = (full) => {
    const rel = path.relative(root, full).split(path.sep).join("/");
    return rel ? `/memories/${rel}` : "/memories";
  };
  function read(full, p) {
    if (!fs.existsSync(full) || !fs.statSync(full).isFile())
      throw new ToolError(`Error: The path ${p} does not exist. Please provide a valid path.`);
    return splitLines(fs.readFileSync(full, "utf8"));
  }
  function write(full, lines) {
    const text = lines.join("\n") + "\n";
    if (text.length > MAX_FILE_CHARS)
      throw new ToolError(`Error: the file would be ${text.length} characters, the limit is ${MAX_FILE_CHARS}. ` +
        "Keep memory files short: merge or delete old notes.");
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, text, "utf8");
  }
  function listing(dir, depth, rows) {
    for (const name of fs.readdirSync(dir).sort()) {
      if (name.startsWith(".") || HIDDEN.includes(name)) continue;
      const full = path.join(dir, name);
      rows.push(`${human(sizeOf(full))}\t${toMemoryPath(full)}`);
      if (depth < 2 && fs.statSync(full).isDirectory()) listing(full, depth + 1, rows);
    }
    return rows;
  }

  return {
    view({ path: p, view_range }) {
      const full = real(p);
      if (fs.existsSync(full) && fs.statSync(full).isDirectory()) {
        const rows = listing(full, 1, [`${human(sizeOf(full))}\t${p}`]);
        return `Here're the files and directories up to 2 levels deep in ${p}, excluding hidden items and node_modules:\n${rows.join("\n")}`;
      }
      if (!fs.existsSync(full)) throw new ToolError(`The path ${p} does not exist. Please provide a valid path.`);
      let lines = read(full, p);
      let start = 1;
      if (view_range) {
        const [first, last] = view_range;
        start = Math.max(first, 1);
        lines = lines.slice(start - 1, last === -1 ? undefined : last);
      }
      return `Here's the content of ${p} with line numbers:\n${numbered(lines, start)}`;
    },
    create({ path: p, file_text }) {
      const full = real(p);
      if (full === root || fs.existsSync(full)) throw new ToolError(`Error: File ${p} already exists`);
      write(full, splitLines(file_text));
      return `File created successfully at: ${p}`;
    },
    str_replace({ path: p, old_str, new_str = "" }) {
      const full = real(p);
      const text = read(full, p).join("\n");
      const count = text.split(old_str).length - 1;
      if (count === 0) throw new ToolError(`No replacement was performed, old_str \`${old_str}\` did not appear verbatim in ${p}.`);
      if (count > 1) {
        const first = old_str.split("\n")[0];
        const hits = text.split("\n").flatMap((l, i) => (l.includes(first) ? [i + 1] : []));
        throw new ToolError(`No replacement was performed. Multiple occurrences of old_str \`${old_str}\` in lines: ${hits.join(", ")}. Please ensure it is unique`);
      }
      const at = text.slice(0, text.indexOf(old_str)).split("\n").length - 1; // the line (from 0) where the replacement starts
      const lines = splitLines(text.replace(old_str, () => new_str) + "\n");
      write(full, lines);
      const lo = Math.max(at - 2, 0);
      const hi = Math.min(at + new_str.split("\n").length + 2, lines.length);
      return `The memory file has been edited.\n${numbered(lines.slice(lo, hi), lo + 1)}`;
    },
    insert({ path: p, insert_line: n, insert_text }) {
      const full = real(p);
      if (!fs.existsSync(full) || !fs.statSync(full).isFile()) throw new ToolError(`Error: The path ${p} does not exist`);
      const lines = read(full, p);
      if (n < 0 || n > lines.length)
        throw new ToolError(`Error: Invalid \`insert_line\` parameter: ${n}. It should be within the range of lines of the file: [0, ${lines.length}]`);
      write(full, [...lines.slice(0, n), ...splitLines(insert_text), ...lines.slice(n)]);
      return `The file ${p} has been edited.`;
    },
    delete({ path: p }) {
      const full = real(p);
      if (full === root) throw new ToolError("Error: Cannot delete the /memories directory itself");
      if (!fs.existsSync(full)) throw new ToolError(`Error: The path ${p} does not exist`);
      fs.rmSync(full, { recursive: true });
      return `Successfully deleted ${p}`;
    },
    rename({ old_path, new_path }) {
      const src = real(old_path);
      const dst = real(new_path);
      if (src === root) throw new ToolError("Error: Cannot rename the /memories directory itself");
      if (!fs.existsSync(src)) throw new ToolError(`Error: The path ${old_path} does not exist`);
      if (fs.existsSync(dst)) throw new ToolError(`Error: The destination ${new_path} already exists`);
      fs.mkdirSync(path.dirname(dst), { recursive: true });
      fs.renameSync(src, dst);
      return `Successfully renamed ${old_path} to ${new_path}`;
    },
  };
}

const args = process.argv.slice(2);
let user = "demo";
const u = args.indexOf("--user");
if (u !== -1) user = args.splice(u, 2)[1] ?? "";
// The user name becomes a folder name, so it is checked too: otherwise “../x” would lead outside memory/.
if (!/^[A-Za-z0-9_-]{1,64}$/.test(user)) {
  console.error("--user: only Latin letters, digits, _ and -, up to 64 characters");
  process.exit(1);
}
const request = args[0] ?? "What do you remember?";

const folder = path.join(path.dirname(fileURLToPath(import.meta.url)), "memory", user);
const memory = betaMemoryTool(folderMemory(folder)); // → { type: "memory_20250818", name: "memory", run }
const client = new Anthropic();
// The tool definition is the whole “config”. The API adds the “check your memory first” instruction to the system prompt itself.
const runner = client.beta.messages.toolRunner({
  model: "claude-opus-5-5",
  max_tokens: 16000,
  max_iterations: 10,
  system: "You are an assistant with memory across conversations. Answer briefly.",
  tools: [memory],
  messages: [{ role: "user", content: request }],
  betas: ["server-side-fallback-2026-07-01"],
  fallbacks: "default",
});

console.log(`User: ${user}, memory: ${folder}`);
for await (const message of runner) {
  const calls = message.content.filter((b) => b.type === "tool_use");
  for (const c of calls) {
    const { command, ...rest } = c.input;
    console.log(`  memory.${command} ${JSON.stringify(rest)}`);
  }
  if (calls.length === 0) console.log("\n" + message.content.filter((b) => b.type === "text").map((b) => b.text).join(""));
}

const files = [];
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : files.push(path.join(d, e.name))));
walk(folder);
console.log(files.length ? "\nMemory files:" : "\nNo memory files.");
for (const f of files.sort()) console.log(`  ${path.relative(folder, f).split(path.sep).join("/")}  (${fs.statSync(f).size} B)`);
