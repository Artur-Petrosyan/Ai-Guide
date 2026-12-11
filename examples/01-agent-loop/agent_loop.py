"""A minimal agent: a model + two tools + a loop.

The agent explores a folder: it decides which files to list and read,
until it can answer the question. The tools only read, change nothing
and never leave the given folder.

Run:
    pip install -U anthropic
    ant auth login                 # or the environment variable ANTHROPIC_API_KEY
    python agent_loop.py "What does this project do?" "../../../../Anthropic course full agent system/part_8"
"""

import json
import sys
from pathlib import Path

import anthropic

sys.stdout.reconfigure(encoding="utf-8")  # UTF-8 output in the Windows console and when redirected to a file

MODEL = "claude-opus-5-5"
MAX_TURNS = 10  # stop condition: the agent must not spin forever

question = sys.argv[1] if len(sys.argv) > 1 else "Which files are in this folder and what do they do?"
ROOT = Path(sys.argv[2] if len(sys.argv) > 2 else ".").resolve()


def safe(path: str) -> Path:
    """A path inside ROOT. Anything that leads outside is refused."""
    p = (ROOT / path).resolve()
    if p != ROOT and ROOT not in p.parents:
        raise ValueError(f"path {path!r} is outside the folder {ROOT}")
    return p


def list_files(path: str = ".") -> str:
    d = safe(path)
    items = sorted(d.iterdir(), key=lambda x: (x.is_file(), x.name))[:200]
    return "\n".join(f"{x.name}/" if x.is_dir() else f"{x.name}  ({x.stat().st_size} B)" for x in items)


def read_file(path: str) -> str:
    text = safe(path).read_text(encoding="utf-8", errors="replace")
    return text[:20_000]  # a big file must not eat the whole context


TOOLS = [
    {
        "name": "list_files",
        "description": "List the files and folders in a directory inside the working folder. "
        "Use it to see what is where before reading files.",
        "input_schema": {
            "type": "object",
            "properties": {
                "path": {"type": "string", "description": "Path relative to the working folder, for example '.' or 'src'"}
            },
            "required": ["path"],
        },
    },
    {
        "name": "read_file",
        "description": "Read a text file inside the working folder (the first 20,000 characters).",
        "input_schema": {
            "type": "object",
            "properties": {"path": {"type": "string", "description": "Path to the file, relative to the working folder"}},
            "required": ["path"],
        },
    },
]
RUN = {"list_files": list_files, "read_file": read_file}

client = anthropic.Anthropic()
messages = [{"role": "user", "content": question}]

for turn in range(1, MAX_TURNS + 1):
    response = client.beta.messages.create(
        model=MODEL,
        max_tokens=16000,
        system=f"You are exploring the folder “{ROOT.name}”. Answer briefly, based on the files you have read.",
        tools=TOOLS,
        messages=messages,
        # if the model refuses under the safety rules, the server repeats the request on another model
        betas=["server-side-fallback-2026-07-01"],
        fallbacks="default",
    )
    print(f"\n— request {turn}: {response.usage.input_tokens} input tokens, stop_reason={response.stop_reason}")

    # the model reply goes into the history whole, with all its blocks, not just the text
    messages.append({"role": "assistant", "content": response.content})

    if response.stop_reason == "tool_use":
        results = []
        for block in response.content:
            if block.type != "tool_use":
                continue
            print(f"  → {block.name} {json.dumps(block.input, ensure_ascii=False)}")
            try:
                out = RUN[block.name](**block.input)
                results.append({"type": "tool_result", "tool_use_id": block.id, "content": out})
                print(f"  ← {len(out)} chars")
            except Exception as e:  # the error goes to the model: let it try another way
                results.append({"type": "tool_result", "tool_use_id": block.id, "content": f"Error: {e}", "is_error": True})
                print(f"  ← error: {e}")
        # all results of one step go back as one message of role user
        messages.append({"role": "user", "content": results})
        continue

    if response.stop_reason == "pause_turn":
        # pause_turn only happens with server tools (web_search and the like): send the history
        # again without a new user message, and the server continues. There are none here, but the loop is ready.
        continue

    # end_turn, max_tokens, model_context_window_exceeded, refusal, stop_sequence: the loop is over
    text = "".join(b.text for b in response.content if b.type == "text")
    print("\n" + (text or "(no text in the reply)"))
    if response.stop_reason in ("max_tokens", "model_context_window_exceeded"):
        print(f"[reply cut short: {response.stop_reason}]")
    elif response.stop_reason == "refusal":
        print("[the model refused to answer, and so did the fallback model]")
    break
else:
    print(f"\nStopped: reached the limit of {MAX_TURNS} requests.")
