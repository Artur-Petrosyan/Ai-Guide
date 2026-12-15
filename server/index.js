// The AI Handbook server: the API for signing in, users and uploaded lessons; optionally the built site too.
//   npm run server                 the API on http://127.0.0.1:5182 (Vite's dev server sends /api here)
//   AG_SERVE_DIST=1 npm run server  the API and the built site from dist/, in one process
// Settings: server/config.js. The first admin: npm run admin -- create <login>
import { createServer } from "node:http";
import { pathToFileURL } from "node:url";
import { createApi } from "./api.js";
import { createLimiter, createSessions } from "./auth.js";
import { loadConfig } from "./config.js";
import { openDb } from "./db.js";
import { sendJson } from "./http.js";
import { createStatic } from "./static.js";

export function createApp(config, { db = openDb(config.dbPath), now } = {}) {
  const sessions = createSessions(db, { secure: config.secureCookies, now });
  const limiter = createLimiter({ now });
  const handleApi = createApi({ db, sessions, limiter, config });
  const handleStatic = config.serveDist ? createStatic(config.distDir) : null;
  const server = createServer(async (req, res) => {
    if (await handleApi(req, res)) return;
    if (handleStatic) return handleStatic(req, res);
    sendJson(res, 404, { error: "not_found" });
  });
  return { server, db };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const config = loadConfig();
  const { server } = createApp(config);
  server.listen(config.port, config.host, () => {
    console.log(`AI Handbook server on http://${config.host}:${config.port}` + (config.serveDist ? ` (site from ${config.distDir}/)` : " (API only)"));
    console.log(`Database: ${config.dbPath}; changing requests accepted from: ${config.origins.join(", ")}`);
  });
}
