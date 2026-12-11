// Where to go after signing in: only a local path ("/studio"), never "//evil.example" or "https://…".
export const safeNext = (next) => (next && next.startsWith("/") && !next.startsWith("//") ? next : "/studio");
