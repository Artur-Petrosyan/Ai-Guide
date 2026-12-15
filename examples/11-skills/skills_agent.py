"""Agent Skills through the Claude API: your own skill in an Anthropic container, versions and pinning a version.

What it shows:
- uploading a skill folder (SKILL.md + scripts/ + references/) to the Skills API: client.skills.create;
  uploading the same skill again makes a new version (client.skills.versions.create);
- container.skills in the request: the skill with a pinned version and the tool code_execution
  (skills work only in its container);
- progressive disclosure: Claude sees only name and description, reads SKILL.md itself when
  the task fits, and runs the skill script: only the script output enters the context;
- pause_turn and the same container; files from $OUTPUT_DIR are downloaded to out/;
- deleting the skill (with all its versions).

Run:
  pip install -U anthropic
  ant auth login                 (or the environment variable ANTHROPIC_API_KEY)
  python skills_agent.py upload            upload csv-insights/ (again: a new version)
  python skills_agent.py run               ask about orders.csv next to it
  python skills_agent.py run sales.csv     your own CSV
  python skills_agent.py list              your skills in the workspace
  python skills_agent.py delete            delete the skill with all its versions

Paid: run spends claude-opus-5-5 tokens and container time, as in example 07.
upload, list and delete do not call the model.
Skill is visible to the whole workspace: any key of this workspace can read, run and delete it.
"""

import json
import sys
from pathlib import Path

import anthropic
from anthropic.lib import files_from_dir

sys.stdout.reconfigure(encoding="utf-8")  # so that UTF-8 text prints in the console of Windows
sys.stderr.reconfigure(encoding="utf-8")

MODEL = "claude-opus-5-5"
# As in the Skills guide. Versions 20260120 and 20260521 work too: they add a REPL
# and programmatic tool calling. No beta header needed.
TOOL = {"type": "code_execution_20250825", "name": "code_execution"}
MAX_TURNS = 5  # how many times to continue after pause_turn
HERE = Path(__file__).parent
SKILL_DIR = HERE / "csv-insights"
STATE = HERE / ".skill.json"  # id skill and the pinned version (not code: in .gitignore)

client = anthropic.Anthropic()  # the SDK finds the key or the `ant auth login` sign-in itself


def skill_files() -> list:
    """All files of the skill folder, with paths such as csv-insights/scripts/summarize.py.
    files_from_dir takes everything, so we drop the service folders."""
    return [f for f in files_from_dir(SKILL_DIR) if "__pycache__" not in f[0]]


def load_state():
    return json.loads(STATE.read_text(encoding="utf-8")) if STATE.is_file() else None


def save_state(state: dict) -> None:
    STATE.write_text(json.dumps(state, indent=2) + "\n", encoding="utf-8")


def upload() -> None:
    state = load_state()
    files = skill_files()
    print("Files of the skill: " + ", ".join(name for name, _ in files))
    if state:  # skill exists: a new version is a full snapshot of the folder, not a diff
        version = client.skills.versions.create(state["skill_id"], files=files)
        state["version"] = version.id
        print(f"New version {version.id} skill {version.name}: {version.description[:80]}…")
    else:
        skill = client.skills.create(files=files, display_name="CSV insights (AI Handbook example)")
        state = {"skill_id": skill.id, "version": skill.latest_version_id}
        print(f"Created skill {skill.id} “{skill.display_name}”, version {skill.latest_version_id}")
    save_state(state)  # run takes exactly this version, not "latest"
    print(f"Pinned version {state['version']} (file {STATE.name})")


def show_call(block) -> None:
    """What Claude runs: a bash command or a file action."""
    i = block.input
    what = i.get("command") if block.name == "bash_code_execution" else f"{i.get('command')} {i.get('path')}"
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


def run(csv_path: Path) -> None:
    state = load_state()
    if not state:
        sys.exit("Upload the skill: python skills_agent.py upload")
    if not csv_path.is_file():
        sys.exit(f"No file: {csv_path}")

    uploaded = client.files.upload(file=csv_path, expires_in_seconds=3600)
    print(f"Uploaded {uploaded.filename}: {uploaded.size_bytes} bytes, {uploaded.id}")
    # The question does not say “skill”: Claude picks it itself, by its description
    messages = [{"role": "user", "content": [
        {"type": "text", "text": "The orders are attached. Who leads in revenue, and how does it change by month? I need a report."},
        {"type": "container_upload", "file_id": uploaded.id},
    ]}]
    # A pinned version: a new upload does not change the behavior until you switch the version yourself
    container = {"skills": [{"type": "custom", "skill_id": state["skill_id"], "version": state["version"]}]}

    file_ids = []
    try:
        for turn in range(MAX_TURNS):
            response = client.beta.messages.create(
                model=MODEL,
                max_tokens=8000,
                messages=messages,
                tools=[TOOL],
                container=container,
                # a fallback model on the server: if the model refuses, the API repeats the request on another one
                betas=["server-side-fallback-2026-07-01"],
                fallbacks="default",
            )
            if response.container:
                container["id"] = response.container.id  # the same container: the same files
                if turn == 0 and getattr(response.container, "skills", None):
                    loaded = ", ".join(f"{s.skill_id}@{s.version}" for s in response.container.skills)
                    print(f"In container {response.container.id}: {loaded}")
            for b in response.content:
                if b.type == "server_tool_use":
                    show_call(b)
                elif b.type.endswith("_tool_result"):
                    show_result(b, file_ids)
                elif b.type == "text" and b.text.strip():
                    print(f"\n{b.text.strip()}\n")
            if response.stop_reason != "pause_turn":
                break
            print(f"  … pause_turn, continuing ({turn + 1})")
            messages.append({"role": "assistant", "content": response.content})
        else:
            print(f"Stopped: {MAX_TURNS} continuations in a row.")
        if response.stop_reason == "max_tokens":
            print("Reply cut short: max_tokens.")
        print(f"stop_reason: {response.stop_reason}")

        out_dir = HERE / "out"
        for fid in file_ids:
            meta = client.files.retrieve_metadata(fid)
            out_dir.mkdir(exist_ok=True)
            target = out_dir / Path(meta.filename).name  # the name only: no foreign folders in the path
            client.files.download(fid).write_to_file(target)
            client.files.delete(fid)
            print(f"Downloaded {target} ({meta.size_bytes} bytes)")
        if not file_ids:
            print("No files in $OUTPUT_DIR: Claude did not save any.")
    finally:
        client.files.delete(uploaded.id)
        print(f"Deleted {uploaded.id}")


def list_skills() -> None:
    state = load_state() or {}
    found = False
    for s in client.skills.list(source="custom"):  # your own only; without source, the ready-made ones too from Anthropic
        found = True
        mark = "  ← this example" if s.id == state.get("skill_id") else ""
        print(f"{s.id}  {s.display_name}  latest version {s.latest_version_id}{mark}")
    if not found:
        print("No custom skills in the workspace.")


def delete() -> None:
    state = load_state()
    if not state:
        sys.exit(f"Nothing to delete: no file {STATE.name}")
    client.skills.delete(state["skill_id"])  # deletes the skill and all its versions
    STATE.unlink()
    print(f"Deleted {state['skill_id']} with all its versions")


if __name__ == "__main__":
    command = sys.argv[1] if len(sys.argv) > 1 else ""
    try:
        if command == "upload":
            upload()
        elif command == "run":
            run(Path(sys.argv[2]) if len(sys.argv) > 2 else HERE / "orders.csv")
        elif command == "list":
            list_skills()
        elif command == "delete":
            delete()
        else:
            sys.exit(__doc__.split("Run:")[1].split("Paid")[0].rstrip())
    except anthropic.APIStatusError as e:
        sys.exit(f"API error {e.status_code}: {e.message}")
