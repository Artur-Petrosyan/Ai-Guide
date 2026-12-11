// MCP connector: Claude API connects to the remote MCP server itself; there is no MCP client in your code.
// The same request as connector.py.
//
// What it shows:
// - mcp_servers (the server address and token) and mcp_toolset in tools (which tools are allowed);
// - allowlist: everything is off by default; only the read tools are turned on;
// - the reply blocks mcp_tool_use and mcp_tool_result: the call and the result are already inside the reply,
//   tool_result does not need to be sent: the tool was called by the API.
//
// Limits (see the docs of MCP connector):
// - the server must be reachable from the internet over https: the API connects to it, not your computer,
//   so localhost and stdio servers will not do;
// - of the MCP features only tools are supported (no resources or prompts);
// - the feature is in beta: header mcp-client-2025-11-20; not covered by ZDR.
//
// Run:
//   npm install @anthropic-ai/sdk
//   ant auth login                     (or the environment variable ANTHROPIC_API_KEY)
//   node connector.mjs https://your-server.example.com/mcp            a server without authorization
//   node connector.mjs https://your-server.example.com/mcp TOKEN      a server with OAuth: an access token
//
// Paid: claude-opus-5-5 tokens (usually cents). The pricing page has no separate line
// for MCP connector (checked 2026-12-10).

import Anthropic from "@anthropic-ai/sdk";

const MODEL = "claude-opus-5-5";
const [url, token] = process.argv.slice(2);
if (!url) {
  console.error("Give the MCP server address: node connector.mjs https://.../mcp [token]");
  process.exit(1);
}

const server = { type: "url", url, name: "notes" };
if (token) server.authorization_token = token; // OAuth token: you obtain it yourself; the API only passes it on

const client = new Anthropic(); // the SDK finds the key or the `ant auth login` sign-in itself
try {
  const response = await client.beta.messages.create({
    model: MODEL,
    max_tokens: 2000,
    betas: ["mcp-client-2025-11-20"],
    mcp_servers: [server],
    tools: [{
      type: "mcp_toolset",
      mcp_server_name: "notes", // exactly one toolset for each server in mcp_servers
      default_config: { enabled: false }, // allowlist: everything is off...
      configs: { search_notes: { enabled: true }, read_note: { enabled: true } }, // ...except reading
    }],
    messages: [{ role: "user", content: "When is the release and who owns it?" }],
  });

  for (const block of response.content) {
    if (block.type === "mcp_tool_use") {
      console.log(`→ ${block.server_name}.${block.name}(${JSON.stringify(block.input)})`);
    } else if (block.type === "mcp_tool_result") {
      const text = Array.isArray(block.content) ? block.content.filter((c) => c.type === "text").map((c) => c.text).join("") : block.content;
      console.log(`  ${block.is_error ? "error" : "ok"}: ${String(text).slice(0, 200)}`);
    } else if (block.type === "text") {
      console.log(block.text);
    }
  }
  console.log(`[${response.stop_reason}] tokens: input ${response.usage.input_tokens}, output ${response.usage.output_tokens}`);
} catch (e) {
  if (!(e instanceof Anthropic.APIError)) throw e;
  console.error(`API error: ${e.message}`);
  process.exitCode = 1;
}
