// Parallel agents with a cross-check, in your own code: the script holds the plan, the agents do the work.
//
// What it shows (the idea of Claude Code's dynamic workflows, written by hand on the Claude API):
// - the plan is code, not a model's turn-by-turn choice: list the files, run one reviewer per file, then one verifier per
//   finding, then merge. Intermediate results live in variables, not in anyone's context window;
// - fan-out: reviewers run in parallel (at most MAX_PARALLEL at once). Each is one request: the file is in the prompt,
//   and the answer comes back as data, not prose: through a forced tool (submit_findings) on Claude Haiku 5.5, and through
//   structured outputs (a JSON schema) on Claude Opus 5.5, which rejects forced tool use with a 400;
// - cross-check: every finding goes to an independent verifier that sees the file and the claim, but not the reviewer's
//   reasoning. A finding is reported only if the verifier confirms it; the rejected ones are listed with the reason;
// - a model per role: reviewers on Claude Haiku 5.5 (many, cheap), verifiers on Claude Opus 5.5 (judgement);
// - limits: MAX_PARALLEL, MAX_AGENTS for the whole run, and a failed agent becomes a gap, not a crash.
//
// Run:
//   npm install @anthropic-ai/sdk
//   ant auth login                 (or the environment variable ANTHROPIC_API_KEY)
//   node parallel_review.mjs                   reviews sample/shop
//   node parallel_review.mjs path\to\folder
//
// Paid: one Haiku request per file and one Opus request per finding; the script prints the requests and tokens.
// The script only reads files.

import { readFileSync, readdirSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import Anthropic from "@anthropic-ai/sdk";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(process.argv[2] ?? join(HERE, "sample"));
const REVIEWER_MODEL = "claude-haiku-5-5"; // many small jobs
const VERIFIER_MODEL = "claude-opus-5-5"; // fewer, harder judgements
const MAX_PARALLEL = 4; // agents at once
const MAX_AGENTS = 40; // agents per run: a spending ceiling
const RANK = { high: 0, medium: 1, low: 2 };

const CHECKLIST = "Amounts are Decimal or integer cents, never float. Rounding is explicit and in one place. " +
  "Percentages and discounts are checked for a valid range. Divisions can't divide by zero.";

const SUBMIT_FINDINGS = {
  name: "submit_findings",
  description: "Hand in the review of the file. Call it once; an empty list means no problems.",
  input_schema: { type: "object", required: ["findings"], properties: { findings: { type: "array", items: {
    type: "object", required: ["line", "claim", "severity"],
    properties: { line: { type: "integer" }, claim: { type: "string" }, severity: { type: "string", enum: ["high", "medium", "low"] } } } } } },
};
// The verifier answers through structured outputs: Opus 5.5 rejects forced tool use (tool_choice any or a named tool).
const VERDICT_SCHEMA = { type: "object", required: ["verdict", "reason"], additionalProperties: false, properties: {
  verdict: { type: "string", enum: ["confirmed", "rejected"] },
  reason: { type: "string", description: "One sentence, pointing at the code" } } };

const client = new Anthropic();
const stats = { agents: 0, requests: 0, input_tokens: 0, output_tokens: 0 };

const numbered = (path) => readFileSync(path, "utf8").split(/\r?\n/).map((line, i) => `${i + 1}\t${line}`).join("\n");

// One agent = one request whose answer comes back as data: the input of a forced tool, or JSON that matches a schema.
// null if it fails or the budget is spent.
async function agent(model, system, prompt, { tool, schema }) {
  if (stats.agents >= MAX_AGENTS) return null;
  stats.agents += 1; // JavaScript runs this part on one thread: no lock needed
  const params = { model, max_tokens: 4000, system, messages: [{ role: "user", content: prompt }],
    ...(tool ? { tools: [tool], tool_choice: { type: "tool", name: tool.name } } // Haiku 5.5 accepts a forced tool
      : { output_config: { format: { type: "json_schema", schema } } }) }; // structured outputs
  let r;
  try {
    r = model === REVIEWER_MODEL
      ? await client.messages.create(params) // Haiku 5.5 has no server-side fallback
      : await client.beta.messages.create({ ...params, betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" });
  } catch (e) { // one failed agent leaves a gap; the run goes on
    console.log(`  [agent failed] ${e.name}: ${e.message}`);
    return null;
  }
  stats.requests += 1;
  stats.input_tokens += r.usage.input_tokens;
  stats.output_tokens += r.usage.output_tokens;
  if (tool) return r.content.find((b) => b.type === "tool_use")?.input ?? null;
  try { // structured outputs give valid JSON, unless the model refused or hit max_tokens
    return JSON.parse(r.content.filter((b) => b.type === "text").map((b) => b.text).join(""));
  } catch {
    console.log(`  [agent failed] no JSON in the answer (stop_reason ${r.stop_reason})`);
    return null;
  }
}

// Runs fn over items, at most `limit` at once; results keep the order of items.
async function mapWithLimit(items, limit, fn) {
  const results = new Array(items.length);
  let next = 0;
  const worker = async () => { while (next < items.length) { const i = next++; results[i] = await fn(items[i]); } };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

async function review(path) {
  const rel = relative(ROOT, path).split(sep).join("/");
  const out = await agent(REVIEWER_MODEL,
    `You review one Python file for money-handling bugs. Checklist: ${CHECKLIST} Report each problem once, with its line number.`,
    `File: ${rel}\n\n${numbered(path)}`, { tool: SUBMIT_FINDINGS });
  const findings = (out?.findings ?? []).map((f) => ({ ...f, file: rel }));
  console.log(`[review] ${rel} → ${findings.length} findings`);
  return findings;
}

async function verify(finding) {
  const out = await agent(VERIFIER_MODEL,
    "You check one claim about one file. You did not write it and you don't trust it: confirm it only if the code at " +
    "that line shows the problem; otherwise reject it and say why.",
    `File: ${finding.file}\nClaim: line ${finding.line} — ${finding.claim}\n\n${numbered(join(ROOT, finding.file))}`, { schema: VERDICT_SCHEMA });
  const verdict = out ?? { verdict: "unverified", reason: "the verifier did not answer" };
  console.log(`[verify] ${finding.file}:${finding.line} ${finding.claim.slice(0, 50)} → ${verdict.verdict}`);
  return { ...finding, ...verdict };
}

// ---------- the plan: code, not a model ----------
const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? (e.name === "tests" ? [] : walk(join(dir, e.name))) : [join(dir, e.name)]);
const files = walk(ROOT).filter((p) => p.endsWith(".py") && !p.endsWith("__init__.py")).sort();
console.log(`Plan: ${files.length} files → a reviewer each (${REVIEWER_MODEL}), then a verifier per finding ` +
  `(${VERIFIER_MODEL}); at most ${MAX_PARALLEL} at once, at most ${MAX_AGENTS} agents.\n`);

const findings = (await mapWithLimit(files, MAX_PARALLEL, review)).flat(); // fan-out 1: one reviewer per file
console.log();
const checked = await mapWithLimit(findings, MAX_PARALLEL, verify); // fan-out 2: one verifier per finding

const confirmed = checked.filter((c) => c.verdict === "confirmed")
  .sort((a, b) => (RANK[a.severity] ?? 3) - (RANK[b.severity] ?? 3) || a.file.localeCompare(b.file) || a.line - b.line);
const rejected = checked.filter((c) => c.verdict === "rejected");
const unverified = checked.filter((c) => c.verdict === "unverified"); // no answer is not a rejection
console.log(`\nConfirmed (${confirmed.length}), most severe first:`);
for (const c of confirmed) console.log(`  ${c.severity.padEnd(6)} ${c.file}:${c.line} — ${c.claim}`);
console.log(`Rejected by the cross-check (${rejected.length}):`);
for (const c of rejected) console.log(`  ${c.file}:${c.line} — ${c.claim} (${c.reason})`);
console.log(`\nAgents: ${stats.agents} (${files.length} reviewers, ${findings.length} verifiers); requests ${stats.requests}; ` +
  `tokens: ${stats.input_tokens} in, ${stats.output_tokens} out.`);
for (const c of unverified) console.log(`Unverified: ${c.file}:${c.line} — ${c.claim} (${c.reason})`);
console.log(JSON.stringify({ confirmed: confirmed.length, rejected: rejected.length, unverified: unverified.length }));
