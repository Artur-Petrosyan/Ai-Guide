// Claude Managed Agents: Anthropic runs the agent loop and the sandbox; your code sends events and runs your own tools.
//
// What it shows:
// - the four parts: an agent (model, system prompt, tools), an environment (a cloud sandbox), a session, events;
// - the agent and the environment are created once and reused by id (.managed.json next to the script),
//   the way ant apply keeps ids in claude-lock.json. The other way: the same agent as a Markdown file in agents/ and the
//   environment as YAML in environments/; after ant apply the script takes their ids from claude-lock.json;
// - two kinds of tools: the prebuilt agent toolset (bash, files) runs in the sandbox, on Anthropic's side;
//   the custom tool get_orders runs here, on your machine. The sandbox has no copy of orders.csv: it gets only
//   what the tool returns;
// - the event stream: it is opened before the message is sent; agent.message, agent.tool_use, agent.custom_tool_use
//   answered with user.custom_tool_result; session.status_idle with stop_reason requires_action (it waits for you)
//   or end_turn (the answer is ready);
// - the cost at the end, from the session's usage: tokens and session runtime. Then the session is deleted:
//   transcripts are kept until you delete them.
//
// Run:
//   npm install @anthropic-ai/sdk
//   ant auth login                 (or the environment variable ANTHROPIC_API_KEY)
//   node managed_agent.mjs                   the default question about orders.csv
//   node managed_agent.mjs "question"
//   node managed_agent.mjs cleanup           archive the agent, delete the environment and .managed.json
//
// Paid: claude-opus-5-5 tokens and session runtime, $0.08 per session-hour while the session is running;
// one run is a few model requests and a few seconds of runtime. The sandbox gets limited networking with no hosts allowed.

import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import Anthropic from "@anthropic-ai/sdk";

const HERE = dirname(fileURLToPath(import.meta.url));
const STATE = join(HERE, ".managed.json"); // the ids of the agent and the environment: create once, reuse
const LOCK = join(HERE, "claude-lock.json"); // the other way: ant apply creates them from agents/ and environments/ and writes ids here
const MODEL = "claude-opus-5-5";

const AGENT = {
  name: "Orders analyst",
  model: MODEL,
  system: "You analyze sales data. Get the data with get_orders, save it to a file and compute with Python in the " +
    "sandbox; never estimate numbers by eye. Answer in three or four sentences with the key figures.",
  tools: [
    { // the prebuilt tools run in the sandbox; the web is not needed here, so it is off
      type: "agent_toolset_20260401",
      configs: [{ name: "web_search", enabled: false }, { name: "web_fetch", enabled: false }],
    },
    { // a custom tool: Claude asks for it, this script runs it and sends the result back
      type: "custom",
      name: "get_orders",
      description: "Returns the company's orders as CSV with the columns date, product, region, qty and price " +
        "(price per unit, in dollars). Use it whenever a question needs order or revenue data: the " +
        "sandbox has no copy of the data. Pass month as YYYY-MM to get one month, or omit it to get " +
        "all orders. Save the CSV to a file before computing anything.",
      input_schema: { type: "object", properties: { month: { type: "string", description: "Optional: one month, YYYY-MM" } } },
    },
  ],
};
// Set networking explicitly: an environment created without it gets unrestricted network access.
const ENVIRONMENT = { name: "orders-sandbox", config: { type: "cloud", networking: { type: "limited", allow_package_managers: false } } };

// The custom tool: runs on your machine, reads orders.csv next to the script.
function getOrders({ month } = {}) {
  let [head, ...rows] = readFileSync(join(HERE, "orders.csv"), "utf8").split(/\r?\n/).filter(Boolean);
  if (month) {
    if (!/^\d{4}-\d{2}$/.test(month)) throw new Error("month must be YYYY-MM");
    rows = rows.filter((r) => r.startsWith(month));
  }
  return [head, ...rows].join("\n");
}

const TOOLS = { get_orders: getOrders };
const client = new Anthropic();

const loadState = () => (existsSync(STATE) ? JSON.parse(readFileSync(STATE, "utf8")) : {});
const saveState = (state) => writeFileSync(STATE, JSON.stringify(state, null, 2));

// The id that ant apply recorded for this file, or null.
function fromLock(path) {
  if (!existsSync(LOCK)) return null;
  return JSON.parse(readFileSync(LOCK, "utf8")).resources?.[path]?.id ?? null;
}

async function ensureAgent(state) {
  const lockId = fromLock("./agents/orders-analyst.md");
  if (lockId) { // made with ant apply: it manages the agent
    console.log(`The agent ${lockId} from claude-lock.json.`);
    return client.beta.agents.retrieve(lockId);
  }
  if (state.agent_id) {
    try {
      const agent = await client.beta.agents.retrieve(state.agent_id);
      if (!agent.archived_at) return agent;
    } catch (e) {
      if (!(e instanceof Anthropic.NotFoundError)) throw e;
    }
  }
  const agent = await client.beta.agents.create(AGENT);
  Object.assign(state, { agent_id: agent.id, agent_version: agent.version });
  saveState(state);
  console.log(`Created the agent ${agent.id} (version ${agent.version}).`);
  return agent;
}

async function ensureEnvironment(state) {
  const lockId = fromLock("./environments/orders-sandbox.yaml");
  if (lockId) {
    console.log(`The environment ${lockId} from claude-lock.json.`);
    return client.beta.environments.retrieve(lockId);
  }
  if (state.environment_id) {
    try {
      return await client.beta.environments.retrieve(state.environment_id);
    } catch (e) {
      if (!(e instanceof Anthropic.NotFoundError)) throw e;
    }
  }
  const env = await client.beta.environments.create(ENVIRONMENT);
  Object.assign(state, { environment_id: env.id });
  saveState(state);
  console.log(`Created the environment ${env.id}.`);
  return env;
}

// Removes only what this script created; ant apply --prune removes what ant apply created.
async function cleanup() {
  const state = loadState();
  if (state.agent_id) {
    await client.beta.agents.archive(state.agent_id); // read-only: no new sessions; existing ones keep running
    console.log(`Archived the agent ${state.agent_id}.`);
  }
  if (state.environment_id) {
    await client.beta.environments.delete(state.environment_id);
    console.log(`Deleted the environment ${state.environment_id}.`);
  }
  rmSync(STATE, { force: true });
}

async function run(question) {
  const state = loadState();
  const agent = await ensureAgent(state);
  const env = await ensureEnvironment(state);
  const session = await client.beta.sessions.create({ agent: agent.id, environment_id: env.id, title: "A question about orders" });
  console.log(`Session ${session.id}\nQuestion: ${question}\n`);
  try {
    // Open the stream first: it delivers only the events emitted after it opens.
    const stream = await client.beta.sessions.events.stream(session.id);
    await client.beta.sessions.events.send(session.id, { events: [{ type: "user.message", content: [{ type: "text", text: question }] }] });
    loop: for await (const event of stream) {
      switch (event.type) {
        case "agent.message":
          console.log("[agent] " + event.content.filter((b) => b.type === "text").map((b) => b.text).join(""));
          break;
        case "agent.tool_use": // runs in the sandbox, on Anthropic's side
          console.log(`[sandbox] ${event.name} ${JSON.stringify(event.input).slice(0, 100)}`);
          break;
        case "agent.custom_tool_use": { // runs here
          if (event.evaluated_permission && event.evaluated_permission !== "allow") { // "ask" waits for user.tool_confirmation
            console.log(`[your machine] ${event.name}: ${event.evaluated_permission}, not run`);
            break;
          }
          let out, error = false;
          try {
            out = TOOLS[event.name](event.input);
          } catch (e) { // the error goes to the agent: let it try another way
            out = `Error: ${e.message}`;
            error = true;
          }
          console.log(`[your machine] ${event.name} ${JSON.stringify(event.input)} → ${out.length} chars`);
          await client.beta.sessions.events.send(session.id, { events: [{
            type: "user.custom_tool_result", custom_tool_use_id: event.id,
            content: [{ type: "text", text: out }], is_error: error }] });
          break;
        }
        case "session.status_idle":
          if (event.stop_reason.type === "requires_action") break; // it waits for an answer to a call; ours went out already
          console.log(`\n[session] idle: ${event.stop_reason.type}`);
          break loop;
        case "session.error":
        case "session.status_terminated":
          console.log(`\n[session] ${event.type}: ${event.error?.message ?? ""}`);
          break loop;
      }
    }
  } finally {
    const s = await client.beta.sessions.retrieve(session.id);
    const u = s.usage;
    console.log(`Usage: ${u.input_tokens} input and ${u.output_tokens} output tokens, ` +
      `${(u.active_seconds ?? 0).toFixed(1)} s of runtime; list cost $${u.list_cost ? (Number(u.list_cost.amount) / 100).toFixed(2) : "?"}`);
    if (s.status === "running") { // a running session can't be deleted
      await client.beta.sessions.events.send(session.id, { events: [{ type: "user.interrupt" }] });
      console.log(`The session is still running: interrupted it; delete ${session.id} later.`);
    } else {
      await client.beta.sessions.delete(session.id); // its events and sandbox go with it
      console.log(`Deleted the session ${session.id}.`);
    }
  }
}

const args = process.argv.slice(2);
if (args[0] === "cleanup") await cleanup();
else await run(args[0] ?? "What is the revenue by product in our orders, and which product brings the most?");
