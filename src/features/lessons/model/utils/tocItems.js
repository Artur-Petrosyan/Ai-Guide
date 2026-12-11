// Headings → the items of antd's Anchor: each h3 nested under the h2 before it. Fewer than two headings: no contents.
export function tocItems(headings) {
  if (headings.length < 2) return null;
  const items = [];
  for (const h of headings) {
    const node = { key: h.key, href: h.href, title: h.title };
    if (h.level === 3 && items.length) (items.at(-1).children ||= []).push(node);
    else items.push(node);
  }
  return items;
}
