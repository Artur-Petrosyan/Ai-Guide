// Administration from the terminal, for things nobody can do in the browser yet:
//   npm run admin -- create <login>        the first admin (or another one); prints a temporary password
//   npm run admin -- reset <login>         a new temporary password, all sessions of that user end
//   npm run admin -- list                  users and roles
// The temporary password is printed once and must be changed at the first sign-in.
import { loadConfig } from "./config.js";
import { openDb } from "./db.js";
import { hashPassword, temporaryPassword } from "./passwords.js";

const [command, login] = process.argv.slice(2);
const db = openDb(loadConfig().dbPath);
const LOGIN_RE = /^[a-z0-9._-]{3,32}$/;

if (command === "create" || command === "reset") {
  const name = String(login || "").toLowerCase();
  if (!LOGIN_RE.test(name)) {
    console.error("A login is 3–32 characters: a–z, 0–9, dot, dash, underscore.");
    process.exit(1);
  }
  const existing = db.prepare("SELECT id FROM users WHERE login = ?").get(name);
  const password = temporaryPassword();
  const hash = await hashPassword(password);
  if (command === "create") {
    if (existing) {
      console.error(`"${name}" already exists. Use: npm run admin -- reset ${name}`);
      process.exit(1);
    }
    db.prepare("INSERT INTO users (login, password_hash, role, must_change_password) VALUES (?, ?, 'admin', 1)").run(name, hash);
    console.log(`Admin "${name}" created.`);
  } else {
    if (!existing) {
      console.error(`No user "${name}".`);
      process.exit(1);
    }
    db.prepare("UPDATE users SET password_hash = ?, must_change_password = 1, disabled = 0 WHERE id = ?").run(hash, existing.id);
    db.prepare("DELETE FROM sessions WHERE user_id = ?").run(existing.id);
    console.log(`New temporary password for "${name}"; their sessions have ended.`);
  }
  console.log(`Temporary password (shown once, change it at the first sign-in): ${password}`);
} else if (command === "list") {
  for (const u of db.prepare("SELECT login, role, disabled, must_change_password FROM users ORDER BY login").all())
    console.log(`${u.login.padEnd(20)} ${u.role.padEnd(7)} ${u.disabled ? "disabled" : "active"}${u.must_change_password ? ", must change password" : ""}`);
} else {
  console.log("Usage: npm run admin -- create <login> | reset <login> | list");
  process.exit(command ? 1 : 0);
}
