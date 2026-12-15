"""Prompt caching: three requests of one conversation and what each one read from the cache.

What it shows:
- a cache breakpoint (cache_control) on the system prompt with the document, and automatic caching for the conversation
  (cache_control at the top level of the request moves the breakpoint to the last block itself);
- usage: cache_read_input_tokens (read from the cache), cache_creation_input_tokens (written),
  input_tokens (after the last breakpoint), and the price of each request against the price without caching;
- request 3 changes the system prompt on purpose (adds the date): the cache misses, and cache diagnostics
  (the diagnostics field) names the reason: system_changed. The thinking blocks in the history are bound to the old
  system prompt, so such a request can also get a 400; the example asks the API to drop them instead.

Run:
  pip install -U anthropic
  ant auth login                 (or the environment variable ANTHROPIC_API_KEY)
  python caching.py                     the document is this very file
  python caching.py notes.md            your own text document (at least ~512 tokens)

Three paid requests to claude-opus-5-5 with short answers (about 3 cents in all). Run the three requests
back to back: the cache lives for 5 minutes.
"""

import sys
from datetime import date
from pathlib import Path

import anthropic

sys.stdout.reconfigure(encoding="utf-8")  # so that UTF-8 text prints in the console of Windows

MODEL = "claude-opus-5-5"
# Claude Opus 5.5 prices per 1M tokens, from the Prompt caching page (2026-12-10)
PRICE = {"input": 4.00, "write_5m": 5.00, "read": 0.20}

path = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__)
document = path.read_text(encoding="utf-8", errors="replace")

# system is built once and never changes, or the cache misses
SYSTEM = [{
    "type": "text",
    "text": f"Answer briefly, in one or two sentences. Here is the document:\n<document>\n{document}\n</document>",
    "cache_control": {"type": "ephemeral"},  # a cache breakpoint: everything up to and including this block
}]

client = anthropic.Anthropic()  # the SDK finds the key or the `ant auth login` sign-in itself
messages = []
previous_id = None  # id of the previous reply: diagnostics compares the requests with it


def ask(question: str, system: list, prefix_changed: bool = False) -> None:
    global previous_id
    messages.append({"role": "user", "content": question})
    # a fallback model on the server: if the model refuses, the API repeats the request on another one
    betas, extra = ["server-side-fallback-2026-07-01"], {}
    if prefix_changed:  # otherwise a possible 400: "The block is bound to a different conversation"
        betas.append("thinking-binding-controls-2026-08-01")
        extra["thinking"] = {"type": "adaptive", "block_binding": {"prefix_mismatch_behavior": "drop_block"}}
    response = client.beta.messages.create(
        model=MODEL,
        max_tokens=1000,
        system=system,
        messages=messages,
        cache_control={"type": "ephemeral"},  # automatic caching: a breakpoint on the last block
        diagnostics={"previous_message_id": previous_id},  # None null on the first request turns it on
        betas=betas,
        fallbacks="default",
        **extra,
    )
    messages.append({"role": "assistant", "content": response.content})  # the history is only ever appended to
    previous_id = response.id

    u = response.usage
    read, written, plain = u.cache_read_input_tokens or 0, u.cache_creation_input_tokens or 0, u.input_tokens
    total = read + written + plain  # all input tokens of the request
    cost = (read * PRICE["read"] + written * PRICE["write_5m"] + plain * PRICE["input"]) / 1e6
    no_cache = total * PRICE["input"] / 1e6
    text = "".join(b.text for b in response.content if b.type == "text").strip()
    print(f"\n> {question}\n{text[:300]}")
    print(f"  cache read {read:>6}  written {written:>6}  uncached {plain:>5}  total {total:>6}"
          f"   ${cost:.5f} (without caching ${no_cache:.5f})")
    if read == 0 and written == 0:
        print("  the cache did not work: the prefix is shorter than the model minimum (512 tokens for Claude Opus 5.5)")

    d = response.diagnostics
    if d is not None and d.cache_miss_reason is not None:
        reason = d.cache_miss_reason
        lost = getattr(reason, "cache_missed_input_tokens", None)
        print(f"  diagnostics: {reason.type}" + (f", after the divergence ≈ {lost} tokens" if lost else ""))


print(f"Document: {path.name}, {len(document)} chars")
ask("What is this document about?", SYSTEM)
ask("Name one important detail from it.", SYSTEM)

# A mistake on purpose: the date in the system prompt. The prefix changed, so nothing in the cache fits.
changed = [{**SYSTEM[0], "text": SYSTEM[0]["text"] + f"\nToday is {date.today().isoformat()}."}]
ask("And one more?", changed, prefix_changed=True)
print("\nThe right way: keep system as it was and put the date into the new user message.")
