// The runnable examples (examples/ at the project root) on the site:
//  - src/generated/examples-index.json lists every file, for the /examples pages;
//  - the dev server answers /examples-raw/<path> with the file as text;
//  - the build copies the files to dist/examples-raw/.
// Files the examples write when they run (out/, caches, installed packages) are left out.
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DIR = join(ROOT, "examples");
const SKIP = new Set(["node_modules", "__pycache__", ".venv", "venv", "out", ".pytest_cache", ".git"]);

export function listExamples() {
  const files = [];
  const walk = (dir) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      if (SKIP.has(e.name)) continue;
      const full = join(dir, e.name);
      if (e.isDirectory()) walk(full);
      else if (/\.tmp\.\d+/.test(e.name)) continue; // an editor's temporary file: gone a moment later
      else {
        try {
          files.push({ path: relative(DIR, full).split(sep).join("/"), size: statSync(full).size });
        } catch (err) {
          if (err.code !== "ENOENT") throw err; // deleted between readdir and stat
        }
      }
    }
  };
  if (existsSync(DIR)) walk(DIR);
  return files.sort((a, b) => a.path.localeCompare(b.path));
}

function writeIndex() {
  const out = join(ROOT, "src", "generated", "examples-index.json");
  const json = `${JSON.stringify(listExamples(), null, 1)}\n`;
  mkdirSync(dirname(out), { recursive: true });
  if (!existsSync(out) || readFileSync(out, "utf8") !== json) writeFileSync(out, json);
}

export function examplesPlugin() {
  return {
    name: "ai-guide-examples",
    buildStart() {
      writeIndex();
    },
    configureServer(server) {
      server.watcher.add(DIR);
      const changed = (file) => {
        if (!resolve(file).startsWith(DIR + sep)) return;
        try {
          writeIndex();
        } catch (err) { // a failed index refresh must not stop the dev server
          server.config.logger.warn(`examples index: ${err.message}`);
        }
      };
      server.watcher.on("add", changed);
      server.watcher.on("unlink", changed);
      // /examples/… is a page of the site; the dev server would otherwise serve the file from the examples/ folder
      server.middlewares.use((req, res, next) => {
        if (/^\/examples(\/|$|\?)/.test(req.url || "") && String(req.headers.accept || "").includes("text/html")) req.url = "/";
        next();
      });
      server.middlewares.use("/examples-raw", (req, res, next) => {
        let rel;
        try {
          rel = decodeURIComponent((req.url || "").split("?")[0]).replace(/^\/+/, "");
        } catch {
          return next();
        }
        const file = resolve(DIR, rel);
        // only files inside examples/, and only ones the index lists
        if (!file.startsWith(DIR + sep) || !existsSync(file) || !statSync(file).isFile()) return next();
        if (rel.split("/").some((part) => SKIP.has(part))) return next();
        res.setHeader("Content-Type", "text/plain; charset=utf-8");
        res.end(readFileSync(file));
      });
    },
    generateBundle() {
      for (const f of listExamples()) {
        this.emitFile({ type: "asset", fileName: `examples-raw/${f.path}`, source: readFileSync(join(DIR, f.path)) });
      }
    },
  };
}
