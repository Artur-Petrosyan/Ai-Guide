// Stop hook: Claude may finish only when the project passes the release checks.
// The first failure sends Claude back to work with the reason (decision "block").
// If the checks still fail on the next stop (stop_hook_active is true), the hook lets Claude stop
// and warns you with systemMessage instead of looping.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const input = JSON.parse(readFileSync(0, "utf8").replace(/^\uFEFF/, "")); // without a BOM from a manual PowerShell pipe
const root = process.env.CLAUDE_PROJECT_DIR ?? input.cwd;
const problems = [];

for (const name of readdirSync(join(root, "config")).filter((n) => n.endsWith(".json"))) {
  try { JSON.parse(readFileSync(join(root, "config", name), "utf8")); } catch { problems.push(`config/${name} is not valid JSON`); }
}
let version = "";
try { version = String(JSON.parse(readFileSync(join(root, "config/app.json"), "utf8")).version ?? ""); } catch {}
if (!version) problems.push("config/app.json has no version");
else if (!readFileSync(join(root, "CHANGELOG.md"), "utf8").includes(`## ${version}`)) problems.push(`CHANGELOG.md has no "## ${version}" entry`);

if (problems.length) {
  const text = problems.join("; ");
  console.log(JSON.stringify(input.stop_hook_active
    ? { systemMessage: `Release checks still fail: ${text}` }
    : { decision: "block", reason: `Release checks failed: ${text}. Fix this before finishing.` }));
}
