// Serving the built site (dist/) from the same process as the API, with AG_SERVE_DIST=1.
// - Only files inside dist/ are served: the resolved path must stay inside it (no "../").
// - Any other path gets index.html, so the router in the browser handles /learn/…, /studio and so on;
//   a missing file under /assets/ or /examples-raw/ is a 404.
// - HTML gets a Content-Security-Policy: scripts only from this site, nothing can frame it. antd writes styles
//   at runtime, so inline styles are allowed; the code highlighter uses the JavaScript RegExp engine, no WebAssembly.
import { createReadStream, statSync } from "node:fs";
import { extname, join, resolve, sep } from "node:path";

const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8", ".svg": "image/svg+xml",
  ".png": "image/png", ".jpg": "image/jpeg", ".ico": "image/x-icon", ".woff2": "font/woff2", ".txt": "text/plain; charset=utf-8",
  ".md": "text/plain; charset=utf-8", ".py": "text/plain; charset=utf-8", ".csv": "text/plain; charset=utf-8",
};
const CSP = [
  "default-src 'self'", "script-src 'self'", "style-src 'self' 'unsafe-inline'", "img-src 'self' data:",
  "font-src 'self' data:", "connect-src 'self'", "frame-ancestors 'none'", "base-uri 'self'", "form-action 'self'",
].join("; ");

export function createStatic(distDir) {
  const root = resolve(distDir);
  const fileAt = (pathname) => {
    let decoded;
    try {
      decoded = decodeURIComponent(pathname);
    } catch {
      return null;
    }
    const full = resolve(join(root, decoded));
    if (full !== root && !full.startsWith(root + sep)) return null;
    try {
      return statSync(full).isFile() ? full : null;
    } catch {
      return null;
    }
  };
  return function handleStatic(req, res) {
    if (req.method !== "GET" && req.method !== "HEAD") {
      res.writeHead(405, { allow: "GET, HEAD" });
      return res.end();
    }
    const { pathname } = new URL(req.url, "http://local");
    const found = fileAt(pathname);
    // Built files live under /assets/ and /examples-raw/: a missing one there is a 404, not a page of the app.
    // Everything else is a route of the app, even with a dot in it (/examples/18-patterns/support_workflows.py).
    if (!found && /^\/(assets|examples-raw)\//.test(pathname)) {
      res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
      return res.end("Not found");
    }
    const file = found || join(root, "index.html");
    const ext = extname(file);
    const headers = {
      "content-type": TYPES[ext] || "application/octet-stream",
      "x-content-type-options": "nosniff",
      "referrer-policy": "strict-origin-when-cross-origin",
      // hashed assets never change; index.html must be checked every time
      "cache-control": pathname.startsWith("/assets/") ? "public, max-age=31536000, immutable" : "no-cache",
    };
    if (ext === ".html") headers["content-security-policy"] = CSP;
    res.writeHead(200, headers);
    if (req.method === "HEAD") return res.end();
    createReadStream(file).pipe(res);
  };
}
