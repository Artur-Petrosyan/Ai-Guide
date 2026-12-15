"""Three workflows from Anthropic's "Building effective agents", in plain code: routing, prompt chaining with a gate,
evaluator-optimizer. The code holds the path; each model call does one small job.

One support ticket goes through all three:
1. routing: a small model classifies the ticket through a forced tool (route_ticket). The code then picks the prompt
   and the model for that category; a low confidence goes to a person instead;
2. prompt chaining with a gate: step 1 extracts the facts (extract_facts). The gate is code, not a model: a refund
   without an order id stops the chain and asks the customer for it. Step 2 writes the reply from the facts alone;
3. evaluator-optimizer: an evaluator grades the draft against fixed criteria and answers JSON (passed + problems)
   through structured outputs: Claude Opus 5.5 rejects forced tool use with a 400. On a fail, the writer revises with
   exactly that feedback. At most MAX_ROUNDS rounds; then a person takes over.

Run:
  pip install -U anthropic
  ant auth login                 (or the environment variable ANTHROPIC_API_KEY)
  python support_workflows.py                       tickets/refund.txt
  python support_workflows.py tickets/no_order.txt  the gate stops the chain
  python support_workflows.py tickets/login.txt     another route, another prompt

Paid: 3 to 6 short requests per ticket; the script prints each step and the tokens. It only reads the ticket file.
"""

import json
import sys
from pathlib import Path

import anthropic

sys.stdout.reconfigure(encoding="utf-8")  # UTF-8 output in the Windows console and when redirected to a file

HERE = Path(__file__).resolve().parent
TICKET = Path(sys.argv[1] if len(sys.argv) > 1 else HERE / "tickets" / "refund.txt")
ROUTER_MODEL = "claude-haiku-5-5"  # classification: a small, fast model is enough
WRITER_MODEL = "claude-sonnet-5-5"
EVALUATOR_MODEL = "claude-opus-5-5"  # judgement
MIN_CONFIDENCE = 0.6  # below it, a person routes the ticket
MAX_ROUNDS = 3  # evaluator-optimizer: a hard stop
MAX_WORDS = 120

# Routing: one specialized prompt per category instead of one prompt that tries to cover everything.
PROMPTS = {
    "refund": "You write replies to customers for the refund team. Policy: a refund for a damaged item needs no "
              "return; the money goes back to the original payment method within 5–10 business days. Never promise "
              "an amount.",
    "technical": "You write replies to customers for technical support. Give one concrete step to try and say what "
                 "happens if it doesn't help.",
    "general": "You write replies to customers for the general inbox. Thank them and say when a teammate will answer.",
}
CRITERIA = (f"1. At most {MAX_WORDS} words.\n2. For a refund: names the order id.\n"
            "3. Says what happens next and when (for a refund: when the money arrives).")

ROUTE_TICKET = {
    "name": "route_ticket", "description": "Classify the support ticket. Call it once.",
    "input_schema": {"type": "object", "required": ["category", "confidence"], "properties": {
        "category": {"type": "string", "enum": list(PROMPTS)},
        "confidence": {"type": "number", "description": "0 to 1"}}},
}
EXTRACT_FACTS = {
    "name": "extract_facts", "description": "Hand in the facts of the ticket. Use null when the ticket doesn't say.",
    "input_schema": {"type": "object", "required": ["order_id", "problem", "wants"], "properties": {
        "order_id": {"type": ["string", "null"], "description": "Like A-1042, exactly as written"},
        "problem": {"type": "string", "description": "One short sentence"},
        "wants": {"type": "string", "enum": ["refund", "replacement", "help"]}}},
}
GRADE = {"type": "object", "required": ["passed", "problems"], "additionalProperties": False, "properties": {
    "passed": {"type": "boolean"},
    "problems": {"type": "array", "items": {"type": "string"}, "description": "One item per failed criterion"}}}

client = anthropic.Anthropic()
stats = {"requests": 0, "input_tokens": 0, "output_tokens": 0}


def call(model: str, system: str, prompt: str, tool: dict | None = None, schema: dict | None = None):
    """One request. The answer comes back as data with a tool (forced: Haiku 5.5 accepts that) or a JSON schema
    (structured outputs: for Opus 5.5 and Sonnet 5.5, which reject forced tools), and as text without either."""
    kwargs = dict(model=model, max_tokens=4000, system=system, messages=[{"role": "user", "content": prompt}])
    if tool:
        kwargs.update(tools=[tool], tool_choice={"type": "tool", "name": tool["name"]})
    if schema:
        kwargs["output_config"] = {"format": {"type": "json_schema", "schema": schema}}
    r = client.messages.create(**kwargs)
    stats["requests"] += 1
    stats["input_tokens"] += r.usage.input_tokens
    stats["output_tokens"] += r.usage.output_tokens
    if r.stop_reason not in ("end_turn", "tool_use"):  # cut off at max_tokens or refused: no half answers
        raise RuntimeError(f"The step did not finish: {r.stop_reason}")
    if tool:
        return next(b.input for b in r.content if b.type == "tool_use")
    text = "".join(b.text for b in r.content if b.type == "text").strip()
    return json.loads(text) if schema else text


def finish(reply: str, **result) -> None:
    print(f"\nReply to the customer:\n{reply}\n")
    print(f"Requests: {stats['requests']}; tokens: {stats['input_tokens']} in, {stats['output_tokens']} out.")
    print(json.dumps(result))
    sys.exit(0)


ticket = TICKET.read_text(encoding="utf-8").strip()
print(f"Ticket ({TICKET.name}): {ticket}\n")

# 1. Routing
route = call(ROUTER_MODEL, "You route support tickets.", ticket, ROUTE_TICKET)
category = route["category"]
print(f"[route]   {ROUTER_MODEL} → {category} (confidence {route['confidence']:.2f})")
if route["confidence"] < MIN_CONFIDENCE:
    finish("(sent to a person: the router isn't sure)", category=category, handed_to="person")

# 2. Prompt chaining: step 1 → gate (code) → step 2
facts = call(ROUTER_MODEL, "You extract facts from support tickets. Copy ids exactly; don't guess.", ticket, EXTRACT_FACTS)
print(f"[chain 1] facts: order {facts['order_id'] or '—'}, {facts['problem']}, wants: {facts['wants']}")
if category == "refund" and not facts["order_id"]:  # the gate: a check in code, no model needed
    print("[gate]    no order id → stop; ask the customer")
    finish("Hi, sorry to hear that. Could you send the order number (it looks like A-1234)? Then we'll sort it out.",
           category=category, stopped_at="gate")
print("[gate]    facts complete → continue")

brief = f"Category: {category}\nOrder id: {facts['order_id']}\nProblem: {facts['problem']}\nWants: {facts['wants']}"
draft = call(WRITER_MODEL, PROMPTS[category], f"Write the reply from these facts only.\n{brief}")
print(f"[chain 2] draft 1 ({WRITER_MODEL}), {len(draft.split())} words")

# 3. Evaluator-optimizer: grade → revise with the feedback → grade, with a hard stop
for rnd in range(1, MAX_ROUNDS + 1):
    grade = call(EVALUATOR_MODEL, "You grade customer replies against the criteria. You didn't write the draft.",
                 f"{brief}\nCriteria:\n{CRITERIA}\n<draft>\n{draft}\n</draft>", schema=GRADE)
    if grade["passed"]:
        print(f"[eval {rnd}]  {EVALUATOR_MODEL} → pass")
        finish(draft, category=category, rounds=rnd, passed=True)
    print(f"[eval {rnd}]  {EVALUATOR_MODEL} → fail: {'; '.join(grade['problems'])}")
    if rnd == MAX_ROUNDS:
        break
    draft = call(WRITER_MODEL, PROMPTS[category],
                 f"Revise the reply. Fix exactly these problems and change nothing else.\n{brief}\n"
                 f"Reviewer feedback: {'; '.join(grade['problems'])}\n<draft>\n{draft}\n</draft>")
    print(f"[revise]  draft {rnd + 1}, {len(draft.split())} words")

finish(f"(sent to a person after {MAX_ROUNDS} rounds; last draft below)\n{draft}", category=category,
       rounds=MAX_ROUNDS, passed=False)
