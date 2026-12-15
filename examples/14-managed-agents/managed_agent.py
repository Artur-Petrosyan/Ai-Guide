"""Claude Managed Agents: Anthropic runs the agent loop and the sandbox; your code sends events and runs your own tools.

What it shows:
- the four parts: an agent (model, system prompt, tools), an environment (a cloud sandbox), a session, events;
- the agent and the environment are created once and reused by id (.managed.json next to the script),
  the way ant apply keeps ids in claude-lock.json. The other way: the same agent as a Markdown file in agents/ and the
  environment as YAML in environments/; after ant apply the script takes their ids from claude-lock.json;
- two kinds of tools: the prebuilt agent toolset (bash, files) runs in the sandbox, on Anthropic's side;
  the custom tool get_orders runs here, on your machine. The sandbox has no copy of orders.csv: it gets only
  what the tool returns;
- the event stream: it is opened before the message is sent; agent.message, agent.tool_use, agent.custom_tool_use
  answered with user.custom_tool_result; session.status_idle with stop_reason requires_action (it waits for you)
  or end_turn (the answer is ready);
- the cost at the end, from the session's usage: tokens and session runtime. Then the session is deleted:
  transcripts are kept until you delete them.

Run:
  pip install -U anthropic
  ant auth login                 (or the environment variable ANTHROPIC_API_KEY)
  python managed_agent.py                   the default question about orders.csv
  python managed_agent.py "question"
  python managed_agent.py cleanup           archive the agent, delete the environment and .managed.json

Paid: claude-opus-5-5 tokens and session runtime, $0.08 per session-hour while the session is running;
one run is a few model requests and a few seconds of runtime. The sandbox gets limited networking with no hosts allowed.
"""

import json
import re
import sys
from pathlib import Path

import anthropic

sys.stdout.reconfigure(encoding="utf-8")  # UTF-8 output in the Windows console and when redirected to a file

HERE = Path(__file__).resolve().parent
STATE = HERE / ".managed.json"  # the ids of the agent and the environment: create once, reuse
LOCK = HERE / "claude-lock.json"  # the other way: ant apply creates them from agents/ and environments/ and writes ids here
MODEL = "claude-opus-5-5"

AGENT = {
    "name": "Orders analyst",
    "model": MODEL,
    "system": "You analyze sales data. Get the data with get_orders, save it to a file and compute with Python in the "
              "sandbox; never estimate numbers by eye. Answer in three or four sentences with the key figures.",
    "tools": [
        {   # the prebuilt tools run in the sandbox; the web is not needed here, so it is off
            "type": "agent_toolset_20260401",
            "configs": [{"name": "web_search", "enabled": False}, {"name": "web_fetch", "enabled": False}],
        },
        {   # a custom tool: Claude asks for it, this script runs it and sends the result back
            "type": "custom",
            "name": "get_orders",
            "description": "Returns the company's orders as CSV with the columns date, product, region, qty and price "
                           "(price per unit, in dollars). Use it whenever a question needs order or revenue data: the "
                           "sandbox has no copy of the data. Pass month as YYYY-MM to get one month, or omit it to get "
                           "all orders. Save the CSV to a file before computing anything.",
            "input_schema": {"type": "object", "properties": {
                "month": {"type": "string", "description": "Optional: one month, YYYY-MM"}}},
        },
    ],
}
# Set networking explicitly: an environment created without it gets unrestricted network access.
ENVIRONMENT = {"name": "orders-sandbox",
               "config": {"type": "cloud", "networking": {"type": "limited", "allow_package_managers": False}}}


def get_orders(month: str | None = None) -> str:
    """The custom tool: runs on your machine, reads orders.csv next to the script."""
    head, *rows = (HERE / "orders.csv").read_text(encoding="utf-8").splitlines()
    if month:
        if not re.fullmatch(r"\d{4}-\d{2}", month):
            raise ValueError("month must be YYYY-MM")
        rows = [r for r in rows if r.startswith(month)]
    return "\n".join([head, *rows])


TOOLS = {"get_orders": get_orders}
client = anthropic.Anthropic()


def load_state() -> dict:
    return json.loads(STATE.read_text(encoding="utf-8")) if STATE.exists() else {}


def save_state(state: dict) -> None:
    STATE.write_text(json.dumps(state, indent=2), encoding="utf-8")


def from_lock(path: str):
    """The id that ant apply recorded for this file, or None."""
    if not LOCK.exists():
        return None
    resource = json.loads(LOCK.read_text(encoding="utf-8")).get("resources", {}).get(path)
    return resource["id"] if resource else None


def ensure_agent(state: dict):
    if lock_id := from_lock("./agents/orders-analyst.md"):  # made with ant apply: it manages the agent
        print(f"The agent {lock_id} from claude-lock.json.")
        return client.beta.agents.retrieve(lock_id)
    if state.get("agent_id"):
        try:
            agent = client.beta.agents.retrieve(state["agent_id"])
            if not agent.archived_at:
                return agent
        except anthropic.NotFoundError:
            pass
    agent = client.beta.agents.create(**AGENT)
    state.update(agent_id=agent.id, agent_version=agent.version)
    save_state(state)
    print(f"Created the agent {agent.id} (version {agent.version}).")
    return agent


def ensure_environment(state: dict):
    if lock_id := from_lock("./environments/orders-sandbox.yaml"):
        print(f"The environment {lock_id} from claude-lock.json.")
        return client.beta.environments.retrieve(lock_id)
    if state.get("environment_id"):
        try:
            return client.beta.environments.retrieve(state["environment_id"])
        except anthropic.NotFoundError:
            pass
    env = client.beta.environments.create(**ENVIRONMENT)
    state.update(environment_id=env.id)
    save_state(state)
    print(f"Created the environment {env.id}.")
    return env


def cleanup() -> None:
    """Removes only what this script created; ant apply --prune removes what ant apply created."""
    state = load_state()
    if state.get("agent_id"):
        client.beta.agents.archive(state["agent_id"])  # read-only: no new sessions; existing ones keep running
        print(f"Archived the agent {state['agent_id']}.")
    if state.get("environment_id"):
        client.beta.environments.delete(state["environment_id"])
        print(f"Deleted the environment {state['environment_id']}.")
    STATE.unlink(missing_ok=True)


def run(question: str) -> None:
    state = load_state()
    agent, env = ensure_agent(state), ensure_environment(state)
    session = client.beta.sessions.create(agent=agent.id, environment_id=env.id, title="A question about orders")
    print(f"Session {session.id}\nQuestion: {question}\n")
    try:
        # Open the stream first: it delivers only the events emitted after it opens.
        with client.beta.sessions.events.stream(session.id) as stream:
            client.beta.sessions.events.send(session.id, events=[
                {"type": "user.message", "content": [{"type": "text", "text": question}]}])
            for event in stream:
                if event.type == "agent.message":
                    print("[agent] " + "".join(b.text for b in event.content if b.type == "text"))
                elif event.type == "agent.tool_use":  # runs in the sandbox, on Anthropic's side
                    print(f"[sandbox] {event.name} {json.dumps(event.input, ensure_ascii=False)[:100]}")
                elif event.type == "agent.custom_tool_use":  # runs here
                    if event.evaluated_permission not in (None, "allow"):  # "ask" waits for user.tool_confirmation
                        print(f"[your machine] {event.name}: {event.evaluated_permission}, not run")
                        continue
                    try:
                        out, error = TOOLS[event.name](**event.input), False
                    except Exception as e:  # the error goes to the agent: let it try another way
                        out, error = f"Error: {e}", True
                    print(f"[your machine] {event.name} {json.dumps(event.input)} → {len(out)} chars")
                    client.beta.sessions.events.send(session.id, events=[{
                        "type": "user.custom_tool_result", "custom_tool_use_id": event.id,
                        "content": [{"type": "text", "text": out}], "is_error": error}])
                elif event.type == "session.status_idle":
                    if event.stop_reason.type == "requires_action":
                        continue  # it waits for an answer to a call; ours went out when the call arrived
                    print(f"\n[session] idle: {event.stop_reason.type}")
                    break
                elif event.type in ("session.error", "session.status_terminated"):
                    print(f"\n[session] {event.type}: {getattr(getattr(event, 'error', None), 'message', '')}")
                    break
    finally:
        s = client.beta.sessions.retrieve(session.id)
        u = s.usage
        cost = f"{int(u.list_cost.amount) / 100:.2f}" if u.list_cost else "?"  # the API gives whole cents
        print(f"Usage: {u.input_tokens} input and {u.output_tokens} output tokens, "
              f"{u.active_seconds or 0:.1f} s of runtime; list cost ${cost}")
        if s.status == "running":  # a running session can't be deleted
            client.beta.sessions.events.send(session.id, events=[{"type": "user.interrupt"}])
            print(f"The session is still running: interrupted it; delete {session.id} later.")
        else:
            client.beta.sessions.delete(session.id)  # its events and sandbox go with it
            print(f"Deleted the session {session.id}.")


if __name__ == "__main__":
    args = sys.argv[1:]
    if args[:1] == ["cleanup"]:
        cleanup()
    else:
        run(args[0] if args else "What is the revenue by product in our orders, and which product brings the most?")
