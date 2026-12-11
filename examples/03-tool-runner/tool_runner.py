"""The same agent as in 01-agent-loop, but the loop is run by the SDK: tool runner.

Tool runner calls your functions when the model asks, sends the results,
keeps the message history and turns an exception into a tool_result with is_error.
You need a hand-written loop when you must ask a person before a tool call,
keep your own log, or decide whether to run a call at all.

Run:
    pip install -U anthropic
    ant auth login                 # or the environment variable ANTHROPIC_API_KEY
    python tool_runner.py "What does this project do?" "../../../../Anthropic course full agent system/part_8"
"""

import sys
from pathlib import Path

import anthropic
from anthropic import beta_tool

sys.stdout.reconfigure(encoding="utf-8")  # UTF-8 output in the Windows console and when redirected to a file

question = sys.argv[1] if len(sys.argv) > 1 else "Which files are in this folder and what do they do?"
ROOT = Path(sys.argv[2] if len(sys.argv) > 2 else ".").resolve()


def safe(path: str) -> Path:
    # An exception does not stop the agent: the runner gives its text to the model as a tool_result
    # with is_error, and the Python SDK also prints the traceback to the log (stderr).
    p = (ROOT / path).resolve()
    if p != ROOT and ROOT not in p.parents:
        raise ValueError(f"path {path!r} is outside the folder {ROOT}")
    return p


# The SDK builds the tool schema itself: from the argument types and the docstring.
@beta_tool
def list_files(path: str) -> str:
    """List the files and folders in a directory inside the working folder.

    Args:
        path: Path relative to the working folder, for example '.' or 'src'
    """
    d = safe(path)
    items = sorted(d.iterdir(), key=lambda x: (x.is_file(), x.name))[:200]
    return "\n".join(f"{x.name}/" if x.is_dir() else f"{x.name}  ({x.stat().st_size} B)" for x in items)


@beta_tool
def read_file(path: str) -> str:
    """Read a text file inside the working folder (the first 20,000 characters).

    Args:
        path: Path to the file, relative to the working folder
    """
    return safe(path).read_text(encoding="utf-8", errors="replace")[:20_000]


client = anthropic.Anthropic()
# In Python SDK 2.x the runner keeps the history on the server by default (message threads, beta):
# only new messages go in each request. thread=False sends the whole history, as in the hand-written loop.
runner = client.beta.messages.tool_runner(
    model="claude-opus-5-5",
    max_tokens=16000,
    max_iterations=10,  # request limit, like MAX_TURNS in the hand-written loop
    system=f"You are exploring the folder “{ROOT.name}”. Answer briefly, based on the files you have read.",
    tools=[list_files, read_file],
    messages=[{"role": "user", "content": question}],
    betas=["server-side-fallback-2026-07-01"],
    fallbacks="default",
)

# Iterating gives each model reply in turn; the runner calls the tools in between.
for message in runner:
    calls = [f"{b.name} {b.input}" for b in message.content if b.type == "tool_use"]
    print(f"— model reply: stop_reason={message.stop_reason}, input {message.usage.input_tokens} tokens")
    for c in calls:
        print(f"  → {c}")
    if not calls:
        print("\n" + "".join(b.text for b in message.content if b.type == "text"))
