"""Hooks in your own agent on the Claude API: rules the model can't skip.

What it shows:
- the API has no hooks: they are your code that the agent loop calls at fixed points — before a tool
  runs (PreToolUse), after it (PostToolUse) and when the model wants to finish (Stop);
- the contract of Claude Code hooks: a hook gets the event as a dict (hook_event_name, tool_name,
  tool_input, tool_response, stop_hook_active) and answers with a dict shaped like the JSON of a
  Claude Code hook: permissionDecision "deny", decision "block", systemMessage;
- matchers: three hooks for write_file only, an audit hook for every tool ("*");
- PreToolUse denies writing .env: the tool doesn't run, and the model gets the reason as an error;
- PostToolUse checks that a written .json parses: the file is already written and the hook can't
  undo that, but the reason goes next to the tool result, and the model fixes the file;
- Stop runs the release checks before the answer: a failed check sends the model back to work once;
  if it fails again, the person is warned. The loop also caps Stop continuations, like Claude Code;
- --no-hooks runs the same task without hooks: compare what is left in the folder.

Run:
  pip install -U anthropic
  ant auth login                 (or the environment variable ANTHROPIC_API_KEY)
  python hooks.py                       the default task, in a copy of the folder sample/
  python hooks.py "task"
  python hooks.py --no-hooks

Paid: claude-opus-5-5. The agent works in a temporary copy of sample/; sample/ itself stays as it is.
"""

import json
import re
import shutil
import sys
import tempfile
from pathlib import Path

import anthropic

sys.stdout.reconfigure(encoding="utf-8")  # UTF-8 output in the Windows console and when redirected to a file

HERE = Path(__file__).resolve().parent
MODEL = "claude-opus-5-5"
MAX_TURNS = 15
STOP_CAP = 8  # Stop continuations in a row; then the answer is taken as it is (the same cap as in Claude Code)

USE_HOOKS = "--no-hooks" not in sys.argv
args = [a for a in sys.argv[1:] if a != "--no-hooks"]
task = args[0] if args else "Prepare release 2.1.0: set the version to 2.1.0 and turn on the new checkout."

ROOT = Path(tempfile.mkdtemp(prefix="hooks-")).resolve()  # a fresh copy on every run
shutil.copytree(HERE / "sample", ROOT, dirs_exist_ok=True)


# ---------- tools: only inside ROOT ----------
def safe(path: str) -> Path:
    p = (ROOT / path).resolve()
    if p != ROOT and ROOT not in p.parents:
        raise ValueError(f"path {path!r} is outside the project folder")
    return p


def list_files(path: str = ".") -> str:
    files = sorted(p for p in safe(path).rglob("*") if p.is_file())
    return "\n".join(f"{p.relative_to(ROOT).as_posix()}  ({p.stat().st_size} B)" for p in files) or "(empty)"


def read_file(path: str) -> str:
    return safe(path).read_text(encoding="utf-8")


def write_file(path: str, content: str) -> str:
    p = safe(path)
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(content, encoding="utf-8")
    return f"Wrote {len(content)} characters to {path}."


def tool(name, description, props, required):
    return {"name": name, "description": description,
            "input_schema": {"type": "object", "properties": props, "required": required}}


PATH = {"type": "string", "description": "Path relative to the project folder, for example 'config/app.json'"}
TOOLS = [
    tool("list_files", "List the project's files with sizes.", {"path": PATH}, ["path"]),
    tool("read_file", "Read a text file.", {"path": PATH}, ["path"]),
    tool("write_file", "Write a text file. Replaces the whole file: send the full content.",
         {"path": PATH, "content": {"type": "string"}}, ["path", "content"]),
]
RUN = {"list_files": list_files, "read_file": read_file, "write_file": write_file}

# The system prompt says nothing about the rules: the hooks enforce them.
SYSTEM = ("You work in a project folder with the tools list_files, read_file and write_file. "
          "Do the task, then answer in one or two sentences.")


# ---------- the project's rules: hooks ----------
def relative(path: str) -> str:
    try:
        return safe(path).relative_to(ROOT).as_posix()
    except ValueError:
        return path


def protect_files(event):
    """PreToolUse, write_file: secrets and git are off limits."""
    rel = relative(event["tool_input"].get("path", ""))
    if Path(rel).name.startswith(".env") or rel.split("/")[0] == ".git":
        return {"hookSpecificOutput": {"hookEventName": "PreToolUse", "permissionDecision": "deny",
                                       "permissionDecisionReason": f"{rel} is protected: secrets stay out of reach. "
                                                                   "Settings go in config/."}}
    return None


def check_json(event):
    """PostToolUse, write_file: a .json file must parse. The file is already written: the hook can't undo that."""
    path = event["tool_input"].get("path", "")
    if event["is_error"] or not path.endswith(".json"):
        return None
    try:
        json.loads(safe(path).read_text(encoding="utf-8"))
    except json.JSONDecodeError as e:
        return {"decision": "block",
                "reason": f"{path} is not valid JSON: {e.msg} (line {e.lineno}, column {e.colno}). Fix the file."}
    return None


def audit(event):
    """PostToolUse, every tool: one log line. Hooks are for logging too, not only for rules."""
    shown = {k: v for k, v in event["tool_input"].items() if k != "content"}  # without file contents
    print(f"  [hook audit] {event['tool_name']} {json.dumps(shown, ensure_ascii=False)}")
    return None


def release_problems() -> list:
    problems = []
    for p in sorted((ROOT / "config").glob("*.json")):
        try:
            json.loads(p.read_text(encoding="utf-8"))
        except json.JSONDecodeError as e:
            problems.append(f"config/{p.name} is not valid JSON (line {e.lineno})")
    try:
        version = str(json.loads((ROOT / "config/app.json").read_text(encoding="utf-8"))["version"])
    except (OSError, ValueError, KeyError):
        return problems + ["config/app.json has no version"]
    if not re.fullmatch(r"\d+\.\d+\.\d+", version):
        problems.append(f"the version {version!r} is not X.Y.Z")
    if f"## {version}" not in (ROOT / "CHANGELOG.md").read_text(encoding="utf-8"):
        problems.append(f"CHANGELOG.md has no “## {version}” entry")
    return problems


def release_checks(event):
    """Stop: the answer counts only when the folder passes the release checks. One retry, then a warning."""
    problems = release_problems()
    if not problems:
        return None
    if event["stop_hook_active"]:  # already sent back once: don't loop, tell the person
        return {"systemMessage": "Release checks still fail: " + "; ".join(problems)}
    return {"decision": "block", "reason": "Release checks failed: " + "; ".join(problems) + ". Fix this before finishing."}


# Event → matcher groups → hooks, the same layout as "hooks" in a Claude Code settings.json
HOOKS = {
    "PreToolUse": [{"matcher": "write_file", "hooks": [protect_files]}],
    "PostToolUse": [{"matcher": "write_file", "hooks": [check_json]}, {"matcher": "*", "hooks": [audit]}],
    "Stop": [{"hooks": [release_checks]}],
}


def run_hooks(name: str, event: dict) -> list:
    """Calls the event's hooks whose matcher fits; returns their non-empty answers."""
    if not USE_HOOKS:
        return []
    event = {"hook_event_name": name, **event}
    answers = []
    for group in HOOKS.get(name, []):
        matcher = group.get("matcher", "*")
        if matcher not in ("*", "") and event.get("tool_name") not in matcher.split("|"):
            continue
        for hook in group["hooks"]:
            try:
                answer = hook(event)
            except Exception as e:  # a broken guard must not let the call through: deny (like onFailure: "block")
                print(f"  [hook {name}] {hook.__name__} failed: {e}")
                answer = ({"hookSpecificOutput": {"hookEventName": name, "permissionDecision": "deny",
                                                  "permissionDecisionReason": f"the {hook.__name__} hook failed"}}
                          if name == "PreToolUse" else None)
            if answer:
                answers.append(answer)
    return answers


def run_tool(block) -> dict:
    event = {"tool_name": block.name, "tool_input": block.input, "tool_use_id": block.id}
    for answer in run_hooks("PreToolUse", event):
        decision = answer.get("hookSpecificOutput", {})
        if decision.get("permissionDecision") == "deny":  # the tool doesn't run
            reason = decision.get("permissionDecisionReason", "denied by a hook")
            print(f"  [hook PreToolUse] {block.name} {block.input.get('path', '')}: deny — {reason}")
            return {"type": "tool_result", "tool_use_id": block.id, "is_error": True,
                    "content": f"PreToolUse hook denied this call: {reason}"}
    try:
        out, error = RUN[block.name](**block.input), False
    except Exception as e:  # the error goes to the model: let it try another way
        out, error = f"Error: {e}", True
    short = out if len(out) < 70 and "\n" not in out else f"{len(out)} chars"
    print(f"  {block.name} {block.input.get('path', '')} ← {short}")
    notes = []
    for answer in run_hooks("PostToolUse", {**event, "tool_response": out, "is_error": error}):
        if answer.get("decision") == "block":  # the tool already ran: the reason goes next to its result
            print(f"  [hook PostToolUse] {answer['reason']}")
            notes.append(f"PostToolUse hook: {answer['reason']}")
    content = "\n\n".join([out, *notes])
    return {"type": "tool_result", "tool_use_id": block.id, "content": content, **({"is_error": True} if error else {})}


client = anthropic.Anthropic()
print(f"Task: {task}\nHooks: {'on' if USE_HOOKS else 'off (--no-hooks)'}\nA copy of sample/: {ROOT}")
messages = [{"role": "user", "content": task}]
stop_hook_active = False  # True once a Stop hook has sent the model back to work
in_a_row = 0  # Stop continuations with no tool call in between
for turn in range(1, MAX_TURNS + 1):
    # if the model refuses, the server repeats the request on a fallback model (see examples/README.md)
    r = client.beta.messages.create(model=MODEL, max_tokens=16000, betas=["server-side-fallback-2026-07-01"],
                                    fallbacks="default", system=SYSTEM, tools=TOOLS, messages=messages)
    messages.append({"role": "assistant", "content": r.content})
    if r.stop_reason == "tool_use":
        in_a_row = 0
        messages.append({"role": "user", "content": [run_tool(b) for b in r.content if b.type == "tool_use"]})
        continue
    text = "".join(b.text for b in r.content if b.type == "text")
    print(f"\n[model] {text}")
    answers = run_hooks("Stop", {"stop_hook_active": stop_hook_active, "last_assistant_message": text})
    for a in answers:
        if a.get("systemMessage"):
            print(f"  [hook Stop] warning: {a['systemMessage']}")
    blocks = [a["reason"] for a in answers if a.get("decision") == "block"]
    if blocks and in_a_row < STOP_CAP:  # the model is sent back to work with the reason
        stop_hook_active, in_a_row = True, in_a_row + 1
        print(f"  [hook Stop] block: {' '.join(blocks)}")
        messages.append({"role": "user", "content": "Stop hook feedback:\n" + "\n".join(blocks)})
        continue
    break
else:
    print(f"\nStopped: {MAX_TURNS} requests without a final answer.")

# What is left in the folder: the same task with and without hooks
problems = release_problems()
env_same = (ROOT / ".env").read_bytes() == (HERE / "sample" / ".env").read_bytes()
print("\nThe folder after the run:")
print(f"  .env: {'unchanged' if env_same else 'CHANGED — the secret is gone'}")
print("  release checks: " + ("passed" if not problems else "; ".join(problems)))
