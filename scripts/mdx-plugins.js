// Small unified plugins for lesson files.

// `## How it works [#flow]` → <h2 id="flow">How it works</h2>.
// The same id in en.mdx and ru.mdx keeps links to a section working in both languages.
// ({#id} is not possible in MDX: braces start a JavaScript expression.) rehype-slug leaves headings with an id alone.
export function remarkHeadingId() {
  return (tree) => {
    const visit = (node) => {
      if (node.type === "heading" && node.children?.length) {
        const last = node.children[node.children.length - 1];
        if (last.type === "text") {
          const m = last.value.match(/\s*\[#([A-Za-z0-9_-]+)\]\s*$/);
          if (m) {
            last.value = last.value.slice(0, m.index);
            node.data ||= {};
            node.data.hProperties = { ...(node.data.hProperties || {}), id: m[1] };
          }
        }
      }
      for (const child of node.children || []) visit(child);
    };
    visit(tree);
  };
}

// Code fence meta (```python file=agent.py) → data-meta on <code>, for the code block component.
export function rehypeCodeMeta() {
  return (tree) => {
    const visit = (node) => {
      if (node.type === "element" && node.tagName === "code" && node.data?.meta) {
        node.properties = { ...node.properties, "data-meta": node.data.meta };
      }
      for (const child of node.children || []) visit(child);
    };
    visit(tree);
  };
}
