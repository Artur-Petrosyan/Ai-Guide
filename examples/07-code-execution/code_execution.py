"""Code execution and the Files API: Claude computes over your CSV in an Anthropic container and returns a chart.

What it shows:
- uploading the file to the Files API (client.files.upload) with a one-hour lifetime;
- the container_upload block: the file is copied into the container where Claude runs code;
- the code_execution tool: commands and their results come in the same reply; the server runs them,
  not your code (no tool_result to send);
- stop_reason "pause_turn": API paused a long turn; we send the reply back with the same container;
- files Claude put in $OUTPUT_DIR: their file_ids are in the command result,
  and the script downloads them into out/ and deletes them from storage.

Run:
  pip install -U anthropic
  ant auth login                 (or the environment variable ANTHROPIC_API_KEY)
  python code_execution.py                 the data is orders.csv next to it
  python code_execution.py sales.csv       your own CSV

Paid: claude-opus-5-5 tokens (usually cents) and container time: 1,550 free hours
a month per organization, then $0.05 an hour; at least 5 minutes per request. Files API operations are free.
"""

import sys
from pathlib import Path

import anthropic

sys.stdout.reconfigure(encoding="utf-8")  # so that UTF-8 text prints in the console of Windows
sys.stderr.reconfigure(encoding="utf-8")

MODEL = "claude-opus-5-5"
# The latest tool version; no beta header needed. Bash, files and a Python-REPL.
TOOL = {"type": "code_execution_20260521", "name": "code_execution"}
MAX_TURNS = 5  # how many times to continue after pause_turn

path = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).with_name("orders.csv")
if not path.is_file():
    sys.exit(f"No file: {path}")
out_dir = Path("out")

client = anthropic.Anthropic()  # the SDK finds the key or the `ant auth login` sign-in itself

# 1. The file goes to the Files API. The whole workspace sees it, and it stays until deleted;
#    expires_in_seconds deletes it after an hour if the script dies before finally.
uploaded = client.files.upload(file=path, expires_in_seconds=3600)
print(f"Uploaded {uploaded.filename}: {uploaded.size_bytes} bytes, {uploaded.id}")

QUESTION = (
    "The container has a file of orders. Compute revenue (qty × price) by product and by region, and name the leaders. "
    "Build one chart of revenue by month, save the PNG to $OUTPUT_DIR and in the same command check: "
    'ls "$OUTPUT_DIR". Answer in three or four sentences.'
)
messages = [{"role": "user", "content": [
    {"type": "text", "text": QUESTION},
    {"type": "container_upload", "file_id": uploaded.id},  # 2. the file → into the container
]}]


def show_call(block) -> None:
    """What Claude runs: a bash command, Python code or a file action."""
    i = block.input
    what = i.get("command") if block.name == "bash_code_execution" else i.get("code") or i
    if block.name == "text_editor_code_execution":
        what = f"{i.get('command')} {i.get('path')}"
    first = str(what).strip().splitlines()[0][:110] if str(what).strip() else ""
    print(f"  ▶ {block.name}: {first}")


def show_result(block, file_ids: list) -> None:
    """The result from the server: the exit code, the start of the output, files from $OUTPUT_DIR."""
    c = block.content
    if c.type.endswith("_error"):
        print(f"  ✗ tool error: {c.error_code}")
        return
    if hasattr(c, "return_code"):
        out = (getattr(c, "stdout", "") or c.stderr or "").strip().splitlines()
        print(f"    exit {c.return_code}" + (f": {out[0][:110]}" if out else ""))
    items = getattr(c, "content", None)
    if isinstance(items, list):  # for a view result, content is the file text, not a list
        file_ids += [x.file_id for x in items if getattr(x, "file_id", None)]


file_ids = []
container_id = None
try:
    for turn in range(MAX_TURNS):
        extra = {"container": container_id} if container_id else {}  # the same container: the same files
        response = client.beta.messages.create(
            model=MODEL,
            max_tokens=8000,
            messages=messages,
            tools=[TOOL],
            # a fallback model on the server: if the model refuses, the API repeats the request on another one
            betas=["server-side-fallback-2026-07-01"],
            fallbacks="default",
            **extra,
        )
        if response.container:
            container_id = response.container.id
        for b in response.content:
            if b.type == "server_tool_use":
                show_call(b)
            elif b.type.endswith("_tool_result"):
                show_result(b, file_ids)
            elif b.type == "text" and b.text.strip():
                print(f"\n{b.text.strip()}\n")
        if response.stop_reason != "pause_turn":
            break
        # A long turn was paused: send the reply back as it is and continue in the same container
        print(f"  … pause_turn, continuing ({turn + 1})")
        messages.append({"role": "assistant", "content": response.content})
    else:
        print(f"Stopped: {MAX_TURNS} continuations in a row.")

    if response.stop_reason == "max_tokens":
        print("Reply cut short: max_tokens.")
    used = getattr(response.usage.server_tool_use, "code_execution_requests", None)
    print(f"stop_reason: {response.stop_reason}; container {container_id}"
          + (f"; code runs: {used}" if used is not None else ""))

    # 3. Download what Claude saved to $OUTPUT_DIR. Your own uploaded files cannot be downloaded.
    if file_ids:
        out_dir.mkdir(exist_ok=True)
    for fid in file_ids:
        meta = client.files.retrieve_metadata(fid)
        target = out_dir / Path(meta.filename).name  # the name only: no foreign folders in the path
        client.files.download(fid).write_to_file(target)
        client.files.delete(fid)  # created files also stay in storage until deleted
        print(f"Downloaded {target} ({meta.size_bytes} bytes)")
    if not file_ids:
        print("No files in $OUTPUT_DIR: Claude did not save any.")
except anthropic.APIStatusError as e:
    sys.exit(f"API error {e.status_code}: {e.message}")
finally:
    client.files.delete(uploaded.id)  # 4. remove the source file from storage
    print(f"Deleted {uploaded.id}")
