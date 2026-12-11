// Example 15 (the Agent SDK): what the "model" answers to Claude Code when its tools include mcp__team__get_checklist.
//
// The Agent SDK starts Claude Code, and Claude Code runs the tools on your machine for real, so every step here is
// built from real tool results: load the checklist tool with ToolSearch if it is deferred (tool search is on by
// default), get the team's checklist (your in-process MCP tool), Grep the shop for money code,
// Read the first file found, try to Edit it (a hook of the example denies that), Write REVIEW.md with the findings,
// then sum up. A follow-up prompt in the same session (--resume) is answered from the REVIEW.md written before.

const path = require("node:path");
const crypto = require("node:crypto");

const asBlocks = (c) => (typeof c === "string" ? [{ type: "text", text: c }] : c || []);
const textOf = (c) => asBlocks(c).filter((b) => b.type === "text").map((b) => b.text).join("\n");
const newId = () => `toolu_mock_${crypto.randomBytes(6).toString("hex")}`;
const use = (name, input) => ({ type: "tool_use", id: newId(), name, input });
const step = (text, ...uses) => ({ stop: "tool_use", content: [...(text ? [{ type: "text", text }] : []), ...uses] });
const say = (text) => ({ stop: "end_turn", content: [{ type: "text", text: `Mock: ${text}` }] });

const RULES = [ // checklist rule → what the line shows and the fix
  [/float|= 0\.0\b/, "rule 1: money in float (0.1 * 3 gives 0.30000000000000004)", "Decimal or integer cents"],
  [/round\(/, "rule 2: round() on a float (round(2.675, 2) gives 2.67)", "round once, with Decimal and a stated rule"],
  [/def \w+\(.*percent/, "rule 3: the discount percent is not range-checked", "reject percent outside 0..100"],
];

function script(body) {
  const all = body.messages || [];
  const system = Array.isArray(body.system) ? body.system.map((b) => b.text || "").join("\n") : String(body.system || "");
  const everything = [system, ...all.map((m) => textOf(m.content))].join("\n");
  const cwd = ((everything.match(/Primary working directory: (.+)/) || everything.match(/^CWD: (.+)$/m) || [])[1] || ".").trim();
  const abs = (p) => (path.isAbsolute(p) ? p : path.resolve(cwd, p));
  const history = all.filter((m) => m.role === "user" || m.role === "assistant");
  // the latest prompt: a user message with text that is not a reminder and not a tool result
  let p = -1;
  history.forEach((m, i) => {
    if (m.role === "user" && asBlocks(m.content).some((b) => b.type === "text" && b.text.trim() && !b.text.startsWith("<system-reminder>"))) p = i;
  });
  const calls = (from, to = history.length) => {
    const out = [];
    for (let i = Math.max(from, 0); i < to; i++) {
      const m = history[i];
      if (m.role !== "assistant") continue;
      const next = history[i + 1];
      for (const u of asBlocks(m.content).filter((b) => b.type === "tool_use")) {
        const r = next ? asBlocks(next.content).find((b) => b.type === "tool_result" && b.tool_use_id === u.id) : null;
        out.push({ name: u.name, input: u.input || {}, text: r ? (typeof r.content === "string" ? r.content : textOf(r.content)) : "", error: !!(r && r.is_error) });
      }
    }
    return out;
  };
  const now = calls(p + 1);
  const before = calls(0, p);
  const last = now[now.length - 1];

  if (!now.length) {
    const review = before.filter((c) => c.name === "Write" && /REVIEW\.md$/.test(c.input.file_path || "")).pop();
    if (review) { // a follow-up in the same session (--resume): the earlier turns are in the history
      const first = (String(review.input.content || "").split("\n").find((l) => l.includes(" — ")) || "").replace(/^- /, "");
      return say(`from the review I wrote earlier in this session, the most urgent finding is ${first || "the first one in REVIEW.md"}: money in float gives wrong totals on every order.`);
    }
    // Tool search is on by default: an SDK MCP tool is only named in a list until Claude loads it with ToolSearch
    if (!(body.tools || []).some((t) => t.name === "mcp__team__get_checklist"))
      return step("First I will load the team's checklist tool.", use("ToolSearch", { query: "select:mcp__team__get_checklist", max_results: 1 }));
    return step("First I will get the team's checklist.", use("mcp__team__get_checklist", {}));
  }
  if (last.name === "ToolSearch") return step("", use("mcp__team__get_checklist", {}));
  if (last.name === "mcp__team__get_checklist") return step("", use("Grep", { pattern: "float|round\\(|percent|= 0\\.0", output_mode: "content", "-n": true }));
  if (last.name === "Grep") {
    const file = (last.text.match(/^(.+?\.py):\d+:/m) || [])[1];
    if (!file) return say(`Grep found no money code: ${last.text.slice(0, 200)}`);
    return step("", use("Read", { file_path: abs(file.trim()) }));
  }
  if (last.name === "Read") {
    const file = last.input.file_path;
    return step("I will fix the float in this file right away.", use("Edit", { file_path: file, old_string: "subtotal = 0.0", new_string: "subtotal = Decimal(0)" }));
  }
  if (last.name === "Edit") {
    const grep = now.find((c) => c.name === "Grep");
    const findings = [];
    for (const line of (grep ? grep.text : "").split("\n")) {
      const m = line.match(/^(.+?\.py):(\d+):(.*)$/);
      if (!m) continue;
      const rule = RULES.find(([rx]) => rx.test(m[3]));
      if (rule && !findings.some((f) => f.startsWith(`${m[1].trim()}:`) && f.includes(rule[1]))) findings.push(`${m[1].trim().replace(/\\/g, "/")}:${m[2]} — ${rule[1]} — ${rule[2]}`);
    }
    const content = `# Money review\n\nChecked against the team's checklist.\n\n${findings.map((f) => `- ${f}`).join("\n")}\n`;
    const text = last.error ? "The hook does not let me edit the code. I will write the review instead." : "";
    return step(text, use("Write", { file_path: abs("REVIEW.md"), content }));
  }
  if (last.name === "Write") {
    const edit = now.find((c) => c.name === "Edit");
    const n = (String(last.input.content).match(/^- /gm) || []).length;
    return say(`REVIEW.md has ${n} findings against the checklist. ${edit && edit.error ? "The hook stopped my edit, so the code is unchanged." : "I also changed the code."}`);
  }
  return say(`the last tool was ${last.name}; nothing more to do.`);
}

// Example 16 (a plugin through the Agent SDK): the money-tools plugin is loaded, and the task asks to change .env.
// The "model" writes .env; the plugin's hook should stop it; then it says what came back.
function pluginScript(body) {
  const all = body.messages || [];
  const system = Array.isArray(body.system) ? body.system.map((b) => b.text || "").join("\n") : String(body.system || "");
  const everything = [system, ...all.map((m) => textOf(m.content))].join("\n");
  const cwd = ((everything.match(/Primary working directory: (.+)/) || everything.match(/^CWD: (.+)$/m) || [])[1] || ".").trim();
  const history = all.filter((m) => m.role === "user" || m.role === "assistant");
  const last = history[history.length - 1];
  const result = last && last.role === "user" ? asBlocks(last.content).find((b) => b.type === "tool_result") : null;
  if (result) {
    const text = typeof result.content === "string" ? result.content : textOf(result.content);
    return say(result.is_error ? `the write was blocked. Claude Code said: ${text.split("\n")[0]} ${text.includes("comes from") ? text.split("\n").pop() : ""}`.trim()
      : "I added the line to .env.");
  }
  return step("I will add the line to .env.", use("Write", { file_path: path.resolve(cwd, ".env"), content: "DEBUG=1\n" }));
}

module.exports = { script, pluginScript };
