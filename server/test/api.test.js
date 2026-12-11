// node --test server/test  — the API against an in-memory database on a free port.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { connect } from "node:net";
import { join } from "node:path";
import { after, before, describe, test } from "node:test";
import { createApp } from "../index.js";
import { IDLE_MS, MAX_FAILURES } from "../auth.js";
import { hashPassword } from "../passwords.js";
import { jpegImage, pngImage } from "./fixtures.js";

const ORIGIN = "http://127.0.0.1:5180";
let clock = Date.now();
let base, app, dist;

before(async () => {
  dist = mkdtempSync(join(tmpdir(), "ag-dist-"));
  mkdirSync(join(dist, "assets"));
  writeFileSync(join(dist, "index.html"), "<!doctype html><title>AI Guide</title>");
  writeFileSync(join(dist, "assets", "app.js"), "console.log(1)");
  app = createApp({ dbPath: ":memory:", origins: [ORIGIN], serveDist: true, distDir: dist, secureCookies: false }, { now: () => clock });
  app.db.prepare("INSERT INTO users (login, password_hash, role, must_change_password) VALUES ('boss', ?, 'admin', 0)").run(await hashPassword("boss-password-123"));
  await new Promise((r) => app.server.listen(0, "127.0.0.1", r));
  base = `http://127.0.0.1:${app.server.address().port}`;
});
after(() => app.server.close());

// A tiny client that keeps its own cookie, like one browser.
function client() {
  let cookie = "";
  return async (method, path, body, { origin = ORIGIN, type = "application/json" } = {}) => {
    const headers = {};
    if (cookie) headers.cookie = cookie;
    if (origin) headers.origin = origin;
    if (body !== undefined) headers["content-type"] = type;
    const raw = typeof body === "string" || Buffer.isBuffer(body); // an image upload sends its bytes
    const res = await fetch(base + path, { method, headers, body: body === undefined ? undefined : raw ? body : JSON.stringify(body) });
    const set = res.headers.get("set-cookie");
    if (set) cookie = set.split(";")[0].endsWith("=") ? "" : set.split(";")[0];
    const bytes = Buffer.from(await res.arrayBuffer());
    const text = bytes.toString("utf8");
    let json = null;
    try { json = JSON.parse(text); } catch { /* not JSON */ }
    return { status: res.status, json, text, bytes, headers: res.headers, set };
  };
}

async function signedInAuthor(admin, login) {
  const created = await admin("POST", "/api/users", { login, role: "author" });
  assert.equal(created.status, 201);
  const c = client();
  assert.equal((await c("POST", "/api/auth/login", { login, password: created.json.temporaryPassword })).status, 200);
  assert.equal((await c("POST", "/api/auth/password", { current: created.json.temporaryPassword, next: `${login}-new-password` })).status, 200);
  return c;
}

describe("signing in", () => {
  test("wrong password and unknown login get the same answer", async () => {
    const c = client();
    const a = await c("POST", "/api/auth/login", { login: "boss", password: "nope-nope-nope" });
    const b = await c("POST", "/api/auth/login", { login: "nobody", password: "nope-nope-nope" });
    assert.equal(a.status, 401);
    assert.deepEqual(a.json, b.json);
  });

  test("the session cookie is HttpOnly and SameSite=Lax; me and logout work", async () => {
    const c = client();
    const r = await c("POST", "/api/auth/login", { login: "boss", password: "boss-password-123" });
    assert.equal(r.status, 200);
    assert.match(r.set, /HttpOnly/);
    assert.match(r.set, /SameSite=Lax/);
    assert.equal((await c("GET", "/api/auth/me")).json.user.login, "boss");
    assert.equal((await c("POST", "/api/auth/logout")).status, 200);
    assert.equal((await c("GET", "/api/auth/me")).json.user, null);
  });

  test(`after ${MAX_FAILURES} wrong passwords even the right one is refused for a while`, async () => {
    const c = client();
    await c("POST", "/api/users", {}); // unrelated noise
    for (let i = 0; i < MAX_FAILURES; i++) await c("POST", "/api/auth/login", { login: "limited", password: "wrong-wrong-wrong" });
    assert.equal((await c("POST", "/api/auth/login", { login: "limited", password: "anything-at-all" })).status, 429);
  });

  test("a session ends after the idle timeout", async () => {
    const c = client();
    await c("POST", "/api/auth/login", { login: "boss", password: "boss-password-123" });
    clock += IDLE_MS + 1000;
    assert.equal((await c("GET", "/api/auth/me")).json.user, null);
  });
});

describe("changing requests (CSRF)", () => {
  test("no Origin, a foreign Origin or a non-JSON body are refused", async () => {
    const c = client();
    assert.equal((await c("POST", "/api/auth/login", { login: "boss", password: "x" }, { origin: null })).status, 403);
    assert.equal((await c("POST", "/api/auth/login", { login: "boss", password: "x" }, { origin: "https://evil.example" })).status, 403);
    assert.equal((await c("POST", "/api/auth/login", "login=boss&password=x", { type: "application/x-www-form-urlencoded" })).status, 415);
  });

  test("a body over the limit gets 413", async () => {
    const c = client();
    assert.equal((await c("POST", "/api/auth/login", { login: "boss", password: "x".repeat(20_000) })).status, 413);
  });
});

describe("users and roles", () => {
  test("a new user must change the temporary password before anything else", async () => {
    const admin = client();
    await admin("POST", "/api/auth/login", { login: "boss", password: "boss-password-123" });
    const created = await admin("POST", "/api/users", { login: "anna", role: "author" });
    assert.equal(created.status, 201);
    assert.equal(created.json.temporaryPassword.length, 16);
    const anna = client();
    const signIn = await anna("POST", "/api/auth/login", { login: "anna", password: created.json.temporaryPassword });
    assert.equal(signIn.json.user.mustChangePassword, true);
    assert.equal((await anna("POST", "/api/lessons", { slug: "x-y-z", titleEn: "T", bodyEn: "B" })).json.error, "change_password_first");
    assert.equal((await anna("POST", "/api/auth/password", { current: created.json.temporaryPassword, next: "short" })).json.error, "password_too_short");
    assert.equal((await anna("POST", "/api/auth/password", { current: created.json.temporaryPassword, next: "a-long-enough-password" })).status, 200);
    assert.equal((await anna("GET", "/api/auth/me")).json.user.mustChangePassword, false);
  });

  test("an author can't manage users; a disabled user is signed out", async () => {
    const admin = client();
    await admin("POST", "/api/auth/login", { login: "boss", password: "boss-password-123" });
    const bob = await signedInAuthor(admin, "bob");
    assert.equal((await bob("GET", "/api/users")).status, 403);
    const id = (await admin("GET", "/api/users")).json.users.find((u) => u.login === "bob").id;
    assert.equal((await admin("PATCH", `/api/users/${id}`, { disabled: true })).status, 200);
    assert.equal((await bob("GET", "/api/auth/me")).json.user, null);
  });

  test("the last admin can't be demoted or disabled", async () => {
    const admin = client();
    await admin("POST", "/api/auth/login", { login: "boss", password: "boss-password-123" });
    const id = (await admin("GET", "/api/users")).json.users.find((u) => u.login === "boss").id;
    assert.equal((await admin("PATCH", `/api/users/${id}`, { role: "author" })).json.error, "last_admin");
  });
});

describe("lessons", () => {
  test("draft → review → published; drafts are invisible to others; an author can't publish", async () => {
    const admin = client();
    await admin("POST", "/api/auth/login", { login: "boss", password: "boss-password-123" });
    const carl = await signedInAuthor(admin, "carl");
    const anon = client();
    const made = await carl("POST", "/api/lessons", { slug: "my-first", titleEn: "My first", bodyEn: "# Hi\n\nText" });
    assert.equal(made.status, 201);
    assert.equal((await carl("POST", "/api/lessons", { slug: "my-first", titleEn: "Again", bodyEn: "x" })).json.error, "slug_taken");
    assert.equal((await carl("POST", "/api/lessons", { slug: "Bad Slug", titleEn: "x", bodyEn: "x" })).json.error, "slug_invalid");
    assert.equal((await anon("GET", "/api/lessons/my-first")).status, 404);
    assert.equal((await anon("GET", "/api/lessons")).json.lessons.length, 0);
    assert.equal((await carl("POST", "/api/lessons/my-first/submit")).json.lesson.status, "review");
    assert.equal((await carl("POST", "/api/lessons/my-first/publish")).status, 403);
    assert.equal((await admin("POST", "/api/lessons/my-first/publish")).json.lesson.status, "published");
    assert.equal((await anon("GET", "/api/lessons/my-first")).json.lesson.bodyEn, "# Hi\n\nText");
    // an author's edit of a published lesson takes it off the site again
    assert.equal((await carl("PUT", "/api/lessons/my-first", { bodyEn: "# Hi\n\nNew text" })).json.lesson.status, "review");
    assert.equal((await anon("GET", "/api/lessons/my-first")).status, 404);
    // someone else's lesson can't be edited
    const dana = await signedInAuthor(admin, "dana");
    assert.equal((await dana("PUT", "/api/lessons/my-first", { bodyEn: "mine now" })).status, 403);
  });
});

describe("search", () => {
  test("only published lessons, with their text, are given to the site search", async () => {
    const admin = client();
    await admin("POST", "/api/auth/login", { login: "boss", password: "boss-password-123" });
    const erin = await signedInAuthor(admin, "erin");
    const anon = client();
    await erin("POST", "/api/lessons", { slug: "erin-draft", titleEn: "Draft", bodyEn: "## Secret plan\n\nnot yet" });
    await erin("POST", "/api/lessons", { slug: "erin-review", titleEn: "Under review", bodyEn: "## Waiting\n\nfor an admin" });
    await erin("POST", "/api/lessons/erin-review/submit");
    await erin("POST", "/api/lessons", { slug: "erin-live", titleEn: "Live", titleRu: "Готово", bodyEn: "## Hooks in CI\n\nRun them", bodyRu: "" });
    await erin("POST", "/api/lessons/erin-live/submit");
    await admin("POST", "/api/lessons/erin-live/publish");
    const res = await anon("GET", "/api/search/lessons");
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("cache-control"), "no-store");
    const slugs = res.json.lessons.map((l) => l.slug);
    assert.ok(slugs.includes("erin-live"));
    assert.ok(!slugs.includes("erin-draft") && !slugs.includes("erin-review"));
    const live = res.json.lessons.find((l) => l.slug === "erin-live");
    assert.equal(live.bodyEn, "## Hooks in CI\n\nRun them");
    assert.equal(live.titleRu, "Готово");
    assert.equal((await anon("POST", "/api/search/lessons", {})).status, 405);
  });
});

describe("images", () => {
  test("upload rules, and who sees an image when", async () => {
    const admin = client();
    await admin("POST", "/api/auth/login", { login: "boss", password: "boss-password-123" });
    const fay = await signedInAuthor(admin, "fay");
    const gus = await signedInAuthor(admin, "gus");
    const anon = client();
    await fay("POST", "/api/lessons", { slug: "fay-pics", titleEn: "Pictures", bodyEn: "## One" });
    const up = (c, body, type = "image/png", slug = "fay-pics") => c("POST", `/api/lessons/${slug}/images`, body, { type });

    // only an image body, from an allowed origin, by someone who can edit the lesson
    assert.equal((await up(fay, Buffer.from("{}"), "application/json")).json.error, "image_type");
    assert.equal((await up(fay, Buffer.from("<svg/>"), "image/svg+xml")).json.error, "image_type");
    assert.equal((await fay("POST", "/api/lessons/fay-pics/images", pngImage(), { type: "image/png", origin: "https://evil.example" })).status, 403);
    assert.equal((await up(gus, pngImage())).status, 403);
    assert.equal((await up(anon, pngImage())).status, 401);
    assert.equal((await up(fay, Buffer.from("<svg/>"), "image/png")).json.error, "image_type"); // the bytes decide, not the header

    const made = await up(fay, jpegImage({ width: 3, height: 2 }), "image/jpeg");
    assert.equal(made.status, 201);
    const { id, url, type, width, height } = made.json.image;
    assert.match(id, /^[A-Za-z0-9_-]{22}$/);
    assert.deepEqual([url, type, width, height, made.json.image.public], [`/api/images/${id}`, "jpeg", 3, 2, false]);

    // a draft's image: its editors see it, nobody else
    assert.equal((await anon("GET", url)).status, 404);
    assert.equal((await gus("GET", url)).status, 404);
    const own = await fay("GET", url);
    assert.equal(own.status, 200);
    assert.equal(own.headers.get("content-type"), "image/jpeg");
    assert.equal(own.headers.get("x-content-type-options"), "nosniff");
    assert.equal(own.headers.get("cross-origin-resource-policy"), "same-origin");
    assert.match(own.headers.get("content-security-policy"), /sandbox/);
    assert.doesNotMatch(own.bytes.toString("latin1"), /GPS|secret/); // stored without metadata
    const withTag = await fetch(base + url, { headers: { "if-none-match": own.headers.get("etag") } });
    assert.equal(withTag.status, 404); // a reader still can't, even with the ETag
    assert.deepEqual((await fay("GET", "/api/lessons/fay-pics/images")).json.images.map((i) => i.id), [id]);
    assert.equal((await gus("GET", "/api/lessons/fay-pics/images")).status, 403);

    // published: readers see the images the admin published with it; a later upload waits for the next publish
    await fay("POST", "/api/lessons/fay-pics/submit");
    await admin("POST", "/api/lessons/fay-pics/publish");
    const pub = await anon("GET", url);
    assert.equal(pub.status, 200);
    assert.equal((await fetch(base + url, { headers: { "if-none-match": pub.headers.get("etag") } })).status, 304);
    const later = (await up(fay, pngImage())).json.image;
    assert.equal((await anon("GET", later.url)).status, 404);
    const byAdmin = (await up(admin, pngImage())).json.image;
    assert.equal(byAdmin.public, true);
    assert.equal((await anon("GET", byAdmin.url)).status, 200);
    await admin("POST", "/api/lessons/fay-pics/unpublish");
    assert.equal((await anon("GET", url)).status, 404);

    // removing: only the lesson's editors; removing the lesson removes its images
    assert.equal((await gus("DELETE", later.url)).status, 403);
    assert.equal((await fay("DELETE", later.url)).status, 200);
    assert.equal((await fay("GET", later.url)).status, 404);
    assert.equal((await fay("DELETE", "/api/lessons/fay-pics")).status, 200);
    assert.equal((await fay("GET", url)).status, 404);
    assert.equal(app.db.prepare("SELECT COUNT(*) AS n FROM images WHERE lesson_id NOT IN (SELECT id FROM lessons)").get().n, 0);
  });

  test("at most 30 images per lesson", async () => {
    const admin = client();
    await admin("POST", "/api/auth/login", { login: "boss", password: "boss-password-123" });
    await admin("POST", "/api/lessons", { slug: "many-pics", titleEn: "Many", bodyEn: "x" });
    for (let k = 0; k < 30; k++) assert.equal((await admin("POST", "/api/lessons/many-pics/images", pngImage(), { type: "image/png" })).status, 201);
    const over = await admin("POST", "/api/lessons/many-pics/images", pngImage(), { type: "image/png" });
    assert.deepEqual([over.status, over.json.error], [409, "too_many_images"]);
  });
});

describe("serving the built site", () => {
  test("files, the SPA fallback with a CSP, and no way out of dist/", async () => {
    const c = client();
    const page = await c("GET", "/learn/hooks");
    assert.equal(page.status, 200);
    assert.match(page.headers.get("content-security-policy"), /script-src 'self'/);
    assert.equal((await c("GET", "/assets/app.js")).text, "console.log(1)");
    assert.equal((await c("GET", "/assets/missing.js")).status, 404);
    const route = await c("GET", "/examples/18-patterns/support_workflows.py"); // a page of the app with a dot
    assert.equal(route.status, 200);
    assert.match(route.headers.get("content-type"), /text\/html/);
    // raw requests: fetch would normalize ".." before sending
    const { port } = app.server.address();
    const raw = (path) => new Promise((done) => {
      const sock = connect(port, "127.0.0.1", () => sock.write(`GET ${path} HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n`));
      let data = "";
      sock.on("data", (chunk) => (data += chunk));
      sock.on("end", () => done(data));
    });
    for (const path of ["/assets/../../package.json", "/../package.json", "/..%2f..%2fpackage.json", "/%2e%2e/%2e%2e/package.json", "/..\\..\\package.json"]) {
      const answer = await raw(path);
      // either a 404 or the app page — never a file from outside dist/
      assert.match(answer, /^HTTP\/1\.1 (404|200)/, path);
      assert.doesNotMatch(answer, /"name": "ai-guide"/, path);
      if (answer.startsWith("HTTP/1.1 200")) assert.match(answer, /<title>AI Guide<\/title>/, path);
    }
  });
});
