// npm run check:tracked — fails when .gitignore hides a file of src/, server/ or scripts/ that the build needs.
// Only the build's own output (src/generated/) and caches may be ignored there. A rule meant for the server
// database, `data/`, once also matched src/**/model/data/, and a fresh clone could not build.
import { execFileSync } from "node:child_process";

const ALLOWED = [/^src\/generated\//, /(^|\/)node_modules\//, /(^|\/)__pycache__\//, /\.log$/];

const out = execFileSync("git", ["ls-files", "--others", "--ignored", "--exclude-standard", "--", "src", "server", "scripts"], {
  encoding: "utf8",
});
const hidden = out.split("\n").filter(Boolean).filter((f) => !ALLOWED.some((r) => r.test(f)));

if (hidden.length) {
  console.error(`.gitignore hides ${hidden.length} file(s) the build may need:`);
  for (const f of hidden) console.error(`  ${f}`);
  console.error("Narrow the rule (for example `/data/` instead of `data/`) and add the files.");
  process.exit(1);
}
console.log("no file of src/, server/ or scripts/ is hidden by .gitignore");
