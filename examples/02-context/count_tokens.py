"""How many tokens each part of a request costs.

Counts tokens with messages.count_tokens: the request does not run, the model writes nothing.
The file from the argument goes in as the system prompt: that is how CLAUDE.md gets into every request.

Run:
    pip install -U anthropic
    ant auth login                 # or the environment variable ANTHROPIC_API_KEY
    python count_tokens.py "../../../../Anthropic course full agent system/part_8/CLAUDE.md"
"""

import sys
from pathlib import Path

import anthropic

sys.stdout.reconfigure(encoding="utf-8")  # UTF-8 output in the Windows console and when redirected to a file

MODEL = "claude-opus-5-5"
STEPS = 20  # how many requests the agent makes for one task (for the example)

path = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__)
doc = path.read_text(encoding="utf-8", errors="replace")

question = [{"role": "user", "content": "What matters most in this project?"}]
tool = {
    "name": "read_file",
    "description": "Read a text file inside the working folder.",
    "input_schema": {
        "type": "object",
        "properties": {"path": {"type": "string", "description": "Path to the file"}},
        "required": ["path"],
    },
}

client = anthropic.Anthropic()


def count(**kw) -> int:
    return client.messages.count_tokens(model=MODEL, messages=question, **kw).input_tokens


only_question = count()
with_doc = count(system=doc)
with_tool = count(system=doc, tools=[tool])
doc_cost = with_doc - only_question

print(f"File: {path.name}, {len(doc)} chars")
print(f"  question only                {only_question:>8}")
print(f"  + the file as the system prompt     {with_doc:>8}   (file ≈ {doc_cost})")
print(f"  + one tool                   {with_tool:>8}   (tool ≈ {with_tool - with_doc})")
print(f"The agent sends the context again in every request: over {STEPS} requests the model reads the file "
      f"{STEPS} times ≈ {doc_cost * STEPS} input tokens (without prompt caching).")
