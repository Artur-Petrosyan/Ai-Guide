// PreToolUse hook for Write|Edit: .env files and .git are off limits.
// Exit 2 blocks the call, and Claude gets stderr as the reason. Exit 0 with no output means "no decision":
// the normal permission flow goes on. If this script crashes, onFailure: "block" in settings.json blocks the call.
import { readFileSync } from "node:fs";

// replace() drops a BOM: Windows PowerShell adds one when you pipe JSON in by hand
const input = JSON.parse(readFileSync(0, "utf8").replace(/^\uFEFF/, ""));
const file = String(input.tool_input?.file_path ?? "").replaceAll("\\", "/"); // on Windows the path arrives with backslashes
const name = file.split("/").pop();

if (name.startsWith(".env") || file.includes("/.git/")) {
  console.error(`Blocked: ${name} is protected, secrets stay out of reach. Put settings in config/ instead.`);
  process.exit(2);
}
