import INDEX from "../../../../generated/examples-index.json";

// The runnable examples as a tree: examples-index.json lists every file (built by scripts/examples-plugin.js), and
// the raw files are served at /examples-raw/.
export const RAW_BASE = `${import.meta.env.BASE_URL}examples-raw/`;

export const rawUrl = (path) => RAW_BASE + path;
export const encodedRawUrl = (path) => RAW_BASE + path.split("/").map(encodeURIComponent).join("/");

export const findFile = (path) => INDEX.find((f) => f.path === path) || null;

// What is directly inside a folder ("" for the top): sub-folders with how many files they hold, and files.
export function folderEntries(prefix) {
  const folders = new Map();
  const files = [];
  for (const f of INDEX) {
    if (!f.path.startsWith(prefix)) continue;
    const rest = f.path.slice(prefix.length);
    const slash = rest.indexOf("/");
    if (slash === -1) files.push(f);
    else {
      const name = rest.slice(0, slash);
      folders.set(name, (folders.get(name) || 0) + 1);
    }
  }
  return { folders: [...folders], files };
}

export const fileSize = (n) => (n < 1024 ? `${n} B` : `${(n / 1024).toFixed(1)} KB`);

// "1 file, 2 files" / "1 файл, 2 файла, 5 файлов"
export function fileCount(n, lang) {
  if (lang !== "ru") return `${n} ${n === 1 ? "file" : "files"}`;
  const d = n % 10;
  const dd = n % 100;
  const word = d === 1 && dd !== 11 ? "файл" : d >= 2 && d <= 4 && (dd < 12 || dd > 14) ? "файла" : "файлов";
  return `${n} ${word}`;
}
