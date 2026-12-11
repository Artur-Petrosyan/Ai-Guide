"""MCP connector: Claude API connects to the remote MCP server itself; there is no MCP client in your code.

What it shows:
- mcp_servers (the server address and token) and mcp_toolset in tools (which tools are allowed);
- allowlist: everything is off by default; only the read tools are turned on;
- the reply blocks mcp_tool_use and mcp_tool_result: the call and the result are already inside the reply,
  tool_result does not need to be sent: the tool was called by the API.

Limits (see the docs of MCP connector):
- the server must be reachable from the internet over https: the API connects to it, not your computer,
  so localhost and stdio servers will not do;
- of the MCP features only tools are supported (no resources or prompts);
- the feature is in beta: header mcp-client-2025-11-20; not covered by ZDR.

Run:
  pip install -U anthropic
  ant auth login                     (or the environment variable ANTHROPIC_API_KEY)
  python connector.py https://your-server.example.com/mcp            a server without authorization
  python connector.py https://your-server.example.com/mcp TOKEN      a server with OAuth: an access token

Paid: claude-opus-5-5 tokens (usually cents). The pricing page has no separate line
for MCP connector (checked 2026-12-10).
"""

import sys

import anthropic

sys.stdout.reconfigure(encoding="utf-8")  # so that UTF-8 text prints in the console of Windows
sys.stderr.reconfigure(encoding="utf-8")

MODEL = "claude-opus-5-5"
if len(sys.argv) < 2:
    sys.exit("Give the MCP server address: python connector.py https://.../mcp [token]")
url = sys.argv[1]
token = sys.argv[2] if len(sys.argv) > 2 else None

server = {"type": "url", "url": url, "name": "notes"}
if token:
    server["authorization_token"] = token  # OAuth token: you obtain it yourself; the API only passes it on

client = anthropic.Anthropic()  # the SDK finds the key or the `ant auth login` sign-in itself
try:
    response = client.beta.messages.create(
        model=MODEL,
        max_tokens=2000,
        betas=["mcp-client-2025-11-20"],
        mcp_servers=[server],
        tools=[{
            "type": "mcp_toolset",
            "mcp_server_name": "notes",  # exactly one toolset for each server in mcp_servers
            "default_config": {"enabled": False},  # allowlist: everything is off...
            "configs": {"search_notes": {"enabled": True}, "read_note": {"enabled": True}},  # ...except reading
        }],
        messages=[{"role": "user", "content": "When is the release and who owns it?"}],
    )
except anthropic.APIError as e:
    sys.exit(f"API error: {e}")

for block in response.content:
    if block.type == "mcp_tool_use":
        print(f"→ {block.server_name}.{block.name}({block.input})")
    elif block.type == "mcp_tool_result":
        text = "".join(c.text for c in block.content if c.type == "text") if isinstance(block.content, list) else block.content
        print(f"  {'error' if block.is_error else 'ok'}: {text[:200]}")
    elif block.type == "text":
        print(block.text)
print(f"[{response.stop_reason}] tokens: input {response.usage.input_tokens}, output {response.usage.output_tokens}")
