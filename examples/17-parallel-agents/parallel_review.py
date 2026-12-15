"""Parallel agents with a cross-check, in your own code: the script holds the plan, the agents do the work.

What it shows (the idea of Claude Code's dynamic workflows, written by hand on the Claude API):
- the plan is code, not a model's turn-by-turn choice: list the files, run one reviewer per file, then one verifier per
  finding, then merge. Intermediate results live in variables, not in anyone's context window;
- fan-out: reviewers run in parallel (at most MAX_PARALLEL at once). Each is one request: the file is in the prompt,
  and the answer comes back as data, not prose: through a forced tool (submit_findings) on Claude Haiku 5.5, and through
  structured outputs (a JSON schema) on Claude Opus 5.5, which rejects forced tool use with a 400;
- cross-check: every finding goes to an independent verifier that sees the file and the claim, but not the reviewer's
  reasoning. A finding is reported only if the verifier confirms it; the rejected ones are listed with the reason;
- a model per role: reviewers on Claude Haiku 5.5 (many, cheap), verifiers on Claude Opus 5.5 (judgement);
- limits: MAX_PARALLEL, MAX_AGENTS for the whole run, and a failed agent becomes a gap, not a crash.

Run:
  pip install -U anthropic
  ant auth login                 (or the environment variable ANTHROPIC_API_KEY)
  python parallel_review.py                   reviews sample/shop
  python parallel_review.py path\\to\\folder

Paid: one Haiku request per file and one Opus request per finding; the script prints the requests and tokens.
The script only reads files.
"""

import json
import sys
import threading
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import anthropic

sys.stdout.reconfigure(encoding="utf-8")  # UTF-8 output in the Windows console and when redirected to a file

HERE = Path(__file__).resolve().parent
ROOT = Path(sys.argv[1] if len(sys.argv) > 1 else HERE / "sample").resolve()
REVIEWER_MODEL = "claude-haiku-5-5"  # many small jobs
VERIFIER_MODEL = "claude-opus-5-5"  # fewer, harder judgements
MAX_PARALLEL = 4  # agents at once
MAX_AGENTS = 40  # agents per run: a spending ceiling
RANK = {"high": 0, "medium": 1, "low": 2}

CHECKLIST = ("Amounts are Decimal or integer cents, never float. Rounding is explicit and in one place. "
             "Percentages and discounts are checked for a valid range. Divisions can't divide by zero.")

SUBMIT_FINDINGS = {
    "name": "submit_findings",
    "description": "Hand in the review of the file. Call it once; an empty list means no problems.",
    "input_schema": {"type": "object", "required": ["findings"], "properties": {"findings": {"type": "array", "items": {
        "type": "object", "required": ["line", "claim", "severity"],
        "properties": {"line": {"type": "integer"}, "claim": {"type": "string"},
                       "severity": {"type": "string", "enum": ["high", "medium", "low"]}}}}}},
}
# The verifier answers through structured outputs: Opus 5.5 rejects forced tool use (tool_choice any or a named tool).
VERDICT_SCHEMA = {"type": "object", "required": ["verdict", "reason"], "additionalProperties": False, "properties": {
    "verdict": {"type": "string", "enum": ["confirmed", "rejected"]},
    "reason": {"type": "string", "description": "One sentence, pointing at the code"}}}

client = anthropic.Anthropic()
stats = {"agents": 0, "requests": 0, "input_tokens": 0, "output_tokens": 0}
lock = threading.Lock()  # agents run in several threads


def numbered(path: Path) -> str:
    lines = path.read_text(encoding="utf-8", errors="replace").splitlines()
    return "\n".join(f"{i}\t{line}" for i, line in enumerate(lines, 1))


def agent(model: str, system: str, prompt: str, tool: dict | None = None, schema: dict | None = None) -> dict | None:
    """One agent = one request whose answer comes back as data: the input of a forced tool, or JSON that matches a
    schema. None if it fails or the budget is spent."""
    with lock:  # check the ceiling and take a slot in one step
        if stats["agents"] >= MAX_AGENTS:
            return None
        stats["agents"] += 1
    try:
        kwargs = dict(model=model, max_tokens=4000, system=system, messages=[{"role": "user", "content": prompt}])
        if tool:  # Haiku 5.5 accepts a forced tool
            kwargs.update(tools=[tool], tool_choice={"type": "tool", "name": tool["name"]})
        else:  # structured outputs
            kwargs["output_config"] = {"format": {"type": "json_schema", "schema": schema}}
        if model == REVIEWER_MODEL:  # Haiku 5.5 has no server-side fallback
            r = client.messages.create(**kwargs)
        else:  # if the model refuses, the server repeats the request on a fallback model (see examples/README.md)
            r = client.beta.messages.create(betas=["server-side-fallback-2026-07-01"], fallbacks="default", **kwargs)
    except anthropic.APIError as e:  # one failed agent leaves a gap; the run goes on
        print(f"  [agent failed] {type(e).__name__}: {e}")
        return None
    with lock:
        stats["requests"] += 1
        stats["input_tokens"] += r.usage.input_tokens
        stats["output_tokens"] += r.usage.output_tokens
    if tool:
        return next((b.input for b in r.content if b.type == "tool_use"), None)
    try:  # structured outputs give valid JSON, unless the model refused or hit max_tokens
        return json.loads("".join(b.text for b in r.content if b.type == "text"))
    except ValueError:
        print(f"  [agent failed] no JSON in the answer (stop_reason {r.stop_reason})")
        return None


def review(path: Path) -> list:
    rel = path.relative_to(ROOT).as_posix()
    out = agent(REVIEWER_MODEL,
                f"You review one Python file for money-handling bugs. Checklist: {CHECKLIST} "
                "Report each problem once, with its line number.",
                f"File: {rel}\n\n{numbered(path)}", tool=SUBMIT_FINDINGS)
    findings = [dict(f, file=rel) for f in (out or {}).get("findings", [])]
    print(f"[review] {rel} → {len(findings)} findings")
    return findings


def verify(finding: dict) -> dict:
    out = agent(VERIFIER_MODEL,
                "You check one claim about one file. You did not write it and you don't trust it: confirm it only "
                "if the code at that line shows the problem; otherwise reject it and say why.",
                f"File: {finding['file']}\nClaim: line {finding['line']} — {finding['claim']}\n\n"
                f"{numbered(ROOT / finding['file'])}", schema=VERDICT_SCHEMA)
    verdict = out or {"verdict": "unverified", "reason": "the verifier did not answer"}
    print(f"[verify] {finding['file']}:{finding['line']} {finding['claim'][:50]} → {verdict['verdict']}")
    return {**finding, **verdict}


# ---------- the plan: code, not a model ----------
files = sorted(p for p in ROOT.rglob("*.py") if p.name != "__init__.py" and "tests" not in p.parts)
print(f"Plan: {len(files)} files → a reviewer each ({REVIEWER_MODEL}), then a verifier per finding "
      f"({VERIFIER_MODEL}); at most {MAX_PARALLEL} at once, at most {MAX_AGENTS} agents.\n")

with ThreadPoolExecutor(max_workers=MAX_PARALLEL) as pool:
    findings = [f for batch in pool.map(review, files) for f in batch]  # fan-out 1: one reviewer per file
    print()
    checked = list(pool.map(verify, findings))  # fan-out 2: one verifier per finding

confirmed = sorted((c for c in checked if c["verdict"] == "confirmed"), key=lambda c: (RANK.get(c["severity"], 3), c["file"], c["line"]))
rejected = [c for c in checked if c["verdict"] == "rejected"]
unverified = [c for c in checked if c["verdict"] == "unverified"]  # no answer is not a rejection
print(f"\nConfirmed ({len(confirmed)}), most severe first:")
for c in confirmed:
    print(f"  {c['severity']:<6} {c['file']}:{c['line']} — {c['claim']}")
print(f"Rejected by the cross-check ({len(rejected)}):")
for c in rejected:
    print(f"  {c['file']}:{c['line']} — {c['claim']} ({c['reason']})")
print(f"\nAgents: {stats['agents']} ({len(files)} reviewers, {len(findings)} verifiers); requests {stats['requests']}; "
      f"tokens: {stats['input_tokens']} in, {stats['output_tokens']} out.")
for c in unverified:
    print(f"Unverified: {c['file']}:{c['line']} — {c['claim']} ({c['reason']})")
print(json.dumps({"confirmed": len(confirmed), "rejected": len(rejected), "unverified": len(unverified)}))
