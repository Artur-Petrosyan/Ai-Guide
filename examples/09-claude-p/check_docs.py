"""Checking docstrings with Claude Code without a dialog (claude -p): a step for CI or pre-commit.

What it shows:
- claude -p: Claude Code run from a script, the answer goes to stdout;
- --bare: do not load the project CLAUDE.md, hooks, skills and MCP servers, only what the flags pass;
- --output-format json and --json-schema: the result, by the schema, in the field structured_output;
- --tools Read and --permission-mode dontAsk: Claude can only read; everything else is denied;
- --max-turns and --max-budget-usd: a ceiling on turns and spending;
- an exit code for CI: 0 means no issues, 1 means issues found, 2 means the check did not run.

Run (needs Claude Code: https://code.claude.com/docs/en/quickstart):
  python check_docs.py                       check sample/tools.py
  python check_docs.py path/to/file.py       check your own file
  python check_docs.py --no-bare             without --bare (see below)

With --bare, Claude Code does not use your subscription sign-in or read the keychain: it needs an API
key in the environment variable ANTHROPIC_API_KEY (a key from Claude Console). With --no-bare the script works
with your usual sign-in, but Claude Code loads the CLAUDE.md, hooks and MCP servers of the project,
where the checked file lives.

Paid: tokens of the default model; the ceiling for one run is set by --max-budget-usd (0.50 $).
Without spending, the code is checked against the mock ../mock-api (see README).
"""

import json
import os
import shutil
import subprocess
import sys
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8")  # so that UTF-8 text prints in the console of Windows
sys.stderr.reconfigure(encoding="utf-8")

HERE = Path(__file__).resolve().parent

# The result schema: Claude Code turns it into a StructuredOutput tool and checks the answer against it
SCHEMA = {
    "type": "object",
    "properties": {
        "ok": {"type": "boolean"},
        "problems": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {"line": {"type": "integer"}, "issue": {"type": "string"}},
                "required": ["line", "issue"],
            },
        },
    },
    "required": ["ok", "problems"],
}


def run_claude(claude: str, target: Path, bare: bool) -> subprocess.CompletedProcess:
    prompt = (
        f"Check the docstring of every function in {target.name} against the standard in the system prompt. "
        "Return ok=true if there are no issues; otherwise list the issues with the line number where the function is declared."
    )
    cmd = [
        claude, *(["--bare"] if bare else []),
        "-p", prompt,  # the prompt right after -p: list flags (--tools) must not swallow it
        "--output-format", "json",
        "--json-schema", json.dumps(SCHEMA),
        "--append-system-prompt-file", str(HERE / "DOCS_STANDARD.md"),
        "--tools", "Read",
        "--permission-mode", "dontAsk",
        "--max-turns", "6",
        "--max-budget-usd", "0.50",
        "--no-session-persistence",
    ]
    # cwd — the folder of the file: it becomes the Claude Code working folder, and reading inside it is allowed.
    # stdin is closed: otherwise claude -p waits 3 seconds for input and prints a warning.
    return subprocess.run(
        cmd, cwd=target.parent, stdin=subprocess.DEVNULL, capture_output=True, text=True, encoding="utf-8", timeout=600
    )


def main(argv: list[str]) -> int:
    bare = "--no-bare" not in argv
    args = [a for a in argv if a != "--no-bare"]
    target = Path(args[0]).resolve() if args else HERE / "sample" / "tools.py"
    if not target.is_file():
        print(f"No file: {target}", file=sys.stderr)
        return 2
    claude = os.environ.get("CLAUDE_BIN") or shutil.which("claude")
    if not claude:
        print("claude not found in PATH. Install Claude Code or give the path in CLAUDE_BIN.", file=sys.stderr)
        return 2

    try:
        proc = run_claude(claude, target, bare)
    except subprocess.TimeoutExpired:
        print("Claude Code did not finish within 10 minutes.", file=sys.stderr)
        return 2
    except OSError as e:  # for example, CLAUDE_BIN points to a file that does not exist
        print(f"Could not start {claude}: {e}", file=sys.stderr)
        return 2
    try:
        data = json.loads(proc.stdout)
    except json.JSONDecodeError:
        # a wrong flag: an error in stderr before the run even starts
        print(f"Claude Code returned something other than JSON (exit {proc.returncode}):\n{(proc.stderr or proc.stdout)[-2000:]}", file=sys.stderr)
        return 2

    cost = data.get("total_cost_usd") or 0
    # subtype is “success” even on an API error, so we also look at is_error
    if data.get("is_error") or data.get("subtype") != "success":
        print(f"The check did not run ({data.get('subtype')}, exit {proc.returncode}): {data.get('result')}", file=sys.stderr)
        return 2
    verdict = data.get("structured_output")
    if verdict is None:  # the field is missing if Claude gave no answer by the schema (for example, it refused)
        print(f"No structured_output. Reply: {data.get('result')}", file=sys.stderr)
        return 2

    for p in verdict["problems"]:
        print(f"{target.name}:{p['line']}: {p['issue']}")
    status = "no issues" if verdict["ok"] else f"issues: {len(verdict['problems'])}"
    print(f"Result: {status}. Turns: {data.get('num_turns')}, estimated cost: ${cost:.4f}")
    return 0 if verdict["ok"] else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
