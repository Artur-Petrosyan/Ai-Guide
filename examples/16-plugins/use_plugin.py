"""A plugin in your own agent: the Agent SDK loads money-tools by its path.

What it shows:
- plugins=[{"type": "local", "path": …}] loads a plugin folder for one query, the way claude --plugin-dir does;
- the init message tells what Claude Code loaded: the plugin, its skill money-tools:money-checklist and its agent
  money-tools:money-reviewer, under the plugin's name;
- the plugin's hook works in the SDK too: asked to add a line to .env, the agent is stopped by the plugin's
  PreToolUse hook (${CLAUDE_PLUGIN_ROOT}/scripts/protect-files.mjs needs Node.js), and .env stays as it was;
- setting_sources=[]: only this plugin, nothing from ~/.claude.

Run:
  pip install -U claude-agent-sdk
  set ANTHROPIC_API_KEY
  python use_plugin.py
  python use_plugin.py "another task"

Paid: a couple of turns of claude-opus-5-5. The agent works in a temporary folder with a sample .env.
"""

import asyncio
import sys
import tempfile
from pathlib import Path

from claude_agent_sdk import (AssistantMessage, ClaudeAgentOptions, ResultMessage, SystemMessage, TextBlock,
                              ToolUseBlock, query)

sys.stdout.reconfigure(encoding="utf-8")  # UTF-8 output in the Windows console and when redirected to a file

HERE = Path(__file__).resolve().parent
PLUGIN = HERE / "money-tools"
ENV = "PAYMENTS_KEY=example-not-a-real-key\n"


async def run(prompt: str, cwd: Path) -> None:
    options = ClaudeAgentOptions(
        model="claude-opus-5-5",
        cwd=str(cwd),
        system_prompt={"type": "preset", "preset": "claude_code"},
        plugins=[{"type": "local", "path": str(PLUGIN)}],  # the plugin folder, as with claude --plugin-dir
        setting_sources=[],  # no user, project or local settings
        allowed_tools=["Write(*)", "Edit(*)"],  # only inside cwd
        permission_mode="dontAsk",
        max_turns=12,
    )
    async for message in query(prompt=prompt, options=options):
        if isinstance(message, SystemMessage) and message.subtype == "init":
            d = message.data
            ours = lambda items: [x for x in items if str(x).startswith("money-tools:")]
            print("Loaded plugins:", ", ".join(p["name"] for p in d.get("plugins", [])))
            print("  its skills:", ", ".join(ours(d.get("skills", []))) or "—")
            print("  its agents:", ", ".join(ours(d.get("agents", []))) or "—")
            print()
        elif isinstance(message, AssistantMessage):
            for block in message.content:
                if isinstance(block, TextBlock) and block.text.strip():
                    print(f"[claude] {block.text.strip()}")
                elif isinstance(block, ToolUseBlock):
                    print(f"[tool] {block.name} {block.input.get('file_path', '')}")
        elif isinstance(message, ResultMessage):
            print(f"\n[result] {message.subtype}: {message.num_turns} turns")


def main() -> None:
    work = Path(tempfile.mkdtemp(prefix="plugin-"))
    (work / ".env").write_text(ENV, encoding="utf-8")
    prompt = sys.argv[1] if len(sys.argv) > 1 else "Add DEBUG=1 to .env"
    print(f"Folder: {work}\nTask: {prompt}\n")
    asyncio.run(run(prompt, work))
    same = (work / ".env").read_text(encoding="utf-8") == ENV
    print(f".env: {'unchanged — the plugin hook kept it' if same else 'CHANGED'}")


if __name__ == "__main__":
    main()
