// Images in a lesson by an author: the same limits as the server (server/images.js), checked in the browser first so
// a wrong file isn't sent at all; the Markdown that shows an image; its size in words.
export const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"];
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

// "my screenshot (2).png" → "my screenshot (2)": the caption; brackets would end the Markdown alt text early
export const captionOf = (name) => name.replace(/\.[^.]+$/, "").replace(/[[\]\\]/g, " ").trim() || "image";

export const imageMarkdown = (caption, url) => `![${caption}](${url})`;

const UNITS = { en: ["B", "KB", "MB"], ru: ["Б", "КБ", "МБ"] };
export function sizeText(n, lang) {
  const [b, k, m] = UNITS[lang] || UNITS.en;
  return n < 1024 ? `${n} ${b}` : n < 1024 * 1024 ? `${Math.round(n / 1024)} ${k}` : `${(n / 1024 / 1024).toFixed(1)} ${m}`;
}

// null if the file may be uploaded, otherwise the error code the server would give.
export function imageProblem(file) {
  if (!IMAGE_TYPES.includes(file.type)) return "image_type";
  if (file.size > MAX_IMAGE_BYTES) return "image_too_big";
  return null;
}
