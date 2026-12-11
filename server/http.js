// Small HTTP helpers on node:http: JSON responses, reading a JSON body with a size limit, cookies.
export class HttpError extends Error {
  constructor(status, code) {
    super(code);
    this.status = status;
    this.code = code;
  }
}

const API_HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store", // answers depend on who is signed in: never cache them
  "x-content-type-options": "nosniff",
};

export function sendJson(res, status, body, headers = {}) {
  const text = JSON.stringify(body);
  res.writeHead(status, { ...API_HEADERS, ...headers });
  res.end(text);
}

export async function readJson(req, limitBytes) {
  const type = String(req.headers["content-type"] || "");
  if (!/^application\/json\b/i.test(type)) throw new HttpError(415, "json_required");
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limitBytes) throw new HttpError(413, "too_large");
    chunks.push(chunk);
  }
  try {
    const value = JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
    if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("not an object");
    return value;
  } catch {
    throw new HttpError(400, "bad_json");
  }
}

// The raw bytes of a body (an image upload), with a size limit.
export async function readRaw(req, limitBytes, code = "too_large") {
  if (Number(req.headers["content-length"]) > limitBytes) throw new HttpError(413, code);
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limitBytes) throw new HttpError(413, code);
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

export function parseCookies(header) {
  const out = {};
  for (const part of String(header || "").split(";")) {
    const i = part.indexOf("=");
    if (i > 0) out[part.slice(0, i).trim()] = part.slice(i + 1).trim();
  }
  return out;
}

// HttpOnly: scripts can't read it; SameSite=Lax: other sites can't send it with their POSTs.
// Behind HTTPS (secure): Secure, and the __Host- prefix, which also forbids a Domain attribute.
export const cookieName = (secure) => (secure ? "__Host-ag_session" : "ag_session");

export function sessionCookie(token, { secure, maxAgeSeconds }) {
  return [`${cookieName(secure)}=${token}`, "Path=/", "HttpOnly", "SameSite=Lax", `Max-Age=${maxAgeSeconds}`, secure && "Secure"]
    .filter(Boolean).join("; ");
}

export const clearCookie = (secure) => sessionCookie("", { secure, maxAgeSeconds: 0 });
