// A fingerprint of every page of the running site, to check that a change (a refactoring, say) left the pages exactly
// as they were. It drives a headless Chrome or Edge over the DevTools protocol (no packages: Node's own WebSocket),
// opens each page in English and Russian, waits until the page stops changing, and stores three hashes per page:
// the whole app, the content area and its visible text. Random ids (antd, React useId) are ignored.
//
//   npm run dev                                        (and `npm run server` for the account pages)
//   node scripts/qa/page-snapshot.mjs --out before.json
//   … change the code …
//   node scripts/qa/page-snapshot.mjs --out after.json --compare before.json
//
// Account pages need a signed-in admin: AG_QA_LOGIN and AG_QA_PASSWORD (a test account on your local server).
// The browser: CHROME_PATH, or Chrome / Edge in their usual Windows, macOS or Linux places.
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, all) => (a.startsWith("--") ? [...acc, [a.slice(2), all[i + 1]?.startsWith("--") ? true : all[i + 1] ?? true]] : acc), []));
const BASE = args.base || "http://127.0.0.1:5180";
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const BROWSERS = [
  process.env.CHROME_PATH,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
].filter(Boolean);

async function pageList() {
  if (args.compare) return Object.keys(JSON.parse(readFileSync(args.compare, "utf8"))).filter((k) => k.startsWith("en ")).map((k) => k.slice(3));
  const tracks = join(ROOT, "src/features/lessons/model/data/tracks.js");
  const { LESSONS } = await import(pathToFileURL(tracks).href);
  return [
    "/", "/examples", "/examples/01-agent-loop", "/examples/18-patterns/support_workflows.py",
    ...LESSONS.filter((l) => l.status === "ready").map((l) => `/learn/${l.slug}`),
    "/signin", "/community", "/nope-404",
    ...(process.env.AG_QA_LOGIN ? ["/account", "/studio", "/admin"] : []),
    ...String(args.extra || "").split(",").filter(Boolean),
  ];
}

// --- a minimal DevTools protocol client
async function launch() {
  const exe = BROWSERS.find(existsSync);
  if (!exe) throw new Error("No Chrome or Edge found: set CHROME_PATH");
  const profile = mkdtempSync(join(tmpdir(), "ag-snapshot-"));
  const proc = spawn(exe, ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--no-first-run",
    "--no-default-browser-check", "--disable-extensions", "--window-size=1100,900", "about:blank"], { stdio: "ignore" });
  let port = null;
  for (let i = 0; i < 100 && !port; i++) {
    await sleep(100);
    const f = join(profile, "DevToolsActivePort");
    if (existsSync(f)) port = readFileSync(f, "utf8").split("\n")[0].trim();
  }
  if (!port) throw new Error("The browser did not open its DevTools port");
  const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const ws = new WebSocket(targets.find((t) => t.type === "page").webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0;
  const waiting = new Map();
  const listeners = [];
  ws.onmessage = (e) => {
    const msg = JSON.parse(e.data);
    if (msg.id && waiting.has(msg.id)) {
      const { resolve, reject } = waiting.get(msg.id);
      waiting.delete(msg.id);
      msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result);
    } else if (msg.method) listeners.forEach((l) => l(msg));
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    waiting.set(++id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
  const once = (method) => new Promise((r) => { const l = (m) => { if (m.method === method) { listeners.splice(listeners.indexOf(l), 1); r(m); } }; listeners.push(l); });
  const evaluate = async (expression) => {
    const { result, exceptionDetails } = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description || exceptionDetails.text);
    return result.value;
  };
  await send("Page.enable");
  await send("Runtime.enable");
  await send("Emulation.setDeviceMetricsOverride", { width: 1100, height: 900, deviceScaleFactor: 1, mobile: false });
  await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: "light" }] });
  const errors = [];
  listeners.push((m) => {
    if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.exception?.description?.split("\n")[0] || "exception");
    if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") errors.push(String(m.params.args?.[0]?.value || m.params.args?.[0]?.description || "").slice(0, 160));
  });
  const go = async (url) => {
    const loaded = once("Page.loadEventFired");
    await send("Page.navigate", { url });
    await loaded;
  };
  const close = () => {
    ws.close();
    proc.kill();
    // the temporary browser profile; Windows may still hold its files for a moment — then the system's temp cleanup gets it
    setTimeout(() => {
      try {
        rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
      } catch {
        /* left in the temp folder */
      }
    }, 1500);
  };
  return { evaluate, go, close, errors };
}

// In the page: the hashes, once the app has rendered (no skeleton or spinner left).
const MEASURE = `(async () => {
  const root = document.getElementById("root");
  if (!root || !root.children.length || document.querySelector(".ant-skeleton, #root .ant-spin-spinning")) return null;
  const norm = (h) => h.replace(/css-dev-only-do-not-override-[\\w-]+/g, "CSS").replace(/«[^»]*»|_r_[0-9a-z]+_|:r[0-9a-z]+:/g, "RID")
    .replace(/\\b(rc[-_][\\w-]+)/g, "RC").replace(/\\s+/g, " ");
  const hash = async (s) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))]
    .map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 16);
  const main = document.querySelector(".ag-content") || root;
  return { all: await hash(norm(root.innerHTML)), main: await hash(norm(main.innerHTML)), text: await hash(main.innerText) };
})()`;

async function snapshot() {
  const pages = await pageList();
  const b = await launch();
  const out = {};
  try {
    await b.go(`${BASE}/`);
    if (process.env.AG_QA_LOGIN) {
      const status = await b.evaluate(`fetch("/api/auth/login", { method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ login: ${JSON.stringify(process.env.AG_QA_LOGIN)}, password: ${JSON.stringify(process.env.AG_QA_PASSWORD || "")} }) }).then((r) => r.status)`);
      if (status !== 200) throw new Error(`Sign-in failed: ${status}`);
    }
    // every page in both languages with Claude Code, then again with the OpenCode switch on ("en+opencode /learn/…")
    for (const [lang, agent] of [["en", "claude"], ["ru", "claude"], ["en", "opencode"], ["ru", "opencode"]]) {
      await b.evaluate(`localStorage.setItem("ag.lang", "${lang}"); localStorage.setItem("ag.code", "py"); localStorage.setItem("ag.agent", "${agent}"); localStorage.setItem("ag.mode", "light")`);
      for (const p of pages) {
        b.errors.length = 0;
        await b.go(BASE + p);
        // the page is done when three readings in a row, 250 ms apart, are the same (lazy chunks, shiki, fetches)
        let last = null, same = 0, value = null;
        for (let i = 0; i < 60 && same < 3; i++) {
          await sleep(250);
          value = await b.evaluate(MEASURE);
          const key = JSON.stringify(value);
          same = value && key === last ? same + 1 : 0;
          last = key;
        }
        out[`${lang}${agent === "opencode" ? "+opencode" : ""} ${p}`] = { ...value, ...(b.errors.length ? { errors: [...new Set(b.errors)] } : {}) };
        process.stdout.write(".");
      }
    }
  } finally {
    b.close();
  }
  process.stdout.write("\n");
  return out;
}

const result = await snapshot();
if (args.out) writeFileSync(args.out, JSON.stringify(result, null, 1));
const withErrors = Object.entries(result).filter(([, v]) => v.errors);
for (const [page, v] of withErrors) console.log(`console errors on ${page}: ${v.errors.join(" | ")}`);
if (args.compare) {
  const before = JSON.parse(readFileSync(args.compare, "utf8"));
  const changed = Object.keys(before).filter((k) => JSON.stringify({ ...before[k], errors: undefined }) !== JSON.stringify({ ...result[k], errors: undefined }));
  for (const k of changed) {
    const parts = ["all", "main", "text"].filter((f) => before[k]?.[f] !== result[k]?.[f]);
    console.log(`changed: ${k} (${parts.join(", ")})`);
  }
  console.log(`${Object.keys(before).length - changed.length} of ${Object.keys(before).length} pages unchanged`);
  process.exitCode = changed.length || withErrors.length ? 1 : 0;
} else console.log(`${Object.keys(result).length} pages`);
