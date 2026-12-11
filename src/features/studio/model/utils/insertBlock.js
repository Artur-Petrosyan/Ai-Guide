// Puts a block of Markdown (an image) on a line of its own at the selection [start, end] of a text; returns the new
// text and where the cursor goes (right after the block).
export function insertBlock(value, selection, block) {
  const [start, end] = selection || [value.length, value.length];
  const before = value.slice(0, start);
  const after = value.slice(end);
  const pre = !before || before.endsWith("\n\n") ? "" : before.endsWith("\n") ? "\n" : "\n\n";
  const post = after.startsWith("\n\n") ? "" : after.startsWith("\n") ? "\n" : after ? "\n\n" : "\n";
  const text = pre + block + post;
  return { value: before + text + after, cursor: [start + text.length, start + text.length] };
}
