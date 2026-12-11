"""An agent with memory between runs: the Claude API memory tool and your own handler.

Memory tool — an Anthropic tool: the model knows its description and schema, while the file operations
(view, create, str_replace, insert, delete, rename) are carried out by your app. The model
sees the path /memories, and the handler decides where it really leads. Here each
user has their own folder: /memories → memory/<user>/ next to the script.

The handler checks every path itself: the model (or text it has read) cannot
get out of the user folder. This is the duty of the app, not the API.

The SDK has a ready-made BetaLocalFilesystemMemoryTool. But on Windows its Python version
(tested on anthropic 2.18.0 and 2.19.0) writes files with \\r\\n and reads the bytes as they are:
the model sees \\r at the ends of lines, and every edit adds one more \\r. A handler of your own
is also for your own storage: a database, the cloud, encryption.

Run:
    pip install -U anthropic
    ant auth login                 # or the environment variable ANTHROPIC_API_KEY
    python memory_agent.py "Remember: the client demo is on Wednesday at 15:00"
    python memory_agent.py "When is the client demo?"
    python memory_agent.py "What do you remember?" --user anna     # anna has her own memory
"""

import re
import shutil
import sys
from pathlib import Path

import anthropic
from anthropic.lib.tools import ToolError  # in SDK 2.x it is also in anthropic.tools
from anthropic.tools import BetaAbstractMemoryTool

sys.stdout.reconfigure(encoding="utf-8")  # UTF-8 output in the Windows console and when redirected to a file

MAX_FILE_CHARS = 20_000  # a size limit for one memory file: memory must not grow forever
HIDDEN = ("node_modules",)


def human(size: int) -> str:
    if size < 1024:
        return f"{size}B"
    if size < 1024 * 1024:
        return f"{size / 1024:.1f}K"
    return f"{size / 1024 / 1024:.1f}M"


def numbered(lines: list[str], start: int = 1) -> str:
    return "\n".join(f"{i:6d}\t{line}" for i, line in enumerate(lines, start))


def split_lines(text: str) -> list[str]:
    lines = text.split("\n")
    if lines and lines[-1] == "":
        lines.pop()  # the newline at the end of the file is not a separate line
    return lines


class FolderMemory(BetaAbstractMemoryTool):
    """Memory in a folder on disk. Reply strings as in the docs of the memory tool;
    an error is a ToolError: the runner gives its text to the model as a tool_result with is_error."""

    def __init__(self, folder: Path) -> None:
        super().__init__()
        self.root = folder.resolve()
        self.root.mkdir(parents=True, exist_ok=True)

    # --- the main guard: every path from the model must stay inside self.root ---
    def real(self, path: str) -> Path:
        if path != "/memories" and not path.startswith("/memories/"):
            raise ToolError(f"Error: Path must start with /memories, got: {path}")
        if "%" in path:  # encoded ../ (%2e%2e%2f) is refused outright, not decoded
            raise ToolError(f"Error: Path {path} contains encoded characters")
        full = (self.root / path[len("/memories"):].lstrip("/\\")).resolve()  # resolve() resolves links too
        if full != self.root and self.root not in full.parents:
            raise ToolError(f"Error: Path {path} would escape /memories directory")
        return full

    def read(self, full: Path, path: str) -> list[str]:
        if not full.is_file():
            raise ToolError(f"Error: The path {path} does not exist. Please provide a valid path.")
        return split_lines(full.read_text(encoding="utf-8"))

    def write(self, full: Path, lines: list[str]) -> None:
        text = "\n".join(lines) + "\n"
        if len(text) > MAX_FILE_CHARS:
            raise ToolError(f"Error: the file would be {len(text)} characters, the limit is {MAX_FILE_CHARS}. "
                            "Keep memory files short: merge or delete old notes.")
        full.parent.mkdir(parents=True, exist_ok=True)
        full.write_text(text, encoding="utf-8", newline="\n")  # newline="\n": no \r\n on Windows

    def to_memory_path(self, p: Path) -> str:
        rel = p.relative_to(self.root).as_posix()
        return "/memories" + ("/" + rel if rel != "." else "")

    def view(self, command) -> str:
        full = self.real(command.path)
        if full.is_dir():
            rows = [f"{human(sum(f.stat().st_size for f in full.rglob('*') if f.is_file()))}\t{command.path}"]
            for item in sorted(full.rglob("*")):
                rel = item.relative_to(full)
                if len(rel.parts) > 2 or any(p.startswith(".") or p in HIDDEN for p in rel.parts):
                    continue
                size = item.stat().st_size if item.is_file() else sum(f.stat().st_size for f in item.rglob("*") if f.is_file())
                rows.append(f"{human(size)}\t{self.to_memory_path(item)}")
            return (f"Here're the files and directories up to 2 levels deep in {command.path}, "
                    "excluding hidden items and node_modules:\n" + "\n".join(rows))
        if not full.is_file():
            raise ToolError(f"The path {command.path} does not exist. Please provide a valid path.")
        lines = self.read(full, command.path)
        start = 1
        if command.view_range:
            first, last = command.view_range
            start = max(first, 1)
            lines = lines[start - 1 : None if last == -1 else last]
        return f"Here's the content of {command.path} with line numbers:\n{numbered(lines, start)}"

    def create(self, command) -> str:
        full = self.real(command.path)
        if full == self.root or full.exists():
            raise ToolError(f"Error: File {command.path} already exists")
        self.write(full, split_lines(command.file_text))
        return f"File created successfully at: {command.path}"

    def str_replace(self, command) -> str:
        full = self.real(command.path)
        old, new = command.old_str, getattr(command, "new_str", None) or ""
        text = "\n".join(self.read(full, command.path))
        hits = [i + 1 for i, line in enumerate(text.split("\n")) if old.split("\n")[0] in line]
        count = text.count(old)
        if count == 0:
            raise ToolError(f"No replacement was performed, old_str `{old}` did not appear verbatim in {command.path}.")
        if count > 1:
            raise ToolError(f"No replacement was performed. Multiple occurrences of old_str `{old}` in lines: "
                            f"{', '.join(map(str, hits))}. Please ensure it is unique")
        at = text[: text.index(old)].count("\n")  # the line number (from 0) where the replacement starts
        lines = split_lines(text.replace(old, new, 1) + "\n")
        self.write(full, lines)
        lo, hi = max(at - 2, 0), min(at + new.count("\n") + 3, len(lines))
        return "The memory file has been edited.\n" + numbered(lines[lo:hi], lo + 1)

    def insert(self, command) -> str:
        full = self.real(command.path)
        if not full.is_file():
            raise ToolError(f"Error: The path {command.path} does not exist")
        lines = self.read(full, command.path)
        n = command.insert_line
        if n < 0 or n > len(lines):
            raise ToolError(f"Error: Invalid `insert_line` parameter: {n}. "
                            f"It should be within the range of lines of the file: [0, {len(lines)}]")
        self.write(full, lines[:n] + split_lines(command.insert_text) + lines[n:])
        return f"The file {command.path} has been edited."

    def delete(self, command) -> str:
        full = self.real(command.path)
        if full == self.root:
            raise ToolError("Error: Cannot delete the /memories directory itself")
        if full.is_dir():
            shutil.rmtree(full)
        elif full.is_file():
            full.unlink()
        else:
            raise ToolError(f"Error: The path {command.path} does not exist")
        return f"Successfully deleted {command.path}"

    def rename(self, command) -> str:
        src, dst = self.real(command.old_path), self.real(command.new_path)
        if src == self.root:
            raise ToolError("Error: Cannot rename the /memories directory itself")
        if not src.exists():
            raise ToolError(f"Error: The path {command.old_path} does not exist")
        if dst.exists():
            raise ToolError(f"Error: The destination {command.new_path} already exists")
        dst.parent.mkdir(parents=True, exist_ok=True)
        src.rename(dst)
        return f"Successfully renamed {command.old_path} to {command.new_path}"


def main(argv: list[str]) -> None:
    user = "demo"
    if "--user" in argv:
        i = argv.index("--user")
        user = argv[i + 1] if i + 1 < len(argv) else ""
        argv = argv[:i] + argv[i + 2 :]
    # The user name becomes a folder name, so it is checked too: otherwise “../x” would lead outside memory/.
    if not re.fullmatch(r"[A-Za-z0-9_-]{1,64}", user):
        sys.exit("--user: only Latin letters, digits, _ and -, up to 64 characters")
    request = argv[0] if argv else "What do you remember?"

    folder = Path(__file__).resolve().parent / "memory" / user
    memory = FolderMemory(folder)
    client = anthropic.Anthropic()
    # The tool definition is the whole “config”: {"type": "memory_20250818", "name": "memory"}.
    # The API adds the “check your memory first” instruction to the system prompt itself.
    runner = client.beta.messages.tool_runner(
        model="claude-opus-5-5",
        max_tokens=16000,
        max_iterations=10,
        system="You are an assistant with memory across conversations. Answer briefly.",
        tools=[memory],
        messages=[{"role": "user", "content": request}],
        betas=["server-side-fallback-2026-07-01"],
        fallbacks="default",
    )

    print(f"User: {user}, memory: {folder}")
    for message in runner:
        calls = [b for b in message.content if b.type == "tool_use"]
        for c in calls:
            args = {k: v for k, v in c.input.items() if k != "command"}
            print(f"  memory.{c.input.get('command')} {args}")
        if not calls:
            print("\n" + "".join(b.text for b in message.content if b.type == "text"))

    files = sorted(p for p in folder.rglob("*") if p.is_file())
    print("\nMemory files:" if files else "\nNo memory files.")
    for p in files:
        print(f"  {p.relative_to(folder).as_posix()}  ({p.stat().st_size} B)")


if __name__ == "__main__":
    main(sys.argv[1:])
