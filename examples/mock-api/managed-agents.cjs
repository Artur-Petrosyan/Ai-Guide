// A mock of Claude Managed Agents (example 14): agents, environments, sessions and the session event stream.
//
// This is not a model and not a sandbox. The "agent" follows a script built from what your app sends back:
// on a user.message it asks for the data with your custom tool get_orders (agent.custom_tool_use, then
// session.status_idle with stop_reason requires_action); on your user.custom_tool_result it "writes" the CSV
// into the sandbox (agent.tool_use write), "runs" Python over it (agent.tool_use bash; the mock computes the same
// totals the command would) and answers (agent.message, session.status_idle with end_turn).
//
// Checks from the docs: every endpoint needs the beta header managed-agents-2026-04-01; an agent needs name
// and model; tools are agent_toolset_20260401 or custom ones with a name, description and input_schema; an environment
// created without networking gets unrestricted (the mock logs it); an archived agent can't start a session; a running
// session can't be deleted; a stream gets only the events emitted after it opens; a second result for the same
// custom tool call is accepted and has no effect. Usage and list_cost: Claude Opus 5.5 rates and $0.08 per
// session-hour while running. Token counts are made up.

const crypto = require("node:crypto");

const BETA = "managed-agents-2026-04-01";
const RATES = { "claude-opus-5-5": [4, 20], "claude-sonnet-5-5": [3, 15], "claude-haiku-5-5": [1, 5] }; // $ per MTok
const RUNTIME_PER_HOUR = 0.08;
const agents = new Map();
const environments = new Map();
const sessions = new Map();

const newId = (prefix) => `${prefix}_mock_${crypto.randomBytes(6).toString("hex")}`;
const now = () => new Date().toISOString();
const tokens = (x) => Math.ceil(JSON.stringify(x).length / 4);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function send(res, code, body) {
  res.writeHead(code, { "content-type": "application/json" });
  res.end(JSON.stringify(body));
}
const fail = (res, code, message, type = code === 404 ? "not_found_error" : "invalid_request_error") =>
  send(res, code, { type: "error", error: { type, message } });

// ---------- agents ----------
function checkTools(tools) {
  for (const t of tools || []) {
    if (t.type === "agent_toolset_20260401") continue;
    if (t.type === "custom") {
      if (!t.name || !t.description || !t.input_schema) return `custom tool needs name, description and input_schema`;
      continue;
    }
    return `unknown tool type ${JSON.stringify(t.type)}: the mock knows agent_toolset_20260401 and custom`;
  }
  return null;
}

function agentsApi(req, res, body, [id, action]) {
  if (req.method === "POST" && !id) {
    if (!body.name || !body.model) return fail(res, 400, "name and model are required");
    const problem = checkTools(body.tools);
    if (problem) return fail(res, 400, problem);
    const t = now();
    const agent = {
      type: "agent", id: newId("agent"), version: 1, name: body.name,
      model: typeof body.model === "string" ? { id: body.model, speed: "standard" } : body.model,
      system: body.system ?? null, description: body.description ?? null, tools: body.tools || [],
      mcp_servers: body.mcp_servers || [], skills: body.skills || [], metadata: body.metadata || {},
      created_at: t, updated_at: t, archived_at: null,
    };
    agents.set(agent.id, agent);
    console.log(`managed agents: agent ${agent.id} “${agent.name}” (${agent.model.id}), tools: ${agent.tools.map((x) => x.name || x.type).join(", ")}`);
    return send(res, 200, agent);
  }
  const agent = agents.get(id);
  if (!agent) return fail(res, 404, `agent ${id} not found`);
  if (req.method === "GET" && !action) return send(res, 200, agent);
  if (req.method === "POST" && action === "archive") {
    agent.archived_at = agent.archived_at || now();
    console.log(`managed agents: agent ${id} archived`);
    return send(res, 200, agent);
  }
  return fail(res, 400, `the mock does not support ${req.method} ${req.url}`);
}

// ---------- environments ----------
function environmentsApi(req, res, body, [id]) {
  if (req.method === "POST" && !id) {
    if (!body.name) return fail(res, 400, "name is required");
    const config = { type: "cloud", ...(body.config || {}) };
    if (config.type !== "cloud") return fail(res, 400, "the mock knows only cloud environments");
    if (!config.networking) {
      config.networking = { type: "unrestricted" }; // the docs: a create request that omits networking gets unrestricted
      console.log("managed agents: an environment without networking gets unrestricted network access");
    }
    const t = now();
    const env = { type: "environment", id: newId("env"), name: body.name, config, metadata: body.metadata || {}, created_at: t, updated_at: t, archived_at: null };
    environments.set(env.id, env);
    console.log(`managed agents: environment ${env.id} “${env.name}”, networking ${config.networking.type}`);
    return send(res, 200, env);
  }
  const env = environments.get(id);
  if (!env) return fail(res, 404, `environment ${id} not found`);
  if (req.method === "GET") return send(res, 200, env);
  if (req.method === "DELETE") {
    environments.delete(id);
    console.log(`managed agents: environment ${id} deleted`);
    return send(res, 200, { id, type: "environment_deleted" });
  }
  return fail(res, 400, `the mock does not support ${req.method} ${req.url}`);
}

// ---------- sessions ----------
function view(s) { // the session resource with the current usage
  const active = s.activeMs / 1000 + (s.runningSince ? (Date.now() - s.runningSince) / 1000 : 0);
  const [inRate, outRate] = RATES[s.agent.model.id] || RATES["claude-opus-5-5"];
  const cost = (s.usage.input_tokens * inRate + s.usage.output_tokens * outRate) / 1e6 + (active / 3600) * RUNTIME_PER_HOUR;
  return {
    ...s.resource, status: s.status, updated_at: now(),
    stats: { active_seconds: active, duration_seconds: (Date.now() - Date.parse(s.resource.created_at)) / 1000 },
    usage: { ...s.usage, active_seconds: active, list_cost: { amount: String(Math.round(cost * 100)), currency: "USD" } },
  };
}

function emit(s, type, fields = {}) {
  const event = { id: newId("sevt"), type, processed_at: now(), ...fields };
  s.events.push(event);
  for (const res of s.streams) res.write(`event: ${type}\ndata: ${JSON.stringify(event)}\n\n`);
  return event;
}

function setStatus(s, status, fields) {
  if (status === "running" && !s.runningSince) s.runningSince = Date.now();
  if (status !== "running" && s.runningSince) { s.activeMs += Date.now() - s.runningSince; s.runningSince = null; }
  s.status = status;
  return emit(s, `session.status_${status}`, fields);
}

function modelRequest(s, out) { // a span pair with made-up usage: the history so far is the input
  const start = emit(s, "span.model_request_start");
  const usage = { input_tokens: tokens(s.events) + 900, output_tokens: tokens(out) + 40, cache_creation_input_tokens: 0, cache_read_input_tokens: 0, speed: "standard" };
  s.usage.input_tokens += usage.input_tokens;
  s.usage.output_tokens += usage.output_tokens;
  return () => emit(s, "span.model_request_end", { model_request_start_id: start.id, is_error: false, model_usage: usage });
}

const text = (t) => [{ type: "text", text: t }];
const textOf = (content) => (content || []).filter((b) => b.type === "text").map((b) => b.text).join("\n");

function revenueTable(csv) { // what the agent's Python command prints
  const [head, ...rows] = csv.trim().split(/\r?\n/);
  const cols = head.split(",");
  const [p, q, pr] = ["product", "qty", "price"].map((c) => cols.indexOf(c));
  if (p < 0 || q < 0 || pr < 0) return null;
  const sums = new Map();
  for (const r of rows) {
    const c = r.split(",");
    sums.set(c[p], (sums.get(c[p]) || 0) + Number(c[q]) * Number(c[pr]));
  }
  const total = [...sums.values()].reduce((a, b) => a + b, 0);
  const lines = [...sums].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}: ${v} (${Math.round((v / total) * 100)}%)`);
  return { lines, total, rows: rows.length, top: lines[0] };
}

async function onUserMessage(s, event) {
  setStatus(s, "running");
  const custom = s.agent.tools.find((t) => t.type === "custom" && t.name === "get_orders");
  const question = textOf(event.content);
  if (!custom) {
    const end = modelRequest(s, question);
    emit(s, "agent.message", { content: text(`Mock: this agent has no get_orders tool, so there is no data to answer “${question}”.`) });
    end();
    setStatus(s, "idle", { stop_reason: { type: "end_turn" } });
    return;
  }
  const month = (question.match(/\b20\d\d-\d\d\b/) || [])[0];
  const end = modelRequest(s, question);
  emit(s, "agent.message", { content: text("I will get the orders from your system first.") });
  const use = emit(s, "agent.custom_tool_use", { name: "get_orders", input: month ? { month } : {}, evaluated_permission: "allow" });
  s.pending.add(use.id);
  end();
  await sleep(20);
  if (s.pending.has(use.id)) setStatus(s, "idle", { stop_reason: { type: "requires_action", event_ids: [use.id] } });
}

async function onToolResult(s, event) {
  if (!s.pending.has(event.custom_tool_use_id)) return; // a second result for the same call has no effect
  s.pending.delete(event.custom_tool_use_id);
  setStatus(s, "running");
  const csv = textOf(event.content);
  const table = event.is_error ? null : revenueTable(csv);
  let end = modelRequest(s, csv);
  if (!table) {
    emit(s, "agent.message", { content: text(`Mock: get_orders did not return a CSV with product, qty and price, so I cannot compute the revenue. It said: ${csv.slice(0, 200)}`) });
    end();
    setStatus(s, "idle", { stop_reason: { type: "end_turn" } });
    return;
  }
  const write = emit(s, "agent.tool_use", { name: "write", input: { file_path: "/workspace/orders.csv", content: csv }, evaluated_permission: "allow" });
  emit(s, "agent.tool_result", { tool_use_id: write.id, is_error: false, content: text("File created successfully at: /workspace/orders.csv") });
  end();
  await sleep(10);
  end = modelRequest(s, "bash");
  const command = "python3 -c \"import csv, collections; s = collections.Counter(); " +
    "[s.update({r['product']: int(r['qty']) * int(r['price'])}) for r in csv.DictReader(open('/workspace/orders.csv'))]; " +
    "t = sum(s.values()); [print(f'{k}: {v} ({round(v / t * 100)}%)') for k, v in s.most_common()]\"";
  const bash = emit(s, "agent.tool_use", { name: "bash", input: { command }, evaluated_permission: "allow" });
  emit(s, "agent.tool_result", { tool_use_id: bash.id, is_error: false, content: text(table.lines.join("\n")) });
  end();
  await sleep(10);
  end = modelRequest(s, table);
  const pretty = table.lines.map((l) => l.replace(/\d{4,}/, (d) => Number(d).toLocaleString("en-US")));
  emit(s, "agent.message", { content: text(`Mock: ${table.rows} orders, revenue ${table.total.toLocaleString("en-US")}. ` +
    `By product: ${pretty.join("; ")}. The top product is ${table.top.split(":")[0]}.`) });
  end();
  setStatus(s, "idle", { stop_reason: { type: "end_turn" } });
}

function sessionsApi(req, res, body, [id, sub, sub2]) {
  if (req.method === "POST" && !id) {
    const agentId = typeof body.agent === "string" ? body.agent : body.agent && body.agent.id;
    const agent = agents.get(agentId);
    if (!agent) return fail(res, 404, `agent ${agentId} not found`);
    if (agent.archived_at) return fail(res, 400, `agent ${agentId} is archived: new sessions cannot reference it`);
    if (!environments.has(body.environment_id)) return fail(res, 404, `environment ${body.environment_id} not found`);
    const t = now();
    const s = {
      agent, status: "idle", events: [], streams: new Set(), pending: new Set(), runningSince: null, activeMs: 0,
      usage: { input_tokens: 0, output_tokens: 0, cache_read_input_tokens: 0, cache_creation: { ephemeral_5m_input_tokens: 0, ephemeral_1h_input_tokens: 0 } },
      queue: Promise.resolve(),
      resource: {
        type: "session", id: newId("sesn"), title: body.title ?? null, environment_id: body.environment_id,
        agent: { ...agent }, metadata: body.metadata || {}, resources: [], vault_ids: [], outcome_evaluations: [],
        created_at: t, archived_at: null,
      },
    };
    sessions.set(s.resource.id, s);
    console.log(`managed agents: session ${s.resource.id} (agent ${agent.id} v${agent.version}, environment ${body.environment_id})`);
    return send(res, 200, view(s));
  }
  const s = sessions.get(id);
  if (!s) return fail(res, 404, `session ${id} not found`);
  if (!sub && req.method === "GET") return send(res, 200, view(s));
  if (!sub && req.method === "DELETE") {
    if (s.status === "running") return fail(res, 400, "a running session cannot be deleted: send user.interrupt first");
    emit(s, "session.deleted");
    for (const r of s.streams) r.end();
    sessions.delete(id);
    console.log(`managed agents: session ${id} deleted (${s.events.length} events)`);
    return send(res, 200, { id, type: "session_deleted" });
  }
  if (sub === "events" && sub2 === "stream" && req.method === "GET") {
    res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-cache", connection: "keep-alive" });
    res.write(": the stream is open\n\n");
    s.streams.add(res);
    res.on("close", () => s.streams.delete(res));
    return;
  }
  if (sub === "events" && !sub2 && req.method === "GET") return send(res, 200, { data: s.events, has_more: false });
  if (sub === "events" && !sub2 && req.method === "POST") {
    const incoming = Array.isArray(body.events) ? body.events : [];
    if (!incoming.length) return fail(res, 400, "events must be a non-empty list");
    const known = ["user.message", "user.custom_tool_result", "user.interrupt", "user.tool_confirmation"];
    const bad = incoming.find((e) => !known.includes(e.type));
    if (bad) return fail(res, 400, `the mock does not handle events of type ${JSON.stringify(bad.type)}`);
    const unknownCall = incoming.find((e) => e.type === "user.custom_tool_result" && !s.events.some((x) => x.id === e.custom_tool_use_id && x.type === "agent.custom_tool_use"));
    if (unknownCall) return fail(res, 400, `custom_tool_use_id ${unknownCall.custom_tool_use_id} is not a custom tool call of this session`);
    const accepted = incoming.map((e) => emit(s, e.type, e));
    send(res, 200, { data: accepted });
    for (const e of accepted) {
      s.queue = s.queue.then(async () => {
        await sleep(15);
        if (e.type === "user.message") await onUserMessage(s, e);
        else if (e.type === "user.custom_tool_result") await onToolResult(s, e);
        else if (e.type === "user.interrupt" && s.status === "running") setStatus(s, "idle", { stop_reason: { type: "end_turn" } });
      }).catch((err) => console.log(`managed agents: script error ${err.message}`));
    }
    return;
  }
  return fail(res, 400, `the mock does not support ${req.method} ${req.url}`);
}

// Returns false when the URL is not a Managed Agents endpoint.
function handle(req, res, buf) {
  const url = new URL(req.url, "http://mock");
  const [, kind, ...rest] = url.pathname.split("/").filter(Boolean);
  if (!["agents", "environments", "sessions"].includes(kind)) return false;
  if (!String(req.headers["anthropic-beta"] || "").includes(BETA)) {
    console.log(`request rejected: ${req.method} ${url.pathname} without the beta header ${BETA}`);
    return fail(res, 400, `Managed Agents endpoints require the beta header ${BETA}`);
  }
  let body = {};
  try { body = buf.length ? JSON.parse(buf.toString("utf8")) : {}; } catch { return fail(res, 400, "invalid JSON"); }
  if (kind === "agents") return agentsApi(req, res, body, rest);
  if (kind === "environments") return environmentsApi(req, res, body, rest);
  return sessionsApi(req, res, body, rest);
}

module.exports = { handle };
