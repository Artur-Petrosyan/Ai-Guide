// Settings from environment variables, with defaults for working on one machine.
//   AG_PORT          port of the API server (default 5182)
//   AG_HOST          address to listen on (default 127.0.0.1: only this machine)
//   AG_DB            SQLite file (default data/ai-guide.db); ":memory:" for tests
//   AG_ORIGINS       comma-separated origins allowed to send changing requests (default: the Vite dev server)
//   AG_SERVE_DIST=1  also serve the built site from AG_DIST (default dist) — one process for the whole site
//   AG_SECURE_COOKIES=1  mark the session cookie Secure and name it __Host-…: set this behind HTTPS
export function loadConfig(env = process.env) {
  const port = Number(env.AG_PORT || 5182);
  const host = env.AG_HOST || "127.0.0.1";
  const serveDist = env.AG_SERVE_DIST === "1";
  const origins = (env.AG_ORIGINS || "http://127.0.0.1:5180,http://localhost:5180")
    .split(",").map((s) => s.trim()).filter(Boolean);
  if (serveDist) origins.push(`http://${host}:${port}`, `http://localhost:${port}`);
  return {
    port,
    host,
    dbPath: env.AG_DB || "data/ai-guide.db",
    origins,
    serveDist,
    distDir: env.AG_DIST || "dist",
    secureCookies: env.AG_SECURE_COOKIES === "1",
  };
}
