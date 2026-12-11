"""MCP server “Notes” on the MCP Python SDK 2.x: tools, resources and a prompt.

What it shows:
- MCPServer (in SDK 1.x it was called FastMCP): a tool name, description and schema come
  from the function itself: its name, docstring and type hints;
- three primitives: tools (the model calls them), resources (the app attaches them),
  prompt (the user picks it);
- ToolError: the model gets the error message and can correct itself;
- logs go to stderr only: a stdio server uses stdout for the protocol.

Two transports:
- stdio (the default): the server prints nothing and waits for messages on stdin. A client starts it:
    pip install -U mcp anthropic
    python mcp_agent.py                         the agent starts this server itself
    npx @modelcontextprotocol/inspector python notes_server.py     look at it in MCP Inspector (needs Node.js)
- Streamable HTTP: the server listens on a port, clients connect by address:
    python notes_server.py --http               http://127.0.0.1:8000/mcp
    python mcp_agent.py http://127.0.0.1:8000/mcp       (in a second terminal)

Connect it to Claude Code (the full path to the file):
  claude mcp add --transport stdio notes -- python C:\\path\\to\\notes_server.py

Notes live in the process memory: after a server restart new notes are gone.
"""

import logging
import sys
from typing import Annotated

from pydantic import Field

from mcp.server import MCPServer
from mcp.server.mcpserver.exceptions import ResourceNotFoundError, ToolError
from mcp.types import ToolAnnotations

# stdout — the protocol channel: one print() line in it breaks JSON-RPC. Logs go to stderr.
sys.stderr.reconfigure(encoding="utf-8")  # UTF-8 text in the logs on Windows
logging.basicConfig(level=logging.INFO, stream=sys.stderr, format="notes-server: %(message)s")
logging.getLogger("mcp").setLevel(logging.WARNING)  # SDK housekeeping lines are not shown
log = logging.getLogger("notes")

mcp = MCPServer(
    "notes",
    version="1.0.0",
    # instructions the client may pass to the model (for example, in the system prompt).
    instructions="Team notes. Before reading or creating a note, find its id with search_notes.",
)

NOTES: dict[str, str] = {
    "release": "Release 2.4 is set for December 18. Owner: Anna. No new changes are accepted after December 15.",
    "meeting": "Planning meeting on Tuesdays at 10:00. The agenda is in the team channel.",
    "budget": "The cloud budget for December is $1,200. Anything above it needs a manager sign-off.",
}

NoteId = Annotated[str, Field(description="id of the note, for example release")]


# ---------- Tools: the model calls them ----------

@mcp.tool(annotations=ToolAnnotations(read_only_hint=True))
def search_notes(query: Annotated[str, Field(description="A word to look for in note ids and text")]) -> str:
    """Find notes by a word. Returns the ids of the notes found, separated by commas."""
    q = query.lower()
    hits = [nid for nid, text in NOTES.items() if q in nid or q in text.lower()]
    log.info("search_notes “%s” -> %s", query, ", ".join(hits) or "-")
    return ", ".join(hits) if hits else "Nothing found."


@mcp.tool(annotations=ToolAnnotations(read_only_hint=True))
def read_note(note_id: NoteId) -> str:
    """Read a whole note by its id."""
    if note_id not in NOTES:
        # ToolError: a reply with is_error=True; the model sees the text. A plain exception the model
        # sees only as “Error executing tool read_note”, without details.
        raise ToolError(f"No note {note_id!r}. Find the id with search_notes.")
    return NOTES[note_id]


@mcp.tool(annotations=ToolAnnotations(read_only_hint=False, destructive_hint=False))
def add_note(note_id: NoteId, text: Annotated[str, Field(description="The note text")]) -> str:
    """Create a new note. Does not overwrite an existing note."""
    if note_id in NOTES:
        raise ToolError(f"Note {note_id!r} already exists. Choose another id.")
    NOTES[note_id] = text
    log.info("add_note %s", note_id)
    return f"Note {note_id!r} created."


# ---------- Resources: the app reads them, not the model ----------

@mcp.resource("notes://index", mime_type="text/plain")
def notes_index() -> str:
    """A list of all notes: the id and the first sentence."""
    return "\n".join(f"{nid}: {text.split('. ')[0]}" for nid, text in NOTES.items())


@mcp.resource("notes://{note_id}", mime_type="text/plain")
def note_resource(note_id: str) -> str:
    """One note by its address notes://<id> (a resource template)."""
    if note_id not in NOTES:
        # A resource has no “error” reply as a tool does: only a protocol error.
        # ResourceNotFoundError — code -32602 and the address in data, as the spec requires.
        raise ResourceNotFoundError(f"No note {note_id!r}")
    return NOTES[note_id]


# ---------- Prompt: the user picks it (in Claude Code, as a command /) ----------

@mcp.prompt(title="A note in brief")
def summarize(note_id: str) -> str:
    """Ask Claude to sum up a note in one sentence."""
    text = NOTES.get(note_id, f"(no note {note_id!r})")
    return f"Sum up the note “{note_id}” in one sentence, with no preamble:\n\n{text}"


if __name__ == "__main__":
    if "--http" in sys.argv:
        # Listens on 127.0.0.1 only (by default host=“127.0.0.1”, port=8000, path /mcp).
        log.info("Streamable HTTP: http://127.0.0.1:8000/mcp  (Ctrl+C — stop)")
        mcp.run(transport="streamable-http")
    else:
        mcp.run(transport="stdio")
