// A short piece of a section's text around the first matched word, cut into parts; the matched words are marked.
export function snippetParts(text, terms) {
  if (!text) return [];
  const low = text.toLowerCase();
  let i = -1;
  for (const term of terms) {
    i = low.indexOf(term.toLowerCase());
    if (i !== -1) break;
  }
  const start = Math.max(0, i - 40);
  const s = (start ? "…" : "") + text.slice(start, start + 140) + (start + 140 < text.length ? "…" : "");
  if (!terms.length) return [{ text: s, mark: false }];
  const re = new RegExp(`(${terms.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`, "gi");
  return s.split(re).map((part, k) => ({ text: part, mark: k % 2 === 1 }));
}
