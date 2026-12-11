// MCP server “Notes” on the MCP TypeScript SDK v2 (package @modelcontextprotocol/server): the same server,
// as notes_server.py. The client does not know which language the server is written in: the protocol is the same.
//
// What it shows:
// - McpServer and serveStdio (in SDK v1 it was new StdioServerTransport() + server.connect());
// - registerTool / registerResource / registerPrompt; the argument schema comes from Zod;
// - a tool error is a result with isError: true; the model sees its text;
// - logs go to stderr only (console.error): a stdio server uses stdout for the protocol.
//
// The server prints nothing to stdout and waits for messages on stdin. A client starts it:
//   npm install @modelcontextprotocol/server @modelcontextprotocol/client zod @anthropic-ai/sdk
//   node mcp_agent.mjs node notes_server.mjs        the agent starts this server itself
//   npx @modelcontextprotocol/inspector node notes_server.mjs     look at it in MCP Inspector
// Connect it to Claude Code (the full path to the file):
//   claude mcp add --transport stdio notes-js -- node C:\path\to\notes_server.mjs
//
// Notes live in the process memory: after a server restart new notes are gone.

import { McpServer, ResourceTemplate } from "@modelcontextprotocol/server";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import * as z from "zod/v4";

const notes = new Map([
  ["release", "Release 2.4 is set for December 18. Owner: Anna. No new changes are accepted after December 15."],
  ["meeting", "Planning meeting on Tuesdays at 10:00. The agenda is in the team channel."],
  ["budget", "The cloud budget for December is $1,200. Anything above it needs a manager sign-off."],
]);

const log = (...args) => console.error("notes-server:", ...args); // stderr, not stdout
const text = (t) => ({ content: [{ type: "text", text: t }] });
const toolError = (t) => ({ content: [{ type: "text", text: t }], isError: true });
const noteId = z.string().describe("id of the note, for example release");

// serveStdio calls this function whenever it needs a server instance (for example, separately
// to check server/discover), so each call builds a new instance. The notes themselves —
// in notes, outside the function; every instance sees them.
function createServer() {
  const server = new McpServer(
    { name: "notes", version: "1.0.0" },
    { instructions: "Team notes. Before reading or creating a note, find its id with search_notes." },
  );

  // ---------- Tools: the model calls them ----------
  server.registerTool(
    "search_notes",
    {
      description: "Find notes by a word. Returns the ids of the notes found, separated by commas.",
      inputSchema: z.object({ query: z.string().describe("A word to look for in note ids and text") }),
      annotations: { readOnlyHint: true },
    },
    async ({ query }) => {
      const q = query.toLowerCase();
      const hits = [...notes].filter(([id, t]) => id.includes(q) || t.toLowerCase().includes(q)).map(([id]) => id);
      log(`search_notes ${JSON.stringify(query)} -> ${hits.join(", ")}`);
      return text(hits.length ? hits.join(", ") : "Nothing found.");
    },
  );

  server.registerTool(
    "read_note",
    {
      description: "Read a whole note by its id.",
      inputSchema: z.object({ note_id: noteId }),
      annotations: { readOnlyHint: true },
    },
    async ({ note_id }) =>
      notes.has(note_id) ? text(notes.get(note_id)) : toolError(`No note '${note_id}'. Find the id with search_notes.`),
  );

  server.registerTool(
    "add_note",
    {
      description: "Create a new note. Does not overwrite an existing note.",
      inputSchema: z.object({ note_id: noteId, text: z.string().describe("The note text") }),
      annotations: { readOnlyHint: false, destructiveHint: false },
    },
    async ({ note_id, text: body }) => {
      if (notes.has(note_id)) return toolError(`Note '${note_id}' already exists. Choose another id.`);
      notes.set(note_id, body);
      log(`add_note ${note_id}`);
      return text(`Note '${note_id}' created.`);
    },
  );

  // ---------- Resources: the app reads them, not the model ----------
  server.registerResource(
    "notes-index",
    "notes://index",
    { description: "A list of all notes: the id and the first sentence.", mimeType: "text/plain" },
    async (uri) => ({
      contents: [{ uri: uri.href, mimeType: "text/plain", text: [...notes].map(([id, t]) => `${id}: ${t.split(". ")[0]}`).join("\n") }],
    }),
  );

  server.registerResource(
    "note",
    new ResourceTemplate("notes://{note_id}", { list: undefined }), // a template: many addresses, no list needed
    { description: "One note by its address notes://<id>.", mimeType: "text/plain" },
    async (uri, { note_id }) => {
      if (!notes.has(note_id)) throw new Error(`No note '${note_id}'`); // a resource has only a protocol error
      return { contents: [{ uri: uri.href, mimeType: "text/plain", text: notes.get(note_id) }] };
    },
  );

  // ---------- Prompt: the user picks it (in Claude Code, as a command /) ----------
  server.registerPrompt(
    "summarize",
    {
      title: "A note in brief",
      description: "Ask Claude to sum up a note in one sentence.",
      argsSchema: z.object({ note_id: z.string() }),
    },
    ({ note_id }) => ({
      messages: [{
        role: "user",
        content: {
          type: "text",
          text: `Sum up the note “${note_id}” in one sentence, with no preamble:\n\n${notes.get(note_id) ?? `(no note '${note_id}')`}`,
        },
      }],
    }),
  );

  return server;
}

serveStdio(createServer, { onerror: (error) => log("error:", error) });
log("server started (stdio)");
