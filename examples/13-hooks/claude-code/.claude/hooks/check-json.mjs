// PostToolUse hook for Write|Edit: a .json file must parse.
// The file is already written, so the hook can't undo it. It answers with JSON on stdout and exit 0:
// decision "block" puts the reason next to the tool result, and Claude fixes the file.
import { readFileSync } from "node:fs";

const input = JSON.parse(readFileSync(0, "utf8").replace(/^\uFEFF/, "")); // without a BOM from a manual PowerShell pipe
const file = String(input.tool_input?.file_path ?? "");

if (file.endsWith(".json")) {
  try {
    JSON.parse(readFileSync(file, "utf8"));
  } catch (e) {
    console.log(JSON.stringify({ decision: "block", reason: `${file} is not valid JSON: ${e.message}. Fix the file.` }));
  }
}
