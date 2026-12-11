"""MCP client and Claude: the agent takes the tools of an MCP server and calls them when the model asks.

What it shows:
- Client from MCP SDK 2.x: starts the server as a child process (stdio) or connects
  by address (Streamable HTTP) and negotiates the protocol version itself (2026-07-28, and with an old
  server, the earlier handshake initialize);
- list_tools → tools for Claude: name, description and input_schema carry over as they are;
- the agent loop: tool_use → call_tool on the MCP server → tool_result; a reply with is_error
  goes to the model, and it corrects itself; a protocol error (MCPError) goes too, as is_error;
- a resource is read by the app, not the model: the list of notes goes into the system prompt;
- prompt of the server (the user picks it) becomes a message for Claude.

Run:
  pip install -U mcp anthropic
  ant auth login                     (or the environment variable ANTHROPIC_API_KEY)
  python mcp_agent.py                                the notes_server.py server next to it
  python mcp_agent.py node notes_server.mjs          the same agent with the server in JavaScript
  python mcp_agent.py http://127.0.0.1:8000/mcp      the server over HTTP (python notes_server.py --http)

Paid: several requests to claude-opus-5-5 (usually cents). The MCP server itself runs on your machine.
"""

import sys
from pathlib import Path

import anyio
import anthropic
from mcp import Client, MCPError, StdioServerParameters
from mcp.types import TextContent, TextResourceContents

sys.stdout.reconfigure(encoding="utf-8")  # so that UTF-8 text prints in the console of Windows
sys.stderr.reconfigure(encoding="utf-8")

MODEL = "claude-opus-5-5"
MAX_STEPS = 8
QUESTION = "When is the release and who owns it? Save a short summary to a new note release-summary."

# The server: an address (http...), a command from the arguments, or notes_server.py next to this file.
here = Path(__file__).parent
command = sys.argv[1:] or [sys.executable, str(here / "notes_server.py")]
if command[0].startswith(("http://", "https://")):
    server = command[0]  # an address string → Streamable HTTP
else:
    server = StdioServerParameters(command=command[0], args=command[1:])  # → a child process, stdio


def to_claude_tool(tool) -> dict:
    """An MCP tool description → a tool description for the Messages API."""
    return {"name": tool.name, "description": tool.description or "", "input_schema": tool.input_schema}


def text_of(blocks) -> str:
    """Text from the MCP blocks. Images and other types are skipped in this example."""
    return "\n".join(b.text for b in blocks if isinstance(b, TextContent))


async def run_tool(mcp: Client, block) -> dict:
    """One model call → the MCP server → a tool_result for the next request."""
    try:
        result = await mcp.call_tool(block.name, block.input)
        text, is_error = text_of(result.content) or "(empty result)", result.is_error
    except MCPError as e:
        # A protocol error: for example, the server does not know such a tool. The Python server in this
        # case answers with an is_error result, the JS server with a protocol error; the spec
        # allows both, so we catch it too.
        text, is_error = f"MCP error: {e}", True
    mark = "error" if is_error else "ok"
    print(f"  → {block.name}({block.input}) [{mark}]: {text[:100]}")
    return {"type": "tool_result", "tool_use_id": block.id, "content": text, "is_error": is_error}


async def chat(mcp: Client, claude: anthropic.AsyncAnthropic) -> None:
    print(f"Server: {mcp.server_info.name if mcp.server_info else '?'}, protocol {mcp.protocol_version}")

    # 1. The server tools → tools for Claude.
    listed = await mcp.list_tools()
    tools = [to_claude_tool(t) for t in listed.tools]
    print("Tools:", ", ".join(t["name"] for t in tools))

    # 2. The app attaches the resource: the list of notes goes into the system prompt.
    index = await mcp.read_resource("notes://index")
    index_text = "\n".join(c.text for c in index.contents if isinstance(c, TextResourceContents))
    system = f"{mcp.instructions or ''}\n\nNotes available now:\n{index_text}"

    # 3. The agent loop.
    messages = [{"role": "user", "content": QUESTION}]
    print(f"\nQuestion: {QUESTION}")
    for step in range(1, MAX_STEPS + 1):
        response = await claude.messages.create(
            model=MODEL, max_tokens=4000, system=system, tools=tools, messages=messages,
        )
        # The reply goes into the history whole, with its thinking blocks: they must come back unchanged.
        messages.append({"role": "assistant", "content": response.content})
        if response.stop_reason != "tool_use":
            break
        print(f"Step {step}:")
        results = [await run_tool(mcp, b) for b in response.content if b.type == "tool_use"]
        messages.append({"role": "user", "content": results})
    else:
        print(f"Stopped: more than {MAX_STEPS} steps.")

    answer = "".join(b.text for b in response.content if b.type == "text")
    print(f"\nAnswer ({response.stop_reason}): {answer}")

    # 4. Prompt of the server: in Claude Code this would be the command /mcp__notes__summarize.
    prompt = await mcp.get_prompt("summarize", {"note_id": "release-summary"})
    prompt_messages = [{"role": m.role, "content": text_of([m.content])} for m in prompt.messages]
    summary = await claude.messages.create(model=MODEL, max_tokens=1000, messages=prompt_messages)
    print("\nPrompt summarize:", "".join(b.text for b in summary.content if b.type == "text"))


async def main() -> str | None:
    claude = anthropic.AsyncAnthropic()  # the SDK finds the key or the `ant auth login` sign-in itself
    # async with — the whole life of the connection: entering connects (and starts a stdio server), leaving closes it.
    async with Client(server) as mcp:
        try:
            await chat(mcp, claude)
        except anthropic.APIError as e:
            # We catch inside async with: outside, the exception would arrive wrapped in an ExceptionGroup.
            return f"API error: {e}"
    return None


if __name__ == "__main__":
    error = anyio.run(main)
    if error:
        sys.exit(error)
