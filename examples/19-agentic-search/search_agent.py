"""An agent that searches a knowledge base through a tool and cites what it found.

What it shows:
- agentic search: the model decides when and what to search, step by step ("just in time"), instead of a pipeline
  that retrieves once before the call. The system prompt asks for a short, broad query first, then a narrower one;
- the index behind the tool: the help center in kb/ split by headings. Each chunk starts with a short context line —
  the document and the section — and BM25 ranks the chunks by the query's words. (Anthropic's Contextual Retrieval
  has Claude write that context for every chunk; a heading path is the cheap version of the same idea.);
- the tool's answer: search_result blocks with a source, a title and one text block per paragraph, citations on.
  Claude's answer then cites the exact paragraphs it used (search_result_location);
- a search tool, not a "read everything" tool: at most MAX_RESULTS sections per call. An empty search returns a text
  block, "No results found.", instead of raising an error, so the agent can try other words or say it doesn't know;
- limits: MAX_STEPS model calls.

Run:
  pip install -U anthropic
  ant auth login                 (or the environment variable ANTHROPIC_API_KEY)
  python search_agent.py                              the default question about a broken item
  python search_agent.py "Can I pay with bitcoin?"   the help center doesn't cover it

Paid: 2 to 4 requests per question; the script prints each search and the tokens. It only reads kb/.
"""

import math
import re
import sys
from pathlib import Path

import anthropic

sys.stdout.reconfigure(encoding="utf-8")  # UTF-8 output in the Windows console and when redirected to a file

HERE = Path(__file__).resolve().parent
KB = HERE / "kb"
QUESTION = sys.argv[1] if len(sys.argv) > 1 else "My mug arrived broken. Do I have to send it back, and when do I get my money?"
MODEL = "claude-opus-5-5"
MAX_STEPS = 6
MAX_RESULTS = 3
STOP = {"the", "and", "you", "can", "with", "for", "are", "does", "have", "how", "what", "when", "get", "from", "that",
        "this", "your", "not", "any", "will", "has", "was", "it"}

SYSTEM = ("You answer customers' questions from the shop's help center only. Search before you answer. Start with a "
          "short, broad query, look at what comes back, then narrow it if you need to. If the help center doesn't "
          "cover the question, say so and suggest contacting support. Keep the answer short.")
SEARCH_DOCS = {
    "name": "search_docs",
    "description": "Search the shop's help center: refunds, shipping, account and warranty. Returns at most 3 sections, "
                   "most relevant first, each with its source and title, or 'No results found.' Use 1–3 keywords; if the "
                   "results don't answer the question, search again with other words.",
    "input_schema": {"type": "object", "required": ["query"], "properties": {
        "query": {"type": "string", "description": "1–3 keywords, e.g. 'refund damaged'"},
        "max_results": {"type": "integer", "description": "1 to 3; default 3"}}},
}


def slug(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")


def tokens(text: str) -> list[str]:
    return [w.removesuffix("s") for w in re.findall(r"[a-z0-9]+", text.lower()) if len(w) > 2 and w not in STOP]


def load_chunks() -> list[dict]:
    """One chunk per ## section; the title "Document › Section" is its context line."""
    chunks = []
    for path in sorted(KB.glob("*.md")):
        doc = section = None
        paragraphs: list[str] = []
        for block in path.read_text(encoding="utf-8").split("\n\n") + ["## "]:  # the sentinel closes the last section
            block = block.strip()
            if block.startswith("## ") or block == "##":
                if section and paragraphs:
                    chunks.append({"source": f"kb/{path.name}#{slug(section)}", "title": f"{doc} › {section}",
                                   "paragraphs": paragraphs})
                section, paragraphs = block[3:], []
            elif block.startswith("# "):
                doc = block[2:]
            elif block:
                paragraphs.append(block)
    return chunks


CHUNKS = load_chunks()
DOCS = [tokens(c["title"] + " " + " ".join(c["paragraphs"])) for c in CHUNKS]  # the context line is indexed too
AVG = sum(map(len, DOCS)) / len(DOCS)


def bm25(query: str, k1: float = 1.5, b: float = 0.75) -> list[dict]:
    scored = []
    for chunk, doc in zip(CHUNKS, DOCS):
        score = 0.0
        for term in set(tokens(query)):
            n = sum(1 for d in DOCS if term in d)
            if n:
                idf = math.log(1 + (len(DOCS) - n + 0.5) / (n + 0.5))
                f = doc.count(term)
                score += idf * f * (k1 + 1) / (f + k1 * (1 - b + b * len(doc) / AVG))
        if score > 0:
            scored.append((score, chunk))
    return [c for _, c in sorted(scored, key=lambda x: -x[0])]


def search_docs(query: str, max_results: int = MAX_RESULTS) -> list[dict]:
    hits = bm25(query)[:max(1, min(max_results, MAX_RESULTS))]
    print(f"[search]  \"{query}\" → {', '.join(h['title'] for h in hits) or 'no results'}")
    if not hits:  # a text block, not an error: the agent can try other words
        return [{"type": "text", "text": "No results found. Try fewer or different keywords."}]
    return [{"type": "search_result", "source": h["source"], "title": h["title"],
             "content": [{"type": "text", "text": p} for p in h["paragraphs"]],  # a paragraph is the citable unit
             "citations": {"enabled": True}} for h in hits]


client = anthropic.Anthropic()
messages = [{"role": "user", "content": QUESTION}]
tokens_in = tokens_out = 0
print(f"Question: {QUESTION}\nIndex: {len(CHUNKS)} sections from {len(list(KB.glob('*.md')))} files in kb/\n")

for step in range(1, MAX_STEPS + 1):
    r = client.messages.create(model=MODEL, max_tokens=2000, system=SYSTEM, tools=[SEARCH_DOCS], messages=messages)
    tokens_in += r.usage.input_tokens
    tokens_out += r.usage.output_tokens
    messages.append({"role": "assistant", "content": r.content})
    if r.stop_reason != "tool_use":
        break
    results = []
    for block in r.content:
        if block.type == "tool_use":
            results.append({"type": "tool_result", "tool_use_id": block.id,
                            "content": search_docs(block.input.get("query", ""), block.input.get("max_results", MAX_RESULTS))})
    messages.append({"role": "user", "content": results})
else:
    print(f"\nStopped at MAX_STEPS ({MAX_STEPS}).")
    sys.exit(1)

if r.stop_reason not in ("end_turn", "stop_sequence"):
    print(f"\nStopped: {r.stop_reason}")
    sys.exit(1)

# The answer, with a footnote per citation
notes: list[str] = []
answer = ""
for block in r.content:
    if block.type != "text":
        continue
    answer += block.text
    for c in getattr(block, "citations", None) or []:
        if c.type == "search_result_location":
            notes.append(f"[{len(notes) + 1}] {c.title} ({c.source}): {c.cited_text}")
            answer += f"[{len(notes)}]"
print(f"\nAnswer:\n{answer.strip()}\n")
for n in notes:
    print(n)
print(f"\nRequests: {step}; tokens: {tokens_in} in, {tokens_out} out; citations: {len(notes)}.")
