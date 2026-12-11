// Sessions and sign-in limits.
// - A session token is 32 random bytes (256 bits; OWASP asks for at least 64 bits of entropy). The browser keeps
//   the token in an HttpOnly cookie; the database keeps only its SHA-256, so a copy of the database can't be used
//   to sign in.
// - A new token on every sign-in and on a password change (no session fixation); a password change or a reset
//   ends all other sessions of that user.
// - A session ends after IDLE without requests, or after ABSOLUTE in any case.
// - Sign-in attempts: after MAX_FAILURES wrong passwords for one login from one address within WINDOW, that pair
//   is blocked until the window ends — even with the right password.
import { createHash, randomBytes } from "node:crypto";
import { clearCookie, cookieName, parseCookies, sessionCookie } from "./http.js";

export const IDLE_MS = 24 * 60 * 60 * 1000;
export const ABSOLUTE_MS = 7 * 24 * 60 * 60 * 1000;
const TOUCH_MS = 5 * 60 * 1000; // update last_seen_at at most every 5 minutes
export const MAX_FAILURES = 5;
export const WINDOW_MS = 15 * 60 * 1000;

const sha256 = (s) => createHash("sha256").update(s).digest("hex");

export function createSessions(db, { secure, now = () => Date.now() }) {
  const insert = db.prepare("INSERT INTO sessions (token_hash, user_id, created_at, last_seen_at) VALUES (?, ?, ?, ?)");
  const find = db.prepare(`SELECT s.token_hash, s.created_at, s.last_seen_at, u.id, u.login, u.role, u.must_change_password
    FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND u.disabled = 0`);
  const touch = db.prepare("UPDATE sessions SET last_seen_at = ? WHERE token_hash = ?");
  const remove = db.prepare("DELETE FROM sessions WHERE token_hash = ?");
  const removeUser = db.prepare("DELETE FROM sessions WHERE user_id = ?");

  return {
    start(res, userId) {
      const token = randomBytes(32).toString("base64url");
      const t = now();
      insert.run(sha256(token), userId, t, t);
      res.setHeader("set-cookie", sessionCookie(token, { secure, maxAgeSeconds: ABSOLUTE_MS / 1000 }));
    },
    // The signed-in user of a request, or null.
    user(req) {
      const token = parseCookies(req.headers.cookie)[cookieName(secure)];
      if (!token) return null;
      const hash = sha256(token);
      const row = find.get(hash);
      if (!row) return null;
      const t = now();
      if (t - row.last_seen_at > IDLE_MS || t - row.created_at > ABSOLUTE_MS) {
        remove.run(hash);
        return null;
      }
      if (t - row.last_seen_at > TOUCH_MS) touch.run(t, hash);
      return { id: row.id, login: row.login, role: row.role, mustChangePassword: Boolean(row.must_change_password), tokenHash: hash };
    },
    end(req, res) {
      const token = parseCookies(req.headers.cookie)[cookieName(secure)];
      if (token) remove.run(sha256(token));
      res.setHeader("set-cookie", clearCookie(secure));
    },
    endAllFor(userId) {
      removeUser.run(userId);
    },
  };
}

// In memory: enough for one server process. A restart clears the counters.
export function createLimiter({ now = () => Date.now() } = {}) {
  const failures = new Map(); // "address|login" → { count, first }
  const key = (ip, login) => `${ip}|${String(login).toLowerCase()}`;
  return {
    blocked(ip, login) {
      const f = failures.get(key(ip, login));
      if (!f) return false;
      if (now() - f.first > WINDOW_MS) {
        failures.delete(key(ip, login));
        return false;
      }
      return f.count >= MAX_FAILURES;
    },
    fail(ip, login) {
      const k = key(ip, login);
      const f = failures.get(k);
      if (!f || now() - f.first > WINDOW_MS) failures.set(k, { count: 1, first: now() });
      else f.count += 1;
    },
    reset(ip, login) {
      failures.delete(key(ip, login));
    },
  };
}
