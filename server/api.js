// The JSON API under /api. Two roles:
//   admin  — manages users, publishes and unpublishes any lesson, edits any lesson;
//   author — writes their own lessons and sends them for review; can't publish.
// Readers need no account: published lessons are public, and so are their images once an admin has seen them.
// An image upload is the one changing request whose body is not JSON: its type must be an image, which a form on
// another site can't send (and a script there can't either, without the CORS preflight this server never answers).
// Every changing request (POST, PUT, PATCH, DELETE) must come from an allowed Origin and, with a body, carry JSON;
// with the SameSite=Lax cookie this keeps other sites from acting in a signed-in user's name (CSRF).
import { randomBytes } from "node:crypto";
import { HttpError, readJson, readRaw, sendJson } from "./http.js";
import { IMAGE_TYPES, MAX_IMAGE_BYTES, processImage } from "./images.js";
import { dummyVerify, hashPassword, passwordProblem, temporaryPassword, verifyPassword } from "./passwords.js";

const LOGIN_RE = /^[a-z0-9._-]{3,32}$/;
const SLUG_RE = /^[a-z0-9][a-z0-9-]{1,58}[a-z0-9]$/;
const TITLE_MAX = 120;
const BODY_MAX = 200_000; // characters per language
const SMALL_BODY = 16 * 1024;
const LESSON_BODY = 1024 * 1024;
const UNSAFE = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const MAX_IMAGES = 30; // per lesson
const IMAGE_HEADERS = {
  "x-content-type-options": "nosniff",
  "cache-control": "private, no-cache", // the browser asks again each time (304 if unchanged): unpublishing takes effect
  "content-security-policy": "default-src 'none'; sandbox", // opened on its own, an image can run nothing
  "cross-origin-resource-policy": "same-origin", // other sites can't embed it
};

const imageJson = (i) => ({ id: i.id, url: `/api/images/${i.id}`, type: i.type, width: i.width, height: i.height,
  size: i.size, public: Boolean(i.public), createdAt: i.created_at });

const userJson = (u) => ({ id: u.id, login: u.login, role: u.role, disabled: Boolean(u.disabled),
  mustChangePassword: Boolean(u.must_change_password), createdAt: u.created_at });

function lessonJson(l, viewer, { withBody }) {
  const out = {
    slug: l.slug, titleEn: l.title_en, titleRu: l.title_ru, status: l.status, author: l.author_login,
    updatedAt: l.updated_at, publishedAt: l.published_at,
    canEdit: Boolean(viewer && (viewer.role === "admin" || viewer.id === l.author_id)),
  };
  if (withBody) Object.assign(out, { bodyEn: l.body_en, bodyRu: l.body_ru });
  return out;
}

function lessonFields(body, { partial }) {
  const out = {};
  const str = (v) => (typeof v === "string" ? v : null);
  for (const [key, col, max, required] of [
    ["titleEn", "title_en", TITLE_MAX, true], ["titleRu", "title_ru", TITLE_MAX, false],
    ["bodyEn", "body_en", BODY_MAX, true], ["bodyRu", "body_ru", BODY_MAX, false],
  ]) {
    if (body[key] === undefined) {
      if (required && !partial) throw new HttpError(400, `${key}_required`);
      continue;
    }
    const v = str(body[key]);
    if (v === null) throw new HttpError(400, `${key}_invalid`);
    const value = key.startsWith("title") ? v.trim() : v;
    if (required && !value.trim()) throw new HttpError(400, `${key}_required`);
    if (value.length > max) throw new HttpError(400, `${key}_too_long`);
    out[col] = value;
  }
  return out;
}

export function createApi({ db, sessions, limiter, config }) {
  const q = {
    userByLogin: db.prepare("SELECT * FROM users WHERE login = ?"),
    userById: db.prepare("SELECT * FROM users WHERE id = ?"),
    users: db.prepare("SELECT * FROM users ORDER BY login"),
    insertUser: db.prepare("INSERT INTO users (login, password_hash, role, must_change_password) VALUES (?, ?, ?, 1)"),
    setPassword: db.prepare("UPDATE users SET password_hash = ?, must_change_password = ? WHERE id = ?"),
    setRole: db.prepare("UPDATE users SET role = ? WHERE id = ?"),
    setDisabled: db.prepare("UPDATE users SET disabled = ? WHERE id = ?"),
    activeAdmins: db.prepare("SELECT COUNT(*) AS n FROM users WHERE role = 'admin' AND disabled = 0"),
    lessonBySlug: db.prepare("SELECT l.*, u.login AS author_login FROM lessons l JOIN users u ON u.id = l.author_id WHERE l.slug = ?"),
    published: db.prepare("SELECT l.*, u.login AS author_login FROM lessons l JOIN users u ON u.id = l.author_id WHERE l.status = 'published' ORDER BY l.published_at DESC"),
    mine: db.prepare("SELECT l.*, u.login AS author_login FROM lessons l JOIN users u ON u.id = l.author_id WHERE l.author_id = ? ORDER BY l.updated_at DESC"),
    all: db.prepare("SELECT l.*, u.login AS author_login FROM lessons l JOIN users u ON u.id = l.author_id ORDER BY l.updated_at DESC"),
    insertLesson: db.prepare("INSERT INTO lessons (slug, title_en, title_ru, body_en, body_ru, author_id) VALUES (?, ?, ?, ?, ?, ?)"),
    setStatus: db.prepare("UPDATE lessons SET status = ?, published_at = CASE WHEN ? = 'published' THEN datetime('now') ELSE published_at END, updated_at = datetime('now') WHERE slug = ?"),
    deleteLesson: db.prepare("DELETE FROM lessons WHERE slug = ?"),
    insertImage: db.prepare("INSERT INTO images (id, lesson_id, type, width, height, size, data, public, uploaded_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"),
    imageCount: db.prepare("SELECT COUNT(*) AS n FROM images WHERE lesson_id = ?"),
    imagesOf: db.prepare("SELECT id, type, width, height, size, public, created_at FROM images WHERE lesson_id = ? ORDER BY created_at, rowid"),
    imageMeta: db.prepare("SELECT i.id, i.type, i.width, i.height, i.size, i.public, i.created_at, l.status, l.author_id FROM images i JOIN lessons l ON l.id = i.lesson_id WHERE i.id = ?"),
    imageData: db.prepare("SELECT data FROM images WHERE id = ?"),
    deleteImage: db.prepare("DELETE FROM images WHERE id = ?"),
    approveImages: db.prepare("UPDATE images SET public = 1 WHERE lesson_id = ?"),
  };

  const need = (user, role) => {
    if (!user) throw new HttpError(401, "sign_in_required");
    if (user.mustChangePassword) throw new HttpError(403, "change_password_first");
    if (role && user.role !== role) throw new HttpError(403, "forbidden");
    return user;
  };
  const findLesson = (slug) => {
    const l = q.lessonBySlug.get(slug);
    if (!l) throw new HttpError(404, "not_found");
    return l;
  };
  const canEdit = (user, l) => user.role === "admin" || user.id === l.author_id;
  const clientIp = (req) => req.socket.remoteAddress || "unknown";

  const routes = [
    ["GET", /^\/api\/health$/, () => [200, { ok: true }]],

    // --- signing in and out ---
    // 200 with user: null when nobody is signed in: a reader's browser shouldn't log a 401 on every page
    ["GET", /^\/api\/auth\/me$/, ({ user }) => [200, { user: user ? { login: user.login, role: user.role, mustChangePassword: user.mustChangePassword } : null }]],
    ["POST", /^\/api\/auth\/login$/, async ({ req, res }) => {
      const body = await readJson(req, SMALL_BODY);
      const login = typeof body.login === "string" ? body.login.trim().toLowerCase() : "";
      const password = typeof body.password === "string" ? body.password : "";
      const ip = clientIp(req);
      if (limiter.blocked(ip, login)) return [429, { error: "too_many_attempts" }];
      const u = login ? q.userByLogin.get(login) : null;
      const ok = u && !u.disabled && password.length <= 256 ? await verifyPassword(password, u.password_hash) : await dummyVerify(password);
      if (!ok) {
        limiter.fail(ip, login);
        return [401, { error: "wrong_login_or_password" }]; // the same answer for an unknown login and a wrong password
      }
      limiter.reset(ip, login);
      sessions.start(res, u.id);
      return [200, { user: { login: u.login, role: u.role, mustChangePassword: Boolean(u.must_change_password) } }];
    }],
    ["POST", /^\/api\/auth\/logout$/, ({ req, res }) => {
      sessions.end(req, res);
      return [200, { ok: true }];
    }],
    ["POST", /^\/api\/auth\/password$/, async ({ req, res, user }) => {
      if (!user) throw new HttpError(401, "sign_in_required");
      const body = await readJson(req, SMALL_BODY);
      const u = q.userById.get(user.id);
      if (!(await verifyPassword(String(body.current ?? ""), u.password_hash))) return [400, { error: "wrong_current_password" }];
      const problem = passwordProblem(body.next);
      if (problem) return [400, { error: problem }];
      if (body.next === body.current) return [400, { error: "password_unchanged" }];
      q.setPassword.run(await hashPassword(body.next), 0, user.id);
      sessions.endAllFor(user.id); // other devices are signed out
      sessions.start(res, user.id); // and this one gets a fresh token
      return [200, { ok: true }];
    }],

    // --- users (admin) ---
    ["GET", /^\/api\/users$/, ({ user }) => {
      need(user, "admin");
      return [200, { users: q.users.all().map(userJson) }];
    }],
    ["POST", /^\/api\/users$/, async ({ req, user }) => {
      need(user, "admin");
      const body = await readJson(req, SMALL_BODY);
      const login = typeof body.login === "string" ? body.login.trim().toLowerCase() : "";
      if (!LOGIN_RE.test(login)) return [400, { error: "login_invalid" }];
      const role = body.role === "admin" ? "admin" : "author";
      if (q.userByLogin.get(login)) return [409, { error: "login_taken" }];
      const password = temporaryPassword();
      q.insertUser.run(login, await hashPassword(password), role);
      return [201, { user: userJson(q.userByLogin.get(login)), temporaryPassword: password }];
    }],
    ["PATCH", /^\/api\/users\/(\d+)$/, async ({ req, user, params }) => {
      need(user, "admin");
      const body = await readJson(req, SMALL_BODY);
      const target = q.userById.get(Number(params[0]));
      if (!target) return [404, { error: "not_found" }];
      const losesAdmin = target.role === "admin" && !target.disabled && (body.role === "author" || body.disabled === true);
      if (losesAdmin && q.activeAdmins.get().n <= 1) return [409, { error: "last_admin" }];
      if (body.role !== undefined) {
        if (!["admin", "author"].includes(body.role)) return [400, { error: "role_invalid" }];
        q.setRole.run(body.role, target.id);
      }
      if (body.disabled !== undefined) {
        q.setDisabled.run(body.disabled ? 1 : 0, target.id);
        if (body.disabled) sessions.endAllFor(target.id);
      }
      return [200, { user: userJson(q.userById.get(target.id)) }];
    }],
    ["POST", /^\/api\/users\/(\d+)\/reset$/, async ({ user, params }) => {
      need(user, "admin");
      const target = q.userById.get(Number(params[0]));
      if (!target) return [404, { error: "not_found" }];
      const password = temporaryPassword();
      q.setPassword.run(await hashPassword(password), 1, target.id);
      sessions.endAllFor(target.id);
      return [200, { temporaryPassword: password }];
    }],

    // --- lessons ---
    ["GET", /^\/api\/lessons$/, ({ user, url }) => {
      const scope = url.searchParams.get("scope");
      if (scope === "mine") return [200, { lessons: q.mine.all(need(user).id).map((l) => lessonJson(l, user, { withBody: false })) }];
      if (scope === "all") {
        need(user, "admin");
        return [200, { lessons: q.all.all().map((l) => lessonJson(l, user, { withBody: false })) }];
      }
      return [200, { lessons: q.published.all().map((l) => lessonJson(l, user, { withBody: false })) }];
    }],
    // Published lessons with their text, for the site search: the browser cuts them into sections and adds them to
    // its index (src/features/search/model/utils/searchSections.js). Public, like the lessons themselves; drafts and lessons under review never.
    ["GET", /^\/api\/search\/lessons$/, ({ user }) => [200, { lessons: q.published.all().map((l) => lessonJson(l, user, { withBody: true })) }]],
    ["GET", /^\/api\/lessons\/([a-z0-9-]+)$/, ({ user, params }) => {
      const l = findLesson(params[0]);
      // A lesson that isn't published is visible only to its author and admins: to everyone else it doesn't exist.
      if (l.status !== "published" && !(user && !user.mustChangePassword && canEdit(user, l))) throw new HttpError(404, "not_found");
      return [200, { lesson: lessonJson(l, user, { withBody: true }) }];
    }],
    ["POST", /^\/api\/lessons$/, async ({ req, user }) => {
      need(user);
      const body = await readJson(req, LESSON_BODY);
      const slug = typeof body.slug === "string" ? body.slug.trim() : "";
      if (!SLUG_RE.test(slug)) return [400, { error: "slug_invalid" }];
      const f = lessonFields(body, { partial: false });
      if (q.lessonBySlug.get(slug)) return [409, { error: "slug_taken" }];
      q.insertLesson.run(slug, f.title_en, f.title_ru ?? "", f.body_en, f.body_ru ?? "", user.id);
      return [201, { lesson: lessonJson(q.lessonBySlug.get(slug), user, { withBody: true }) }];
    }],
    ["PUT", /^\/api\/lessons\/([a-z0-9-]+)$/, async ({ req, user, params }) => {
      need(user);
      const l = findLesson(params[0]);
      if (!canEdit(user, l)) throw new HttpError(403, "forbidden");
      const f = lessonFields(await readJson(req, LESSON_BODY), { partial: true });
      // An author's edit of a published lesson takes it off the site until an admin publishes it again.
      const status = l.status === "published" && user.role !== "admin" ? "review" : l.status;
      const cols = Object.keys(f);
      db.prepare(`UPDATE lessons SET ${[...cols.map((c) => `${c} = ?`), "status = ?", "updated_at = datetime('now')"].join(", ")} WHERE slug = ?`)
        .run(...cols.map((c) => f[c]), status, l.slug);
      return [200, { lesson: lessonJson(findLesson(l.slug), user, { withBody: true }) }];
    }],
    ["POST", /^\/api\/lessons\/([a-z0-9-]+)\/(submit|publish|unpublish)$/, ({ user, params }) => {
      need(user);
      const [slug, action] = params;
      const l = findLesson(slug);
      if (action === "submit") {
        if (!canEdit(user, l)) throw new HttpError(403, "forbidden");
        if (l.status !== "draft") return [409, { error: "not_a_draft" }];
        q.setStatus.run("review", "review", slug);
      } else {
        need(user, "admin");
        const to = action === "publish" ? "published" : "draft";
        q.setStatus.run(to, to, slug);
        if (to === "published") q.approveImages.run(l.id); // the admin publishes what they reviewed, images included
      }
      return [200, { lesson: lessonJson(findLesson(slug), user, { withBody: false }) }];
    }],
    ["DELETE", /^\/api\/lessons\/([a-z0-9-]+)$/, ({ user, params }) => {
      need(user);
      const l = findLesson(params[0]);
      if (!(user.role === "admin" || (user.id === l.author_id && l.status !== "published"))) throw new HttpError(403, "forbidden");
      q.deleteLesson.run(l.slug); // its images go with it (ON DELETE CASCADE)
      return [200, { ok: true }];
    }],

    // --- images in lessons ---
    ["POST", /^\/api\/lessons\/([a-z0-9-]+)\/images$/, async ({ req, user, params }) => {
      need(user);
      const l = findLesson(params[0]);
      if (!canEdit(user, l)) throw new HttpError(403, "forbidden");
      const declared = String(req.headers["content-type"] || "").split(";")[0].trim().toLowerCase();
      if (!Object.values(IMAGE_TYPES).includes(declared)) throw new HttpError(415, "image_type");
      if (q.imageCount.get(l.id).n >= MAX_IMAGES) throw new HttpError(409, "too_many_images");
      const img = processImage(await readRaw(req, MAX_IMAGE_BYTES, "image_too_big")); // the type is taken from the bytes
      const id = randomBytes(16).toString("base64url");
      q.insertImage.run(id, l.id, img.type, img.width, img.height, img.data.length, img.data, user.role === "admin" ? 1 : 0, user.id);
      return [201, { image: imageJson(q.imageMeta.get(id)) }];
    }],
    ["GET", /^\/api\/lessons\/([a-z0-9-]+)\/images$/, ({ user, params }) => {
      need(user);
      const l = findLesson(params[0]);
      if (!canEdit(user, l)) throw new HttpError(403, "forbidden");
      return [200, { images: q.imagesOf.all(l.id).map(imageJson) }];
    }],
    ["GET", /^\/api\/images\/([A-Za-z0-9_-]{22})$/, ({ req, res, user, params }) => {
      const img = q.imageMeta.get(params[0]);
      // like a lesson: an image a reader may not see doesn't exist for them
      const forReaders = img && img.status === "published" && img.public;
      const forEditor = img && user && !user.mustChangePassword && canEdit(user, img);
      if (!forReaders && !forEditor) throw new HttpError(404, "not_found");
      const etag = `"${img.id}"`; // an image never changes: a new upload gets a new id
      const headers = { ...IMAGE_HEADERS, etag };
      if (req.headers["if-none-match"] === etag) {
        res.writeHead(304, headers);
        res.end();
        return null;
      }
      const { data } = q.imageData.get(img.id);
      res.writeHead(200, { ...headers, "content-type": IMAGE_TYPES[img.type], "content-length": data.length,
        "content-disposition": `inline; filename="${img.id}.${img.type === "jpeg" ? "jpg" : img.type}"` });
      res.end(data);
      return null; // answered here
    }],
    ["DELETE", /^\/api\/images\/([A-Za-z0-9_-]{22})$/, ({ user, params }) => {
      need(user);
      const img = q.imageMeta.get(params[0]);
      if (!img) throw new HttpError(404, "not_found");
      if (!canEdit(user, img)) throw new HttpError(403, "forbidden");
      q.deleteImage.run(img.id);
      return [200, { ok: true }];
    }],
  ];

  // Returns true if the request was an API request (answered here), false otherwise.
  return async function handleApi(req, res) {
    const url = new URL(req.url, "http://local");
    if (!url.pathname.startsWith("/api/")) return false;
    try {
      if (UNSAFE.has(req.method) && !config.origins.includes(req.headers.origin)) throw new HttpError(403, "bad_origin");
      const match = routes.find(([m, re]) => m === req.method && re.test(url.pathname));
      if (!match) {
        const known = routes.some(([, re]) => re.test(url.pathname));
        throw new HttpError(known ? 405 : 404, known ? "method_not_allowed" : "not_found");
      }
      const params = url.pathname.match(match[1]).slice(1);
      const user = sessions.user(req);
      const out = await match[2]({ req, res, user, params, url });
      if (out) sendJson(res, out[0], out[1]); // null: the route answered itself (an image)
    } catch (e) {
      if (e instanceof HttpError) sendJson(res, e.status, { error: e.code });
      else {
        console.error(e);
        sendJson(res, 500, { error: "server_error" });
      }
    }
    return true;
  };
}
