const textOf = (node) => (node.type === "text" ? node.value : (node.children || []).map(textOf).join(""));

// A fenced code block in an author's Markdown (react-markdown's `pre` node) → its text and language, or null if the
// <pre> holds no <code>.
export function codeOfPre(node) {
  const code = node?.children?.find((c) => c.tagName === "code");
  if (!code) return null;
  const cls = (code.properties?.className || []).find((c) => String(c).startsWith("language-"));
  return { text: textOf(code), syntax: cls ? String(cls).slice("language-".length) : undefined };
}
