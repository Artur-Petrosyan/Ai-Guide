// MCP client and Claude: the agent takes the tools of an MCP server and calls them when the model asks.
// The same agent as mcp_agent.py, on the MCP TypeScript SDK v2 (package @modelcontextprotocol/client).
//
// What it shows:
// - Client and a transport: StdioClientTransport starts the server as a child process (stdio),
//   StreamableHTTPClientTransport connects by address (Streamable HTTP);
//   versionNegotiation: { mode: "auto" } — ask the server (server/discover) and pick protocol
//   2026-07-28, and with an old server, the earlier initialize handshake (without this option SDK v2
//   always uses initialize);
// - listTools → tools for Claude: name, description, inputSchema → input_schema;
// - the agent loop: tool_use → callTool → tool_result; isError goes to the model; a protocol error
//   (an exception from callTool) goes too, as is_error;
// - a resource is read by the app, not the model: the list of notes goes into the system prompt;
// - prompt of the server (the user picks it) becomes a message for Claude.
//
// Run:
//   npm install @modelcontextprotocol/client @modelcontextprotocol/server zod @anthropic-ai/sdk
//   ant auth login                     (or the environment variable ANTHROPIC_API_KEY)
//   node mcp_agent.mjs                                 the notes_server.mjs server next to it
//   node mcp_agent.mjs python notes_server.py          the same agent with the server in Python
//   node mcp_agent.mjs http://127.0.0.1:8000/mcp      the server over HTTP (python notes_server.py --http)
//
// Paid: several requests to claude-opus-5-5 (usually cents). The MCP server itself runs on your machine.

import Anthropic from "@anthropic-ai/sdk";
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import { fileURLToPath } from "node:url";

const MODEL = "claude-opus-5-5";
const MAX_STEPS = 8;
const QUESTION = "When is the release and who owns it? Save a short summary to a new note release-summary.";

// The server: an address (http...), a command from the arguments, or notes_server.mjs next to this file.
const [command, ...args] = process.argv.length > 2
  ? process.argv.slice(2)
  : [process.execPath, fileURLToPath(new URL("./notes_server.mjs", import.meta.url))];

const toClaudeTool = (t) => ({ name: t.name, description: t.description ?? "", input_schema: t.inputSchema });
// Text from the MCP blocks. Images and other types are skipped in this example.
const textOf = (blocks) => blocks.filter((b) => b.type === "text").map((b) => b.text).join("\n");

// One model call → the MCP server → a tool_result for the next request.
async function runTool(mcp, block) {
  let text, isError;
  try {
    const result = await mcp.callTool({ name: block.name, arguments: block.input });
    text = textOf(result.content) || "(empty result)";
    isError = Boolean(result.isError);
  } catch (e) {
    // A protocol error: for example, the server does not know such a tool. The spec allows
    // the server to answer that way or with an isError result, so we handle both.
    text = `MCP error: ${e.message}`;
    isError = true;
  }
  console.log(`  → ${block.name}(${JSON.stringify(block.input)}) [${isError ? "error" : "ok"}]: ${text.slice(0, 100)}`);
  return { type: "tool_result", tool_use_id: block.id, content: text, is_error: isError };
}

const claude = new Anthropic(); // the SDK finds the key or the `ant auth login` sign-in itself
const mcp = new Client({ name: "notes-agent", version: "1.0.0" }, { versionNegotiation: { mode: "auto" } });

try {
  const transport = /^https?:\/\//.test(command)
    ? new StreamableHTTPClientTransport(new URL(command))
    : new StdioClientTransport({ command, args });
  await mcp.connect(transport);
  console.log(`Server: ${mcp.getServerVersion()?.name ?? "?"}, protocol era: ${mcp.getProtocolEra()}`);

  // 1. The server tools → tools for Claude.
  const { tools: mcpTools } = await mcp.listTools();
  const tools = mcpTools.map(toClaudeTool);
  console.log("Tools:", tools.map((t) => t.name).join(", "));

  // 2. The app attaches the resource: the list of notes goes into the system prompt.
  const index = await mcp.readResource({ uri: "notes://index" });
  const indexText = index.contents.map((c) => c.text ?? "").join("\n");
  const system = `${mcp.getInstructions() ?? ""}\n\nNotes available now:\n${indexText}`;

  // 3. The agent loop.
  const messages = [{ role: "user", content: QUESTION }];
  console.log(`\nQuestion: ${QUESTION}`);
  let response;
  for (let step = 1; ; step++) {
    if (step > MAX_STEPS) {
      console.log(`Stopped: more than ${MAX_STEPS} steps.`);
      break;
    }
    response = await claude.messages.create({ model: MODEL, max_tokens: 4000, system, tools, messages });
    // The reply goes into the history whole, with its thinking blocks: they must come back unchanged.
    messages.push({ role: "assistant", content: response.content });
    if (response.stop_reason !== "tool_use") break;
    console.log(`Step ${step}:`);
    const results = [];
    for (const b of response.content) if (b.type === "tool_use") results.push(await runTool(mcp, b));
    messages.push({ role: "user", content: results });
  }
  const answer = response.content.filter((b) => b.type === "text").map((b) => b.text).join("");
  console.log(`\nAnswer (${response.stop_reason}): ${answer}`);

  // 4. Prompt of the server: in Claude Code this would be the command /mcp__notes__summarize.
  const prompt = await mcp.getPrompt({ name: "summarize", arguments: { note_id: "release-summary" } });
  const promptMessages = prompt.messages.map((m) => ({ role: m.role, content: textOf([m.content]) }));
  const summary = await claude.messages.create({ model: MODEL, max_tokens: 1000, messages: promptMessages });
  console.log("\nPrompt summarize:", summary.content.filter((b) => b.type === "text").map((b) => b.text).join(""));
} catch (e) {
  console.error(e instanceof Anthropic.APIError ? `API error: ${e.message}` : e);
  process.exitCode = 1;
} finally {
  await mcp.close(); // closes the server stdin, and the server exits
}
