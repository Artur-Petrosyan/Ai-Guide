// Example 17 (parallel agents with a cross-check). Two kinds of one-shot requests:
// - submit_findings: a reviewer of one file. The "model" applies the checklist rules to the numbered file in the
//   prompt, and on purpose adds one plausible but wrong finding: "division by zero" on a line that divides by a
//   non-zero constant. That is what the cross-check is for;
// - a verifier of one claim (structured outputs with a verdict field; the older forced submit_verdict tool still works). It
//   looks at the claimed line itself and confirms only what the code shows.

const crypto = require("node:crypto");

const asBlocks = (c) => (typeof c === "string" ? [{ type: "text", text: c }] : c || []);
const textOf = (c) => asBlocks(c).filter((b) => b.type === "text").map((b) => b.text).join("\n");
const forced = (name, input) => ({ stop: "tool_use", content: [{ type: "tool_use", id: `toolu_mock_${crypto.randomBytes(6).toString("hex")}`, name, input }] });
const json = (value) => ({ stop: "end_turn", content: [{ type: "text", text: JSON.stringify(value) }] }); // structured outputs
const schemaProps = (body) => Object.keys((((body.output_config || {}).format || {}).schema || {}).properties || {});

const FLOAT = /float\(|= 0\.0\b|TAX_RATE = 0\.|"price": \d+\.\d+/;
const lines = (text) => text.split("\n").map((l) => l.match(/^(\d+)\t(.*)$/)).filter(Boolean).map(([, n, code]) => ({ n: Number(n), code }));

function reviewer(prompt) {
  const code = lines(prompt);
  const findings = [];
  const first = (rx) => code.find((l) => rx.test(l.code));
  const f = first(FLOAT);
  if (f) findings.push({ line: f.n, claim: "money in float: 0.1 * 3 gives 0.30000000000000004; use Decimal or integer cents", severity: "high" });
  const r = first(/round\(/);
  if (r) findings.push({ line: r.n, claim: "round() on a float: round(2.675, 2) gives 2.67; round once, with Decimal", severity: "medium" });
  const pct = first(/def \w+\(.*percent/);
  if (pct && !code.some((l) => /raise|if .*percent/.test(l.code)))
    findings.push({ line: pct.n, claim: "the discount percent is not range-checked: at 150% the total goes negative", severity: "medium" });
  const div = first(/ \/ \d/);
  if (div) findings.push({ line: div.n, claim: "possible division by zero", severity: "high" }); // the deliberate mistake
  return forced("submit_findings", { findings });
}

function verifier(prompt, answer) {
  const claim = (prompt.match(/^Claim: line (\d+) — (.*)$/m) || []);
  const n = Number(claim[1]);
  const text = claim[2] || "";
  const code = lines(prompt);
  const line = (code.find((l) => l.n === n) || { code: "" }).code;
  const verdict = (ok, reason) => answer({ verdict: ok ? "confirmed" : "rejected", reason });
  if (/division by zero/.test(text)) {
    const d = line.match(/\/\s*(\d+(?:\.\d+)?)/);
    return d && Number(d[1]) !== 0 ? verdict(false, `line ${n} divides by the constant ${d[1]}, which is never zero`) : verdict(true, `line ${n} divides by a value that can be zero`);
  }
  if (/round\(\)/.test(text)) return verdict(/round\(/.test(line), /round\(/.test(line) ? `line ${n} rounds a float with round()` : `line ${n} has no round()`);
  if (/range-checked|percent/.test(text)) {
    const ok = /percent/.test(line) && !code.some((l) => /raise|if .*percent/.test(l.code));
    return verdict(ok, ok ? `apply_discount uses percent without any check` : `there is a check on percent`);
  }
  if (/float/.test(text)) return verdict(FLOAT.test(line), FLOAT.test(line) ? `line ${n} keeps money in a float: ${line.trim()}` : `line ${n} has no float money`);
  return verdict(false, `nothing at line ${n} shows this`);
}

// Returns a script result for a request with submit_findings or submit_verdict, or null.
function script(body) {
  if (body.model === "claude-haiku-5-5" && body.fallbacks !== undefined) return { bad: "claude-haiku-5-5 has no server-side fallback: remove fallbacks" };
  const tools = (body.tools || []).map((t) => t.name);
  const prompt = textOf(((body.messages || [])[0] || {}).content);
  if (tools.includes("submit_findings")) return reviewer(prompt);
  if (tools.includes("submit_verdict")) return verifier(prompt, (v) => forced("submit_verdict", v));
  if (schemaProps(body).includes("verdict")) return verifier(prompt, json); // the verifier on structured outputs
  return null;
}

module.exports = { script };
