"""The Agent SDK: Claude Code's agent loop and tools as a library in your own Python program.

What it shows:
- query() runs Claude Code's loop in a process on your machine: the built-in tools (Glob, Grep, Read, Edit, Write)
  work on your files, in the folder given as cwd (a temporary copy of sample/);
- a custom tool in an in-process MCP server: @tool and create_sdk_mcp_server. Claude sees it as
  mcp__team__get_checklist; it returns the team's money-handling checklist from "your system";
- permissions: allowed_tools approves what's needed, Bash and the web are taken away, permission_mode "dontAsk"
  denies any other call that would need approval; setting_sources=[] leaves out user, project and local settings;
- the system prompt: the claude_code preset plus our role (without it the SDK uses a minimal prompt that leaves out
  the preset's safety instructions);
- a hook as a Python function: PreToolUse on Write|Edit lets the agent write only REVIEW.md, so it reviews the code
  but can't change it;
- the messages: AssistantMessage (text and tool calls), ResultMessage with session_id, num_turns, total_cost_usd
  (a client-side estimate) and usage; --resume continues the same session with a follow-up question.

Run:
  pip install -U claude-agent-sdk        (it bundles the Claude Code binary)
  set ANTHROPIC_API_KEY                  (the SDK reads only the environment; claude.ai login is not for SDK products)
  python agent_sdk.py                    review the copy of sample/ and write REVIEW.md
  python agent_sdk.py --resume <session_id> <folder> "a follow-up question"

Paid: claude-opus-5-5, a few turns; max_turns and max_budget_usd cap a run.
"""

import asyncio
import json
import shutil
import sys
import tempfile
from pathlib import Path

from claude_agent_sdk import (AssistantMessage, ClaudeAgentOptions, HookMatcher, ResultMessage, TextBlock,
                              ToolUseBlock, create_sdk_mcp_server, query, tool)

sys.stdout.reconfigure(encoding="utf-8")  # UTF-8 output in the Windows console and when redirected to a file

HERE = Path(__file__).resolve().parent
MODEL = "claude-opus-5-5"
CHECKLIST = """Money-handling checklist of the team:
1. Amounts are Decimal or integer cents, never float.
2. Rounding is explicit, in one place, with a stated rule.
3. Percentages and discounts are checked for a valid range.
4. Every money function has a test."""


@tool("get_checklist", "Returns the team's checklist for reviewing code that handles money. Call it before a review: "
      "the rules are not in the code. Takes no arguments.", {})
async def get_checklist(args):
    return {"content": [{"type": "text", "text": CHECKLIST}]}


TEAM = create_sdk_mcp_server(name="team", version="1.0.0", tools=[get_checklist])


async def only_review_md(input_data, tool_use_id, context):
    """PreToolUse hook for Write|Edit: the agent may write REVIEW.md and nothing else."""
    path = str(input_data["tool_input"].get("file_path", "")).replace("\\", "/")
    if path.split("/")[-1] == "REVIEW.md":
        return {}  # no decision: the normal permission flow goes on
    print(f"  [hook] deny {input_data['tool_name']} {path.split('/')[-1]}")
    return {"hookSpecificOutput": {"hookEventName": "PreToolUse", "permissionDecision": "deny",
                                   "permissionDecisionReason": "This agent reviews code: it may write only REVIEW.md."}}


def options(cwd: Path, resume: str | None = None) -> ClaudeAgentOptions:
    return ClaudeAgentOptions(
        model=MODEL,
        cwd=str(cwd),
        system_prompt={"type": "preset", "preset": "claude_code",
                       "append": "You review Python code that handles money. Get the team's checklist first, check the "
                                 "code against it and write the findings to REVIEW.md as path:line — problem — fix."},
        mcp_servers={"team": TEAM},
        # approves edits inside cwd; a bare "Write" would approve any path. Reads inside cwd need no approval
        allowed_tools=["Edit(*)", "Write(*)", "mcp__team__get_checklist"],
        disallowed_tools=["Bash", "WebFetch", "WebSearch"],  # a bare name removes the tool from Claude's context
        settings=json.dumps({"permissions": {"blockReadsOutsideWorkingDirectories": True,  # the file tools can't leave cwd
                                             "blockWritesOutsideWorkingDirectories": True}}),
        permission_mode="dontAsk",  # a call that would need approval is denied without asking
        setting_sources=[],  # no user, project or local settings
        hooks={"PreToolUse": [HookMatcher(matcher="Write|Edit", hooks=[only_review_md])]},
        max_turns=20,
        max_budget_usd=0.50,
        resume=resume,
    )


async def run(prompt: str, cwd: Path, resume: str | None = None) -> None:
    async for message in query(prompt=prompt, options=options(cwd, resume)):
        if isinstance(message, AssistantMessage):
            for block in message.content:
                if isinstance(block, TextBlock) and block.text.strip():
                    print(f"[claude] {block.text.strip()}")
                elif isinstance(block, ToolUseBlock):
                    shown = {k: v for k, v in block.input.items() if k not in ("content", "old_string", "new_string")}
                    print(f"[tool] {block.name} {shown}")
        elif isinstance(message, ResultMessage):
            cost = f"${message.total_cost_usd:.4f}" if message.total_cost_usd is not None else "?"
            usage = message.usage or {}
            print(f"\n[result] {message.subtype}: {message.num_turns} turns, {usage.get('input_tokens', '?')} input and "
                  f"{usage.get('output_tokens', '?')} output tokens, about {cost} (a client-side estimate)")
            print(f"Session: {message.session_id}")


def main() -> None:
    args = sys.argv[1:]
    if args[:1] == ["--resume"] and len(args) >= 4:
        session_id, folder, question = args[1], Path(args[2]), args[3]
        asyncio.run(run(question, folder, resume=session_id))
        return
    work = Path(tempfile.mkdtemp(prefix="agent-sdk-"))  # the agent works on a copy; sample/ stays as it is
    shutil.copytree(HERE / "sample", work, dirs_exist_ok=True)
    print(f"Folder: {work}\n")
    asyncio.run(run("Review the money handling in shop/ and write REVIEW.md.", work))
    review = work / "REVIEW.md"
    findings = [l for l in review.read_text(encoding="utf-8").splitlines() if l.startswith("- ")] if review.exists() else []
    print(f"\nREVIEW.md: {f'written, {len(findings)} findings' if review.exists() else 'not written'}")
    print(f"To ask a follow-up in the same session: python agent_sdk.py --resume <session_id> \"{work}\" \"question\"")


if __name__ == "__main__":
    main()
