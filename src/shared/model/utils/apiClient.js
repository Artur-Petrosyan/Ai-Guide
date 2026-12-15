// Calls to the AI Handbook server (/api). The session lives in an HttpOnly cookie the browser sends by itself;
// the page never sees the token. Changing requests are JSON, which the server requires (with the Origin check).
export class ApiError extends Error {
  constructor(status, code) {
    super(code);
    this.status = status;
    this.code = code;
  }
}

export async function api(method, path, body) {
  let res;
  try {
    res = await fetch(`/api${path}`, {
      method,
      credentials: "same-origin",
      headers: body === undefined ? {} : { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "offline");
  }
  return answer(res);
}

// An image upload: the body is the file itself, sent with its image type (the server checks the bytes anyway).
export async function uploadImage(slug, file) {
  let res;
  try {
    res = await fetch(`/api/lessons/${slug}/images`, {
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": file.type || "application/octet-stream" },
      body: file,
    });
  } catch {
    throw new ApiError(0, "offline");
  }
  return answer(res);
}

async function answer(res) {
  const type = res.headers.get("content-type") || "";
  // Without the server (a static host, or `npm run server` not started) there is no JSON API behind /api.
  if (!type.includes("application/json")) throw new ApiError(res.status, "no_server");
  const data = await res.json();
  if (!res.ok) throw new ApiError(res.status, data.error || "error");
  return data;
}
