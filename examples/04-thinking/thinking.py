"""Thinking and effort: the same question at different levels of effort.

What it shows:
- adaptive thinking: the model decides whether and how much to think (always on with Claude Opus 5.5);
- effort (output_config.effort) — the main lever: the higher it is, the more readily and deeply the model thinks;
- display="summarized": the thinking block carries a summary of the reasoning.
  By default on Claude Opus 5.5, display=“omitted”: the block is there, but its text is empty;
- usage.output_tokens_details.thinking_tokens: how many billed output tokens went to reasoning.
  You pay for all the reasoning, not for the summary you see.

Run:
  pip install -U anthropic
  ant auth login                 (or the environment variable ANTHROPIC_API_KEY)
  python thinking.py "How many primes are there below 100?" low,high

Each effort level is one paid request to claude-opus-5-5.
"""

import sys

import anthropic

sys.stdout.reconfigure(encoding="utf-8")  # so that UTF-8 text prints in the console of Windows

MODEL = "claude-opus-5-5"
QUESTION = sys.argv[1] if len(sys.argv) > 1 else "Find the greatest common divisor of 1071 and 462 and briefly explain how."
EFFORTS = (sys.argv[2] if len(sys.argv) > 2 else "low,high").split(",")  # low, medium, high, xhigh, max

client = anthropic.Anthropic()  # the SDK finds the key or the `ant auth login` sign-in itself

for effort in EFFORTS:
    response = client.beta.messages.create(
        model=MODEL,
        max_tokens=16000,  # a hard ceiling on everything at once: reasoning + answer
        thinking={"type": "adaptive", "display": "summarized"},  # show the summary
        output_config={"effort": effort},  # a soft hint about how hard to try
        messages=[{"role": "user", "content": QUESTION}],
        # a fallback model on the server: if the model refuses, the API repeats the request on another one
        betas=["server-side-fallback-2026-07-01"],
        fallbacks="default",
    )

    print(f"\n=== effort={effort}  stop_reason={response.stop_reason}  model={response.model}")

    thinking = [b for b in response.content if b.type in ("thinking", "redacted_thinking")]
    if not thinking:
        print("thinking blocks: none, the model chose to answer right away")
    for b in thinking:
        if b.type == "redacted_thinking":
            print("[redacted_thinking] an encrypted block with no text")
        else:
            print("[thinking, summary]", (b.thinking or "(empty text)")[:600])

    text = "".join(b.text for b in response.content if b.type == "text")
    print("[answer]", text or "(no text)")

    usage = response.usage
    details = usage.output_tokens_details  # may be missing
    spent = details.thinking_tokens if details else "no data"
    print(f"billed output tokens: {usage.output_tokens}, of them for reasoning: {spent}")

    if response.stop_reason in ("max_tokens", "model_context_window_exceeded"):
        print("[reply cut short: the reasoning and the answer did not fit; raise max_tokens or lower effort]")
    elif response.stop_reason == "refusal":
        print("[the model refused to answer, and so did the fallback model]")
